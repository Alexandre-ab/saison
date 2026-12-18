-- CreateTable
CREATE TABLE "MerchantProgram" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "merchantId" TEXT,
    "publisherId" TEXT,
    "templateUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "OutboundClick" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dealId" TEXT NOT NULL,
    "merchantProgramId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'detail',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OutboundClick_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OutboundClick_merchantProgramId_fkey" FOREIGN KEY ("merchantProgramId") REFERENCES "MerchantProgram" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "MerchantProgram_domain_key" ON "MerchantProgram"("domain");

-- CreateIndex
CREATE INDEX "OutboundClick_dealId_idx" ON "OutboundClick"("dealId");

-- CreateIndex
CREATE INDEX "OutboundClick_merchantProgramId_idx" ON "OutboundClick"("merchantProgramId");

-- CreateIndex
CREATE INDEX "OutboundClick_createdAt_idx" ON "OutboundClick"("createdAt");
