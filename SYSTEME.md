# FE Tactique – système autonome (0.1.1)

Le jeu devient un **système Foundry à part entière** (id `fe-tactique`), au lieu d'un module posé sur Custom System Builder.
Le module CSB (`module.json`, 0.34.0) reste dans le dépôt et continue de fonctionner : il sert à finir la campagne test et à exporter le monde.

> Comme le module, le système n'a pas pu être lancé dans Foundry pendant sa fabrication. Les calculs et l'import sont testés hors Foundry (`node tests/system.test.mjs`) ; l'affichage des fiches est à valider avec la checklist plus bas.

## 0.1.1 (retours du premier test)

- Une unité neuve a 15 PV actuels (au lieu de 10), comme son maximum.
- Barre du jeton : `barre_pv` est déclarée dans le modèle de données, Foundry la propose donc comme barre et la rend modifiable depuis le HUD (la valeur saisie change les PV de la fiche). Les nouvelles unités ont la barre 1 sur les PV, affichée au survol pour tous.
- Au premier lancement du MJ en 0.1.1, les unités et jetons existants sans barre reçoivent la même barre et le même affichage.

## Pourquoi quitter CSB

- **Fiches maison** : plus de formules `%{…}%` réévaluées par CSB (apostrophes qui cassent l'affichage, `ERROR`, lenteur), une fiche HTML qu'on dessine comme on veut.
- **Données typées** : chaque champ a un type et une valeur par défaut (modèles de données Foundry). Fini les nombres stockés en texte.
- **Une seule source de vérité** : le moteur de règles calcule les valeurs, la fiche les affiche, sans passer par les modèles CSB.
- **Installation simple** pour les joueurs : un seul paquet, pas de modèles à importer.

## Ce qui est fait (étape 1)

| Élément | Détail |
|---|---|
| `system.json` | Types d'acteur `unite`, `convoi` ; types d'objet `arme`, `tome`, `sceptre`, `objet`, `trait`, `classe`, `motcle`. Grille carrée, 1 case. Barre de jeton : PV / PV max. |
| Modèles de données | `scripts/system/schema.js` décrit tous les champs, **avec les mêmes clés que les modèles CSB** (`pv`, `base_for`, `rang_epee`, `cl_mod_pv`…). Seul l'emplacement change : `system.props.pv` en CSB, `system.pv` dans le système. Les valeurs calculées par le moteur sont dans `system.calc` (non sauvegardées). |
| Moteur partagé | `engine.js` et `config.js` lisent les deux formats (`propsOf()`, `propPath()`, `itemCategory()` par type d'objet). Les tests du module passent sans changement. |
| Fiche d'unité | En-tête (niveau, EXP, PM, PV, blessures, barre de PV, reste à attribuer), onglets Combat (prévision, inventaire, ☆ équiper, jetons et bonus), Stats (base, classe, niveau, total, en combat, dés, rangs d'arme), Traits, Soutiens, Profil. |
| Fiches Convoi et objets | Convoi : or, réserve d'EXP, chapitre, renommée, 6 compteurs, inventaire, journal. Objets : fiche générique construite depuis le schéma. |
| Import depuis CSB | Bouton **Importer depuis CSB** en bas de l'onglet Acteurs (MJ). Accepte l'export du monde fait par le module 0.34.0 (macro *FE – Exporter le monde vers le système*) ou l'export d'un seul acteur/objet (clic droit > Exporter les données). Les identifiants sont conservés, donc les soutiens restent liés. La barre de PV des jetons importés est remise sur `barre_pv`. |

## Plan de portage (étapes suivantes)

La plupart des fonctions de jeu n'utilisent que le moteur, des drapeaux et des réglages : elles passeront presque telles quelles. Le travail consiste surtout à remplacer les écritures `system.props.<clé>` par `propPath(clé)` et à brancher leurs crochets dans `scripts/system/main.js`.

| Étape | Contenu | Fichiers du module concernés |
|---|---|---|
| 2. Combat et progression | Prévision et résolution du combat, sceptres, objets, montée de niveau, dés et PM, classes et promotions (glisser une classe sur la fiche), EXP et pool, soutiens (dialogue de gestion). | `combat.js`, `progression.js`, `classes.js`, `experience.js`, `supports.js`, `levelup-anim.js`, `action-menu.js` |
| 3. Plateau | Terrain par Régions et coûts de déplacement, portée et zone ancrée, filtre de terrain, zone de danger, cadre de bataille, bannière de phase, panneau d'unité, badge et type d'unité sur les jetons, états à compteurs, sons. | `terrain.js`, `range.js`, `terrain-view.js`, `danger.js`, `battle-hud.js`, `phase-banner.js`, `unit-panel.js`, `badge.js`, `status.js`, `floating.js`, `sounds.js`, `socket.js` |
| 4. Contenu | Catalogue (armes, objets, traits, classes, mots-clés) en **compendiums du système** livrés dans le paquet, macros, journal des règles, ennemis types, loot, convoi, chapitre 1, scènes VN. | `setup.js` (installeur), `rules.js`, `enemies.js`, `loot.js`, `convoi.js`, `chapter1.js`, `vn.js` |
| 5. Retours de la campagne test | Ajustements de règles et d'ergonomie issus des parties. | selon les retours |
| 6. Fin du module | Quand le système couvre tout : le module CSB est figé (dernière version taguée), `csb-templates.js` et l'installeur CSB sont retirés. | `module.json`, `csb-templates.js`, `data/` |

Les canaux de socket (`module.fe-tactique` → `system.fe-tactique`) et l'API (`game.modules.get("fe-tactique").api` → `game.system.api`) seront adaptés à l'étape 2 ; `MODULE_PATH` est déjà déduit de l'emplacement des scripts (`modules/…` ou `systems/…`).

## Installer et tester

1. Construis le paquet : `tools/build-system.sh` produit `dist/fe-tactique-systeme-0.1.1.zip` (le zip du dépôt est déjà à jour).
2. Dézippe-le dans `Data/systems/fe-tactique/` (tu dois obtenir `…/systems/fe-tactique/system.json`), ou installe par URL avec le manifeste `https://raw.githubusercontent.com/teco47/TTRPG-fe-tactique/main/system.json` une fois la PR fusionnée.
3. Crée un **nouveau monde** avec le système *FE Tactique*.
4. Dans ton monde CSB (module 0.34.0), lance la macro **FE – Exporter le monde vers le système (JSON)**.
5. Dans le nouveau monde, onglet Acteurs > **Importer depuis CSB**, choisis le fichier.

Les journaux et les scènes ne dépendent pas du système : passe-les par un compendium (dans le monde CSB, crée un compendium Journal ou Scène, glisses-y les documents, puis exporte-le ; ou réutilise les fichiers du dossier du monde).

### Checklist (10 minutes)

- [ ] Le monde se lance sans erreur dans la console (F12).
- [ ] *Créer un acteur* propose Unité et Convoi ; *Créer un objet* propose les 7 types en français.
- [ ] Une unité vide affiche 15 PV max, des stats à 5 et les points à attribuer sous la barre de PV.
- [ ] Glisser une arme sur la fiche l'ajoute à l'inventaire ; ☆ l'équipe et la ligne Combat (Atq, Préc, Crit…) se met à jour.
- [ ] Glisser une classe (après import) remplit la colonne Classe de l'onglet Stats. (Le changement de classe complet, avec mouvement, dés et trait par défaut, arrive à l'étape 2.)
- [ ] Changer un champ (PV, base, rang) est sauvegardé immédiatement.
- [ ] La barre du jeton montre PV / PV max ; la modifier depuis le HUD change les PV de la fiche.
- [ ] Import : les unités, objets et convoi du monde CSB arrivent avec leurs valeurs, objets et dossiers ; les soutiens sont conservés.
