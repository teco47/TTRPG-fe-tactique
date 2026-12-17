# FE Tactique – système autonome (0.5.0)

Le jeu devient un **système Foundry à part entière** (id `fe-tactique`), au lieu d'un module posé sur Custom System Builder.
Le module CSB est **figé à la 0.35.0** et retiré du dépôt (0.5.0) : son zip est dans `archive/fe-tactique-module-0.35.0.zip` et son code au commit `cc4438b`.

> Comme le module, le système n'a pas pu être lancé dans Foundry pendant sa fabrication. Les calculs et l'import sont testés hors Foundry (`node tests/system.test.mjs`) ; l'affichage des fiches est à valider avec la checklist plus bas.

## 0.5.0 : fin du module CSB

- Le module est figé : `archive/fe-tactique-module-0.35.0.zip` (installable à la main dans `Data/modules/`) et son guide `archive/README-module-0.35.0.md`. Le code source complet reste au commit `cc4438b`. Le manifeste `module.json` n'est plus servi : un monde CSB garde la 0.35.0 qu'il a déjà.
- Retirés du dépôt : `module.json`, `tools/build-module.sh`, les modèles CSB (`scripts/csb-templates.js`, `data/`), l'installeur CSB (modèles, catalogue et compendiums du monde, journal des règles du monde), toutes les migrations CSB, les formules des fiches CSB (`api.sheet`, `api.itemLabel`, `api.classTraits`), l'export du monde et la campagne test (`chapter1.js`, carte du chapitre 1).
- Le convoi est toujours créé au format du système.
- Gardé : l'import depuis CSB (bouton de l'onglet Acteurs) et la lecture des deux formats de fiche par le moteur, pour reprendre un export fait avec le module.
- Rien ne change en jeu dans un monde du système.

## 0.4.1 (retour de test)

- Fiche d'unité, tableau « Modifier les stats » : la base des PV d'un personnage principal n'augmente plus à chaque validation du champ. Le bonus de PV du principal (+3) était affiché dans la base saisie, donc réenregistré à chaque fois ; il est maintenant affiché dans la colonne Classe (« +3 principal ») et dans le détail des jauges.

## 0.4.0 : catalogue, macros et règles en compendiums du système

- Le système livre trois compendiums (onglet Compendiums, dossier **FE Tactique**) : **FE – Catalogue** (armes par catégorie, objets, traits, classes, mots-clés), **FE – Macros** et **FE – Règles** (le journal des règles). Lisibles par les joueurs, mis à jour avec le système.
- Un nouveau monde ne recopie plus le catalogue : l'installation crée seulement le dossier de macros « FE Tactique » et le convoi. Les mondes déjà installés en 0.2.0/0.3.0 gardent leur dossier « FE – Catalogue » et leurs compendiums du monde (tu peux les supprimer).
- Classe et promotion : la liste des classes vient du monde **et** du compendium du système (une classe du monde au même nom l'emporte).
- FE – Règles du jeu ouvre le journal du compendium du système s'il n'y en a pas dans le monde.
- Fabrication : `node tools/build-packs.mjs` régénère les sources `packs/_source/` depuis les données du jeu et compile les bases `packs/` (CLI officielle `@foundryvtt/foundryvtt-cli`). Un test vérifie que les sources sont à jour.

## 0.3.0 : fiches « style A »

Les trois fiches reprennent les maquettes validées (écran de statut Fire Emblem, bleu royal et or, polices Alegreya Sans livrées dans `assets/fonts`).

- **Fiche d'unité** : grand portrait (clic pour le changer, bouton au survol pour le cadrer), niveau, EXP et PM en pastilles modifiables, barre de PV, blessures en pastilles cliquables, et rappel des effets en cours dans l'en-tête. L'onglet Combat montre l'inventaire (★ équiper, ▶ utiliser, 📦 envoyer au convoi), la ligne de combat, les jetons et les bonus manuels.
- **Stats** : des jauges en trois couleurs (base, classe, niveaux). Le bouton **Modifier les stats** passe en tableau : on y saisit la base et les niveaux, on règle les dés avec − et + et les rangs d'arme appris. Les colonnes Classe et Temporaire sont calculées. **Terminer** revient aux jauges.
- **Effets temporaires** : ce sont les effets actifs déjà utilisés par la macro *FE – Bonus temporaire* (drapeau `bonus`, expiration à la fin de la N-ième phase du camp). Un bonus ajoute un segment **cyan** à la jauge et met le total en cyan ; un malus (effet ou blessures) hachure la jauge en **rouge**. La liste sous les stats montre la durée restante, permet de suspendre ou retirer un effet, et une ligne permet d'en ajouter un (nom, stat, valeur, tours ; 0 tour = jusqu'au retrait).
- **Objet « Bonus temporaire »** : nouvel effet d'objet avec `tmp_stat` et `tmp_tours`. Exemple : Eau bénite, valeur 10, stat Résistance, 3 tours. ▶ sur la fiche pose l'effet et retire une utilisation.
- **Fiche de convoi** : or, réserve d'EXP, chapitre et renommée, colonne de filtres par type d'arme, bouton *Donner ▸* (au jeton sélectionné), compteurs en jauges et journal.
- **Fiches d'objet** : une fiche de lecture par type (icône, rang, ligne de stats, usure, options, description). Le bouton **Modifier** ouvre un éditeur par blocs avec l'aperçu de l'infobulle en direct ; **Terminer** revient à la fiche.

