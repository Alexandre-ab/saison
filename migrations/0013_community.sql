-- AlterTable : réponse à un commentaire principal (NULL : commentaire principal)
ALTER TABLE "Comment" ADD COLUMN "parentId" TEXT REFERENCES "Comment"("id") ON DELETE CASCADE;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Comment_parentId_idx" ON "Comment"("parentId");
