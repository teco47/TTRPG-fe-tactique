# FE Tactique : guide du MJ

Ce guide explique comment préparer et mener une partie dans Foundry. Les règles du jeu sont dans le journal **FE – Règles du jeu**, livré avec le système. Les nouveautés de chaque version sont dans [SYSTEME.md](SYSTEME.md).

Sommaire : [Installer](#installer) · [Créer les unités](#créer-les-unités) · [Préparer une bataille](#préparer-une-bataille) · [Jouer une bataille](#jouer-une-bataille) · [Finir un chapitre](#finir-un-chapitre) · [Mener un intermède](#mener-un-intermède) · [Régler le jeu](#régler-le-jeu) · [Macros](#macros) · [En cas de problème](#en-cas-de-problème)

## Installer

Il faut **Foundry VTT v14**.

1. Dans Foundry ou The Forge, choisis *Installer un système* et colle cette adresse :
   `https://raw.githubusercontent.com/teco47/TTRPG-fe-tactique/main/system.json`
2. Crée un monde avec le système **FE Tactique**.
3. À la première ouverture, accepte la fenêtre d'installation. Elle crée le dossier de macros **FE Tactique** et le **convoi**.

Le catalogue, les macros et les règles sont dans l'onglet *Compendiums*, dossier **FE Tactique**. Après une mise à jour du système, accepte la fenêtre qui propose de mettre à jour les macros.

### Modules facultatifs

| Module | Ce qu'il ajoute |
|---|---|
| Sequencer, avec JB2A ou BLFX | Les animations de combat |
| Cinematic Cut-ins | Un gros plan sur les critiques |
| Visual Novel Maker | Les scènes de dialogue |
| FE Palettes ([guide](modules/fe-palettes/README.md)) | La recoloration des jetons |

## Créer les unités

### Personnages

*FE – Nouvelle unité* ouvre la fenêtre de création : classe, type, points, d10 libre, crans de dés et joueur. L'unité créée est celle de l'aperçu. Le joueur complète ensuite sa fiche avec ses PM, son profil de soutien et ses goûts.

*FE – Gestion de l'armée* montre toutes les unités dans un tableau. Tu peux y changer le joueur d'une unité et poser les unités choisies sur la carte.

### Ennemis

*FE – Générer un ennemi* crée un ennemi de n'importe quelle classe : de base, avancée (niveau 10 au moins) ou d'élite (niveau 20 au moins).

| Difficulté | Effet |
|---|---|
| Facile | Croissance × 0,75 et −1 aux stats |
| Normal | Croissance d'un personnage |
| Difficile | Croissance × 1,25, +1 aux stats et 1d10 par stat |
| Extrême | Croissance × 1,5, +2 aux stats, 1d10 par stat et 1 rang d'arme |

L'option **Boss** ajoute +3 aux stats, 8 PV, 1d10 par stat et 1 rang d'arme. Un boss est immunisé contre Silence, Sommeil, Folie et Entravé, et on ne peut pas le déplacer.

Pour une classe avancée ou d'élite, le **parcours** dit par quelles classes l'ennemi est passé (Soldat › Chevalier › Général). Il cumule leurs stats, leurs dés et leurs traits par défaut, comme un personnage promu dès le niveau requis. Le parcours conseillé est déjà choisi. L'arme suit la meilleure stat d'attaque de l'ennemi, sauf si tu en choisis une.

Tous les 10 niveaux, un ennemi place 3 crans dans les stats de sa dernière classe.

Le **comportement** s'affiche sur le jeton et te rappelle comment jouer l'ennemi. Il n'est pas automatique. *FE – Comportement* le modifie.

| Comportement | Conduite |
|---|---|
| Fonce | Va vers la cible la plus proche et attaque |
| Attend | N'agit que si une cible entre dans sa portée |
| Garde | Reste près de sa zone |
| Immobile | Ne bouge pas, riposte seulement |
| Fuit | Cherche à s'échapper |
| Pille | Va de village en village pour les détruire |

### Soutiens

Sélectionne une unité et lance *FE – Soutiens* pour choisir ses partenaires possibles, modifier un rang ou bloquer une relation (🔒). Le changement s'applique aux deux unités. Les ennemis n'ont pas de soutiens, sauf si tu coches **Soutiens actifs** sur leur fiche.

### Rangs d'arme

Tout le monde commence au rang D. Les rangs C, B, A et S s'achètent avec des PM (4, 6, 8 et 10), un par chapitre et par type d'arme. B et A demandent une classe avancée, S une classe d'élite, et une unité n'a qu'un seul type d'arme au rang S.

Tu peux passer outre : la fenêtre d'achat te laisse choisir un rang bloqué, et l'onglet Stats permet de le régler sans payer.

### Vente de traits

Pendant un interlude, un joueur peut vendre un trait depuis sa fiche. Il récupère son prix moins 1, 2 ou 3 PM. Toi, tu peux le faire à tout moment. Supprimer un trait payé rembourse tout : cette action t'est réservée.

## Préparer une bataille

1. **Crée la scène** et choisis le type **Bataille**. Il se change ensuite dans la configuration de la scène.
2. **Dessine le terrain** avec des Régions. Une Région prend le terrain indiqué par son nom, comme « Forêt » ou « Colline nord ». Tu peux aussi le choisir dans sa liste *Terrain FE*. Une case sans Région est une plaine.
3. **Vérifie le terrain** avec *FE – Terrain des Régions*, ou affiche-le avec **Alt+F**.
4. **Ajoute la zone de départ** : une Région dont le nom contient « déploiement ». *Poser sur la carte*, dans la gestion de l'armée, y place les unités.
5. **Pose les ennemis.**
6. **Lance *FE – Nouveau chapitre*.** Cette macro repart du tour 1, remet les jetons de traits à leur valeur de départ et tire les Contrats des Assassins.

Les noms reconnus et le coût de chaque terrain sont dans les réglages du système, sous *Terrains reconnus*.

### Le cadre de bataille

Le cadre affiche l'interface autour de la carte. Pose une Tile par élément et choisis sa **Zone FE** dans sa configuration :

- **Titre, objectif et tour** : clique dessus pour le modifier.
- **Liste des unités** : un clic sélectionne l'unité.
- **Fiche de l'unité** : l'unité sélectionnée ou survolée.
- **Boutons de macro** : à choisir dans les réglages du système.

Sans Tiles, **Alt+B** affiche le même cadre dans une fenêtre.

## Jouer une bataille

| Étape | Ce que tu fais |
|---|---|
| Phase des joueurs | Les joueurs utilisent le menu d'action (**Alt+A**). |
| Changer de phase | Lance *FE – Fin de phase*. Elle fait avancer le tour, retire les effets terminés et applique le poison, les soins de terrain et les traits. |
| Phase ennemie | Sélectionne un ennemi, puis **Alt+A**. |
| Unité vaincue | Cache son jeton au lieu de le supprimer : une unité de l'armée compte ainsi toujours comme déployée à la fin de la carte. |
| Unité transportée | Son jeton est caché, sans être supprimé. Pour la libérer à la main, réaffiche son jeton : son porteur n'est plus Alourdi. |
| Village, coffre | Utilise *FE – Loot* pour donner le butin. |
| Dialogue, coffre, porte, belle action | Utilise *FE – Gain d'EXP*. L'EXP d'un village est automatique. |
| Effet particulier | Utilise *FE – Bonus temporaire* pour un bonus ou un malus avec une durée. |
| Bonus dégressif | Il baisse seul à chaque phase de l'unité touchée. Rien à faire. |

Foundry calcule les combats, l'EXP, la durabilité et les soutiens. Il reste à gérer à la main :

- le respect du Mouvement, qui s'affiche sans bloquer le jeton ;
- les traits « à annoncer » et les déplacements après une action, comme Canto ;
- la conduite d'une unité prise de **Folie** : déplace-la vers l'unité la plus proche, alliée ou ennemie. Son menu ne lui propose que la bonne cible ;
- l'arrivée d'une unité prise par **Serres** ou **Enlèvement** ;
- l'obstacle invoqué par **Dôme**.

Pour corriger un déplacement, *FE – Réinitialiser le mouvement* fait repartir la zone de l'unité de sa case actuelle. Pour rendre son action à une unité grisée, choisis **Réactiver** dans son menu d'action.

## Finir un chapitre

Lance *FE – Fin de carte* sur la scène de la bataille et indique les objectifs accomplis. La macro donne l'EXP, remplit le pool, ajoute les points de soutien et fait monter les rangs.

- Donne les 20 EXP de l'objectif secondaire avec *FE – Gain d'EXP*, aux unités qui y ont contribué.
- Les joueurs répartissent le pool avec *FE – Pool d'EXP*.
- Chaque nouveau rang de soutien est l'occasion de jouer une conversation.

La **renommée** du convoi est une valeur libre. Elle n'a aucun effet : utilise-la comme tu veux.

## Mener un intermède

1. **Crée une scène** de type **Interlude** avec l'image de ton choix.
2. **Lance *FE – Préparer l'interlude*.** Choisis les points d'action, les entraînements, les lieux, les plats et les soins, ou clique sur *Tirer au hasard*. Compte environ un point d'action pour deux unités de l'armée.
3. **Coche *Commencer un nouvel intermède*** quand l'armée revient au camp. Chaque unité regagne 1 de motivation, et le point de l'objectif secondaire s'ajoute au total.
4. **Laisse les joueurs composer le programme.** Tout le monde voit le même.
5. **Clique sur *Résoudre*** pour chaque action. Foundry lance les dés et applique les prix et les gains.

La macro peut poser les Tiles des cinq lieux, du panneau et de la barre des unités. Déplace-les et donne-leur une image si tu le souhaites.

### Boutique et forge

1. Lance *FE – Boutique*, puis *Préparer*.
2. Choisis les articles et leur stock. Un stock vide est illimité. Tu peux aussi personnaliser chaque vendeur ou retirer un rayon.
3. Clique sur *Ouvrir aux joueurs*. Ferme la boutique pour la fermer chez eux.

L'onglet *Matériaux* de la boutique et de la fiche du convoi montre les quantités du convoi. Tu peux les changer directement, sans payer.

La revente n'existe pas encore : ajoute l'or au convoi à la main.

## Montée de niveau : la relance discrète

Si aucun dé ne réussit à une montée de niveau, le système relance tous les dés une seule fois. Seul le second tirage s'affiche, dans l'animation comme dans le chat, et les joueurs ne voient pas la relance. Les PM de malchance se comptent sur ce second tirage. Les ennemis générés avec la croissance aux dés suivent la même règle.

## Régler le jeu

Les réglages sont dans *Configurer les réglages*, section du système. Voici ceux qui changent les règles :

| Réglage | Par défaut |
|---|---|
| D10 libres au niveau 1 | 1 |
| Crans libres au niveau 1 | 6 |
| Prix d'un cran de dé | 2 PM : d10 → d8 coûte 2 PM, d8 → d6 4 PM, d6 → d4 6 PM |
| Déduire le prix des traits | Oui. Retirer un trait rembourse ses PM. |
| Un coup raté use l'arme | Oui |
| Soin des forts et trônes | Oui |
| EXP automatique des combats et sceptres | Oui |
| Coûts de déplacement par profil | Oui |
| Seuils des jauges de soutien | 30/45/60/75 |
| Rang S unique | Non |

Les autres règlent l'affichage, les animations et les sons. Certains sont propres à chaque joueur.

### Montée de niveau

L'animation utilise le portrait de l'unité. *FE – Cadrer le portrait* règle le zoom et la position.

### Scènes de dialogue

Avec Visual Novel Maker, *FE – Mettre en scène* place les unités sélectionnées sur la scène. Un thème « Parchemin » est fourni dans `systems/fe-tactique/assets/vn/`.

## Macros

Les raccourcis clavier sont dans la page *Aide-mémoire Foundry* des règles. Les macros marquées **MJ** te sont réservées.

| Combat | Usage |
|---|---|
| Attaquer | Attaquer l'unité ciblée (touche **T**) |
| Menu d'action | Ouvrir le menu de l'unité (**Alt+A**) |
| Utiliser un sceptre | Utiliser un sceptre sur l'unité ciblée |
| Bonus temporaire | Donner un bonus ou un malus avec une durée |
| Fin de phase (MJ) | Passer à la phase suivante |
| Comportement (MJ) | Changer le comportement d'un ennemi |

| Unités et progression | Usage |
|---|---|
| Gestion de l'armée | Voir l'armée, la répartir et la poser sur la carte |
| Nouvelle unité | Créer un personnage |
| Classe et promotion | Choisir une classe ou se promouvoir |
| Montée de niveau | Monter de niveau avec 100 EXP |
| Cadrer le portrait | Régler le portrait de la montée de niveau |
| Gain d'EXP | Donner de l'EXP aux unités sélectionnées |
| Fin de carte (MJ) | Distribuer les gains du chapitre |
| Pool d'EXP | Répartir l'EXP commune |
| Améliorer un dé de stat, acheter un rang d'arme | Dépenser des PM |
| Soutiens | Voir les soutiens, ou les gérer si tu es MJ |

| Carte et affichage | Usage |
|---|---|
| Zone ancrée (MJ) | Afficher les zones depuis la case de début de phase ou depuis la case actuelle |
| Réancrer les zones (MJ) | Prendre les positions actuelles comme départ pour toutes les unités |
| Réinitialiser le mouvement (MJ) | Faire de même pour les unités sélectionnées |
| Filtre de terrain | Colorer les cases selon leur terrain (**Alt+F**) |
| Zone de danger | Montrer les cases que les ennemis peuvent attaquer (**Alt+D**) |
| Terrain des Régions (MJ) | Vérifier et choisir le terrain des Régions |
| Couleurs des jetons (MJ) | Remettre l'apparence des jetons à jour |
| Fiche de l'unité | Afficher ou masquer la fiche rapide (**Alt+U**) |
| Cadre de bataille | Ouvrir le cadre en fenêtre (**Alt+B**) |

| Campagne et MJ | Usage |
|---|---|
| Règles du jeu | Ouvrir le journal des règles |
| Préparer l'interlude (MJ) | Régler l'intermède |
| Boutique | Ouvrir la boutique et la forge |
| Convoi | Ouvrir le convoi |
| Loot (MJ) | Proposer un butin dans le chat |
| Générer un ennemi (MJ) | Créer un ennemi |
| Nouveau chapitre (MJ) | Préparer les unités pour une nouvelle bataille |
| Mettre en scène | Placer les unités dans Visual Novel Maker |
| Exporter la scène (MJ) | Enregistrer la carte et ses unités dans un fichier |
| Régénérer le catalogue (MJ) | Recréer le catalogue dans le monde |

## En cas de problème

| Problème | Solution |
|---|---|
| Une macro manque | Reprends-la dans le compendium **FE – Macros**. |
| Le convoi manque | Lance *FE – Convoi*. |
| Un coût de déplacement est faux | Survole la case et appuie sur **Alt+T** pour voir le terrain reconnu. |
| La zone bleue part du mauvais endroit | Sélectionne l'unité et lance *FE – Réinitialiser le mouvement*. |
| Les animations ne se jouent pas | Vérifie que Sequencer et JB2A ou BLFX sont actifs. |
| Une grande unité est mal gérée | Le système ne gère que les unités d'une case. |