### Checklist 0.3.0

- [ ] Les fiches s'ouvrent en bleu et or, avec les polices Alegreya Sans (pas de police de secours).
- [ ] Modifier les stats : changer une base ou un niveau met le total à jour ; − et + changent les dés ; Terminer revient aux jauges.
- [ ] Ajouter un effet (ex. Résistance +10, 3 tours) : la jauge de Rés gagne un segment cyan, le total passe en cyan, une pastille apparaît dans l'en-tête ; la fin de phase des joueurs fait baisser le compteur.
- [ ] Un malus (Défense −3) hachure la jauge en rouge ; ✕ le retire.
- [ ] Objet Eau bénite (Bonus temporaire) : ▶ pose l'effet et passe les utilisations à 0.
- [ ] Fiche d'objet : Modifier, changer la puissance, l'aperçu suit ; Terminer revient à la lecture.
- [ ] Convoi : les filtres par type d'arme, Donner ▸ avec un jeton sélectionné.

## 0.2.0 : toutes les fonctions de jeu

Le système charge maintenant tout le code de jeu du module (`scripts/main.js`) : prévision et combat, sceptres et objets, montée de niveau, dés et PM, classes et promotions (glisser une classe sur la fiche ou macro), EXP et pool, soutiens, menu d'action, terrain et coûts de déplacement, portée et zone ancrée, filtre de terrain, zone de danger, cadre de bataille, bannière de phase, panneau d'unité, badges, états à compteurs, sons, animations, loot, ennemis types, convoi, journal des règles et scènes visual novel.

- Les scripts lisent et écrivent les deux formats de fiche (`propsOf`, `propPath`, `changedProps`, `isUnitSheet` dans `config.js`).
- Socket `system.fe-tactique`, API sur `game.system.api` ; les macros appellent l'API des deux paquets.
- Au premier lancement, le MJ peut **installer le contenu** : catalogue (dossier FE – Catalogue et compendiums du monde), macros, journal des règles, convoi. Pas de modèles CSB.
- Fiche d'unité : boutons Montée de niveau, Acheter un dé, Classe et promotion, Cadrer le portrait ; ▶ pour utiliser un objet ; onglet Soutiens avec Gérer les soutiens, Acheter un point et la liste des relations.
- La campagne test n'est pas reprise dans le système : pas de macro « Préparer le chapitre 1 » ni de carte du chapitre 1. Elle reste jouable avec le module archivé.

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
| ✓ 5. Contenu livré dans le paquet | Fiches style A (0.3.0), catalogue, macros et règles en **compendiums du système** (0.4.0). |
| ✓ 6. Fin du module | Module CSB figé à la 0.35.0 (zip archivé, commit `cc4438b`), `csb-templates.js`, l'installeur CSB et les migrations CSB retirés (0.5.0). |

## Installer et tester

1. Construis le paquet : `tools/build-system.sh` produit `dist/fe-tactique-systeme-0.5.0.zip` (le zip du dépôt est déjà à jour).
2. Dézippe-le dans `Data/systems/fe-tactique/` (tu dois obtenir `…/systems/fe-tactique/system.json`), ou installe par URL avec le manifeste `https://raw.githubusercontent.com/teco47/TTRPG-fe-tactique/main/system.json`.
3. Crée un **nouveau monde** avec le système *FE Tactique*.
4. Pour reprendre un monde CSB existant : dans ce monde (module 0.34.0 ou 0.35.0, voir `archive/`), lance la macro **FE – Exporter le monde vers le système (JSON)**.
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
- [ ] 0.4.0 : onglet Compendiums, dossier FE Tactique : Catalogue (dossiers Armes > Épées…, Objets, Traits, Classes, Mots-clés), Macros, Règles. Un joueur peut les ouvrir.
- [ ] 0.4.0 : dans un nouveau monde, la fenêtre d'installation crée seulement les macros et le convoi ; glisser une arme du compendium sur une fiche l'ajoute.
- [ ] 0.4.0 : FE – Classe et promotion propose les 12 classes sans catalogue dans le monde ; FE – Règles du jeu ouvre le journal.
- [ ] Macro FE – Nouvelle unité : l'unité a sa classe, son arme équipée et son trait par défaut.
- [ ] FE – Attaquer entre deux unités : prévision, animation, PV et durabilité mis à jour sur les fiches.
- [ ] Montée de niveau, achat d'un dé, changement de classe depuis les boutons de la fiche.
- [ ] Filtre de terrain (Alt+F), zone de danger (Alt+D), cadre de bataille et bannière de phase.
