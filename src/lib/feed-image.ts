import { getCloudflareEnv } from "@/lib/cloudflare";
import { isSafeFeedUrl } from "@/lib/feed-source-schemas";
import { MAX_IMAGE_BYTES, saveUploadedImage, validateUploadedImageBytes } from "@/lib/upload";

const TIMEOUT_MS = 5_000;
const MAX_REDIRECTS = 3;

/**
 * Copies tentées au plus par import : 10 images × 4 requêtes (3 redirections) = 40, sous le plafond
 * de 50 sous-requêtes externes par appel du plan gratuit Workers.
 */
export const MAX_FEED_IMAGE_COPIES = 10;

export interface MirroredImage {
  url: string;
  mirrored: boolean;
}

/** Suit les redirections à la main : chaque adresse est revalidée avant d'être appelée. */
async function fetchImage(imageUrl: string, signal: AbortSignal): Promise<Response> {
  let url = imageUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isSafeFeedUrl(url)) throw new Error("adresse refusée");
    const res = await fetch(url, {
      redirect: "manual",
      signal,
      // Formats acceptés par le site : évite de recevoir de l'AVIF
      headers: { Accept: "image/webp,image/jpeg,image/png" },
    });
    if (res.ok) return res;

    await res.body?.cancel();
    const location = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !location) throw new Error(`réponse ${res.status}`);
    url = new URL(location, url).toString();
  }
  throw new Error("trop de redirections");
}

/** Lit le corps par morceaux et s'arrête dès que la taille maximale est dépassée. */
async function readImageBytes(res: Response): Promise<Buffer> {
  const reader = res.body?.getReader();
  if (!reader) return Buffer.alloc(0);

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks);
    total += value.byteLength;
    if (total > MAX_IMAGE_BYTES) {
      await reader.cancel();
      throw new Error("image de plus de 5 Mo");
    }
    chunks.push(value);
  }
}

/**
 * Copie l'image d'un flux dans R2. Sans R2, ou au moindre échec, l'adresse d'origine est conservée :
 * cette fonction ne lève jamais d'erreur. `mirrorLocal` autorise l'écriture dans `uploads/` hors Cloudflare.
 */
export async function mirrorFeedImageToStorage(
  imageUrl: string,
  { mirrorLocal = false }: { mirrorLocal?: boolean } = {}
): Promise<MirroredImage> {
  const original = { url: imageUrl, mirrored: false };
  if (!isSafeFeedUrl(imageUrl)) return original;

  try {
    const env = await getCloudflareEnv();
    if (!env?.UPLOADS_BUCKET && !mirrorLocal) return original;

    // Délai global : redirections et téléchargement compris
    const res = await fetchImage(imageUrl, AbortSignal.timeout(TIMEOUT_MS));
    const image = validateUploadedImageBytes(await readImageBytes(res));
    if (!image.ok) throw new Error(image.error);

    const { publicUrl } = await saveUploadedImage(image.buffer, image.ext);
    return { url: publicUrl, mirrored: true };
  } catch (error) {
    // Sans l'adresse complète, qui peut contenir une clé de flux
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`Image de flux non copiée (${new URL(imageUrl).hostname}) : ${reason}`);
    return original;
  }
}
