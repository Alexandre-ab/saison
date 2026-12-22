-- Tailles enregistrées du membre (tableau JSON), pour le filtre « Ma taille » de l'accueil
ALTER TABLE "User" ADD COLUMN "sizes" TEXT NOT NULL DEFAULT '[]';
