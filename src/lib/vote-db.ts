import type { PrismaClient } from "@prisma/client";
import { computeHotScore } from "@/lib/feed-filters";
import { computeNextVote, type VoteValue } from "@/lib/vote-schemas";

interface ApplyVoteInput {
  deal: { id: string; temperature: number; createdAt: Date };
  userId: string;
  existing: { id: string; value: number } | null;
  clicked: VoteValue;
}

/**
 * Enregistre le vote et met à jour l'offre dans une même transaction.
 * Vote modifié entre-temps : `P2025` (suppression, modification) ou `P2002` (création).
 *
 * L'écriture du vote doit rester en premier : sur D1, l'adaptateur Prisma exécute les requêtes
 * l'une après l'autre sans pouvoir les annuler. Un conflit arrête donc tout avant l'offre.
 */
export async function applyVote(
  prisma: Pick<PrismaClient, "$transaction" | "deal" | "vote">,
  { deal, userId, existing, clicked }: ApplyVoteInput
): Promise<{ temperature: number; userVote: VoteValue | null; delta: number }> {
  const current = existing?.value === 1 || existing?.value === -1 ? existing.value : null;
  const { nextValue, delta } = computeNextVote(current, clicked);

  const updateDeal = prisma.deal.update({
    where: { id: deal.id },
    data: {
      temperature: { increment: delta },
      hotScore: computeHotScore(deal.temperature + delta, deal.createdAt),
    },
    select: { temperature: true },
  });

  const writeVote = () => {
    if (!existing) {
      return prisma.vote.create({ data: { userId, dealId: deal.id, value: clicked } });
    }
    const where = { id: existing.id, value: existing.value };
    return nextValue === null
      ? prisma.vote.delete({ where })
      : prisma.vote.update({ where, data: { value: nextValue } });
  };

  const [, { temperature }] = await prisma.$transaction([writeVote(), updateDeal]);
  return { temperature, userVote: nextValue, delta };
}
