# FE Tactique 0.35.0 – guide d'installation et de test

Module pour **Foundry VTT v14** (testé sur le papier pour le build 365) et **Custom System Builder 6.1.2**.
Il ajoute à un monde CSB : la fiche d'unité, les armes/tomes/sceptres/objets/traits, la fenêtre de prévision de combat, la montée de niveau, les états à compteurs, le badge d'arme et le type d'unité sur les jetons, le terrain par Régions avec les coûts de déplacement par profil, et la scène du chapitre 1.

> Le module n'a pas pu être lancé dans Foundry pendant sa fabrication. Les calculs de combat ont été vérifiés hors Foundry contre les repères de la campagne test, mais l'affichage et les appels Foundry/CSB sont à valider avec la checklist plus bas.

## 1. Installation

### Foundry installé sur ton PC
1. Ferme le monde.
2. Dézippe `fe-tactique-0.35.0.zip` dans `%LOCALAPPDATA%\FoundryVTT\Data\modules\` : tu dois obtenir `...\modules\fe-tactique\module.json`.
3. Relance Foundry, ouvre ton monde CSB, active **FE Tactique** dans *Gérer les modules*.

### The Forge (ou installation par URL)
Dans la configuration du jeu, *Installer un module*, colle l'URL du manifeste :

`https://raw.githubusercontent.com/teco47/TTRPG-fe-tactique/main/module.json`

## 2. Première ouverture du monde (MJ)

Une fenêtre propose **« Installer le contenu FE Tactique »**. Accepte. Le module crée :

- les modèles CSB : `FE – Unité` (acteur), `FE – Arme`, `FE – Tome`, `FE – Sceptre`, `FE – Objet`, `FE – Trait` ;
- le dossier d'objets **FE – Catalogue** : un dossier **Armes** (sous-dossiers Épées, Lances, Haches, Arcs, Tomes de Lumière, Tomes de Ténèbres, Tomes d'Anima, Sceptres), puis Objets, Traits, Classes et Mots-clés ;
- le dossier de macros **FE Tactique** ;
- les compendiums du monde **FE – Catalogue** (tout le catalogue), **FE – Armes** (armes, tomes et sceptres, un dossier par catégorie), **FE – Macros** (toutes les macros du module) et **FE – Règles** (le journal des règles) ;
- le journal **FE – Règles du jeu** dans le dossier de journaux **FE Tactique**, lisible par tous les joueurs (voir plus bas).

### Code commun avec le système (0.35.0)

Les scripts du module servent aussi au système autonome FE Tactique 0.2.0 (voir [SYSTEME.md](SYSTEME.md)). Rien ne change en jeu dans un monde CSB : les macros appellent l'API du paquet actif, et les fiches CSB sont lues et écrites comme avant.

### Vers le système autonome (0.34.0)

Un **système Foundry FE Tactique** (sans Custom System Builder) est en préparation dans ce dépôt : voir [SYSTEME.md](SYSTEME.md). Pour y passer ton monde, la macro **FE – Exporter le monde vers le système (JSON)** (MJ) télécharge les unités, convois, objets FE et leurs dossiers. Le système les importe avec le bouton *Importer depuis CSB* de l'onglet Acteurs. Le module continue de fonctionner comme avant.

### Journal des règles (0.27.0)

Toutes les règles du jeu, écrites pour les joueurs, une page par chapitre : Introduction, Créer son unité, Les stats, Classes et promotions, Armes et rangs, Triangle des armes, Le combat, Sceptres et objets, Terrain et déplacement, Tour de jeu, Traits, Blessures et mort, Expérience et niveaux, Soutiens, Convoi, or et butin, Catalogue des armes, Aide-mémoire Foundry.

- Onglet **Journaux** > dossier **FE Tactique** > **FE – Règles du jeu** (droits : Observateur pour tous), ou macro **FE – Règles du jeu**. Une copie verrouillée est dans le compendium **FE – Règles**.
- Les tableaux (classes, armes, tomes, sceptres, objets, terrain, traits, soutiens, progression) sont générés depuis les données du module : ils suivent toujours les valeurs utilisées par les calculs.
- À chaque mise à jour du module, les pages du journal sont réécrites. Une page que le MJ ajoute lui-même au journal n'est pas touchée. Pour mettre à jour le journal seul : `game.modules.get("fe-tactique").api.installRules()`.

Si la fenêtre n'apparaît pas : console (F12) > `game.modules.get("fe-tactique").api.install()`.
Plan B pour les modèles seuls : *Paramètres > Custom System Builder > Importer les modèles JSON* avec `data/fe-tactique-csb-templates.json`.

### Type d'unité sur les jetons (0.28.0)

Au-dessus du badge d'arme (en bas à droite du jeton), une icône plus petite montre le type de l'unité : **armure** (Blindé), **cheval** (Cavalier), **aile** (Volant) ou **dragon** (Dragon). Le type vient des mots-clés de l'unité (classe actuelle, objets Mot-clé, mots-clés libres de la fiche). Une unité qui a deux types montre les deux icônes empilées ; une unité Infanterie sans autre type n'en montre aucune. Le réglage « Badge d'arme sur les jetons » masque aussi ces icônes.

### Base de 15 PV (0.33.0)

Toutes les unités partent désormais de **15 PV** au lieu de 10 (les autres stats restent à 5). Les modificateurs de classe ne changent pas : un Coursier niveau 1 a 21 PV (15 + 6) au lieu de 16, une Brute 25 au lieu de 20.

