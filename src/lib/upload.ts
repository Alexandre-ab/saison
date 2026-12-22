import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { getCloudflareEnv } from "@/lib/cloudflare";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const UPLOADS_DIR = path.join(process.cwd(), "uploads");

export type AllowedImageExt = "jpg" | "png" | "webp";

export const IMAGE_MIME_BY_EXT: Record<AllowedImageExt, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const SAFE_FILENAME_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export function detectImageExtension(buffer: Buffer): AllowedImageExt | null {
  if (buffer.length < 12) return null;

  // JPEG : FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }

  // PNG : 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP : RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

export function isSafeUploadFilename(filename: string): boolean {
  return SAFE_FILENAME_RE.test(filename);
}

export function getUploadContentType(filename: string): string | null {
  const match = SAFE_FILENAME_RE.exec(filename);
  if (!match) return null;
  const ext = match[1] as AllowedImageExt;
  return IMAGE_MIME_BY_EXT[ext];
}

export type ImageValidationResult =
  | { ok: true; buffer: Buffer; ext: AllowedImageExt }
  | { ok: false; error: string };

/** Contrôle le contenu réel (taille, octets magiques), sans se fier au type annoncé. */
export function validateUploadedImageBytes(buffer: Buffer): ImageValidationResult {
  if (buffer.length === 0) {
    return { ok: false, error: "La photo est requise." };
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    return { ok: false, error: "La photo ne doit pas dépasser 5 Mo." };
  }

  const ext = detectImageExtension(buffer);
  if (!ext) {
    return {
      ok: false,
      error: "Format non supporté. Utilise une image JPG, PNG ou WebP.",
    };
  }

  return { ok: true, buffer, ext };
}

export async function validateUploadedImage(
  file: File
): Promise<ImageValidationResult> {
  if (file.size === 0) {
    return { ok: false, error: "La photo est requise." };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: "La photo ne doit pas dépasser 5 Mo." };
  }

  return validateUploadedImageBytes(Buffer.from(await file.arrayBuffer()));
}

export async function saveUploadedImage(
  buffer: Buffer,
  ext: AllowedImageExt
): Promise<{ filename: string; publicUrl: string }> {
  const filename = `${randomUUID()}.${ext}`;
  const env = await getCloudflareEnv();

  if (env?.UPLOADS_BUCKET) {
    await env.UPLOADS_BUCKET.put(filename, buffer, {
      httpMetadata: { contentType: IMAGE_MIME_BY_EXT[ext] },
    });
    return { filename, publicUrl: `/api/uploads/${filename}` };
  }

  if (env) {
    throw new Error("R2_NOT_CONFIGURED");
  }

  await mkdir(UPLOADS_DIR, { recursive: true });
  await writeFile(path.join(UPLOADS_DIR, filename), buffer);
  return { filename, publicUrl: `/api/uploads/${filename}` };
}

export async function readUploadedImage(
  filename: string
): Promise<Uint8Array | null> {
  if (!isSafeUploadFilename(filename)) return null;
  const env = await getCloudflareEnv();

  if (env?.UPLOADS_BUCKET) {
    const object = await env.UPLOADS_BUCKET.get(filename);
    if (!object) return null;
    return new Uint8Array(await object.arrayBuffer());
  }

  try {
    return await readFile(path.join(UPLOADS_DIR, filename));
  } catch {
    return null;
  }
}

export async function removeUploadedImage(filename: string): Promise<void> {
  if (!isSafeUploadFilename(filename)) return;
  const env = await getCloudflareEnv();

  if (env?.UPLOADS_BUCKET) {
    await env.UPLOADS_BUCKET.delete(filename);
    return;
  }

  try {
    await unlink(path.join(UPLOADS_DIR, filename));
  } catch {
    // Ignore si le fichier n'existe déjà plus
  }
}
