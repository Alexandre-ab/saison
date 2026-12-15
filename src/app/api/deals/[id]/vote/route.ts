import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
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

  try {
    const result = await prisma.$transaction(async (tx) => {
      const deal = await tx.deal.findUnique({
        where: { id: dealId },
        select: { id: true, expiresAt: true },
      });

      if (!deal) {
        return { error: "Deal introuvable.", status: 404 as const };
      }

      if (deal.expiresAt && deal.expiresAt.getTime() <= Date.now()) {
        return {
          error: "Impossible de voter sur une offre expirée.",
          status: 400 as const,
        };
      }

      const existing = await tx.vote.findUnique({
        where: { userId_dealId: { userId: user.id, dealId } },
        select: { id: true, value: true },
      });

      const current: VoteValue | null =
        existing?.value === 1 || existing?.value === -1 ? existing.value : null;

      const { nextValue, delta } = computeNextVote(current, clicked);

      if (nextValue === null && existing) {
        const deleted = await tx.vote.deleteMany({
          where: { id: existing.id, value: existing.value },
        });
        if (deleted.count !== 1) {
          return { error: "Vote déjà modifié, réessaie.", status: 409 as const };
        }
      } else if (nextValue !== null && existing) {
        const updated = await tx.vote.updateMany({
          where: { id: existing.id, value: existing.value },
          data: { value: nextValue },
        });
        if (updated.count !== 1) {
          return { error: "Vote déjà modifié, réessaie.", status: 409 as const };
        }
      } else if (nextValue !== null) {
        await tx.vote.create({
          data: { userId: user.id, dealId, value: nextValue },
        });
      }

      const updatedDeal = await tx.deal.update({
        where: { id: dealId },
        data: { temperature: { increment: delta } },
        select: { temperature: true },
      });

      return {
        status: 200 as const,
        temperature: updatedDeal.temperature,
        userVote: nextValue,
      };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({
      temperature: result.temperature,
      userVote: result.userVote,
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
