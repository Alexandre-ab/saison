-- Score « Tendances » précalculé (température pondérée par la fraîcheur), recalculé à chaque vote
-- et périodiquement via POST /api/admin/recompute-hot-score
ALTER TABLE "Deal" ADD COLUMN "hotScore" REAL NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Deal_hotScore_idx" ON "Deal"("hotScore");

-- Backfill approximatif (pas de POW sur D1) : affiné par le prochain recalcul
UPDATE "Deal" SET "hotScore" = CAST("temperature" AS REAL);
