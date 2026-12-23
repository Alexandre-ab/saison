import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { deleteComment } from "@/lib/comment-db";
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
  const result = await deleteComment(await getPrisma(), { commentId, userId: user.id });
  if (result === "deleted") return NextResponse.json({ ok: true });

  return result === "forbidden"
    ? NextResponse.json({ error: "Action non autorisée." }, { status: 403 })
    : NextResponse.json({ error: "Commentaire introuvable." }, { status: 404 });
}
