import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getPrisma } from "@/lib/prisma";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ commentId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const { commentId } = await context.params;
  const prisma = await getPrisma();

  const deleted = await prisma.comment.deleteMany({
    where: { id: commentId, userId: user.id },
  });

  // D1 compte aussi les réponses supprimées en cascade : le total peut dépasser 1
  if (deleted.count > 0) {
    return NextResponse.json({ ok: true });
  }

  const exists = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true },
  });

  return NextResponse.json(
    { error: exists ? "Action non autorisée." : "Commentaire introuvable." },
    { status: exists ? 403 : 404 }
  );
}
