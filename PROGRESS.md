# PROGRESS — Drip Deals

## Fait
- **Étape 1 — Socle technique + fil de deals (seed FR/EN + visuels Nano Banana)**
  - Initialisation Next.js 16 (App Router, TypeScript strict), Tailwind CSS v4, base shadcn/ui (`components.json`, `Badge`), Zod, Vitest et ESLint.
  - Modélisation Prisma + SQLite (`User`, `Deal`, `Vote`, `Comment`, `Favorite`) dans `prisma/schema.prisma`.
  - Génération de 8 visuels studio mode/sneakers/accessoires sur fond beige avec Gemini (Nano Banana) dans `public/deals/` (sans logos copiés).
  - Script de seed idempotent (`prisma/seed.ts`) avec 8 offres réalistes FR/EN réparties sur les 5 catégories (dont 1 deal expiré).
  - Logique métier testée (`src/lib/deals.ts`, `src/lib/deals.test.ts`) : calcul `%` auto, prix €, indicateur circulaire `TemperatureOrb`, temps restant et tri actifs d'abord.
- **Étape 2 — Identité visuelle beige chaleureux, mode sombre chaud & ergonomie comparateur mobile-first**
  - Composants réutilisables : `Button` (`src/components/ui/button.tsx`), `SiteHeader`, `SiteFooter`, `ThemeToggle`, `ExpirationBadge` et `CategoryPills`.
  - Bascule thème clair beige chaleureux (par défaut) / mode sombre chaud (charbon/taupe) sans flash au chargement (`localStorage` + `@custom-variant dark`).
  - Grille mobile-first façon Pinterest + comparateur rapide : **2 colonnes dès le mobile**, 3 sur tablette, 4 sur desktop, mise en avant des prix, badge discret `Code` lorsqu'un code promo existe, alerte terracotta quand une offre expire dans moins de 24 h.
  - Navigation rapide par catégories via URL (`/?category=...`) validée côté serveur par Zod (`parseCategoryFilter`), repliée en bouton compact dépliable sur mobile (`< 640px`) et affichée en barre directe sur tablette/desktop.

## Reste à faire
- **Étape 3** : Authentification et comptes utilisateurs (Auth.js + inscription/connexion + protection des routes).
- **Étape 4** : Page détail d'un deal (`/deals/[id]`), bouton externe sécurisé, copie du code promo en un clic.
- **Étape 5** : Publication d'un deal (`/deals/new`) avec sélecteur de tailles par catégorie et upload d'image sécurisé.
- **Étape 6** : Votes Chaud (🔥) / Froid (❄️) avec 1 vote par utilisateur/deal et micro-animations.
- **Étape 7** : Commentaires communautaires sur la page détail.
- **Étape 8** : Tri (Hot / Nouveaux / Expire bientôt), filtres combinables (catégorie, marque, taille, prix, recherche) synchronisés dans l'URL.
- **Étape 9** : Favoris, page Profil (`/profile`) et finitions qualité/tests V1.

## Choix techniques
- **Prisma 6 (`6.19.3`)** : version stable simple et sans boilerplate pour SQLite.
- **Prix stockés en centimes (`Int`)** : évite les erreurs d'arrondi flottant.
- **Température friendly en rond (`TemperatureOrb`)** : score entier en base pour le tri *Hot*, rendu par médaillon verre dépoli ivoire avec fin filet circulaire progressif (1,5 px) et icône vectorielle fine (`Flame` / `Sparkles` / `Snowflake`) en tons éditoriaux désaturés (`#B85636` / `#5A7B8F`), sans chiffres.
- **Mode sombre piloté par classe (`.dark`)** : `@custom-variant dark (&:where(.dark, .dark *));` dans Tailwind v4 + script d'init léger dans `<head>`, garantissant zéro flash et zéro mismatch d'hydratation.
- **Mobile 2 colonnes** : offre à la fois l'effet visuel Pinterest et la vitesse de comparaison des prix sur petit écran.

## Problèmes connus
- Les liens vers les pages détail, la connexion et la publication de deals seront branchés aux étapes 3 à 5.
- Le compte seed utilise un hash factice et ne sert qu'à peupler les offres de démonstration.
