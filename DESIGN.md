# DESIGN — Saison

## Intention & ton
**Saison** est un comparateur communautaire de bons plans mode et sneakers à l'allure éditoriale (repères Pinterest / Zalando) : calme, lisible en un coup d'œil, sans bruit visuel ni surcharge promotionnelle. Interface 100 % en français (les titres d'offres peuvent être en français ou en anglais). Vocabulaire UI : *bon plan* / *offre* (terme *deal* accepté dans le CTA « Voir le deal »).

## Palette sémantique (WCAG AA)
- **Clair (par défaut — beige éditorial assumé)** : fond `#F6F1EA`, surface `#FFFDF9`, surface secondaire `#EFE8DD`, bordure `#E5DDD1`, bordure champ `#C9BFB1`, texte `#1E1A16`, texte secondaire `#6F655A`.
- **Sombre (chaud)** : fond `#161411`, surface `#1F1C18`, surface secondaire `#2A2520`, bordure `#332E28`, bordure champ `#4A433B`, texte `#F4EFE7`, texte secondaire `#A89E91`.
- **Accents sémantiques** : chaud / alerte `#A94B2D` (sombre `#D97A58`), froid `#4D6C80` (sombre `#7FA2B8`).

## Signature, typographie & rythme
- **Élément signature unique** : le médaillon circulaire `TemperatureOrb` sans chiffres (filet fin progressif + icône vectorielle `Flame` / `Sparkles` / `Snowflake`).
- **Typographie** : `Plus Jakarta Sans`, champs ≥ `16px` sur mobile (zéro zoom iOS), rythme `4px / 8px`, rayons cohérents (`rounded-2xl` / `rounded-3xl` / `rounded-full`).
- **Mobile & motion** : cibles tactiles ≥ `44×44px`, grille 2 colonnes dès le mobile, barre CTA collante avec `safe-area-inset-bottom` sur la fiche produit, transitions GPU (`transform` / `opacity`) ≤ `250ms` et respect strict de `prefers-reduced-motion`.

## Anti-objectifs
Pas de scores chiffrés sur la température, pas d'emojis système criards, pas d'ombres lourdes, pas de cartes imbriquées inutiles ni de logos marchands copiés.