- À la mise à jour d'un monde installé avant la 0.33.0, chaque unité (joueurs, PNJ, ennemis) gagne 5 PV de base et 5 PV actuels, une seule fois.
- Les unités créées ensuite (fiche, macros de création d'ennemis, chapitre 1) partent directement de la nouvelle base ; les unités du chapitre 1 ont 5 PV de plus que dans la version précédente.

### Coursier à la lance (0.33.0)

Le **Coursier** (le cavalier ailé, l'équivalent du Chevalier Pégase de la série) manie désormais la **lance** et non plus l'épée : rang D en lance offert par la classe, arme de départ **Lance bronze**. Le reste de la classe (stats, dés Vit + Vit, Mouvement 6, mot-clé Volant, traits Ailé) ne change pas.

- À la mise à jour, l'objet Classe « Coursier » (catalogue et fiches) passe de l'épée à la lance et son arme de départ devient Lance bronze, s'il n'avait pas été modifié à la main.
- Une unité Coursier déjà créée récupère son rang d'épée en lance (la lance garde le meilleur des deux) et son épée retombe à E. Son inventaire n'est pas touché : l'Épée bronze reste utilisable (rang E), donne-lui une Lance bronze depuis le catalogue ou le convoi.

### Déplacement déduit des mots-clés (0.32.0)

Il n'y a plus de champ « Déplacement » sur la fiche ni dans les objets Classe : le profil de déplacement se déduit des **mots-clés** de l'unité.

| Mots-clés | Profil de déplacement |
|---|---|
| Volant (prioritaire) | Volant |
| Cavalier et Blindé | Monté lourd |
| Cavalier | Monté |
| Blindé | Lourd |
| aucun des trois | À pied, et l'unité reçoit d'office le mot-clé **Infanterie** |

- Les mots-clés viennent de la classe actuelle (Écuyer : Cavalier ; Coursier : Volant ; les autres classes de base : Infanterie), des objets Mot-clé glissés sur la fiche et du champ « Autres mots-clés ». Pour monter un Soldat sur un cheval, ajoute-lui le mot-clé Cavalier.
- L'icône du jeton, le coût des cases (zone bleue, zone de danger, règle de Foundry) et les armes « efficaces contre » lisent les mêmes mots-clés : une unité affichée Cavalier subit toujours l'Épée longue. Tir au pigeon vise le mot-clé Volant.
- L'onglet Profil de la fiche affiche le déplacement obtenu à côté des mots-clés ; la liste des objets Classe aussi.
- Nouveau mot-clé **Infanterie** dans *FE – Catalogue > Mots-clés* : prévu pour de futurs traits ou armes qui viseront les unités à pied.
- **Mise à jour** : le Déplacement d'un objet Classe passe dans ses mots-clés (Monté → cavalier, Lourd → blinde, Monté lourd → les deux, Volant → volant). Sur une fiche, un déplacement choisi à la main que les mots-clés ne donnaient pas passe dans « Autres mots-clés ». Seul cas non repris : une unité d'une classe montée ou volante remise « À pied » à la main garde le déplacement de sa classe.

### Barre de PV au survol (0.29.0)

La barre de PV d'une unité s'affiche quand **n'importe qui** (joueur ou MJ) passe la souris sur son jeton, ennemis compris ; le nom aussi. C'est le réglage des nouvelles unités (*FE – Nouvelle unité*, *FE – Générer un ennemi*, chapitre 1) et des jetons d'une fiche créée à la main. À la mise à jour en 0.29.0, les jetons prototypes des unités et les jetons déjà posés dans toutes les scènes passent une fois en « Survol (tous) » ; ceux réglés sur « Toujours (tous) » ne changent pas. Un jeton changé ensuite à la main (onglet Ressources du jeton) garde ton choix. Pour réappliquer à tout le monde : `game.modules.get("fe-tactique").api.barsHover()`.

### Macros
Une macro supprimée par erreur : ouvre le compendium **FE – Macros** (onglet Compendiums) et glisse-la dans la barre de macros ou dans la barre latérale (ou clic droit > Importer ; « Importer tout » depuis le compendium pour toutes les reprendre). Autre solution : relancer `game.modules.get("fe-tactique").api.install()`, qui recrée les macros manquantes dans le dossier « FE Tactique ».

| Macro | Usage |
|---|---|
| FE – Règles du jeu | Ouvre le journal des règles (aussi dans l'onglet Journaux, dossier FE Tactique). |
| FE – Menu d'action | Unité sélectionnée : ouvre son menu d'action (même effet que **Alt+A**, voir plus bas). |
| FE – Attaquer | Sélectionne ton unité, cible l'adversaire (touche **T**), lance la macro : prévision, puis Attaquer/Annuler. Avec un sceptre équipé, ouvre l'action de sceptre. |
| FE – Utiliser un sceptre | Soin, Recouvrement ou Silence sur l'unité ciblée. |
| FE – Classe et promotion | Choix de la classe de départ, promotion (niveau 10 / 20, Magister) ou Magister d'équivalence, appliqués automatiquement. |
| FE – Montée de niveau | Lance les réserves de d6 de l'unité sélectionnée, applique les gains, l'EXP et les PM, et joue l'animation de montée de niveau chez tous. |
| FE – Cadrer le portrait | Unité sélectionnée : cadrage du portrait de l'animation de montée de niveau (aussi depuis la fiche). |
| FE – Gain d'EXP | Jetons sélectionnés : action générique (parler, coffre, porte, village, +10), objectif secondaire (+20), belle action ou montant libre. |
| FE – Fin de carte (EXP) | (MJ) +50 EXP à chaque unité de joueur présente sur la scène et, si l'objectif principal est accompli, pool de 30 × taille de l'armée versé au convoi. |
| FE – Pool d'EXP | Dépense le pool du convoi pour une unité de l'armée, au prix relatif au niveau moyen de l'armée (coût affiché avant de valider). |
| FE – Acheter un dé de stat | 3 PM le dé, dans la limite du niveau. |
| FE – Soutiens | Unité sélectionnée : liste de ses soutiens. Le MJ y ajoute des partenaires (l'arbre des relations) et change les rangs (possible, C, B, A, S) ; chaque changement s'applique aux deux unités. Aussi depuis l'onglet Soutiens de la fiche. |
| FE – Acheter un point de soutien | 3 PM le point de soutien (réglage « Prix d'un point de soutien »). |
| FE – Fin de phase | Expire Silence et bonus temporaires du camp qui finit, soigne 10 % sur fort/trône/porte pour le camp qui commence. |
| FE – Zone ancrée (on/off) | (MJ) Active ou désactive la zone ancrée au début de la phase (même effet que le bouton ancre des outils des jetons). |
| FE – Réancrer les zones | (MJ) Toutes les unités de la scène prennent leur position actuelle comme point de départ de la phase (après avoir replacé des jetons à la main, par exemple). Les jetons hors du plateau sont ignorés. |
| FE – Réinitialiser le mouvement (sélection) | (MJ) Les unités sélectionnées prennent leur position actuelle comme point de départ du tour en cours (renfort, unité replacée). Même effet que le bouton ⟳ du HUD du jeton (clic droit). |
| FE – Bonus temporaire | Bonus ou malus chiffré sur les unités sélectionnées, avec expiration. |
| FE – Nouvelle unité | Crée une unité depuis une des 12 classes de base, en choisissant son type : principal ou secondaire (joueur, anneau #1fdaff), neutre/allié (#73ff00) ou ennemi (#ff0000). Neutre et Ennemi comptent comme secondaires. Le jeton a l'anneau dynamique activé, une échelle de 1 (taille normale) et un Subject Scale Correction de 0.85 (le portrait rétrécit, l'anneau paraît plus grand). |
| FE – Couleurs des jetons | (MJ) Applique l'anneau coloré, l'échelle 1 et le Subject Scale Correction 0.85 aux jetons sélectionnés, ou à toutes les unités FE. Changer le type sur la fiche met aussi le jeton à jour. |
| FE – Comportement | (MJ) Change l'ordre des ennemis sélectionnés (Fonce, Attend, Garde, Immobile, Fuit, Pille, ou aucun) ; l'étiquette en bas du jeton se met à jour. Jeton non lié : l'ordre est propre à ce jeton. En script : `api.setBehavior(canvas.tokens.controlled, "attend")`. |
| FE – Filtre de terrain (on/off) | Colore les cases selon leur terrain, **pour toi seulement** (même effet que le bouton calques des outils des jetons ou **Alt+F**). |
| FE – Zone de danger (on/off) | Colore en violet les cases que les ennemis peuvent attaquer ce tour, **pour toi seulement** (même effet que le bouton crâne des outils des jetons ou **Alt+D**). |
| FE – Terrain des Régions | (MJ) Liste les Régions de la scène avec le terrain reconnu, et permet de le choisir dans une liste. |
| FE – Nouveau chapitre | Remet les jetons Bouclier, Ailé et Esprit à zéro. |
| FE – Préparer le chapitre 1 | Remplit la scène affichée : Régions de terrain et jetons. |
| FE – Fiche de l'unité (afficher/masquer) | Affiche ou masque le panneau de l'unité sélectionnée (raccourci **Alt+U**). Pratique comme bouton dans un cadre Landing Page Maker. |
| FE – Cadre de bataille (fenêtre) | Affiche ou masque le cadre de bataille dans une fenêtre flottante, **pour toi seulement** (même effet que le bouton échiquier des outils des jetons ou **Alt+B**). |
| FE – Mettre en scène (visual novel) | Place les unités sélectionnées (ou ton personnage) sur la scène de Visual Novel Maker. Un joueur ne peut mettre en scène que ses unités. |
| FE – Exporter le monde vers le système (JSON) | (MJ) Télécharge les unités, convois et objets FE du monde (avec leurs dossiers) pour les importer dans le système autonome FE Tactique. Voir [SYSTEME.md](SYSTEME.md). |
| FE – Exporter la scène (JSON) | (MJ) Télécharge un fichier JSON de la scène affichée : grille, terrain case par case, Régions, murs et portes, jetons avec la fiche complète de chaque unité. Pour faire analyser une carte hors de Foundry. |

## 3. La fiche d'unité

| Zone | Contenu |
|---|---|
| En-tête | Tableau Classe · Niveau · EXP · PM · PV / max · Blessures (et malus), puis la barre de PV et le lien « 🖼 Cadrer le portrait de montée de niveau ». |
| Combat | Tableau de prévision (Arme, Portée, Atq, Préc, Crit, Esq, Vit. att., Esq. crit) avec l'arme équipée, jetons Bouclier/Ailé/Esprit, **inventaire unique** (armes, tomes, sceptres et objets : ☆ pour équiper une arme, ▶ pour utiliser un objet ; dernière colonne = durabilité ou utilisations), bonus manuels dans un bloc repliable. |
| Stats | Reste à attribuer, puis tableau Stat · Base (15 PV / 5 + points libres + Boosters, modifiable) · Classe (modificateurs des classes, calculé) · Niveau (gains de niveau, modifiable) · Total · En combat (Total + traits Boost + bonus temporaires − blessures) · Dés ; rangs d'arme sur une ligne. |
| Traits | Emplacements équipés et liste des traits (☆ pour équiper ; 4 emplacements, +2 tous les 10 niveaux). |
| Soutiens | Liens « Gérer les soutiens » et « Acheter un point de soutien », relations (partenaire, rang, ce qu'il t'offre, ce que tu lui offres), points de soutien (total, placés, à placer, points en plus) et profil : améliorations par ligne, plafond, bonus offert à chaque rang. Voir la règle des soutiens plus bas. |
| Profil | Type d'unité (principal, secondaire, neutre/allié, ennemi), notes, palier, déplacement, mots-clés de l'unité ; objet Classe ; objets Mot-clé ; mots-clés libres. |

### Reste à attribuer

En haut de l'onglet Stats (et en résumé sous la barre de PV) : **points de stats libres** (3 au niveau 1, 2 PV = 1 point), **dés libres** (4 au niveau 1, réglage « Dés libres au niveau 1 ») et **PM**, avec une alerte si un total est dépassé ou si une stat a plus de dés que la limite du niveau. Les gains de montée de niveau, les Boosters et les dés achetés avec la macro sont suivis à part et ne consomment pas les points libres. Ajouter un trait à une unité retire son prix en PM, le retirer les rembourse (réglage « Déduire le prix des traits »).

### Classes, promotions et mots-clés (objets)

- **Équilibrage des classes de base (0.8.0)** : la stat d'attaque inutile (Magie des classes physiques, Force des mages et du Moine) est à −2 et ne compte pas dans le budget. Les 6 autres stats (PV/2, stat d'attaque, Déf, Rés, Tech, Vit) totalisent **+7 à pied** et **+5 pour l'Écuyer et le Coursier**, la monture ou le vol valant environ 2 points. À la mise à jour, les objets Classe des unités restés aux valeurs de la 0.7.1 prennent les nouveaux modificateurs et les PV actuels suivent le nouveau maximum ; un objet Classe modifié à la main n'est pas touché. Les ennemis du chapitre 1 gardent leurs stats totales.

| Classe | PV | For | Mag | Déf | Rés | Tech | Vit | Mvt |
|---|---|---|---|---|---|---|---|---|
| Soldat | +6 | +1 | −2 | +3 | −1 | +1 | 0 | 5 |
| Écuyer | +6 | +2 | −2 | +1 | −2 | 0 | +1 | 6 |
| Coursier | +6 | 0 | −2 | −1 | −1 | +2 | +2 | 6 |
| Chasseur | +4 | +2 | −2 | −2 | 0 | +3 | +2 | 5 |
| Voleur | +4 | +1 | −2 | −2 | 0 | +3 | +3 | 5 |
| Brute | +10 | +3 | −2 | +2 | −1 | −2 | 0 | 5 |
| Mercenaire | +4 | +2 | −2 | +1 | −2 | +2 | +2 | 5 |
| Sauvage | +8 | +2 | −2 | 0 | −1 | 0 | +2 | 5 |
| Scribe | +4 | −2 | +3 | −2 | +2 | +1 | +1 | 5 |
| Moine | +4 | −2 | +3 | −2 | +3 | 0 | +1 | 5 |
| Apprentie | +4 | −2 | +3 | −2 | +1 | +2 | +1 | 5 |
| Shaman | +4 | −2 | +4 | −1 | +2 | +1 | −1 | 5 |

- Les 12 classes de base sont dans *FE – Catalogue > Classes*. Une fiche retient trois emplacements : **Base**, **Avancée** et **Élite** (onglet Profil).
- Macro **FE – Classe et promotion** (ou *Utiliser* un Magister dans l'inventaire) : sélectionne le jeton, choisis la classe, et tout se fait :

| Cas | Condition | Effet |
|---|---|---|
| Classe de départ | Pas encore de classe, ou niveau 1 | Remplace la classe de base : retire ses modificateurs et ses 2 dés, ajoute ceux de la nouvelle. |
| Promotion | Niveau 10 (Avancée, Magister) ou 20 (Élite, Magister supérieur) ; classe listée dans « Promotions possibles » si ce champ est rempli | Ajoute le bonus de promotion et les dés de la nouvelle classe ; l'ancienne reste dans son emplacement. |
| Magister d'équivalence | Soutien A avec un allié de cette classe (vérifié par le MJ) | Perd les modificateurs et dés de la classe actuelle (et des classes précédentes si la nouvelle est d'un palier inférieur), ajoute ceux de la nouvelle. |

  Le niveau, les stats gagnées, les points libres, les dés achetés, les rangs d'arme et les traits sont conservés. Le Mouvement, les mots-clés de classe (donc le déplacement), le palier (malus de blessure) et les armes maniables suivent la nouvelle classe, et le trait par défaut est ajouté. Le MJ peut ignorer les conditions ou ne pas consommer l'objet. Glisser une classe sur la fiche fait la même chose, sans vérifier les conditions ni consommer d'objet.
- Le compendium du monde **FE – Catalogue** (onglet Compendiums) contient tout le catalogue par dossiers : **Armes** (avec un sous-dossier par catégorie : Épées, Lances, Haches, Arcs, Tomes de Lumière, Tomes de Ténèbres, Tomes d'Anima, Sceptres), Objets, Traits, Classes, Mots-clés. Il est mis à jour à chaque version du module ; les objets que tu y ajoutes ne sont pas touchés.
- Le compendium **FE – Armes** ne contient que les armes, tomes et sceptres, un dossier par catégorie (Épées, Lances, Haches, Arcs, Tomes de Lumière, Tomes de Ténèbres, Tomes d'Anima, Sceptres). Il est verrouillé pour éviter les suppressions par erreur et remis à jour à chaque version (clic droit > Basculer le verrouillage pour le modifier). **FE – Macros** est verrouillé de la même façon.
- Dans un objet Classe, chaque trait déblocable est un **lien vers le compendium** : clique pour l'ouvrir, **glisse-le sur la fiche d'une unité pour le débloquer** (son prix en PM est déduit ; un trait déjà débloqué est refusé).
- L'objet Classe contient ses **modificateurs** (classe de base) ou son **bonus de promotion** (classe avancée ou élite), ses 2 dés, ses armes, son Mouvement, son déplacement, son trait par défaut, ses mots-clés, ses promotions possibles et la liste de ses **traits déblocables avec leur prix en PM** (✓ pour ceux que l'unité possède).
- Les classes avancées et d'élite ne sont pas encore définies : crée un objet Classe (palier Avancée ou Élite) et des objets Trait dont le champ « Classe(s) » contient son nom.
- Les mots-clés (Infanterie, Volant, Cavalier, Blindé, Dragon, Monstre) sont dans *FE – Catalogue > Mots-clés*. Une unité a les mots-clés de sa classe (Coursier → Volant, Écuyer → Cavalier), ceux des objets Mot-clé glissés sur elle et ceux du champ libre. Le champ « Efficace contre » d'une arme se compare à ces clés, et Cavalier, Blindé et Volant donnent le déplacement (Infanterie par défaut, voir 0.32.0).
- À la mise à jour, le module recharge toutes les fiches FE depuis les nouveaux modèles et remplit les valeurs vides (Niveau, Blessures, jetons, bonus).

Glisse un objet du catalogue sur la fiche pour le donner à l'unité.

### Fiche de l'unité sélectionnée (panneau fixe)

Un panneau reste à l'écran et montre l'unité sélectionnée : portrait de l'acteur (l'image de la fiche ; à défaut, ou si c'est l'image par défaut de Foundry, celle du jeton), nom, classe et niveau, PV avec la barre, blessures et Silence, puis trois onglets :

- **Stats** : For, Mag, Déf, Rés, Tech, Vit, Mvt (valeurs en combat), puis Att, Préc, Crit, Esq, Vit. att et Esq. crit avec l'arme équipée et sa portée (sans terrain ni adversaire, comme la fiche) ;
- **Traits** : équipés (★) puis les autres, avec le nombre d'emplacements utilisés ;
- **Inventaire** : armes, tomes, sceptres et objets avec l'icône, l'arme équipée (★) et la durabilité ou les utilisations ; le nom d'un objet lootable est en vert.

Ordre d'affichage : l'unité survolée (réglage « Fiche : unité survolée »), sinon l'unité ciblée (touche **T** ou clic droit > Cibler : c'est ainsi qu'un joueur consulte un ennemi, qu'il ne peut pas sélectionner), sinon l'unité sélectionnée. Chaque joueur voit sa propre fiche. **Alt+U** masque ou réaffiche le panneau.

Réglages propres à chaque joueur : côté de l'écran, écart au bord, écart au haut, largeur et hauteur max. Ils servent à poser le panneau dans la colonne d'un cadre *Wrap a Map* (Landing Page Maker). Réglage du MJ « Fiche complète des unités non possédées » : décoché, les joueurs ne voient que le portrait, la classe et les PV des ennemis.

### Cadre de bataille (plateau autour de la carte)

L'interface fait partie du décor de la scène : elle bouge et zoome avec la carte, comme un plateau de jeu.

1. Agrandis la scène pour laisser une marge autour de la carte, et pose des murs autour de la zone jouable pour que les jetons n'entrent pas dans la marge.
2. Pose une **Tile** par zone, à la taille voulue (elle peut porter ton visuel de fond). Dans sa configuration, choisis la **Zone FE** :
   - **Titre, objectif et tour** : chapitre, objectif, objectif secondaire, tour et phase. Le MJ clique dessus pour les modifier. *FE – Fin de phase* fait avancer la phase et le tour ; *FE – Nouveau chapitre* repart du tour 1.
   - **Liste des unités** : les unités posées sur la scène, avec le portrait de l'acteur (même repli sur l'image du jeton que la fiche) et les PV, et un onglet par camp présent d'après le *Type d'unité* de la fiche (Armée : principaux puis secondaires ; Alliés : neutres ; Ennemis). Les jetons cachés n'apparaissent que pour le MJ (cadre en pointillés). Clic : sélectionne le jeton et centre la caméra (ou affiche seulement sa fiche si tu ne le possèdes pas). Double-clic : ouvre la fiche CSB. La liste défile si elle dépasse la Tile.
   - **Fiche de l'unité** : la fiche de l'unité sélectionnée ou survolée (voir ci-dessus). Sur une scène qui a cette zone, le panneau fixe ne s'affiche pas, et Alt+U ne sert plus : pour cacher une zone aux joueurs, cache sa Tile (le MJ la voit en transparence).
   - **Boutons de macro** : réglages « Cadre : boutons des joueurs » et « Cadre : boutons du MJ », au format `Libellé=Nom de la macro; …`.
3. Une unité qui attaque ou utilise un sceptre est **grisée** (sur la carte et dans la liste) jusqu'au début de la phase suivante de son camp.

Chaque joueur a sa propre vue : sa sélection, sa fiche et son onglet de liste. Le titre, le tour, la phase et les unités grisées sont les mêmes pour tous.

Réglages : « Cadre de bataille sur les Tiles » (MJ), taille du texte en fraction de case, fond sombre ou transparent (pour laisser voir l'image de la Tile), et « Cadre : le masquer pour moi » (chaque joueur).

#### Bannière de phase (0.30.0)

À chaque changement de phase ou de tour (*FE – Fin de phase*, *FE – Nouveau chapitre* quand on n'était pas déjà au tour 1, ou le MJ qui modifie le tour ou la phase dans le titre), une bannière plein écran s'affiche chez tout le monde, comme dans Fire Emblem : un bandeau **bleu** « Phase Joueur » ou **rouge** « Phase Ennemie » traverse l'écran avec le numéro du tour, puis repart (environ 2,5 s, sans bloquer les clics). Elle ne s'affiche que pour les joueurs qui regardent la scène concernée. Modifier seulement le chapitre ou l'objectif ne la rejoue pas. Chacun peut la couper pour lui : *Paramètres > FE Tactique > Bannière de phase*. Pour la rejouer à la main : `game.modules.get("fe-tactique").api.phaseBanner()` (ou `phaseBanner("ennemis", 3)`).

#### Fenêtre flottante (chaque joueur)

Chaque joueur peut afficher le cadre de bataille dans une fenêtre sur son propre écran, même si la marge de la carte est hors de vue (ou sans aucune Tile de cadre) : bouton **échiquier** dans les outils des jetons, **Alt+B**, ou macro *FE – Cadre de bataille (fenêtre)*. Les autres joueurs ne voient rien changer.

- La fenêtre contient, de haut en bas : titre, objectif et tour ; liste des unités (onglets par camp) ; fiche de l'unité sélectionnée ; boutons de macro. Tout marche comme sur les Tiles (clic sur une unité pour la sélectionner et centrer la caméra, double-clic pour la fiche CSB, clic sur le titre pour le MJ).
- Glisse la barre de titre pour la déplacer, tire le coin en bas à droite pour la redimensionner, ▁ pour la réduire à sa barre de titre, ✕ pour la fermer. Position, taille et état ouvert/fermé sont gardés pour ton poste, d'une session à l'autre.
- Tant que la fenêtre est ouverte, le panneau fixe de la fiche de l'unité ne s'affiche pas (la fiche est déjà dans la fenêtre).
- Réglage propre à chaque joueur : « Cadre de bataille en fenêtre flottante ».

### Menu d'action (Alt+A)

Sélectionne une de tes unités et appuie sur **Alt+A** : la liste de ses actions s'affiche à côté du jeton, comme dans un tactical RPG. Le menu ne propose que ce que l'unité peut faire depuis sa case :

| Entrée | Quand elle apparaît | Effet |
|---|---|---|
| Attaque | Un ennemi est à portée d'une arme utilisable | Choisis la cible : la fenêtre de prévision s'ouvre (comme *FE – Attaquer*), les armes seulement. |
| Soin (ou Sceptre) | Un sceptre utilisable et une cible valable à portée : allié blessé pour Soin/Recouvrement, ennemi pour Silence | Choisis la cible : l'action de sceptre s'ouvre (comme *FE – Utiliser un sceptre*). |
| Visiter | L'unité (camp des joueurs) est sur une case Village pas encore visitée | +10 EXP, message pour le MJ (récompense avec *FE – Loot*), l'unité a agi. |
| Objet | Un objet à utiliser, ou une autre arme à équiper | Utiliser un objet termine l'action ; équiper une arme ne la termine pas. |
| Échanger | Un allié du même camp sur une case voisine | Coche ce que chacun donne : les objets changent de main (arme jamais équipée à l'arrivée). L'échange ne termine pas l'action. |
| Convoi | Unité du camp des joueurs, convoi créé | Ouvre le convoi (🎁 donne l'objet à l'unité sélectionnée). |
| Statut | Toujours | Ouvre la fiche de l'unité. |
| Attendre | Toujours | L'unité a agi : elle est grisée jusqu'à la phase suivante. |

- **Souris** : survole une entrée pour la choisir, clic pour valider, clic droit pour revenir en arrière ; un clic ailleurs ferme le menu.
- **Clavier** : flèches haut/bas pour choisir, **Alt+A** ou **Entrée** pour valider, flèche droite pour ouvrir un sous-menu, **Échap** (ou flèche gauche) pour revenir en arrière ou fermer.
- Une unité qui a déjà agi n'a que **Statut** (et **Réactiver** pour le MJ, en cas d'erreur).
- **Touche** : A seule déplace la vue (ou le jeton) dans Foundry, Ctrl+A sélectionne tous les jetons : le menu est donc sur **Alt+A**, comme les autres raccourcis du module (Alt+B, Alt+F…). Sans unité sélectionnée, Alt+A ne fait rien. Pour une autre touche : *Paramètres > Configurer les contrôles > FE Tactique > Menu d'action de l'unité*. Aussi en macro : *FE – Menu d'action*.

## 4. Ce que le combat applique automatiquement

- Précision = Précision de l'arme + 2 × Tech + 5 × rang ; Esquive = 2 × (Vit − Poids) + terrain ; Attaque = For ou Mag + Puissance + 2 × rang ; Critique = Crit de l'arme + Tech/2 + 5 × rang − Vit/4 de la cible.
- Triangle selon le rang de l'unité (couleurs, magie comprise : rouge = épée et Lumière, vert = hache et Anima, bleu = lance et Ténèbres ; deux armes de même couleur sont neutres) : l'unité avantagée gagne le bonus de son rang dans le type d'arme utilisé, l'unité désavantagée subit le malus du rang de l'adversaire dans son type d'arme. E : rien ; D : 2 Puissance / 4 Précision ; C : 4 / 8 ; B : 6 / 12 ; A : 8 / 16 ; S : 10 / 20. La prévision affiche le bonus ou malus à côté de l'arme.
- Chaque classe de base offre le rang D dans ses types d'arme (champ « Rang offert » de l'objet Classe) ; les fiches existantes sont mises à jour à l'installation.
- Terrain sous chaque unité, lu depuis les Régions.
- 2RN pour toucher (moyenne de deux d100), d100 simple pour le critique, ≥ 100 % touche toujours.
- Efficacité (règle de Fire Emblem 7) : contre une cible visée par « Efficace contre » (ou un volant avec Tir au pigeon), la Puissance de l'arme est triplée. Critique : (Atq − Déf) × 3. Minimum 1 dégât.
- Variantes d'armes physiques (noms de la version française de FE7) : 40 armes en plus des armes de base (bronze, fer, acier, argent), rangées par rang. Armes fines, de jet (portée 1-2), efficaces (Épée longue, Cuiracide, Dracocide, Épieu lourd, Caballucide, Hallebarde, Massue), létales (Crit +30), lames lourdes, Arc court, Arc long (portée 2-3), légendaires de rang S et balistes (portée 3-10 ou 3-15, pas de riposte, à poser par le MJ). Effets spéciaux :
  - **Armes héros** (Épée, Lance, Hache, Arc héros) : deux coups d'affilée à chaque attaque, en attaque comme en riposte (quatre avec la double attaque), 1 durabilité par coup.
  - **Brise-lance, Brise-hache, Brise-lame** : inversent le triangle et doublent son bonus ou malus ; si les deux armes inversent, rien ne change.
  - **Épée-lumière** (magique à 2 cases) et **Épée runique** (toujours magique, rend les dégâts en PV) : Atq = For/2 + Pui + 2 × rang, contre la Rés, sans critique.
  - **Hache noire** : quand elle touche, 30 % de chances (jet d100 affiché dans le chat) que le coup frappe son porteur, avec son Atq contre sa propre Déf.
- Rangement 0.23.0 : à la mise à jour, les armes, tomes et sceptres du module passent dans les sous-dossiers d'**Armes** (compendium et dossier du monde). Les anciens dossiers « Tomes » et « Sceptres » sont supprimés s'ils sont vides ; un objet que tu y avais ajouté à la main y reste.
- Renommage 0.19.0 : les armes de base suivent les noms de FE7 (« Épée de fer » devient « Épée fer »). La mise à jour renomme les objets du catalogue, du compendium et des fiches.
- Double attaque à +6 de Vitesse d'attaque, riposte seulement à portée, armes sans riposte (Fulguration, Purge, Éclipse).
- Durabilité −1 par attaque (option : seulement si elle touche), arme cassée à 0.
- PV, jetons Bouclier/Ailé/Esprit, blessure de l'allié qui tombe (mort au-delà de la limite), ennemi vaincu marqué.
- Traits automatiques : Bouclier, Ailé, Esprit, Boosts, Rage, Miracle, Désespoir, Tir au pigeon, Grande corde, Être des bois, Serment, Duelliste, Forestier (déplacement), Prime (message). Activables dans la prévision, pour l'attaquant comme pour le défenseur, dans un panneau de chaque côté de la fenêtre : Piqué, Spectre, Siphon, Fracas, Surcharge (le recul de Fracas reste au MJ), et les traits à condition Garde ferme (+2 Déf), Charge (+2 For, +5 Préc), Lecture (+5 Mag) et Chasteté (+10 Préc, +3 Mag), à cocher quand la condition est remplie. Chaque panneau liste aussi les traits automatiques et ceux à gérer à la main.
- Animations JB2A via Sequencer. Critique : l'attaquant se charge, impact au sol et secousse de l'écran. Coup raté : le projectile passe à côté.
- Réglage des animations (Paramètres du jeu > Configurer les paramètres > FE Tactique) :
  - « Animations JB2A » : tout couper.
  - « Animations personnalisées (JSON) » : remplacer l'animation d'un type, ex. `{"epee": ["jb2a.greatsword.melee.standard.white"]}`. Clés : epee, lance, hache, arc, anima, lumiere, tenebres, critique, critique_charge, rate, soin, silence. Le chemin se copie depuis la Sequencer Database Viewer (bouton Sequencer dans la barre d'outils > Database).
  - « Décalage de l'impact (ms) » : avance (négatif) ou retarde (positif) le son, les chiffres et le tremblement.
  - « Moment de l'impact par arme (JSON) » : délai depuis le début de l'animation, par type, ex. `{"arc": 900, "hache": 450}`. Défauts : épée et lance 500, hache 600, arc 700, magies 750.
- Nombres flottants qui jaillissent du jeton et rebondissent, visibles par tous : dégâts (blanc), CRITIQUE ! (jaune), Raté (gris), soins (vert). Rendu par Sequencer quand il est actif, sinon par le texte natif de Foundry. Un coup raté n'affiche que « Raté » (l'animation JB2A « Miss » est désactivée par défaut ; clé `rate` des animations pour la remettre). Réglage « Nombres de dégâts sur les jetons », propre à chaque joueur.
- Esquive : quand une attaque rate, le jeton visé fait un pas de côté puis revient sur sa case (effet visuel seulement, sa position ne change pas). Suit le réglage « Animations JB2A ».
- Coup reçu : le jeton touché tremble (plus fort sur un critique). Même réglage.
- Sons, entendus par tous : touché (un des trois sons de dégâts au hasard), critique, raté (souffle), arme brisée, unité vaincue, montée de niveau. Réglages « Sons de combat », « Volume des sons FE » et « Sons personnalisés (JSON) » (clés touche, critique, rate, arme_brisee, mort, niveau, point, coffre ; « point » = chaque point gagné pendant l'animation de montée de niveau). Fichiers dans `assets/sounds/`. Chaque joueur précharge tous les sons (sons personnalisés compris) à l'ouverture du monde, et l'animation de montée de niveau attend que son jingle et le son de point soient chargés avant de démarrer.
- Convoi (modèle « FE – Convoi », macro « FE – Convoi ») : acteur partagé par toute l'équipe, créé à l'installation (tous les joueurs en sont propriétaires). En-tête : or, chapitre, renommée, nombre d'objets. Onglets : Tout, Armes, Tomes, Sceptres, Objets, Traits et classes, Suivi (6 compteurs à nom libre et journal de l'équipe). Colonne 📦 de l'inventaire d'une unité : envoie l'objet au convoi ; colonne 🎁 du convoi : donne l'objet au jeton sélectionné. L'or du Loot et des Primes (+25) arrive automatiquement au convoi.
- Macro « FE – Générer un ennemi » (MJ) : classe et niveau, plus en option nom, difficulté (Facile, Normal, Difficile, Extrême), boss, croissance (moyenne attendue ou lancée aux dés), comportement, arme principale et arme en plus, objet porté (aléatoire, aucun ou au choix, lâché à sa mort) et pose du jeton au centre de l'écran. Mêmes règles que les joueurs : stats de classe, 3 points libres dans les stats de classe, une montée par niveau avec les réserves de dés (1 par stat + dés de classe, +1 dé de classe tous les 10 niveaux, dans la limite du niveau). Équipement : bronze jusqu'au niveau 4, fer 5-9, acier 10-29, argent 30+ ; rang d'arme D, C au 10, B au 20, A au 30. Difficulté : croissance ×0,75 / ×1 / ×1,25 / ×1,5 et −1 / 0 / +1 / +2 à toutes les stats (Difficile et Extrême : un dé de plus par stat). Boss : +3 partout, +8 PV, croissance +25 %, un dé et un rang d'arme de plus. L'ennemi est créé dans le dossier « Ennemis générés », en Ennemi, jeton non lié (duplicable). Le comportement s’affiche en bas du jeton pour le MJ seulement ; la macro « FE – Comportement » le change ensuite. Un objet « lâché à sa mort » est coché Lootable.
- Case **Lootable (MJ)** dans la fiche des armes, tomes, sceptres et objets, visible du MJ seulement : quand un ennemi tombe, tous ses objets lootables partent dans un message Loot (bouton « Récupérer »), une seule fois (la case se décoche). Dans l'onglet Inventaire du panneau de l'unité, leur nom s'affiche en vert. En script : `api.createEnemy({ classe: "Brute", niveau: 5, boss: true })`.
- Personnage principal (Type « Personnage principal » sur la fiche, comme les lords) : +3 PV max et 2 dés libres de plus à placer (6 au lieu de 4 par défaut). Les PV actuels gagnent +3 une seule fois quand l'unité devient principale (les fiches déjà principales les reçoivent à la mise à jour du module).
- Cut-in de critique avec Cinematic Cut-ins (s'il est actif) : portrait de l'attaquant, « CRITIQUE ! », l'arme et les dégâts, diffusé à tous au moment de l'impact. Réglages « Cut-in sur les critiques », « Thème du cut-in de critique » (impact par défaut ; blitz, brush, cinematic…) et « Durée du cut-in de critique ».
- Critique et autres modules : réglage « Macro de critique » (nom d'une macro lancée à chaque critique avec attacker, target, actor, token, weapon, strike) et crochet `Hooks.on("feTactique.critique", ({ attacker, target, weapon, strike }) => …)`. Modèle : macro-critique-cutin.js.
- Macro « FE – Loot » (MJ) : glisse des objets (barre latérale ou compendium) dans la fenêtre, règle les quantités, l'or et la présentation (préréglages : coffre, ennemi vaincu, village, trouvaille, récompense, marchand, ou texte libre). Le message du chat porte un bouton « Récupérer » : le premier joueur qui clique donne le butin au jeton qu'il a sélectionné. Son du coffre, et le chat annonce ce qui a été gagné. Les armes arrivent non équipées ; l'or va au convoi.
- Résultat détaillé dans le chat, avec les dés.

- Soutiens : chaque panneau de la prévision propose un partenaire de soutien (voir plus bas) ; son bonus s'affiche sous le terrain (🤝) et dans le message de combat.

Restent manuels : les autres traits (Mur de boucliers, Interposition, Vétéran…), la montée des rangs de soutien (macro *FE – Soutiens*), Booster et Magister (le Booster est appliqué, le Magister est seulement annoncé).

### Expérience (règle du 29/11/2026)
100 EXP font un niveau ; la macro *FE – Montée de niveau* retire 100 EXP. L'**écart** est le niveau de l'adversaire moins celui de l'unité.
- **Combat** (réglage « EXP automatique », activé par défaut) : à la fin de chaque combat, en phase joueur comme en phase ennemie, chaque unité de joueur encore debout gagne 10 + écart (entre 1 et 20), ou 20 + 2 × écart pour un kill (entre 5 et 40). Les lignes d'EXP s'ajoutent au message de combat.
- **Sceptre** : 15 + écart (entre 5 et 25), avec comme adversaire le niveau moyen des ennemis de la scène.
- **Action générique, objectif secondaire, belle action** : macro *FE – Gain d'EXP*.
- **Fin de carte** : macro *FE – Fin de carte (EXP)*, +50 par unité déployée, et le pool d'objectif principal (30 × nombre d'unités de rôle principal ou secondaire) dans la case « Pool d'EXP » du convoi.
- **100 EXP** : dès qu'une unité atteint 100 EXP (ou en a encore 100 après une montée), un message apparaît dans le chat avec le bouton **Monter de niveau**. Seuls le MJ et le joueur de l'unité peuvent le cliquer ; il lance la même chose que la macro.
- **Pool** : macro *FE – Pool d'EXP*. Prix d'1 EXP selon l'écart avec le niveau moyen de l'armée : 1 sous la moyenne, 2 de la moyenne à +1, 4 de +2 à +3, 8 de +4 à +5, 16 au-delà. Un achat qui fait passer un niveau paie chaque tranche au prix de son niveau.

### Soutiens (règle du 02/12/2026)
Deux unités liées par un soutien se renforcent quand elles combattent côte à côte. Chaque unité offre **le même bonus à tous ses partenaires** ; ce bonus est son *profil de soutien*, multiplié par le rang de la relation.

**Relations et rangs**
- Le MJ définit l'arbre des relations : qui peut se lier avec qui (macro *FE – Soutiens*). Toutes les unités peuvent avoir des soutiens. Une relation commence « possible » (pas encore de bonus).
- Rangs : **C** (×1), **B** (×2), **A** (×3), **S** (×4). Le rang S est **unique** : une unité n'a qu'un partenaire S. Plus tard, il pourra donner un bonus propre à ce couple.
- Le rang A permet le Magister d'équivalence (passer dans la classe du partenaire).

**Monter un rang**
- À la fin de chaque chapitre, l'armée gagne **1 rang de soutien**, **+1 si l'objectif secondaire est rempli** (la macro *FE – Fin de carte* le rappelle dans le chat). Les joueurs choisissent les paires qui montent d'un cran : possible → C → B → A → S.
- Une paire monte d'**au plus un rang par chapitre**, et seulement si **ses deux unités étaient déployées au dernier chapitre**.
- Chaque rang gagné donne lieu à une **conversation** jouée au camp (scène visual novel).

**Profil de soutien** (onglet Soutiens de la fiche)

| Ligne | Coût d'une amélioration | Bonus par amélioration et par rang | Plafond au niveau 1 |
|---|---|---|---|
| Esquive | 1 point | +3 Esq | 2 |
| Précision | 1 point | +3 Préc | 2 |
| Critique | 1 point | +3 Crit | 2 |
| Puissance (For/Mag) | 2 points | +1 Atq | 1 |
| Protection (Déf/Rés) | 2 points | +1 Déf et +1 Rés | 1 |

- **2 points de soutien au niveau 1**, puis **3 PM le point** (macro *FE – Acheter un point de soutien*). Des traits de classe pourront en donner : case « Points en plus » de la fiche.
- Plafond par ligne : **+1 amélioration aux niveaux 10, 20 et 30** (5 au maximum pour Esq/Préc/Crit, 4 pour Puissance/Protection). La fiche signale les points en trop et les plafonds dépassés.
- Exemple : un Soldat avec 2 améliorations d'Esquive et 1 de Protection offre +6 Esq et +1 Déf/Rés au rang C, +18 Esq et +3 Déf/Rés au rang A.

**En combat**
- L'attaquant choisit **un seul partenaire** parmi ses alliés **à 2 cases ou moins** (du même camp, debout, avec une relation de rang C ou plus). Le défenseur choisit aussi le sien.
- Dans la fenêtre *FE – Attaquer*, la liste « Soutien » de chaque panneau propose ces partenaires avec leur bonus (le plus haut rang est présélectionné, « Aucun » possible). Le bonus choisi s'affiche sous le terrain de l'unité (🤝) et s'ajoute aux chiffres de la prévision et du combat.
- Le bonus des soutiens ne se cumule pas : une unité ne reçoit que celui de son partenaire choisi.

### Animation de montée de niveau
Après la macro *FE – Montée de niveau* ou le bouton du chat, tous les joueurs voient l'écran : le jingle de montée de niveau part avec le bandeau « Niveau supérieur » et le portrait en biais à droite ; une fois le jingle fini, les réserves de d6 de chaque stat roulent ligne par ligne. Chaque 6 s'allume dès qu'il tombe et fait aussitôt gagner sa ligne (+1, +2 en PV) avec le son « point » : la valeur monte, la jauge s'allonge en or et le compteur ▲ +X augmente. À la fin : nombre de six, points gagnés et PM (malchance + palier). Un clic ferme l'écran.
- **Cadrage du portrait** : lien « 🖼 Cadrer le portrait de montée de niveau » sous la barre de PV de la fiche, ou macro *FE – Cadrer le portrait*. Image (par défaut celle de l'acteur), zoom, position horizontale et verticale, miroir ; glisser le portrait dans l'aperçu le déplace, la molette zoome, « Voir l'animation » la joue avec un lancer d'essai. Enregistré dans l'acteur.
- Réglages « Animation de montée de niveau » (activée par défaut) et « Durée d'affichage après l'animation » (4 s, 0 = jusqu'au clic).
- Le haut des jauges vaut 60 en PV et 30 pour les autres stats, agrandi si la valeur s'en approche.

### Scènes RP (Visual Novel Maker)
Le module payant [Visual Novel Maker](https://foundryvtt.com/packages/visual-novel-maker) de GlitchSmith gère la scène, la boîte de dialogue, les expressions et le Director. FE Tactique s'y branche par son API publique :
- **Lien « 🎭 Mettre en scène (visual novel) »** sous la barre de PV de la fiche, visible seulement si VNM est actif : place l'unité sur la scène. Macro équivalente : *FE – Mettre en scène (visual novel)*, pour les jetons sélectionnés.
- Le MJ lance d'abord une session dans le **Director** (clap dans les contrôles de jetons). En impro, chacun choisit son personnage comme orateur dans le chat et ses messages s'affichent dans la boîte de dialogue.
- Les expressions se règlent dans VNM, sur chaque acteur (*GlitchSmith > VN Portrait Config*). Convention conseillée pour les noms d'expression : `neutre`, `joie`, `colere`, `tristesse`, `surprise`, `blesse`.

#### Thème « Parchemin » de la boîte de dialogue
Les images sont fournies dans `modules/fe-tactique/assets/vn/` (PNG transparents, en double résolution). La police **Alegreya** est ajoutée aux polices de Foundry par le module.
Dans VNM : *Réglages > Dialogue Theme : Custom*, puis *Outils > Advanced Overlay Editor*. Pour chaque élément :

| Élément VNM | Image (normal / survol / clic) | Texte |
|---|---|---|
| Dialogue Box | `boite.png` | Alegreya 24, couleur `#2a2116`, marge intérieure 40 px à gauche et à droite, 30 px en haut |
| Nameplate | `nom.png` | Alegreya gras 22, couleur `#ffe9a6`, centré |
| Advance Cursor | `curseur.png` | — |
| Choice Panel (boutons) | `choix.png` / `choix-survol.png` / `choix-clic.png` | Alegreya gras 20, couleur `#2a2116` (survol `#ffe9a6`, clic `#14305f`) |
| Prompt Bubble | `bulle.png` | Alegreya gras 18, couleur `#2a2116` |

La boîte fait 880 × 150 (cadre de 10 px autour pour l'ombre) : si VNM l'étire, garde à peu près ce rapport pour que les étoiles des coins restent rondes. Maquette : `maquettes/theme-visual-novel.html` (variante C) dans les fichiers du projet.

## 5. Terrain et déplacement

**Choisir le terrain d'une Région** : ouvre la configuration de la Région ; sous son nom, la liste **Terrain FE** propose tous les terrains (Automatique = d'après le nom). La liste des noms reconnus, bonus et coûts est aussi dans *Paramètres > FE Tactique > Voir la liste des terrains*.

**Zone à la Fire Emblem** : sélectionne une unité : cases atteignables en bleu (Mouvement, coûts du profil déduit des mots-clés, murs, ennemis bloquants), portée de l'arme équipée en rouge (vert pour un sceptre). La zone se recalcule à la fin de chaque déplacement de l'unité sélectionnée. **Alt+R** sur une unité survolée (ennemie comprise) affiche ou efface sa zone. Réglage « Zone de déplacement et de portée » pour la désactiver.

**Zone ancrée au début de la phase** (activée par défaut) : la zone part de la case où l'unité se trouvait au début de la phase, même après qu'elle a bougé ; on garde sa portée de base sous les yeux et on peut revenir en arrière. Le point de départ est noté au premier déplacement de l'unité dans la phase, et oublié à chaque *FE – Fin de phase* (nouvelle phase = nouveau point de départ) et au retour au tour 1 du cadre de bataille. Pour l'activer ou la désactiver en pleine partie (MJ) : bouton **ancre** dans la barre d'outils des jetons, macro *FE – Zone ancrée (on/off)*, ou réglage « Zone ancrée au début de la phase ». Le changement s'applique tout de suite chez tous les joueurs. Sans la macro *FE – Fin de phase*, la phase ne change pas et la zone reste ancrée : utilise *FE – Réancrer les zones* si besoin.

**Réinitialiser le mouvement (0.32.0)** :
- **Une unité** : clic droit sur le jeton (MJ), bouton **⟳** dans la colonne de droite du HUD : sa zone repart de sa position actuelle pour la phase en cours. Si plusieurs jetons sont sélectionnés, tous sont réinitialisés. Même chose avec la macro *FE – Réinitialiser le mouvement (sélection)*. Toute la scène : *FE – Réancrer les zones*.
- **Renforts hors du plateau** : un jeton qui attend dans la marge grise de la scène (hors de la carte) n'a pas de point de départ. Quand on le pose sur la carte, son point de départ est la case où il arrive, plus la position d'attente.
- **Retour à un tour précédent** : chaque changement de tour ou de phase (*FE – Fin de phase*, *FE – Nouveau chapitre*, ou le MJ qui modifie le tour ou la phase dans le titre du cadre de bataille) ouvre une nouvelle phase. Revenir au tour 2 ne reprend donc plus les positions notées la première fois au tour 2 : les zones partent des positions actuelles.

**Filtre de terrain (propre à chaque joueur)** : le bouton **calques** dans la barre d'outils des jetons (aussi **Alt+F** ou la macro *FE – Filtre de terrain (on/off)*) colore chaque case selon son terrain, lu dans les Régions comme pour les coûts de déplacement. L'affichage est local : chaque joueur et le MJ l'allument ou l'éteignent pour lui seul, les autres ne voient rien. Opacité 50 % par défaut, réglable dans *Paramètres > FE Tactique > Filtre de terrain : opacité* (réglage personnel). Les plaines restent sans couleur (réglage « colorer les plaines » pour les teinter aussi). Une légende en bas de l'écran liste les couleurs des terrains présents sur la carte (réglage pour la masquer). Le filtre se redessine quand le MJ crée, modifie ou supprime une Région, et reste sous la zone bleue et rouge de l'unité sélectionnée.

**Zone de danger ennemie (propre à chaque joueur, 0.29.0)** : le bouton **crâne** dans la barre d'outils des jetons (aussi **Alt+D** ou la macro *FE – Zone de danger (on/off)*) colore en violet toutes les cases que les ennemis peuvent attaquer ce tour, comme dans Fire Emblem. Pour chaque jeton **Hostile** visible : ses cases atteignables (Mouvement, coûts du terrain selon son profil, murs, tes unités qui bloquent le passage) puis la portée de **toutes** les armes et tous les tomes qu'il peut manier (pas les sceptres, ni une arme cassée, ni un tome sous Silence). Un ennemi au comportement *Immobile* ne compte que depuis sa case ; un ennemi à 0 PV, caché par le MJ ou hors de ta vision ne compte pas. La zone se redessine quand un jeton bouge, apparaît ou disparaît, quand une fiche ou une arme change, et quand le MJ modifie les Régions ou les murs. Affichage local : chacun l'allume pour lui seul. Opacité 30 % par défaut (*Paramètres > FE Tactique > Zone de danger : opacité*). Elle se place au-dessus du filtre de terrain et sous la zone bleue et rouge de l'unité sélectionnée.

| Terrain | Couleur |
|---|---|
| Forêt | vert foncé |
| Colline | olive |
| Montagne | brun |
| Fort | violet |
| Trône | or |
| Porte | rouge |
| Village | orange |
| Route | sable |
| Pont | bois |
| Rivière | bleu clair |
| Gué | cyan |
| Eau profonde | bleu foncé |
| Mur | gris anthracite |
| Plaine (si activé) | vert pâle |

**Diagnostic** : survole une case et appuie sur **Alt+T** (raccourci modifiable dans *Configurer les contrôles*) : le module affiche le terrain reconnu, les Régions qui couvrent la case et le coût pour le jeton sélectionné.

**Aedif's Tactical Grid** : la grille tactique est désactivée par défaut sur tous les calques. Active-la dans *Paramètres > Tactical Grid > World Settings > Enable Grid* (calque Tokens), ou appuie sur **G** avec le calque des jetons actif.

Une Région donne son terrain par son **nom** : `Forêt`, `Colline`, `Fort`, `Trône`, `Porte`, `Village`/`Maison`/`Église`, `Rivière`, `Gué`, `Montagne`, `Eau profonde`, `Mur`/`Bâtiment`, `Pont`, `Route`. Les cases sans Région sont des plaines. Le coût de chaque case suit la table À pied / Lourd / Monté / Monté lourd / Volant du document de conception, à partir du **profil** déduit des mots-clés de l'unité ; l'infranchissable est bloqué. Paramètre du module pour désactiver.

## 6. Scène du chapitre 1

1. Crée une scène avec comme image de fond (en v14, le fond du niveau de la scène) `modules/fe-tactique/assets/maps/chap1-carte-foundry.png` (1600 × 1200), grille carrée de **100 px**, distance de grille 1 (unité « case »), sans marge de grille décalée.
2. Ouvre-la, lance **FE – Préparer le chapitre 1**.
3. Le module ajoute les Régions (montagnes, forêts, collines, rivière, grenier en fort, bâtiments, maisons et église) et 14 unités dans le dossier « FE – Chapitre 1 » : les 3 personnages des joueurs (stats de classe, à compléter : 3 points libres, 4 dés libres, 5 PM), Ysaline cachée dans l'église, Bram (recrutable, hostile au départ) et les 9 bandits.
4. Donne la propriété des 3 personnages à tes joueurs (et celle d'Ysaline et de Bram quand ils sont recrutés : pour Bram, passe aussi son Type à « Personnage secondaire » dans l'onglet Profil, son jeton devient amical et bleu).

La macro ne modifie pas une unité qui existe déjà dans le dossier « FE – Chapitre 1 ». Pour repartir d'une carte propre (après un test, ou pour prendre les stats de la dernière version) : supprime les jetons de la scène et les acteurs ennemis du dossier, puis relance la macro. Garde les 3 personnages des joueurs s'ils ont déjà placé leurs points.

Les ennemis gardent leurs stats du scénario : leur fiche n'affiche pas « À attribuer ».

## 7. Checklist de test (environ 20 minutes)

1. **Installation** : la fenêtre d'installation apparaît, les 6 modèles, le catalogue et les macros existent.
2. **Fiche** : ouvre `Mercenaire` (avant de placer ses 3 points libres). Onglet Combat : Attaque 11, Précision 109, Esquive 14 et Critique 3 avec l’Épée bronze (rang D offert par la classe) (le Bronze a −5 au critique, plancher 0). Si une valeur affiche `?` ou `ERROR`, note-la.
3. **Équiper** : clique l'étoile d'une autre arme : une seule reste équipée, le badge du jeton change. Le jeton de l'Écuyer montre en plus la petite tête de cheval au-dessus de son badge d'arme, celui du Coursier l'aile.
4. **Prévision** : Mercenaire adjacent au Bandit (H9) : la fenêtre annonce 8 dégâts à 100 %, riposte 6 à 66 %, ▲ +2 Atq +4 Préc côté Mercenaire.
5. **Combat** : clique Attaquer : animation, PV du Bandit −8, durabilité 49/50, message de chat avec les dés.
6. **Distance** : Apprentie à 2 cases du Bandit : pas de riposte (hors de portée).
7. **Terrain** : Mercenaire contre Garrec sur le grenier : 5 dégâts à 94 %, riposte 10 à 63 %.
8. **Déplacement** : glisse l'Écuyer (Monté) vers une forêt : la règle compte 3 par case de forêt ; vers la rivière, 5 ; un chemin vers une montagne est refusé.
9. **Jetons** : crée un Soldat avec *FE – Nouvelle unité* (il reçoit le trait Bouclier), fais-le frapper par un ennemi : son jeton Bouclier monte, le compteur s'affiche sur le jeton (Status Icon Counters).
10. **Chute** : mets un personnage à 1 PV et fais-le attaquer : il reçoit une blessure, le malus s'affiche.
11. **Montée de niveau** : sélectionne un jeton, lance la macro : l'animation se joue (aussi chez un joueur connecté), dés dans le chat, stats et PM mis à jour. Clique sur « Cadrer le portrait » dans la fiche, déplace et zoome, « Voir l'animation », Enregistrer. Donne +100 EXP avec *FE – Gain d'EXP* : le message avec le bouton Monter de niveau apparaît.
12. **Joueur** : connecte-toi en joueur et attaque un ennemi : les PV de l'ennemi changent (le MJ doit être connecté).
13. **Fiche de l'unité** : sélectionne le Mercenaire : le panneau à droite montre Att 11, Préc 109, Crit 3 et l'Épée bronze dans l'onglet Inventaire. Attaque : les PV du panneau baissent. Survole le Bandit : sa fiche s'affiche, puis revient au Mercenaire. Alt+U le masque.
14. **Cadre de bataille** : pose quatre Tiles dans la marge et choisis leur Zone FE. Le cadre apparaît dessus et suit la caméra. Clique sur une unité de la liste : elle est sélectionnée et la caméra la centre. Attaque : l'unité est grisée. *FE – Fin de phase* deux fois : tour 2, phase joueur, l'unité redevient normale.
15. **Fenêtre du cadre** : en joueur, appuie sur Alt+B : la fenêtre apparaît avec le titre, la liste, la fiche et les boutons. Déplace-la, agrandis-la, recharge la page (F5) : elle revient au même endroit. Clique le Mercenaire dans la liste : il est sélectionné. Le MJ (autre fenêtre) ne voit pas la fenêtre. ✕ la ferme.
16. **Expérience** : Mercenaire (niveau 1) attaque un Bandit de niveau 1 sans le tuer : le message de combat ajoute « +10 EXP ». Un kill donne +20. *FE – Fin de carte (EXP)* : +50 aux unités de joueur de la scène et le pool apparaît dans le convoi ; *FE – Pool d'EXP* le dépense et affiche le coût.

17. **Soutiens** : ouvre l'onglet Soutiens du Mercenaire, mets 2 en Esquive (2 / 2, À placer 0, Rang A : +18). Sur la fiche d'une autre unité de joueur, *Gérer les soutiens* : ajoute le Mercenaire au rang B. Place-la à 2 cases du Mercenaire et fais-la attaquer : le panneau de l'attaquant propose « Mercenaire (B) : +12 Esq », la ligne 🤝 apparaît et la précision de l'ennemi baisse de 12. Choisis « Aucun » : le bonus disparaît.
18. **Zone ancrée** : sélectionne le Mercenaire, déplace-le de 2 cases : la zone bleue et rouge reste centrée sur sa case de départ. Clique le bouton ancre (outils des jetons) : la zone se recentre sur lui. Réactive-le, puis *FE – Fin de phase* deux fois : au tour suivant, la zone part de sa nouvelle position. Vérifie la même chose en joueur.
19. **Filtre de terrain** : en joueur, clique le bouton calques des outils des jetons : les forêts, collines, montagnes, rivière, maisons et le grenier se colorent à 50 %, la légende apparaît en bas. Le MJ (autre fenêtre) ne voit rien changer. Change l'opacité dans les réglages : le filtre se redessine. Alt+F l'éteint.
20. **Scène RP** (si Visual Novel Maker est actif) : lance une session dans le Director, puis clique « 🎭 Mettre en scène » sur la fiche du Mercenaire : il apparaît sur la scène. Sans VNM, le lien est caché.

21. **Menu d'action** : sélectionne le Mercenaire à côté d'un Bandit et appuie sur Alt+A : Attaque, Objet, Statut, Attendre. Flèche bas, Échap : le menu se ferme. Alt+A, clic sur Attaque, clic sur le Bandit : la prévision s'ouvre. Place un allié à côté : Échanger apparaît ; donne-lui une Vulnéraire. Alt+A puis Attendre : l'unité est grisée. A seule déplace toujours la vue.

22. **Journal des règles** : en joueur, onglet Journaux > FE Tactique > FE – Règles du jeu : 17 pages, les tableaux s'affichent. La macro *FE – Règles du jeu* ouvre le même journal.

23. **Zone de danger** : en joueur, appuie sur Alt+D : les cases autour des Bandits se colorent en violet (Mouvement + portée de la hache, forêt plus chère). Le MJ ne voit rien. Déplace un Bandit (MJ) : la zone suit. Mets Bram en *Immobile* : sa zone se réduit aux cases voisines. Survole un Bandit : sa barre de PV apparaît, aussi pour le joueur. Alt+D l'éteint.

24. **Bannière de phase** : MJ et un joueur connectés sur la même scène. *FE – Fin de phase* : le bandeau rouge « Phase Ennemie, Tour 1 » traverse l'écran chez les deux. Encore une fois : bandeau bleu « Phase Joueur, Tour 2 ». Clique sur le titre du cadre et change seulement l'objectif : pas de bannière. Coche « Bannière de phase » à non chez le joueur : il ne la voit plus, le MJ si.

25. **Réinitialiser le mouvement** : en phase joueur, déplace une unité de joueur de 3 cases : sa zone reste à son point de départ. Clic droit sur son jeton, bouton ⟳ : la zone repart de sa case actuelle. Pose un jeton d'unité dans la marge grise hors de la carte, puis glisse-le sur la carte : sa zone part de sa case d'arrivée. Fais *FE – Fin de phase* deux fois, puis clique sur le titre du cadre et remets le tour d'avant : les zones partent des positions actuelles, pas de celles de la première fois.

Note les points qui ne marchent pas (avec le message de la console F12 si possible) : je corrigerai.

## 8. Limites connues

- Les règles de mouvement natives de Foundry v14 affichent le coût mais n'empêchent pas de dépasser le Mouvement : c'est au joueur de s'arrêter à temps.
- Les unités de plus d'une case ne sont pas gérées par le calcul de distance (Manhattan sur la case en haut à gauche).
- Les PV ne sont pas plafonnés à 50 (seules les stats de combat le sont).
- Une Région posée à la main doit avoir un nom de terrain reconnu.
