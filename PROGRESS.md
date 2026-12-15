# PROGRESS — Drip Deals

## Fait
- **Étape 1 — Socle technique + fil de deals (seed FR/EN + visuels Nano Banana)**
  - Initialisation Next.js 16 (App Router, TypeScript strict), Tailwind CSS v4, base shadcn/ui (`Badge`), Zod, Vitest et ESLint.
  - Schéma Prisma + SQLite (`User`, `Deal`, `Vote`, `Comment`, `Favorite`), 8 visuels studio Gemini (Nano Banana) dans `public/deals/`, seed idempotent FR/EN, logique métier testée.
- **Étape 2 — Identité visuelle beige chaleureux, mode sombre chaud & ergonomie comparateur mobile-first**
  - Thème beige par défaut + mode sombre chaud sans flash, grille 2 colonnes dès le mobile, indicateur circulaire `TemperatureOrb`, catégories repliables sur mobile.
- **Étape 3 — Authentification et comptes utilisateurs (Auth.js v5)**
  - Auth.js v5 (`next-auth@5.0.0-beta.32`, JWT + Credentials), hachage `scrypt` natif, `POST /api/auth/register`, pages `/login` et `/register`, header connecté/déconnecté.
- **Étape 4 — Page détail d'un deal (`/deals/[id]`)**
  - Page détail 2 colonnes + 404, lien boutique sécurisé `rel="noopener noreferrer"`, copie du code promo en un clic, offres similaires à comparer.
- **Étape 5 — Publication d'un deal (`/deals/new`) + upload photo sécurisé**
  - Page protégée `/deals/new`, bouton « Publier », formulaire avec tailles dynamiques, aperçu photo, `POST /api/deals`, contrôle magic bytes (`src/lib/upload.ts`), diffusion `GET /api/uploads/[filename]` (`nosniff`), revue Codex appliquée.
- **Étape 6 — Votes Chaud / Froid et température circulaire**
  - Validation Zod & logique pure de transition de vote (`src/lib/vote-schemas.ts`, `src/lib/vote-schemas.test.ts`).
  - Endpoint protégé `POST /api/deals/[id]/vote` (`src/app/api/deals/[id]/vote/route.ts`) avec transaction Prisma + contrôle optimiste (`deleteMany`/`updateMany` conditionné sur la valeur précédente) empêchant toute dérive de score sous double-clic concurrent, blocage sur offres expirées.
  - Composant `VoteControls` (`src/components/vote-controls.tsx`) intégré sur `/deals/[id]` : boutons **Chaud / Froid** avec micro-animation, garde `useRef`, `aria-busy`, redirection `/login` si déconnecté, toujours **sans aucun chiffre affiché** (uniquement le médaillon circulaire `TemperatureOrb` + label friendly).
  - Revue hybride Codex appliquée (garde synchrone `useRef`, `count === 1` atomique sur update/delete, `aria-busy` et resync sur `409`).
- **Étape 7 — Commentaires communautaires**
  - Validation Zod (`src/lib/comment-schemas.ts`, `src/lib/comment-schemas.test.ts`).
  - Routes protégées `POST /api/deals/[id]/comments` et `DELETE /api/comments/[commentId]` (contrôle atomique d'appartenance empêchant toute suppression par un tiers).
  - Composant `CommentsSection` (`src/components/comments-section.tsx`) intégré sur `/deals/[id]` avec compteur, formulaire connecté, suppression de ses propres commentaires et exemples FR/EN dans le seed.
- **Étape 8 — Tri, filtres combinables et recherche**
  - Logique pure & testée (`src/lib/feed-filters.ts`, `src/lib/feed-filters.test.ts`) : tris **Hot** (pondéré fraîcheur), **Nouveaux** et **Expire bientôt** (deals expirés toujours grisés en fin de liste), filtres combinables catégorie / marque / taille / fourchette de prix / recherche texte insensible aux accents, tous synchronisés dans l'URL.
  - Composant `FeedToolbar` (`src/components/feed-toolbar.tsx`) : barre de recherche, sélecteur de tri, panneau de filtres pliable compact (desktop & mobile) et puces de filtres actifs supprimables en un clic.
  - Revue hybride Codex appliquée : gestion sûre des `searchParams` répétés (`string | string[]`) et bornes de prix partagées client/serveur.

## Reste à faire
- **Étape 9** : Favoris, page Profil (`/profile`) et finitions qualité/tests V1.

## Choix techniques
- **Diffusion des uploads via `GET /api/uploads/[filename]`** : fonctionne de façon fiable en `next dev` comme en `next start` (contrairement aux fichiers ajoutés à chaud dans `public/`), avec validation stricte par regex UUID + extension et en-tête `nosniff`.
- **Upload + création atomiques dans `POST /api/deals`** : évite les fichiers orphelins si la validation Zod ou l'insertion Prisma échoue.
- **Mode hybride T3 Code** : implémentation directe pour la cohérence design/concision + revue sécurité déléguée à Codex sur les étapes sensibles.

## Problèmes connus
- En production avec stockage distribué (ex. Vercel), le stockage disque local `uploads/` devra être remplacé par un stockage objet (S3/R2) — suffisant et propre pour la V1 locale SQLite.
- Les votes, commentaires, filtres avancés et favoris/profil arrivent aux étapes 6 à 9.
