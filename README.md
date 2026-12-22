# FE Tactique – système Foundry VTT

Système **Foundry VTT v14** (id `fe-tactique`) pour le jeu de rôle tactique façon Fire Emblem :
fiches d'unité et d'objets, prévision et résolution des combats, sceptres et objets, montée de niveau, classes et promotions,
EXP, soutiens, terrain par Régions avec coûts de déplacement, zones de portée et de danger, cadre de bataille, convoi, loot,
ennemis types, sons et animations. Le catalogue, les macros et le journal des règles sont livrés en compendiums.

- **Règles du jeu** : journal *FE – Règles du jeu*, dans les compendiums du système.
- **Guide du MJ** : [GUIDE.md](GUIDE.md).
- **Journal des versions et checklists de test** : [SYSTEME.md](SYSTEME.md).

## Installation

- **Par URL** (Foundry ou The Forge) : *Installer un système*, manifeste
  `https://raw.githubusercontent.com/teco47/TTRPG-fe-tactique/main/system.json`
- **À la main** : dézippe `dist/fe-tactique-systeme-<version>.zip` dans `Data/systems/fe-tactique/`
  (tu dois obtenir `…/systems/fe-tactique/system.json`).

Crée ensuite un monde avec le système *FE Tactique*. À la première ouverture, le MJ accepte la fenêtre
d'installation : elle crée le dossier de macros **FE Tactique** et le convoi. Le reste (catalogue, macros, règles)
est dans l'onglet Compendiums, dossier **FE Tactique**.

## Module FE Palettes (recoloration des jetons)

Échange de palette façon GBA : un sprite par classe, recolorié en Ennemie, Neutre, Grisé… par une macro.
Manifeste `https://raw.githubusercontent.com/teco47/TTRPG-fe-tactique/main/modules/fe-palettes/module.json`,
ou `dist/fe-palettes-<version>.zip`. Guide : [modules/fe-palettes/README.md](modules/fe-palettes/README.md).

## Reprendre un monde Custom System Builder

Le jeu a d'abord existé comme module pour Custom System Builder. Ce module est **figé à la 0.35.0** et n'est plus maintenu :

- zip : [`archive/fe-tactique-module-0.35.0.zip`](archive/fe-tactique-module-0.35.0.zip), ancien guide : [`archive/README-module-0.35.0.md`](archive/README-module-0.35.0.md) ;
- code source complet : commit [`cc4438b`](https://github.com/teco47/TTRPG-fe-tactique/tree/cc4438b) (dernier état du dépôt avec le module).

Pour passer un monde CSB au système : dans le monde CSB (module 0.34.0 ou plus), macro
**FE – Exporter le monde vers le système (JSON)**, puis dans un monde du système, onglet Acteurs > **Importer depuis CSB**.

## Développement

- Tests : `for f in tests/*.test.mjs; do node "$f"; done`
- Compendiums : `node tools/build-packs.mjs` (sources JSON dans `packs/_source/`, voir l'en-tête du script)
- Paquet : `tools/build-system.sh` produit `dist/fe-tactique-systeme-<version>.zip`
- Module FE Palettes : `tools/build-palettes.sh` produit `dist/fe-palettes-<version>.zip`
