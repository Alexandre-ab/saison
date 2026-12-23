-- AlterTable : empreinte de l'URL marchande nettoyée (dédoublonnage) et compteur de commentaires
ALTER TABLE "Deal" ADD COLUMN "shopUrlKey" TEXT;
ALTER TABLE "Deal" ADD COLUMN "commentsCount" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Deal_shopUrlKey_idx" ON "Deal"("shopUrlKey");
CREATE INDEX IF NOT EXISTS "Deal_feed_hot_idx" ON "Deal"("status", "hotScore" DESC, "createdAt" DESC, "id" DESC);
CREATE INDEX IF NOT EXISTS "Deal_authorId_status_idx" ON "Deal"("authorId", "status");
CREATE INDEX IF NOT EXISTS "Vote_dealId_idx" ON "Vote"("dealId");
CREATE INDEX IF NOT EXISTS "Favorite_dealId_idx" ON "Favorite"("dealId");

-- Backfill (`shopUrlKey` reste NULL sur les offres existantes : SQLite ne sait pas calculer SHA-256)
UPDATE "Deal" SET "commentsCount" = (SELECT COUNT(*) FROM "Comment" WHERE "Comment"."dealId" = "Deal"."id");
