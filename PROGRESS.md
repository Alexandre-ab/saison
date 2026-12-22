# PROGRESS — Saison

## Fait — V1 complète (9 / 9 étapes)
- **Identité** : Projet renommé **Saison** (monogramme `S`, métadonnées, header/footer, seed `camille@saison.local` / `saison123`, code `SAISON20`).
- **Passe `design-ui` (audit Claude Opus 5.5 appliqué)** :
  - Création de `DESIGN.md` (direction éditoriale, palette AA, signature `TemperatureOrb`, règles mobile/motion).
  - **Mobile-first** : champs/selects/textarea en `16px` sur mobile (`text-base sm:text-sm`, zéro zoom iOS), cibles tactiles ≥ 44 px, header compact sans débordement à 320 px, barre CTA « Voir le deal » collante en bas sur mobile (`env(safe-area-inset-bottom)`) sur `/deals/[id]`.
  - **États de chargement** : skeletons `loading.tsx` zéro-CLS sur `/`, `/deals/[id]` et `/profile` + retours `aria-live="polite"` (favori, copie, suppression).
  - **Accessibilité & WCAG AA** : `color-scheme: light/dark`, contrastes renforcés (`--hot: #A94B2D`, `--cold: #4D6C80`, `--input-border`), `<label>` commentaire, `<fieldset><legend>` + `aria-pressed` dans `NewDealForm`, `focus-within` upload photo, focus visibles nets, lien unique par carte (`after:inset-0`), `headingLevel="h3"` sur offres similaires, `role="img"` sur `TemperatureOrb`, `aria-current="page"` sur onglets, texte contrasté conservé sur cartes expirées, UI 100 % FR (« Tendances », « Anglais »).
  - **Motion propre** : `@media (prefers-reduced-motion: reduce)`, pilule de tri 100 % GPU (`clip-path`), panneaux animés uniquement sur `transform`/`opacity` (`animate-panel-in`) avec fermeture `Escape` + retour de focus.
- **Étape 1 — Socle technique + fil de deals (seed FR/EN + visuels Nano Banana)**
  - Next.js 16 (App Router, TypeScript strict), Tailwind CSS v4, composants shadcn/ui (`Badge`, `Button`, `Input`), Prisma 6 + SQLite, Zod, Vitest, ESLint.
  - Schéma complet (`User`, `Deal`, `Vote`, `Comment`, `Favorite`), 8 visuels studio Gemini (Nano Banana) dans `public/deals/`, seed idempotent FR/EN.
- **Étape 2 — Identité visuelle beige chaleureux, mode sombre chaud & ergonomie comparateur mobile-first**
  - Thème beige éditorial par défaut + mode sombre chaud sans flash (`ThemeToggle`, `@custom-variant dark`), grille 2 colonnes dès le mobile, médaillon circulaire éditorial `TemperatureOrb` sans chiffres, catégories repliables sur mobile.
- **Étape 3 — Authentification et comptes utilisateurs (Auth.js v5)**
  - Auth.js v5 (`JWT` + `Credentials`), hachage `scryptSync` natif + sel unique, `POST /api/auth/register`, pages `/login` et `/register`, helpers de protection (`getCurrentUser`, `requireUserForPage`).
- **Étape 4 — Page détail d'un deal (`/deals/[id]`)**
  - Fiche 2 colonnes + 404 dédiée, lien boutique sécurisé `rel="noopener noreferrer"` (`http/https` uniquement), copie du code promo en un clic (`CopyPromoCode`), offres similaires à comparer.
- **Étape 5 — Publication d'un deal (`/deals/new`) + upload photo sécurisé**
  - Formulaire protégé avec tailles dynamiques par catégorie, aperçu photo, calcul `-XX%` en direct, `POST /api/deals` avec validation Zod + rejet précoce `413`, contrôle magic bytes (`JPEG`/`PNG`/`WebP`, 5 Mo max), diffusion via `GET /api/uploads/[filename]` (`nosniff`). Revue Codex appliquée.
- **Étape 6 — Votes Chaud / Froid et température circulaire**
  - `POST /api/deals/[id]/vote` atomique avec contrôle optimiste anti-dérive, 1 vote par utilisateur/deal (modifiable ou annulable), bloqué sur offres expirées, composant `VoteControls` sans aucun chiffre affiché. Revue Codex appliquée.
