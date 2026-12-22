-- Prix le plus bas pratiqué sur les 30 jours précédant la promotion (facultatif), base de la remise affichée
ALTER TABLE "Deal" ADD COLUMN "lowestPrice30dCents" INTEGER;
