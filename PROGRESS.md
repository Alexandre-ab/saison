# PROGRESS — Drip Deals

## Fait
- **Étape 1 — Socle technique + fil de deals (seed FR/EN + visuels Nano Banana)**
  - Initialisation Next.js 16 (App Router, TypeScript strict), Tailwind CSS v4, configuration shadcn/ui (`components.json`, `Badge`), Zod, Vitest et ESLint.
  - Modélisation Prisma + SQLite (`User`, `Deal`, `Vote`, `Comment`, `Favorite`) dans `prisma/schema.prisma`.
  - Génération de 8 visuels studio mode/sneakers/accessoires sur fond beige avec Gemini (Nano Banana) dans `public/deals/` (sans logos copiés).
  - Script de seed idempotent (`prisma/seed.ts`) avec 8 offres réalistes FR/EN réparties sur les 5 catégories (dont 1 deal expiré et les 5 paliers de température).
  - Logique métier testée (`src/lib/deals.ts`, `src/lib/deals.test.ts`) : calcul automatique du `%` de réduction, formatage prix €, traduction du score en indicateur circulaire emoji sans chiffres (`TemperatureOrb` : anneau de progression + `❄️` / `✨` / `🔥`), temps restant et tri actifs d'abord.
  - Page d'accueil (`src/app/page.tsx`) et carte deal (`src/components/deal-card.tsx`) : thème beige chaleureux, style Pinterest pensé pour comparer vite les prix.

## Reste à faire
- **Étape 2** : Identité visuelle beige chaleureux + bascule mode sombre chaud, header complet et ergonomie comparateur mobile-first.
- **Étape 3** : Authentification et comptes utilisateurs (Auth.js + inscription/connexion + protection des routes).
- **Étape 4** : Page détail d'un deal (`/deals/[id]`), bouton externe sécurisé, copie du code promo en un clic.
- **Étape 5** : Publication d'un deal (`/deals/new`) avec sélecteur de tailles par catégorie et upload d'image sécurisé.
- **Étape 6** : Votes Chaud (🔥) / Froid (❄️) avec 1 vote par utilisateur/deal et micro-animations.
- **Étape 7** : Commentaires communautaires sur la page détail.
- **Étape 8** : Tri (Hot / Nouveaux / Expire bientôt), filtres combinables (catégorie, marque, taille, prix, recherche) synchronisés dans l'URL.
- **Étape 9** : Favoris, page Profil (`/profile`) et finitions qualité/tests V1.

## Choix techniques
- **Prisma 6 (`6.19.3`)** : version stable choisie plutôt que `8.0.0-rc`, simple et sans boilerplate pour SQLite.
- **Prix stockés en centimes (`Int`)** : évite les erreurs d'arrondi flottant sur les calculs de réduction et l'affichage `€`.
- **Température friendly en rond (`TemperatureOrb`)** : score entier conservé en base pour le tri *Hot*, mais rendu côté UI par un médaillon rond verre dépoli ivoire avec fin filet circulaire progressif (1,5 px) et icône vectorielle fine (`Flame` / `Sparkles` / `Snowflake`) en tons éditoriaux désaturés (terracotta argile `#B85636`, gris glacier `#5A7B8F`), sans emojis système criards ni chiffres.
- **Séparation `src/lib/deals.ts` et `src/lib/deals-queries.ts`** : garde les composants serveur purs et facilite la réutilisation future pour les filtres et une éventuelle app mobile.

## Problèmes connus
- Les liens vers les pages détail et les boutons d'action (publier, voter, filtrer, thème sombre) seront branchés aux étapes 2 à 8.
- Le compte seed utilise un hash factice (`seed-placeholder-not-for-login`) et ne permet pas la connexion (l'authentification arrive à l'étape 3).