- **Étape 7 — Commentaires communautaires**
  - `POST /api/deals/[id]/comments` et `DELETE /api/comments/[commentId]` (contrôle atomique d'appartenance), composant `CommentsSection` sur `/deals/[id]`, commentaires d'exemple FR/EN dans le seed.
- **Étape 8 — Tri, filtres combinables et recherche**
  - Tris **Hot** (pondéré fraîcheur), **Nouveaux**, **Expire bientôt** (deals expirés toujours grisés en fin de liste) ; filtres combinables catégorie, marque, taille, fourchette de prix et recherche texte insensible aux accents synchronisés dans l'URL (`FeedToolbar`). Revue Codex appliquée.
- **Étape 9 — Favoris, page Profil (`/profile`) et finitions V1**
  - Toggle favoris protégé `POST /api/deals/[id]/favorite`, bouton signet `FavoriteButton` sur les cartes (sans imbrication `<a><button>`) et sur les fiches.
  - Suppression de ses propres deals `DELETE /api/deals/[id]` avec nettoyage du fichier image uploadé (`DeleteDealButton` à double confirmation).
  - Page protégée `/profile` accessible depuis le header (onglets **Mes deals publiés** et **Mes favoris**), pages globales `not-found.tsx` et `error.tsx`.
  - Audit final sécurité V1 par Codex : correction d'une faille de redirection ouverte (`/\evil.example`) dans `getSafeCallbackUrl`.

- **Préparation déploiement Cloudflare (Workers + D1 + R2)** :
  - Mise à jour Next.js `16.5.3`, ajout `@opennextjs/cloudflare@1.21.1`, `@prisma/adapter-d1@6.19.3` et `wrangler@4.176.0`.
  - Configuration `open-next.config.ts`, `wrangler.jsonc` (`nodejs_compat`, bindings `DB` D1 et `UPLOADS_BUCKET` R2), helper `src/lib/cloudflare.ts` et `trustHost: true` sur Auth.js.
  - Adaptation Prisma D1 (`getPrisma()` dans `src/lib/prisma.ts` : D1 sur Cloudflare, `dev.db` SQLite conservé en dev local) + votes compatibles D1 (sans transaction interactive) + migration SQL `migrations/0001_init.sql` et seed SQL `prisma/d1-seed.sql`.
  - Adaptation stockage images (`src/lib/upload.ts`, `src/app/api/uploads/[filename]/route.ts`) : Cloudflare R2 en prod avec repli automatique sur `uploads/` en dev local.
  - Vérifié en local dans le vrai runtime Cloudflare `workerd` (`opennextjs-cloudflare build` → `2,13 MiB` gzippé, compatible Free tier < 3 MiB, `GET /` → `200 OK` en 12 ms sur D1 local).

- **Déploiement Cloudflare en ligne** :
  - Worker déployé sur Cloudflare Workers (bundle `2,13 MiB` gzippé, plan gratuit).
  - Base **Cloudflare D1 (`saison-db`, WEUR)** migrée (`0001_init.sql`) et peuplée (`prisma/d1-seed.sql`).
  - Secrets `AUTH_SECRET` et `AUTH_URL` configurés sur Cloudflare Workers.
  - Stockage photos **Cloudflare R2** prêt côté code (à activer dans le dashboard Cloudflare si besoin d'uploads photos en ligne).

- **Étape M1 — Moteur d'affiliation `/go/[id]` + suivi des clics** :
  - Modèles Prisma `MerchantProgram` et `OutboundClick` (sans IP/PII) + migration SQL D1 `migrations/0002_affiliate.sql` appliquée en local et sur Cloudflare D1.
  - Logique pure testée (`src/lib/affiliate.ts`, `src/lib/affiliate.test.ts`) : nettoyage des tags tiers, correspondance domaine/sous-domaine stricte, réécriture serveur Awin / Skimlinks / UTM / template custom, détection simple des bots.
  - Route `GET /go/[id]` (`302`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`), lecture des bindings Cloudflare + fallback `process.env` (revue Codex appliquée).
  - CTA « Voir le deal » (desktop + barre mobile collante) reliés à `/go/[id]` avec `rel="sponsored noopener noreferrer"` et mention transparente affiliation.
- **Étape M2 — Pages Transparence & Conformité + animation Sauvegarder** :
  - Pages éditoriales `/transparence` (rémunération affiliation & indépendance du classement), `/mentions-legales`, `/confidentialite` et `/cgu` (`src/components/legal-page.tsx`), reliées dans `SiteFooter` et sous le CTA « Voir le deal ».
  - Micro-animation GPU (`bookmark-pop` + halo fin `bookmark-ring`, 320 ms, respect `prefers-reduced-motion`) sur `FavoriteButton` lors du cochage « Sauvegarder ».
- **Étape M3 — Espace `/admin`** :
  - Accès réservé aux e-mails listés dans `ADMIN_EMAILS` (binding Cloudflare, fallback `process.env`) via `src/lib/admin.ts` (`getAdminUser`, `requireAdminForPage`) ; schémas Zod dans `src/lib/admin-schemas.ts`, tests dans `src/lib/admin.test.ts`.
  - API `GET/POST /api/admin/merchants` et `PATCH/DELETE /api/admin/merchants/[id]` (`401`/`403`/`404`/`409`).
  - Tableau de bord : clics sortants 7 j / 30 j / total, top 10 bons plans, top 10 boutiques cliquées (badge « À signer » si aucun programme actif), gestion des programmes (ajout, Actif/Inactif, suppression). Lien discret « Admin » dans l'en-tête pour les admins.
- **Étape M4 — Ingestion légale de flux officiels + file de validation humaine** :
  - `Deal.status` (`published` / `pending` / `rejected`), `Deal.source` (`community` / `feed`), `Deal.externalId` unique + index `status` ; migration `migrations/0003_ingestion.sql` appliquée sur D1 **local** uniquement.
  - Visibilité stricte : accueil, offres similaires et `/go/[id]` limités à `published` ; fiche `pending`/`rejected` visible seulement par un admin (bandeau d'état, CTA direct marchand sans comptage) ; votes, favoris et commentaires refusés hors `published`.
  - Logique pure `src/lib/ingest.ts` (Zod `ingestItemSchema` / `ingestBatchSchema` ≤ 100, remise minimale 25 %, `verifyIngestBearerToken` en `timingSafeEqual`, `normalizeFeedRow` Awin/générique) + parseur CSV sans dépendance `src/lib/feed-csv.ts` ; tests `ingest.test.ts` et `feed-csv.test.ts`.
  - `POST /api/admin/ingest` (Bearer `INGEST_SECRET` ou session admin) : filtre < 25 %, déduplication `externalId` + URL marchande nettoyée (`stripThirdPartyTracking`), création en `pending` / `feed` attribuée à l'admin (ou 1er compte `ADMIN_EMAILS`, ou 1er compte) → `{ created, skippedDuplicate, skippedLowDiscount }`.
  - `PATCH /api/admin/deals/[id]/status` (`published` / `rejected`, `401`/`403`/`400`/`404`).
  - `/admin` : KPI « Offres en attente » / « Offres de flux publiées » + `AdminModerationQueue` (miniature, prix barré, `-XX%`, lien de vérification, boutons **Publier** / **Rejeter** 44 px, retour `aria-live`).
  - CLI `npm run feed:ingest -- <fichier.csv|.json|https://…>` (`scripts/ingest-feed.ts`, lots de 50, `SAISON_URL` + `INGEST_SECRET`) et exemple `scripts/sample-feed.json` (3 offres dont 1 à -13 % filtrée). Vérifié de bout en bout sur D1 local : 2 créées / 1 filtrée, puis 2 doublons au second import.

- **Étape M5 — Alimentation continue (sources de flux, import direct, `.csv.gz`, GitHub Action 6 h)** :
  - Modèle `FeedSource` (`name`, `url` unique, `network` `awin`/`impact`/`effiliation`/`custom`, `minDiscount` 10–90, `active`, `lastSyncedAt`, `lastSummary`) + migration `migrations/0004_feed_sources.sql` appliquée sur D1 **local** uniquement.
  - Schémas Zod `src/lib/feed-source-schemas.ts` (+ tests) : `isSafeFeedUrl` (https:// seul, sans identifiants, bloque localhost / `.local` / `.internal` / IP privées, IPv4 encodées et IPv6 littérales), `feedSourceSchema`, `feedSourcePatchSchema` (admin : `active` / `minDiscount`), `feedSourceSyncSchema` (script : `lastSyncedAt` / `lastSummary`, clés strictes).
  - API `GET/POST /api/admin/feeds` (GET admin **ou** Bearer `INGEST_SECRET`, POST admin, `409` URL déjà enregistrée) et `PATCH/DELETE /api/admin/feeds/[id]` (PATCH admin, ou Bearer limité au compte rendu de synchro ; DELETE admin). `POST /api/admin/ingest` accepte `minDiscount` (10–90, défaut 25).
  - `verifyIngestBearerToken` déplacé dans `src/lib/ingest-auth.ts` (serveur, `node:crypto`) pour que `ingest.ts` reste importable côté navigateur ; helpers `prepareFeedItems` (normalisation + pré-validation) et `parseFeedRecords` (CSV / JSON) partagés entre l'UI et le CLI.
  - `/admin` : `AdminFeedImport` (glisser-déposer `.csv` / `.json` ≤ 5 Mo, analyse locale, « X prêtes · Y ignorées », envoi par lots de 50, résultat « X ajoutées en attente · Y doublons · Z < 25 % ») et `AdminFeedsPanel` (ajout de source, dernière synchro, Active/Inactive, suppression confirmée). La file de validation se resynchronise après `router.refresh()`.
  - CLI `scripts/ingest-feed.ts` : décompression gzip automatique (octets magiques `1f 8b`, `gunzipSync` borné à 512 Mo) pour les flux Awin `.csv.gz`, mode `--all` (liste les sources, importe chaque source active avec son `minDiscount`, puis `PATCH` `lastSyncedAt` + `lastSummary`, y compris en cas d'échec ; code de sortie ≠ 0 si une source échoue).
  - `.github/workflows/ingest-feeds.yml` : cron `0 */6 * * *` + `workflow_dispatch`, Node 24, `npm ci`, `npm run feed:ingest -- --all` ; se termine proprement (notice) si `SAISON_URL` / `INGEST_SECRET` ne sont pas configurés.
  - Vérifié sur D1 local : `GET` sans auth `401`, Bearer `200` ; POST/DELETE en Bearer `401` ; PATCH Bearer avec `active` `400` ; import `.json.gz` 2 ajoutées / 1 filtrée ; `--all` sur une source injoignable → compte rendu « Échec : fetch failed » enregistré.
- **Refonte du fil LNKD × Dealabs — Étape A** : pilules de marques directes avec « Autres », votes Chaud/Froid directement dans le fil, copie rapide du code promo, lien marchand direct `/go/[id]` (sources de clic `feed-grid` / `feed-list`, reconnues par `parseClickSource`), section « Tops du moment », bascule Vue Grille / Vue Liste Comparateur et pagination synchronisée dans l'URL. Cibles tactiles 44×44 px sur mobile pour le tri et la bascule d'affichage.
- **ROADMAP V2 — Étape 1 : pagination et tri en SQL** :
  - `Deal.hotScore` (index, migration `migrations/0005_hot_score.sql`, appliquée en **local** uniquement) : score « Tendances » pondéré par la fraîcheur, recalculé à chaque vote et par `POST /api/admin/recompute-hot-score` (Bearer `INGEST_SECRET` ou admin, lectures par 200, un seul `UPDATE … CASE` paramétré par lot de 33 offres), appelé toutes les 6 h par la GitHub Action.
  - `src/lib/feed-sql.ts` : filtres, tri et pagination par curseur en SQL (24 offres par page), par phases successives (offres actives, sans date, puis expirées). Favoris et votes chargés uniquement pour les offres affichées.
  - Liste des marques dédoublonnée en SQL (`groupBy` Prisma : `GROUP BY … LIMIT 200`).
  - `GET /api/deals` (mêmes filtres que l'accueil + `cursor`) et `FeedDealsList` : bouton « Voir plus », « X sur Y offres affichées », erreur avec « Réessayer ». Remplace `FeedPagination` ; `?page=` est désormais ignoré.
  - Vérifié sur SQLite et D1 local avec 130 offres : mêmes offres et même ordre que l'ancien tri en mémoire (hors ex æquo), sans doublon ni oubli, aucune erreur d'hydratation.
  - Tests automatisés : `computeHotScore`, curseur et filtres SQL, et parité d'ordre `queryFeedDealsPage` / `sortFeedDeals` sur 50 offres pour les 3 tris (`src/lib/feed-sql.test.ts`, base SQLite temporaire créée depuis `migrations/`).
- **ROADMAP V2 — Étape 2 : script de vérification prod** :
  - `npm run check:prod -- [dealId] [--url=https://…]` (`scripts/check-prod.ts`, `SAISON_URL` + `INGEST_SECRET`, `.env` chargé sans écraser l'environnement) : contrôle `GET /`, `GET /api/admin/feeds` (Bearer) et `GET /go/<id>` (302, `no-referrer`, `no-store`), 10 s max par requête, sortie `0` / `1`.
  - Lecture seule : User-Agent « bot », donc aucun clic sortant compté. Le secret n'est jamais affiché.
  - Logique pure et tests : `src/lib/check-prod.ts`, `src/lib/check-prod.test.ts`.
  - Vérifié en local (D1 locale) : tout OK, secret absent ou faux, offre introuvable, serveur injoignable, délai dépassé, migration `0005` manquante. **Pas encore lancé sur la prod.**
- **ROADMAP V2 — Étape 3 : anti-abus** :
  - **Limitation de fréquence** (`src/lib/rate-limit.ts`) : bindings Cloudflare `RL_AUTH` (10/min) et `RL_WRITE` (30/min), repli en mémoire sinon. Réponse `429` sur connexion, inscription, publication, commentaires, votes et signalements. Connexion limitée par IP (route Auth.js) et par e-mail (`authorize`). Aucune IP en base.
  - **Turnstile** (`src/lib/turnstile.ts`, `TurnstileWidget`) sur `/register` et `/deals/new`, sans dépendance npm. Ignoré sans `TURNSTILE_SECRET_KEY` ; avec la clé, toute erreur refuse la requête (5 s max).
  - **Nouveaux membres** (`src/lib/moderation.ts`) : moins de 3 offres publiées → offre en attente dans `/admin`, avec message de confirmation. Les admins publient directement.
  - **Signalements** : modèle `Report` (migration `migrations/0006_reports.sql`, appliquée en **local** uniquement), `POST /api/deals/[id]/report`, bouton « Signaler cette offre » (4 motifs), masquage automatique à 5 signalements, section « Signalements récents » dans `/admin`.
  - **Inscription neutre** : même réponse que l'e-mail soit libre ou déjà pris, et plus de connexion automatique après l'inscription.
  - Vérifié sur une copie locale (D1, R2 et bindings simulés) : tous les `429`, le parcours en attente → publication → 4ᵉ offre directe, le masquage au 5ᵉ signalement, et Turnstile avec les clés de test Cloudflare.

## Reste à faire (post-V1 / évolutions possibles)
- Définir `ADMIN_EMAILS` en secret/variable sur Cloudflare Workers pour accéder à `/admin` en prod.
- Appliquer `migrations/0003_ingestion.sql` sur D1 distant (`wrangler d1 migrations apply saison-db --remote`) et définir le secret `INGEST_SECRET` (≥ 16 caractères) sur Cloudflare Workers.
- Appliquer `migrations/0004_feed_sources.sql` sur D1 distant puis définir les secrets GitHub `SAISON_URL` et `INGEST_SECRET` pour activer la synchro toutes les 6 h.
- Appliquer `migrations/0005_hot_score.sql` sur D1 distant **avant** de déployer l'étape 1 (sinon l'accueil échoue), puis lancer une fois `POST /api/admin/recompute-hot-score`.
- Appliquer `migrations/0006_reports.sql` sur D1 distant **avant** de déployer l'étape 3 (sinon `/admin`, la modération et les signalements échouent).
- Créer un widget Turnstile, puis définir **les deux clés ensemble** : `NEXT_PUBLIC_TURNSTILE_SITE_KEY` au moment du build et le secret `TURNSTILE_SECRET_KEY` sur le Worker. Avec le secret seul, toute inscription et toute publication seraient refusées.
- Mettre à jour `/confidentialite` avant d'activer Turnstile : script tiers Cloudflare, IP transmise pour la vérification, signalements enregistrés.
- Après ces migrations, secrets et déploiement : lancer `SAISON_URL=https://saison.saison-fr.workers.dev INGEST_SECRET=… npm run check:prod` **sans `dealId`** (le secret local du `.env` est utilisé si `INGEST_SECRET` n'est pas fourni).
- **CPU de `scryptSync` à vérifier en prod** : le plan gratuit Workers limite chaque requête à 10 ms de CPU et un hachage en consomme environ 17 ms sur le Mac de dev. Lancer `npx wrangler tail saison`, faire une inscription puis une connexion, et chercher `exceededCpu` (erreur 1102) ; comparer avec le temps CPU affiché dans les métriques du Worker. En cas de dépassement : plan payant ou autre méthode de hachage.
- *(Optionnel)* Activer **R2 Object Storage** dans Cloudflare Dashboard + créer le bucket `saison-uploads` pour l'upload de nouvelles photos en prod.
- **Étape B (fil)** : comparateur côte à côte, regroupement multi-marchands d'un même produit, signalement « expiré ».
- **Étape C (fil)** : publication express d'un deal + branchement du 1er flux affilié (Awin / Effiliation).

## Choix techniques
- **Mode Hybride T3 Code** : implémentation directe pour garder un design beige cohérent et un code concis, couplée à 4 revues sécurité/cas limites déléguées à Codex (`gpt-6-luna`) sur les étapes sensibles (5, 6, 8 et audit final 9).
- **Température friendly sans chiffres (`TemperatureOrb`)** : score entier en base pour le tri *Hot*, rendu éditorial circulaire avec filet fin progressif et icônes vectorielles (`Flame` / `Sparkles` / `Snowflake`).
- **Sécurité serveur** : Zod sur toutes les entrées, `scryptSync` pour les mots de passe, magic bytes + `nosniff` pour les uploads, contrôle d'appartenance atomique sur les suppressions, validation stricte d'origine sur `callbackUrl` et `http/https` + `rel="noopener noreferrer"` sur les liens marchands.
- **Curseur `phase:id`** plutôt que des numéros de page : chaque phase trie sur des colonnes sans `NULL`, et l'`id` départage les ex æquo.
- **Recalcul de `hotScore` par lots de 33** : `CASE` + `IN` utilisent 3 paramètres par offre et D1 refuse plus de 100 paramètres par requête (un lot de 40 échoue sur D1, mais passe sur SQLite local).
- **1re page rendue par le serveur**, suite chargée côté client : l'ordre affiché ne bouge pas après un vote une fois « Voir plus » utilisé ; changer de filtre, de tri ou de vue repart de la 1re page.

- **Une décision admin efface les signalements** de l'offre (`PATCH /api/admin/deals/[id]/status`) : sinon une offre republiée serait masquée à nouveau dès le signalement suivant. « Clore » republie simplement une offre déjà en ligne.

## Problèmes connus
- Sans vérification d'e-mail, on peut encore deviner qu'un compte existe : s'inscrire avec l'adresse, puis essayer de se connecter avec le mot de passe choisi.
- Les compteurs Cloudflare sont tenus par emplacement réseau, pas au niveau mondial. La limite par e-mail permet aussi à un tiers de bloquer brièvement la connexion d'un membre.
- 5 comptes suffisent à masquer une offre jusqu'à la décision d'un admin. Après clôture, ces mêmes comptes peuvent la signaler à nouveau.
- L'auteur ne voit pas ses offres en attente dans `/profile` (seules les offres publiées y figurent).
- `check:prod` avec un `dealId` peut afficher « Tout est OK » alors que le fil est cassé : `GET /` répond `200` même si sa requête SQL échoue (`loading.tsx` envoie le statut avant l'erreur). Sans `dealId`, `GET /api/deals` répond `500` et le script affiche `KO`.
- Recherche : `LIKE` SQLite ne reconnaît pas les accents (« ecru » ne trouve plus « Écru ») et n'ignore la casse que pour l'ASCII. Le filtre marque exige l'orthographe exacte. Recherche tronquée à 48 octets (limite D1 des motifs `LIKE`).
- Le recalcul de `hotScore` coûte au plus 8 requêtes D1 par tranche de 200 offres publiées : le plafond de 50 requêtes par appel du plan gratuit Cloudflare serait atteint vers 1 200 offres.
- Si la dernière offre affichée change de rang ou est supprimée avant « Voir plus », quelques offres peuvent être sautées jusqu'au prochain rechargement.
- Un lot d'ingestion contenant une seule ligne invalide est refusé en entier (`400`) : le script CLI pré-valide chaque ligne et écarte les invalides avant envoi.
- Les doublons par URL comparent l'URL nettoyée des offres partageant le même chemin (`startsWith origin+pathname`) ; deux URL différentes pour le même produit ne sont pas détectées.
- Le contrôle SSRF porte sur l'URL saisie (pas de résolution DNS ni de suivi des redirections) ; le téléchargement des flux s'exécute dans la GitHub Action, jamais dans le Worker.
- `GET /api/admin/feeds` renvoie les URL complètes (qui peuvent contenir une clé d'API Awin) : réservé à l'admin et au porteur d'`INGEST_SECRET`.
- Le stockage des images dans `uploads/` et SQLite (`prisma/dev.db`) est pensé pour la V1 locale / mono-serveur ; une migration vers S3/R2 + Postgres est recommandée avant mise en production serverless.
