import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { createComment } from "@/lib/comment-db";
import { commentCursorSchema, commentSchema } from "@/lib/comment-schemas";
import { getCommentsPage } from "@/lib/deals-queries";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

/** Page suivante des commentaires (« Voir plus »), 50 par page. */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const parsed = commentCursorSchema
    .optional()
    .safeParse(new URL(request.url).searchParams.get("cursor") ?? undefined);
  if (!parsed.success) {
    return NextResponse.json({ error: "Curseur invalide." }, { status: 400 });
  }
  const cursor = parsed.data;
  const { id: dealId } = await context.params;

  try {
    const prisma = await getPrisma();
    const [deal, cursorComment] = await Promise.all([
      prisma.deal.findUnique({
        where: { id: dealId, status: "published" },
        select: { id: true },
      }),
      cursor
        ? prisma.comment.findUnique({ where: { id: cursor, dealId, parentId: null }, select: { id: true } })
        : null,
    ]);
    if (!deal) {
      return NextResponse.json({ error: "Deal introuvable." }, { status: 404 });
    }
    // Commentaire supprimé entre-temps : Prisma renverrait une page vide, comme si c'était la fin
    if (cursor && !cursorComment) {
      return NextResponse.json(
        { error: "Les commentaires ont changé. Recharge la page." },
        { status: 400 }
      );
    }

    return NextResponse.json(await getCommentsPage(dealId, cursor), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Impossible de charger les commentaires pour le moment." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Connecte-toi pour commenter." },
      { status: 401 }
    );
  }

  const limited = await enforceRateLimit("RL_WRITE", getClientRateLimitKey(request, "comment", user.id));
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Commentaire invalide.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { id: dealId } = await context.params;
  const prisma = await getPrisma();

  const dealExists = await prisma.deal.findUnique({
    where: { id: dealId, status: "published" },
    select: { id: true },
  });
  if (!dealExists) {
    return NextResponse.json({ error: "Deal introuvable." }, { status: 404 });
  }

  const result = await createComment(prisma, { dealId, userId: user.id, ...parsed.data });
  return result.ok
    ? NextResponse.json({ comment: result.comment }, { status: 201 })
    : NextResponse.json({ error: result.error }, { status: result.status });
}
