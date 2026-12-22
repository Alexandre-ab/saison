import { NextResponse } from "next/server";
import { fetchResizedImage, parseImageWidth } from "@/lib/image-resize";
import {
  getUploadContentType,
  isSafeUploadFilename,
  readUploadedImage,
} from "@/lib/upload";

// Nom de fichier unique par image : le contenu d'une adresse ne change jamais
const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const contentType = getUploadContentType(filename);

  if (!isSafeUploadFilename(filename) || !contentType) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const width = parseImageWidth(new URL(request.url).searchParams.get("w"));
  const resized = width ? await fetchResizedImage(filename, width) : null;
  if (resized) {
    return new NextResponse(resized.body, {
      headers: {
        "Content-Type": resized.headers.get("Content-Type") ?? contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": IMMUTABLE_CACHE,
      },
    });
  }

  const fileBytes = await readUploadedImage(filename);
  if (!fileBytes) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  return new NextResponse(Buffer.from(fileBytes), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(fileBytes.byteLength),
      "X-Content-Type-Options": "nosniff",
      // Original servi à la place d'une version réduite : cache court, pour retenter plus tard
      "Cache-Control": width ? "public, max-age=3600" : IMMUTABLE_CACHE,
    },
  });
}
