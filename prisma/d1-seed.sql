-- Seed initial Saison pour Cloudflare D1
-- Comptes démo sans mot de passe utilisable : auteurs des offres d'exemple, connexion impossible
INSERT OR IGNORE INTO "User" ("id", "name", "email", "passwordHash", "emailVerifiedAt", "createdAt") VALUES
  ('seed_camille', 'Camille', 'camille@saison.local', 'disabled:seed-account-no-login', '2026-12-15T08:30:11.210Z', '2026-12-15T08:30:11.210Z'),
  ('seed_alex', 'Alex', 'alex@saison.local', 'disabled:seed-account-no-login', '2026-12-15T08:30:11.210Z', '2026-12-15T08:30:11.210Z');

-- Comptes démo créés avant l'ajout de "emailVerifiedAt"
UPDATE "User" SET "emailVerifiedAt" = "createdAt"
WHERE "id" IN ('seed_camille', 'seed_alex') AND "emailVerifiedAt" IS NULL;

-- Comptes démo créés avec l'ancien mot de passe public : le bloquer et fermer leurs sessions
UPDATE "User" SET "passwordHash" = 'disabled:seed-account-no-login', "sessionVersion" = "sessionVersion" + 1
WHERE "id" IN ('seed_camille', 'seed_alex') AND "passwordHash" <> 'disabled:seed-account-no-login';

INSERT OR IGNORE INTO "Deal" ("id", "title", "brand", "category", "language", "sizes", "originalPriceCents", "promoPriceCents", "shopUrl", "promoCode", "imageUrl", "expiresAt", "temperature", "createdAt", "updatedAt", "authorId") VALUES
  ('deal_1', 'Mesh Runner Cream & Sage — Fin de saison', 'Kova Studio', 'sneakers', 'fr', '["39","40","41","42","43","44"]', 16500, 9900, 'https://example.com/deals/mesh-runner-cream-sage', 'SAISON20', '/deals/sneaker-runner.jpg', '2027-01-01T08:30:11.210Z', 34, '2026-12-18T03:30:11.210Z', '2026-12-18T03:30:11.210Z', 'seed_camille'),
  ('deal_2', 'Boxy Heavyweight Hoodie — Washed Sand (500gsm)', 'Sable Club', 'streetwear', 'en', '["S","M","L","XL"]', 13500, 7900, 'https://example.com/deals/boxy-heavyweight-hoodie', 'SAND15', '/deals/streetwear-hoodie.jpg', '2026-12-28T08:30:11.210Z', 28, '2026-12-18T04:30:11.210Z', '2026-12-18T04:30:11.210Z', 'seed_alex'),
  ('deal_3', 'Manteau laine double-face — Camel', 'Maison Véra', 'luxe', 'fr', '["S","M","L"]', 49000, 26900, 'https://example.com/deals/manteau-laine-camel', NULL, '/deals/luxe-coat.jpg', '2027-01-07T08:30:11.210Z', 16, '2026-12-18T00:30:11.210Z', '2026-12-18T00:30:11.210Z', 'seed_camille'),
  ('deal_4', 'Low-Top Suede & Chalk Court Trainer — Gum Sole', 'Atelier Nord', 'sneakers', 'en', '["38","39","41","42","43"]', 14500, 9400, 'https://example.com/deals/low-top-court-trainer', 'EXTRA10', '/deals/sneaker-low-leather.jpg', '2026-12-30T08:30:11.210Z', 14, '2026-12-17T22:30:11.210Z', '2026-12-17T22:30:11.210Z', 'seed_alex'),
  ('deal_5', 'Cabas structuré cuir grainé — Espresso', 'Monolith', 'accessoires', 'fr', '["Taille unique"]', 28000, 18200, 'https://example.com/deals/cabas-cuir-espresso', 'PRIVEE15', '/deals/accessoire-tote.jpg', '2026-12-19T02:30:11.210Z', 8, '2026-12-18T05:30:11.210Z', '2026-12-18T05:30:11.210Z', 'seed_camille'),
  ('deal_6', 'Cropped Canvas Workwear Jacket — Olive Brown', 'Rive Studio', 'streetwear', 'en', '["M","L","XL"]', 19500, 12900, 'https://example.com/deals/canvas-workwear-jacket', NULL, '/deals/streetwear-jacket.jpg', '2027-01-02T08:30:11.210Z', 0, '2026-12-18T06:30:11.210Z', '2026-12-18T06:30:11.210Z', 'seed_alex'),
  ('deal_7', 'Veste coupe-vent technique Trail Lite — Ripstop', 'Pace Lab', 'sport', 'fr', '["S","M","L","XL"]', 16000, 11200, 'https://example.com/deals/veste-trail-lite', 'RUN10', '/deals/sport-shell.jpg', '2026-12-27T08:30:11.210Z', -4, '2026-12-17T20:30:11.210Z', '2026-12-17T20:30:11.210Z', 'seed_camille'),
  ('deal_8', 'Pull col rond cachemire & mérinos — Écru (Vente flash)', 'Atelier Nord', 'luxe', 'fr', '["XS","S","M"]', 24000, 13900, 'https://example.com/deals/pull-cachemire-ecru', NULL, '/deals/luxe-knit.jpg', '2026-12-17T20:30:11.210Z', 19, '2026-12-16T08:30:11.210Z', '2026-12-16T08:30:11.210Z', 'seed_alex');

INSERT OR IGNORE INTO "Comment" ("id", "body", "userId", "dealId", "createdAt") VALUES
  ('comment_1', 'Taille normalement, pris en 42 et le code SAISON20 passe bien au panier.', 'seed_alex', 'deal_1', '2026-12-18T06:30:11.210Z'),
  ('comment_2', 'Heavyweight fabric feels super clean, boxy fit so stick to your usual size.', 'seed_camille', 'deal_2', '2026-12-18T07:30:11.210Z');

-- Compteur de commentaires des offres d'exemple
UPDATE "Deal" SET "commentsCount" = (SELECT COUNT(*) FROM "Comment" WHERE "Comment"."dealId" = "Deal"."id")
WHERE "id" IN ('deal_1', 'deal_2');

-- Score « Tendances » initial, affiné par POST /api/admin/recompute-hot-score
UPDATE "Deal" SET "hotScore" = CAST("temperature" AS REAL) WHERE "hotScore" = 0;
