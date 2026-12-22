import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getPrisma } from "@/lib/prisma";
import { removeUploadedImage } from "@/lib/upload";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const { id } = await context.params;
  const prisma = await getPrisma();

  const deal = await prisma.deal.findUnique({
    where: { id },
    select: { id: true, authorId: true, imageUrl: true },
  });

  if (!deal) {
    return NextResponse.json({ error: "Deal introuvable." }, { status: 404 });
  }

  if (deal.authorId !== user.id) {
    return NextResponse.json({ error: "Action non autorisée." }, { status: 403 });
  }

  const deleted = await prisma.deal.deleteMany({
    where: { id, authorId: user.id },
  });

  // D1 compte aussi les votes, commentaires… supprimés en cascade : le total peut dépasser 1
  if (deleted.count > 0 && deal.imageUrl.startsWith("/api/uploads/")) {
    const filename = deal.imageUrl.slice("/api/uploads/".length);
    await removeUploadedImage(filename);
  }

  return NextResponse.json({ ok: true });
}
