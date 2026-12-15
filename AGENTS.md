# Projet : site communautaire de bons plans mode

## Concept
Les utilisateurs postent des deals vêtements/sneakers, la communauté vote
(chaud/froid) et commente. Identité visuelle propre, pas de copie de Dealabs.

## Stack
Next.js (App Router), TypeScript strict, Tailwind, shadcn/ui,
Prisma + SQLite, Auth.js, Vitest.

## Design
Moderne et épuré (style Vinted/SSENSE), grandes photos, coins arrondis,
mode sombre, mobile d'abord.

## Règles
- Travailler par petites étapes, une fonctionnalité à la fois
- Après chaque étape : lancer `npm run lint` et `npm test`, corriger les erreurs
- Mettre à jour PROGRESS.md (fait / reste à faire / choix / problèmes connus)
- Faire un commit git avec un message clair en français
- Ne jamais inventer une API ou un package : vérifier qu'il existe
- Pas de scraping de sites marchands
- Valider toutes les entrées utilisateur côté serveur

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
