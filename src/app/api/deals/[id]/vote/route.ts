import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { computeHotScore } from "@/lib/feed-filters";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";
import { computeNextVote, voteSchema, type VoteValue } from "@/lib/vote-schemas";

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
  const clicked = parsed.data.value;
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

    const current: VoteValue | null =
      existing?.value === 1 || existing?.value === -1 ? existing.value : null;

    const { nextValue, delta } = computeNextVote(current, clicked);

    const applyDelta = () =>
      prisma.deal.update({
        where: { id: dealId },
        data: {
          temperature: { increment: delta },
          hotScore: computeHotScore(deal.temperature + delta, deal.createdAt),
        },
        select: { temperature: true },
      });

    // Compatible SQLite local et Cloudflare D1 (pas de transaction interactive)
    if (nextValue === null && existing) {
      const deleted = await prisma.vote.deleteMany({
        where: { id: existing.id, value: existing.value },
      });
      if (deleted.count !== 1) {
        return NextResponse.json(
          { error: "Vote déjà modifié, réessaie." },
          { status: 409 }
        );
      }
      const updatedDeal = await applyDelta();
      return NextResponse.json({
        temperature: updatedDeal.temperature,
        userVote: null,
      });
    }

    if (nextValue !== null && existing) {
      const updated = await prisma.vote.updateMany({
        where: { id: existing.id, value: existing.value },
        data: { value: nextValue },
      });
      if (updated.count !== 1) {
        return NextResponse.json(
          { error: "Vote déjà modifié, réessaie." },
          { status: 409 }
        );
      }
      const updatedDeal = await applyDelta();
      return NextResponse.json({
        temperature: updatedDeal.temperature,
        userVote: nextValue,
      });
    }

    const [, updatedDeal] = await prisma.$transaction([
      prisma.vote.create({
        data: { userId: user.id, dealId, value: nextValue! },
      }),
      applyDelta(),
    ]);

    return NextResponse.json({
      temperature: updatedDeal.temperature,
      userVote: nextValue,
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Vote déjà pris en compte, réessaie." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Impossible d'enregistrer ton vote." },
      { status: 500 }
    );
  }
}
