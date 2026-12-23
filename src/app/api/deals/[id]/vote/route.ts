import { Prisma } from "@prisma/client";
import { after, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";
import { maybePostDealToTelegram } from "@/lib/telegram";
import { applyVote } from "@/lib/vote-db";
import { voteSchema } from "@/lib/vote-schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Connecte-toi pour voter." },
      { status: 401 }
    );
  }

  if (!user.emailVerifiedAt) {
    return NextResponse.json(
      { error: "Vérifie ton adresse e-mail depuis ton profil pour voter." },
      { status: 403 }
    );
  }

  const limited = await enforceRateLimit("RL_WRITE", getClientRateLimitKey(request, "vote", user.id));
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const parsed = voteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Vote invalide." }, { status: 400 });
  }

  const { id: dealId } = await context.params;
  const prisma = await getPrisma();

  try {
    const [deal, existing] = await Promise.all([
      prisma.deal.findUnique({
        where: { id: dealId, status: "published" },
        select: { id: true, expiresAt: true, temperature: true, createdAt: true },
      }),
      prisma.vote.findUnique({
        where: { userId_dealId: { userId: user.id, dealId } },
        select: { id: true, value: true },
      }),
    ]);

    if (!deal) {
      return NextResponse.json({ error: "Deal introuvable." }, { status: 404 });
    }

    if (deal.expiresAt && deal.expiresAt.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "Impossible de voter sur une offre expirée." },
        { status: 400 }
      );
    }

    const { delta, ...result } = await applyVote(prisma, {
      deal,
      userId: user.id,
      existing,
      clicked: parsed.data.value,
    });
    if (delta > 0) after(() => maybePostDealToTelegram(dealId));
    return NextResponse.json(result);
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      (err.code === "P2002" || err.code === "P2025")
    ) {
      return NextResponse.json(
        { error: "Vote déjà modifié, réessaie." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Impossible d'enregistrer ton vote." },
      { status: 500 }
    );
  }
}
