-- AlterTable : version de session, incrémentée pour révoquer les sessions ouvertes
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 1;
