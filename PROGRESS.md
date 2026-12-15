# PROGRESS — Drip Deals

## Fait
- **Étape 1 — Socle technique + fil de deals (seed FR/EN + visuels Nano Banana)**
  - Initialisation Next.js 16 (App Router, TypeScript strict), Tailwind CSS v4, base shadcn/ui (`components.json`, `Badge`), Zod, Vitest et ESLint.
  - Modélisation Prisma + SQLite (`User`, `Deal`, `Vote`, `Comment`, `Favorite`) dans `prisma/schema.prisma`.
  - Génération de 8 visuels studio mode/sneakers/accessoires sur fond beige avec Gemini (Nano Banana) dans `public/deals/` (sans logos copiés).
  - Script de seed idempotent (`prisma/seed.ts`) avec 8 offres réalistes FR/EN réparties sur les 5 catégories (dont 1 deal expiré).
  - Logique métier testée (`src/lib/deals.ts`, `src/lib/deals.test.ts`).
- **Étape 2 — Identité visuelle beige chaleureux, mode sombre chaud & ergonomie comparateur mobile-first**
  - Composants réutilisables : `Button`, `SiteHeader`, `SiteFooter`, `ThemeToggle`, `ExpirationBadge` et `CategoryPills`.
  - Bascule thème clair beige chaleureux (par défaut) / mode sombre chaud sans flash (`localStorage` + `@custom-variant dark`).
  - Grille mobile-first 2 colonnes dès le mobile, badge `Code`, alerte terracotta `< 24 h`, catégories repliables sur mobile.
- **Étape 3 — Authentification et comptes utilisateurs (Auth.js v5)**
  - Configuration Auth.js v5 (`next-auth@5.0.0-beta.32`, JWT + Credentials), hachage `scrypt` natif, validation Zod serveur, `POST /api/auth/register`, pages `/login` et `/register`, header connecté/déconnecté.
- **Étape 4 — Page détail d'un deal (`/deals/[id]`)**
  - Cartes du fil cliquables vers `/deals/[id]` (`src/components/deal-card.tsx`).
  - Page détail éditoriale 2 colonnes (`src/app/deals/[id]/page.tsx`) + page 404 dédiée (`not-found.tsx`) : grande photo 3:4, prix promo/barré/économie estimée, médaillon de température + ressenti sans chiffres, tailles disponibles, auteur et date de publication, gestion grisée + bandeau sur deals expirés.
  - Bouton **« Voir le deal »** sécurisé (`target="_blank" rel="noopener noreferrer"` + validation `http/https` via `getSafeExternalUrl`).
  - Copie du **code promo en un clic** avec confirmation visuelle (`src/components/copy-promo-code.tsx`).
  - Section **« Autres deals à comparer »** (4 offres actives, même catégorie prioritaire) pour naviguer vite entre annonces.

## Reste à faire
- **Étape 5** : Publication d'un deal (`/deals/new`) avec sélecteur de tailles par catégorie et upload d'image sécurisé.
- **Étape 6** : Votes Chaud (🔥) / Froid (❄️) avec 1 vote par utilisateur/deal et micro-animations.
- **Étape 7** : Commentaires communautaires sur la page détail.
- **Étape 8** : Tri (Hot / Nouveaux / Expire bientôt), filtres combinables (catégorie, marque, taille, prix, recherche) synchronisés dans l'URL.
- **Étape 9** : Favoris, page Profil (`/profile`) et finitions qualité/tests V1.

## Choix techniques
- **Validation stricte des liens externes (`getSafeExternalUrl`)** : n'autorise que `http:` et `https:`, empêchant toute injection `javascript:` ou schéma non sûr, systématiquement accompagnée de `rel="noopener noreferrer"`.
- **Requête dédiée `getDealDetail`** : factorise le `select` de carte et précharge 4 offres similaires actives pour maintenir une navigation fluide façon comparateur.
- **Auth.js v5 + `scryptSync`**, **Prisma 6**, prix en centimes (`Int`), indicateur circulaire éditorial sans chiffres (`TemperatureOrb`).

## Problèmes connus
- Les votes interactifs, commentaires, publication de deal et favoris arrivent aux étapes 5 à 9.
