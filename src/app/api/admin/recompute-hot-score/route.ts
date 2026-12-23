import { Prisma, type PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";
import { adminGuard, hasIngestBearer } from "@/lib/admin-api";
import { computeHotScore } from "@/lib/feed-filters";
import { getPrisma } from "@/lib/prisma";

const READ_BATCH = 200;
// 3 paramètres SQL par offre, et D1 en accepte 100 au plus par requête
const WRITE_BATCH = 33;
const MIN_DIFF = 0.0001;

/** Tout le recalcul en une requête, avec la même formule que `computeHotScore`. */
function updateAllScores(prisma: PrismaClient, nowMs: number): Promise<number> {
  const score = Prisma.sql`"temperature" / pow(max(0, (${nowMs / 1000} - unixepoch("createdAt")) / 3600.0) + 2, 0.35)`;
  // Les offres dont le score ne bouge pas (température nulle) ne consomment pas le quota d'écritures D1
  return prisma.$executeRaw`
    UPDATE "Deal"
    SET "hotScore" = ${score}
    WHERE "status" = 'published' AND abs("hotScore" - ${score}) > ${MIN_DIFF}`;
}

/** Le moteur SQLite de Prisma (développement local) est compilé sans `pow()`, contrairement à D1. */
function isMissingSqlFunction(error: unknown): boolean {
  return error instanceof Error && /no such function/i.test(error.message);
}

/** Repli : scores calculés en JavaScript puis écrits par lots. */
async function updateScoresInBatches(prisma: PrismaClient, nowMs: number): Promise<number> {
  let updated = 0;
  let lastId: string | undefined;

  while (true) {
    const deals = await prisma.deal.findMany({
      where: { status: "published" },
      orderBy: { id: "asc" },
      take: READ_BATCH,
      ...(lastId ? { cursor: { id: lastId }, skip: 1 } : {}),
      select: { id: true, temperature: true, createdAt: true, hotScore: true },
    });

    const changes = deals
      .map((deal) => ({
        id: deal.id,
        previous: deal.hotScore,
        hotScore: computeHotScore(deal.temperature, deal.createdAt, nowMs),
      }))
      .filter((change) => Math.abs(change.previous - change.hotScore) > MIN_DIFF);

    for (let i = 0; i < changes.length; i += WRITE_BATCH) {
      const batch = changes.slice(i, i + WRITE_BATCH);
      const cases = batch.map(({ id, hotScore }) => Prisma.sql`WHEN ${id} THEN ${hotScore}`);
      const ids = batch.map(({ id }) => id);
      updated += await prisma.$executeRaw`
        UPDATE "Deal"
        SET "hotScore" = CASE "id" ${Prisma.join(cases, " ")} END
        WHERE "id" IN (${Prisma.join(ids)})`;
    }

    if (deals.length < READ_BATCH) break;
    lastId = deals.at(-1)!.id;
  }
  return updated;
}

/** Rafraîchit `Deal.hotScore` : le score « Tendances » baisse avec l'âge, même sans nouveau vote. */
export async function POST(request: Request) {
  if (!(await hasIngestBearer(request))) {
    const denied = await adminGuard();
    if (denied) return denied;
  }

  const prisma = await getPrisma();
  const nowMs = Date.now();
  const updated = await updateAllScores(prisma, nowMs).catch((error: unknown) => {
    if (isMissingSqlFunction(error)) return updateScoresInBatches(prisma, nowMs);
    throw error;
  });
  return NextResponse.json({ updated });
}
