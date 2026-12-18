import { NextResponse } from "next/server";
import {
  getUploadContentType,
  isSafeUploadFilename,
  readUploadedImage,
} from "@/lib/upload";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const contentType = getUploadContentType(filename);

  if (!isSafeUploadFilename(filename) || !contentType) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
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
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
