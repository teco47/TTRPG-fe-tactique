# FE Tactique – système autonome (0.2.0)

Le jeu devient un **système Foundry à part entière** (id `fe-tactique`), au lieu d'un module posé sur Custom System Builder.
Le module CSB (`module.json`) reste dans le dépôt et continue de fonctionner, le temps de passer les mondes existants au système (macro d'export).

> Comme le module, le système n'a pas pu être lancé dans Foundry pendant sa fabrication. Les calculs et l'import sont testés hors Foundry (`node tests/system.test.mjs`) ; l'affichage des fiches est à valider avec la checklist plus bas.

## 0.2.0 : toutes les fonctions de jeu

Le système charge maintenant tout le code de jeu du module (`scripts/main.js`) : prévision et combat, sceptres et objets, montée de niveau, dés et PM, classes et promotions (glisser une classe sur la fiche ou macro), EXP et pool, soutiens, menu d'action, terrain et coûts de déplacement, portée et zone ancrée, filtre de terrain, zone de danger, cadre de bataille, bannière de phase, panneau d'unité, badges, états à compteurs, sons, animations, loot, ennemis types, convoi, journal des règles et scènes visual novel.

- Les scripts lisent et écrivent les deux formats de fiche (`propsOf`, `propPath`, `changedProps`, `isUnitSheet` dans `config.js`).
- Socket `system.fe-tactique`, API sur `game.system.api` ; les macros appellent l'API des deux paquets.
- Au premier lancement, le MJ peut **installer le contenu** : catalogue (dossier FE – Catalogue et compendiums du monde), macros, journal des règles, convoi. Pas de modèles CSB.
- Fiche d'unité : boutons Montée de niveau, Acheter un dé, Classe et promotion, Cadrer le portrait ; ▶ pour utiliser un objet ; onglet Soutiens avec Gérer les soutiens, Acheter un point et la liste des relations.
- La campagne test n'est pas reprise dans le système : pas de macro « Préparer le chapitre 1 » ni de carte du chapitre 1. Elle reste jouable avec le module.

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

## Suite du plan

| Étape | Contenu |
|---|---|
| ✓ 1. Fondation | Modèles de données, fiches, import depuis CSB (0.1.x). |
| ✓ 2-3-4. Fonctions de jeu | Combat et progression, plateau, catalogue, macros et journal des règles, branchés dans le système (0.2.0). |
| 5. Contenu livré dans le paquet | Catalogue en **compendiums du système** (au lieu d'être recopié dans chaque monde), fiche d'unité enrichie (prévision complète, inventaire avec rangs et portée). |
| 6. Fin du module | Quand le système est validé en partie : le module CSB est figé (dernière version taguée), `csb-templates.js`, l'installeur CSB et les migrations CSB sont retirés. |

## Installer et tester

1. Construis le paquet : `tools/build-system.sh` produit `dist/fe-tactique-systeme-0.2.0.zip` (le zip du dépôt est déjà à jour).
2. Dézippe-le dans `Data/systems/fe-tactique/` (tu dois obtenir `…/systems/fe-tactique/system.json`), ou installe par URL avec le manifeste `https://raw.githubusercontent.com/teco47/TTRPG-fe-tactique/main/system.json` une fois la PR fusionnée.
3. Crée un **nouveau monde** avec le système *FE Tactique*.
4. Pour reprendre un monde CSB existant : dans ce monde (module 0.34.0 ou plus), lance la macro **FE – Exporter le monde vers le système (JSON)**.
5. Dans le nouveau monde, onglet Acteurs > **Importer depuis CSB**, choisis le fichier.

Les journaux et les scènes ne dépendent pas du système : passe-les par un compendium (dans le monde CSB, crée un compendium Journal ou Scène, glisses-y les documents, puis exporte-le ; ou réutilise les fichiers du dossier du monde).

### Checklist (10 minutes)

- [ ] Le monde se lance sans erreur dans la console (F12).
- [ ] *Créer un acteur* propose Unité et Convoi ; *Créer un objet* propose les 7 types en français.
- [ ] Une unité vide affiche 15 PV max, des stats à 5 et les points à attribuer sous la barre de PV.
- [ ] Glisser une arme sur la fiche l'ajoute à l'inventaire ; ☆ l'équipe et la ligne Combat (Atq, Préc, Crit…) se met à jour.
- [ ] Glisser une classe sur la fiche applique le changement de classe complet (modificateurs, dés, mouvement, trait par défaut).
- [ ] Changer un champ (PV, base, rang) est sauvegardé immédiatement.
- [ ] La barre du jeton montre PV / PV max ; la modifier depuis le HUD change les PV de la fiche.
- [ ] Import : les unités, objets et convoi du monde CSB arrivent avec leurs valeurs, objets et dossiers ; les soutiens sont conservés.
- [ ] 0.2.0 : au lancement, la fenêtre « Installer le contenu FE Tactique » crée le catalogue, les macros, le journal des règles et le convoi.
- [ ] Macro FE – Nouvelle unité : l'unité a sa classe, son arme équipée et son trait par défaut.
- [ ] FE – Attaquer entre deux unités : prévision, animation, PV et durabilité mis à jour sur les fiches.
- [ ] Montée de niveau, achat d'un dé, changement de classe depuis les boutons de la fiche.
- [ ] Filtre de terrain (Alt+F), zone de danger (Alt+D), cadre de bataille et bannière de phase.
