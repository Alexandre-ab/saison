-- CreateTable : relevés de prix, pour l'historique et le badge « Vrai prix » (30 derniers jours)
CREATE TABLE "PricePoint" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productKey" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "recordedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "PricePoint_productKey_recordedAt_idx" ON "PricePoint"("productKey", "recordedAt");
