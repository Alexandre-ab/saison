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
  - Grille mobile-first 2 colonnes dès le mobile, badge `Code` et alerte terracotta `< 24 h`.
  - Navigation catégories via URL (`/?category=...`) validée Zod, repliée en bouton compact dépliable sur mobile.
- **Étape 3 — Authentification et comptes utilisateurs (Auth.js v5)**
  - Installation et configuration Auth.js v5 (`next-auth@5.0.0-beta.32`) dans `src/auth.ts` et `src/app/api/auth/[...nextauth]/route.ts` (session JWT, provider Credentials).
  - Hachage sécurisé natif `scrypt` + sel aléatoire + comparaison temps constant (`src/lib/password.ts`).
  - Validation Zod serveur (`src/lib/auth-schemas.ts`) et endpoint d'inscription `POST /api/auth/register` (`409` sur email déjà pris, ne renvoie jamais le hash).
  - Helpers de protection (`getCurrentUser`, `requireUserForPage`) dans `src/lib/auth-helpers.ts`, prêts pour les routes protégées.
  - Pages `/login` et `/register` + composant réutilisable `Input` et `AuthForm`, état connecté/déconnecté dans `SiteHeader` (avec déconnexion via Server Action).
  - Comptes de démo seedés avec mot de passe haché (`camille@dripdeals.local` / `dripdeals123`) et tests unitaires ajoutés (`src/lib/auth.test.ts`).

## Reste à faire
- **Étape 4** : Page détail d'un deal (`/deals/[id]`), bouton externe sécurisé, copie du code promo en un clic.
- **Étape 5** : Publication d'un deal (`/deals/new`) avec sélecteur de tailles par catégorie et upload d'image sécurisé.
- **Étape 6** : Votes Chaud (🔥) / Froid (❄️) avec 1 vote par utilisateur/deal et micro-animations.
- **Étape 7** : Commentaires communautaires sur la page détail.
- **Étape 8** : Tri (Hot / Nouveaux / Expire bientôt), filtres combinables (catégorie, marque, taille, prix, recherche) synchronisés dans l'URL.
- **Étape 9** : Favoris, page Profil (`/profile`) et finitions qualité/tests V1.

## Choix techniques
- **Auth.js v5 (`next-auth@5.0.0-beta.32`)** : compatible nativement Next.js 16 + React 19, API App Router épurée (`auth()`, `signIn()`, `signOut()`).
- **Hachage `node:crypto` `scryptSync`** : standard cryptographique solide, zéro dépendance native supplémentaire.
- **Protection contre les open redirects** : `getSafeCallbackUrl()` n'accepte que des chemins internes relatifs.
- **Prisma 6 (`6.19.3`)**, prix en centimes (`Int`), température circulaire éditoriale sans chiffres (`TemperatureOrb`).

## Problèmes connus
- La page `/profile` et les actions réservées aux membres (publier, voter, commenter, favoris) seront ajoutées aux étapes 5 à 9.
