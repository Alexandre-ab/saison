/** Largeurs servies par `/api/uploads/[filename]?w=` : cartes (480) et fiche (800). */
export const IMAGE_WIDTHS = [480, 800] as const;
export type ImageWidth = (typeof IMAGE_WIDTHS)[number];

/**
 * Adresse https du domaine Cloudflare où « Image Transformations » est activé, lue au build.
 * Non définie (cas de `workers.dev`, qui ne sait pas redimensionner) : images servies telles quelles.
 */
function getTransformOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_IMAGE_TRANSFORM_ORIGIN;
  if (!raw || !URL.canParse(raw)) return null;
  const { protocol, origin } = new URL(raw);
  return protocol === "https:" ? origin : null;
}

export function parseImageWidth(raw: string | null): ImageWidth | null {
  return IMAGE_WIDTHS.find((width) => String(width) === raw) ?? null;
}

/** Demande une version réduite des images stockées sur le site ; les autres adresses restent inchangées. */
export function getResizedImageSrc(src: string, width: ImageWidth): string {
  return getTransformOrigin() && src.startsWith("/api/uploads/") ? `${src}?w=${width}` : src;
}

/** Version réduite produite par Cloudflare, ou `null` pour servir l'original. `filename` doit déjà être validé. */
export async function fetchResizedImage(filename: string, width: ImageWidth): Promise<Response | null> {
  const origin = getTransformOrigin();
  if (!origin) return null;

  try {
    // Sans `?w=` : Cloudflare lit l'original par la même route, sans boucle
    const res = await fetch(`${origin}/api/uploads/${filename}`, {
      cf: { image: { width, fit: "scale-down", quality: 80, format: "webp" } },
    } as RequestInit);
    if (res.ok && res.headers.get("content-type")?.startsWith("image/")) return res;
    await res.body?.cancel();
  } catch (error) {
    console.warn("Image non redimensionnée :", error instanceof Error ? error.message : error);
  }
  return null;
}
