-- AlterTable : statut de modération, provenance et clé de déduplication des flux officiels
ALTER TABLE "Deal" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'published';
ALTER TABLE "Deal" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'community';
ALTER TABLE "Deal" ADD COLUMN "externalId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Deal_externalId_key" ON "Deal"("externalId");

-- CreateIndex
CREATE INDEX "Deal_status_idx" ON "Deal"("status");
