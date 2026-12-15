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
  - Page protégée `/deals/new` (`requireUserForPage`) et bouton **« Publier »** dans `SiteHeader`.
  - Formulaire `NewDealForm` (`src/components/new-deal-form.tsx`) : aperçu photo local, sélecteur de tailles adapté à la catégorie (`36–47` Sneakers, `XS–XXL` vêtements, `Taille unique` Accessoires), calcul `-XX%` en direct, langue FR/EN, code promo et expiration optionnels.
  - Endpoint protégé `POST /api/deals` (`src/app/api/deals/route.ts`) avec validation Zod complète (`src/lib/deal-schemas.ts`) et rejet précoce `413` sur requête trop volumineuse.
  - Upload sécurisé (`src/lib/upload.ts`) : contrôle des **magic bytes** (JPEG / PNG / WebP uniquement, SVG rejeté), limite 5 Mo, nommage UUID aléatoire dans `uploads/` (ignoré par git), nettoyage automatique si erreur DB, diffusion via `GET /api/uploads/[filename]` avec `X-Content-Type-Options: nosniff`.
  - Revue sécurité & cas limites effectuée en mode hybride (Codex) : durcissement du minimum `0,01 €` et vérification précoce `Content-Length` avant `request.formData()`.

## Reste à faire
- **Étape 6** : Votes Chaud (🔥) / Froid (❄️) avec 1 vote par utilisateur/deal et micro-animations.
- **Étape 7** : Commentaires communautaires sur la page détail.
- **Étape 8** : Tri (Hot / Nouveaux / Expire bientôt), filtres combinables (catégorie, marque, taille, prix, recherche) synchronisés dans l'URL.
- **Étape 9** : Favoris, page Profil (`/profile`) et finitions qualité/tests V1.

## Choix techniques
- **Diffusion des uploads via `GET /api/uploads/[filename]`** : fonctionne de façon fiable en `next dev` comme en `next start` (contrairement aux fichiers ajoutés à chaud dans `public/`), avec validation stricte par regex UUID + extension et en-tête `nosniff`.
- **Upload + création atomiques dans `POST /api/deals`** : évite les fichiers orphelins si la validation Zod ou l'insertion Prisma échoue.
- **Mode hybride T3 Code** : implémentation directe pour la cohérence design/concision + revue sécurité déléguée à Codex sur les étapes sensibles.

## Problèmes connus
- En production avec stockage distribué (ex. Vercel), le stockage disque local `uploads/` devra être remplacé par un stockage objet (S3/R2) — suffisant et propre pour la V1 locale SQLite.
- Les votes, commentaires, filtres avancés et favoris/profil arrivent aux étapes 6 à 9.
