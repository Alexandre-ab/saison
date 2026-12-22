import type { PrismaClient } from "@prisma/client";

export type ReputationLevel = 1 | 2 | 3;
export type ReputationTone = "neutral" | "warm" | "hot";

export interface Reputation {
  level: ReputationLevel;
  label: string;
  tone: ReputationTone;
}

export const REPUTATIONS: Record<ReputationLevel, Reputation> = {
  1: { level: 1, label: "Membre", tone: "neutral" },
  2: { level: 2, label: "Éclaireur", tone: "warm" },
  3: { level: 3, label: "Curateur", tone: "hot" },
};

const LEVEL_2_MIN_SCORE = 25;
const LEVEL_3_MIN_SCORE = 100;
// D1 refuse plus de 100 paramètres par requête
const IDS_PER_QUERY = 90;

/** Niveau d'un membre. Le score est la somme des températures de ses offres publiées : ne jamais l'afficher. */
export function getReputation(score: number): Reputation {
  if (score >= LEVEL_3_MIN_SCORE) return REPUTATIONS[3];
  if (score >= LEVEL_2_MIN_SCORE) return REPUTATIONS[2];
  return REPUTATIONS[1];
}

/** Réputation de chaque membre demandé, en une seule requête (une par tranche de 90 membres). */
export async function getUsersReputationMap(
  prisma: PrismaClient,
  userIds: string[]
): Promise<Map<string, Reputation>> {
  const uniqueIds = Array.from(new Set(userIds));
  const chunks = Array.from({ length: Math.ceil(uniqueIds.length / IDS_PER_QUERY) }, (_, index) =>
    uniqueIds.slice(index * IDS_PER_QUERY, (index + 1) * IDS_PER_QUERY)
  );
  const rows = await Promise.all(
    chunks.map((ids) =>
      prisma.deal.groupBy({
        by: ["authorId"],
        where: { authorId: { in: ids }, status: "published" },
        _sum: { temperature: true },
      })
    )
  );
  const scores = new Map(rows.flat().map((row) => [row.authorId, row._sum.temperature ?? 0]));
  return new Map(uniqueIds.map((id) => [id, getReputation(scores.get(id) ?? 0)]));
}
