import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { adminGuard, hasIngestBearer } from "@/lib/admin-api";
import { computeHotScore } from "@/lib/feed-filters";
import { getPrisma } from "@/lib/prisma";

const READ_BATCH = 200;
// 3 paramètres SQL par offre, et D1 en accepte 100 au plus par requête
const WRITE_BATCH = 33;
const MIN_DIFF = 0.0001;

/** Rafraîchit `Deal.hotScore` : le score « Tendances » baisse avec l'âge, même sans nouveau vote. */
export async function POST(request: Request) {
  if (!(await hasIngestBearer(request))) {
    const denied = await adminGuard();
    if (denied) return denied;
  }

  const prisma = await getPrisma();
  const nowMs = Date.now();
  let scanned = 0;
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
    scanned += deals.length;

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

  return NextResponse.json({ scanned, updated });
}
