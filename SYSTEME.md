# FE Tactique : journal des versions

Ce fichier note les changements de chaque version et les points à tester dans Foundry. Pour jouer, lis le journal des règles du système. Pour préparer une partie, lis [GUIDE.md](GUIDE.md).

## 0.24.4 : relecture des règles (01/01/2027)

Demandé par Teco le 01/01/2027 : vérifier que les règles et le guide suivent le système.

- **Règles** : l'aide-mémoire cite la macro par son nom actuel, *FE – Améliorer un dé de stat*. Le reste des règles et du guide était à jour.
- **Spectre** : l'encadré des traits donnait encore 4 Pui à la Griffe spectrale. Il affiche maintenant les valeurs du catalogue (6 Pui depuis la 0.24.0).

## 0.24.3 : ennemis générés à leurs PV maximum (01/01/2027)

Signalé par Teco le 01/01/2027.

- **PV à la création** : une unité de classe avancée ou d'élite perdait les PV de ses classes, parce que la fiche était vérifiée avant de recevoir ses objets Classe. Toute unité créée par le générateur commence maintenant à ses PV maximum, traits compris.
- Les ennemis générés déjà présents sont remis à leurs PV maximum au premier lancement par le MJ. Ceux qui ont été blessés en combat gardent leurs PV.

### Checklist 0.24.3

- [ ] Générer un Général niveau 24 et un Paladin niveau 12 : leurs PV actuels égalent leurs PV maximum, sur la fiche et sur le jeton.
- [ ] Un ennemi d'élite généré avant la mise à jour et jamais blessé est à ses PV maximum ; un ennemi blessé n'a pas changé.

## 0.24.2 : sprites des invocations (01/01/2027)

Demandé par Teco le 01/01/2027.

- **Spectre** : son propre sprite, à la place de l'image du Shaman teintée en bleu et transparente. Il dépasse un peu sur la case du dessus.
- **Élémentaires** (Dryade, Sylphe, Ondine, Gnome, Salamandre) et **drapeau du Héraut** : leurs sprites remplacent les icônes de Foundry. Le Gnome changé en obstacle garde le sien.
- Les invocations déjà posées sont mises à jour au premier lancement par le MJ.

### Checklist 0.24.2

- [ ] Shaman : invoquer un Spectre, il apparaît avec son sprite animé, opaque.
- [ ] Invocateur : Conjuration sur des terrains variés, chaque Élémentaire a le sien.
- [ ] Héraut : planter le drapeau, il a son sprite.

## 0.24.1 : sprites du Maître d'arme (01/01/2027)

Demandé par Teco le 01/01/2027.

- **Maître d'arme** a ses sprites (M) et (F). Toutes les classes ont maintenant le leur.
- Les Maîtres d'arme déjà créés les reçoivent au premier lancement par le MJ, sauf image choisie à la main.

### Checklist 0.24.1

- [ ] Maître d'arme existant : son portrait et son jeton changent après la mise à jour.
- [ ] Générateur d'ennemis : un Maître d'arme a son propre sprite, M ou F.

## 0.24.0 : +2 Puissance sur toutes les armes (01/01/2027)

Demandé par Teco le 01/01/2027 : les combats de niveau 1 duraient trop longtemps.

- Toutes les armes et tous les tomes gagnent **+2 Puissance**, balistes et Griffe spectrale comprises. Luna, Dôme et Éclipse restent à 0.
- Simulation contre des ennemis générés de même niveau : il faut environ 4 coups touchés pour tuer au niveau 1 au lieu de 6, et 2,5 au lieu de 2,7 au niveau 20.
- Les armes **efficaces** triplent leur Puissance : elles font donc 6 dégâts de plus contre leur cible.
- Les armes déjà présentes dans le monde sont mises à jour au premier lancement : objets, fiches, convoi et jetons, **ennemis compris**. Une arme dont la Puissance a été réglée à la main, ou inventée par le MJ, ne change pas.

### Checklist 0.24.0

- [ ] Ouvrir un monde 0.23 sauvegardé : une Épée bronze passe de 2 à 4 de Puissance sur une fiche, dans le convoi et sur un jeton ennemi.
- [ ] Une arme à la Puissance modifiée à la main garde sa valeur.
- [ ] Catalogue et boutique : Épée fer à 7, Flamme à 6, Luna à 0.

## 0.23.3 : un d10 libre à la création (01/01/2027)

Demandé par Teco le 01/01/2027.

- En plus des 6 crans, le joueur ajoute **1d10 dans la stat de son choix**, même dans une stat où sa classe donne déjà un dé.
- Fenêtre de création : un bouton **+ d10** par stat. Sur la fiche : *Modifier les stats*, puis **+**.
- Les personnages existants ont aussi ce d10 à placer : leur fiche l'indique dans *À attribuer*. Les ennemis n'en ont pas.
- Réglage *D10 libres au niveau 1*.

### Checklist 0.23.3

- [ ] Créer un Mercenaire et mettre le d10 libre en Force : 3d10 en Force, puis le réduire avec des crans.
- [ ] Ouvrir une fiche existante : « 1d10 libre » à attribuer ; + en Vitesse le place et le rappel disparaît.

## 0.23.2 : +3 PV par promotion (01/01/2027)

Demandé par Teco le 01/01/2027.

- Les 42 classes avancées et d'élite donnent **3 PV de plus**, en plus de leurs 5 points (3 si elles sont montées ou volantes). Une unité d'élite a donc 6 PV de plus.
- Les fiches des personnages déjà promus sont mises à jour au premier lancement, PV actuels compris. Les ennemis déjà créés ne changent pas ; les nouveaux reçoivent aussi ces PV.

## 0.23.1 : bonus de trois classes (01/01/2027)

Demandé par Teco le 01/01/2027.

- **Sauvage** : Mag −1 (au lieu de −2) et Déf −1 (au lieu de 0).
- **Chevalier** : Déf +2 (au lieu de +3) et Vit +1 (au lieu de 0).
- **Général** : PV +2 (au lieu de +4) et Vit +1 (au lieu de 0).
- Les fiches des personnages de ces classes sont mises à jour au premier lancement. Les ennemis déjà créés ne changent pas.

## 0.23.0 : dés du d10 au d4 (01/01/2027)

Système fixé avec Teco du 31/12/2026 au 01/01/2027. **Sauvegarde le monde avant la mise à jour** : les fiches sont converties au premier lancement.

### Dés et stats

- **Départ** : 20 PV et 5 partout ailleurs, avant les bonus de la classe. Chaque stat a **1d10**.
- **Réussite** : un dé réussit sur sa plus haute face et donne **+1**, PV compris (un 6 de PV donnait +3).
- **Crans** : d10 → d8 coûte 1 cran, d8 → d6 2 crans, d6 → d4 3 crans. **6 crans libres** à la création, puis 2 PM par cran. Il n'y a plus de nombre maximum de dés par stat.
- **Classes** : les 54 classes ont de nouveaux bonus. Chacune donne **2d10** et **+5 points** (+3 si elle est montée ou volante), 1 point valant 2 PV. Les 3 points libres de la création restent.
- **Personnage principal** : 3 crans de plus (au lieu de 2 dés) et toujours +3 PV.
- **Relance discrète** : si aucun dé ne réussit, tous les dés sont relancés une fois. Seul le second tirage est montré et compté.
- **PM** : références inchangées (2, 4, 5, 6), moins le nombre de dés réussis, et 5 PM tous les 5 niveaux.
- **Promotion tardive** : les 2d10 de la classe sont lancés une fois par niveau passé, comme avant.

### Dans Foundry

- Fiche : bouton **Améliorer un dé**. En mode *Modifier les stats*, un clic sur un dé le réduit ; − et + changent le nombre de dés.
- Création : un bouton par dé, avec les crans restants.
- Animation : chaque dé a la forme de sa taille (losange, carré, triangle).
- **Ennemis** : mêmes dés que les personnages, et 3 crans tous les 10 niveaux dans les stats de leur dernière classe.
- Réglages *Crans libres au niveau 1* et *Prix d'un cran de dé*, à la place de *Dés libres* et *Prix d'un dé*.

### Conversion des mondes existants

- Personnages et neutres : base de 20 PV, nouveaux bonus et dés de classe, crans libres à placer. Les stats gagnées en montant de niveau restent ; les PV gagnés sont divisés par 3.
- Les dés achetés sont remboursés 3 PM chacun. Le MJ reçoit la liste des fiches converties dans le chat.
- Les bonus des classes du système sont remplacés, même s'ils avaient été modifiés à la main. Une classe créée par le MJ garde ses bonus et ses deux premiers dés.
- Les ennemis déjà créés gardent leurs stats. Pour profiter des nouvelles valeurs, recrée-les avec le générateur.

### Checklist 0.23.0

- [ ] Ouvrir un monde 0.22 sauvegardé : message de conversion, aucune erreur en console, PV et dés corrects sur chaque fiche.
- [ ] Placer les 6 crans d'un personnage (fiche, *Modifier les stats*) : le compteur tombe à 0 et l'alerte disparaît.
- [ ] Améliorer un dé avec des PM : 2, 4 puis 6 PM, et les crans libres ne bougent pas.
- [ ] Monter de niveau : formes des dés lisibles, dés réussis en doré, même résultat dans le chat.
- [ ] Créer un personnage principal : 9 crans à placer, boutons grisés quand il n'en reste pas assez.
- [ ] Promouvoir une unité au niveau 12 : les 2d10 sont ajoutés et rattrapés sur 2 niveaux.
- [ ] Générer un Général de niveau 24 et un boss : les combats restent équilibrés.

## 0.22.0 : générateur d'ennemis pour toutes les classes (27/12/2026)

Demandé par Teco le 27/12/2026.

- **54 classes** dans *FE – Générer un ennemi*, en trois onglets : base, avancées (niveau 10 au moins) et élites (niveau 20 au moins). Choisir une classe promue relève le niveau si besoin.
- **Parcours** : une classe promue se choisit avec ses classes précédentes (Soldat › Chevalier › Général). Un parcours conseillé est déjà sélectionné. L'ennemi cumule les bonus, les dés et les traits par défaut de ses classes ; les dés d'une promotion comptent dès son niveau requis (10 ou 20). Sa fiche porte tous ses objets Classe.
- **Arme** : une classe qui manie plusieurs types prend celui de sa meilleure stat d'attaque (For ou Mag), puis celui que son parcours a le plus manié. Un sceptre ne sert d'arme principale que si la classe n'a rien d'autre.
- **Rang S** : un seul type d'arme par ennemi, celui de l'arme portée ; les autres restent au rang A.
- Le mode *Personnage* reste limité aux classes de base.
- En script : `createEnemy({ classe: "Général", parcours: "Soldat › Chevalier › Général", niveau: 24 })`.

### Limites connues

- Les ennemis n'ont que leurs traits par défaut : les arts et les traits payants s'ajoutent à la main.
- Maître d'arme n'a pas de sprite : il garde celui de sa classe avancée (ajouté en 0.24.1).

### Checklist 0.22.0

- [ ] Créer un Général de niveau 24 : la fiche a les stats de l'aperçu, trois classes, Bouclier et Forteresse, une lance équipée.
- [ ] Changer le parcours du Général pour Brute › Guerrier › Général : stats, dés et arme (hache) changent dans l'aperçu.
- [ ] Taper 5 comme niveau d'une élite : le champ revient à 20.
- [ ] Créer un Belliciste venu de l'Occultiste (tome) puis du Chevalier vouivre (hache).
- [ ] Attaquer avec un ennemi d'élite : pas de message « ne manie pas ce type d'arme ».
- [ ] Passer en mode Personnage avec une élite choisie : retour à sa classe de base.

## 0.21.0 : nouveaux sprites de toutes les classes (27/12/2026)

Demandé par Teco le 27/12/2026.

- **84 sprites** refaits pour les classes de base, avancées et d'élite, en 24 × 24 ou 24 × 32 px de jeu. Même règle qu'avant : version sans suffixe par défaut, sinon (M), sinon (F), et le champ *Genre* choisit.
- **Classes d'élite** : 23 sur 24 ont leur sprite. **Maître d'arme** n'en a pas encore : l'unité garde celui de sa classe avancée.
- **Assassin** a maintenant une version sans suffixe, qui devient celle par défaut.
- **Échelle des jetons à 1** (au lieu de 0,75). Un sprite 24 × 32 dépasse d'un tiers de case vers le haut, les pieds au même niveau que les autres.
- **Portraits** recadrés sur le personnage (`tools/sprite-portraits.sh`).
- **Mondes existants** : au premier lancement par le MJ, portraits, jetons prototypes et jetons posés sont mis à jour. Les images choisies à la main ne changent pas, et un jeton retourné reste retourné.

### Checklist 0.21.0

- [ ] Monde existant : jetons posés à l'échelle 1, nouveaux sprites, aucune image cassée.
- [ ] Brute et Écuyer côte à côte : pieds au même niveau, l'Écuyer dépasse un peu sur la case du dessus.
- [ ] Promouvoir une unité en élite : portrait et jeton de sa nouvelle classe.
- [ ] FE Palettes : un sprite d'élite passe en Ennemie, Neutre et Grisé.
- [ ] Avec l'anneau dynamique coché, un sprite 24 × 24 et un 24 × 32 restent lisibles.

## 0.20.0 : classes d'élite et révision des règles (27/12/2026)

Règles fixées avec Teco du 26 au 27/12/2026. **Sauvegarde le monde avant la mise à jour** : les fiches sont converties au premier lancement.

### Rangs, dés et PM

- **Le rang E disparaît.** Toutes les unités commencent au rang D, qui ne donne aucun bonus. Attaque, Précision, Critique : C +2/+5/+2, B +4/+10/+4, A +6/+15/+6, S +10/+25/+10.
- **Prix des rangs** : C 4, B 6, A 8, S 10 PM. B et A demandent une classe avancée, S une classe d'élite. Un rang par chapitre et par type d'arme, un seul type d'arme au rang S. Le prix du S ne baisse jamais. Le MJ peut passer outre.
- **3 dés par classe** au lieu de 2, dont deux possibles dans la même stat. Maximum de dés par stat : 4, 6, 8, 10 aux niveaux 1, 10, 20, 30.
- **Un 6 sur un dé de PV donne +3 PV** au lieu de +2.
- **Promotion tardive** : les dés de la nouvelle classe sont lancés une fois par niveau passé depuis le niveau requis (10 ou 20), sans PM.
- **Vente d'un trait** pendant un interlude : son prix moins 1, 2 ou 3 PM. Un trait offert ne se vend pas.

### Combat et états

- **Effets dégressifs** (`scripts/degressif.js`) : les bonus et malus de stats posés sur une unité perdent 1 (5 pour Préc, Esq, Crit) à chaque début de phase de l'unité. Un seul par stat : le plus fort dans le même sens, le nouveau en sens contraire.
- **Folie** : l'unité vise la cible la plus proche, tous camps confondus, sans art, capacité ni trait à choisir.
- **Boss** : immunisés contre Silence, Sommeil, Folie et Entravé, et non déplaçables. Le poison marche.
- **Entravé** (nouvel état) : l'unité ne peut pas se déplacer.
- **Ralliements** : 2 cases, sans le lanceur, +5 (ou +20 en Précision et Esquive), dégressifs.
- **Vision nocturne** coûte 2 PM partout. **Fauchage** devient **Croc-en-jambe**.

### Classes d'élite

- 24 classes d'élite, avec leurs stats, dés, armes et traits, depuis le niveau 20 et un Magister supérieur.
- Leurs capacités sont dans le menu d'action, la prévision et les phases (`scripts/elite.js`) : Guet, Poussée, Postures, Astra, Élémentaires, étendard, Sanctuaire…
- **Mot-clé Décor** : le drapeau du Héraut et l'obstacle du Gnome sont des jetons à détruire, qui ne comptent ni comme alliés ni comme ennemis.

### Migration

- Au premier lancement par le MJ (`scripts/migration.js`) : rang E changé en D, dés et données des classes du système, noms et textes des traits. Les classes créées par le MJ, les niveaux gagnés, les PM et les dés achetés ne changent pas.
- Les fiches existantes ne relancent aucun dé pour les niveaux passés.

### Limites connues

- Les classes d'élite n'ont pas encore de sprite : le jeton garde celui par défaut (ajoutés en 0.21.0).
- Le générateur d'ennemis ne propose que les classes de base (toutes les classes depuis la 0.22.0).
- Serres et Enlèvement : le message du chat rappelle la règle, le joueur place lui-même les jetons.

### Checklist 0.20.0

- [ ] Ouvrir un monde 0.18 ou 0.19 sauvegardé : aucune erreur en console, plus de rang E, 3 dés par classe sur les fiches, traits renommés.
- [ ] Le compendium des classes contient les 24 élites, avec leurs traits.
- [ ] Promouvoir une unité avancée de niveau 23 en élite : 3 lancers de rattrapage, traits par défaut offerts, Magister supérieur consommé.
- [ ] Acheter un rang : le même type d'arme est ensuite bloqué jusqu'au chapitre suivant ; B est refusé à une classe de base ; le MJ peut passer outre.
- [ ] Vendre un trait en interlude, puis essayer sur une carte de bataille : refusé au joueur.
- [ ] Ralliement : les alliés à 2 cases gagnent +5, pas le lanceur ; le bonus descend à +4 à leur phase suivante.
- [ ] Unité en Folie : le menu propose la cible la plus proche, même alliée, et la prévision ne propose ni art ni trait.
- [ ] Sommeil ou Silence sur un boss : sans effet, et le chat le dit. Poison : fonctionne.
- [ ] Tireur d'élite, Guet : tire sur le premier ennemi qui termine son déplacement à portée pendant la phase adverse.
- [ ] Invocateur : Conjuration avec 15 jetons Esprit, capacité d'un Élémentaire, Échange d'âmes, Bouclier d'âmes dans la prévision.
- [ ] Héraut : planter le drapeau, l'attaquer jusqu'à 0 PV, le reprendre.
- [ ] Grand Chevalier, Poussée : repousse de 2 cases un allié ou un ennemi, mais pas un boss.
- [ ] Un joueur combat avec le MJ connecté : les effets posés sur les unités des autres s'appliquent.

## 0.19.0 : transport d'unités (26/12/2026)

Règle fixée par Teco le 26/12/2026.

- **Transporter** (menu d'action) : toute unité peut prendre un allié adjacent du même camp, sauf une unité de grande taille (2 × 2). Coûte l'action.
- **Déposer** : sur une case adjacente libre et franchissable pour l'unité portée. Coûte l'action.
- **Échanger** : l'unité portée figure dans la fenêtre d'échange d'objets. La confier à un allié adjacent est gratuit ; si les deux portent quelqu'un, on coche les deux.
- **Alourdi** (nouvel état, icône `alourdi.svg`) : Vitesse et Technique divisées par deux (à l'inférieur, après bonus, malus et blessures) tant que l'unité en porte une autre. Restauration ne le retire pas.
- Précisions ajoutées, à valider en jeu : une seule unité portée à la fois ; une unité qui porte ne peut pas être prise ; l'unité déposée a fini son tour ; si le porteur tombe, l'unité portée réapparaît sur la case libre la plus proche.
- L'unité portée est cachée de la carte (ni cible, ni soutien, ni soin de terrain, ni traits de phase) et reste dans la liste du cadre de bataille, en pointillés, avec le nom de son porteur. Le poison et la durée de ses effets continuent.
- *FE – Fin de carte* et *FE – Nouveau chapitre* reposent toutes les unités portées.
- Les écritures passent par le MJ connecté (`scripts/transport.js`, op `transport`). L'ancien code du trait Transport est retiré.
- Règles : *Transporter un allié* dans la page *Tour de jeu*, Alourdi dans la page *États et durées*.

### Checklist 0.19.0

- [ ] Deux alliés côte à côte, *Alt+A* : « Transporter » ; l'allié disparaît, le porteur est grisé, porte l'icône Alourdi, et sa Vit et sa Tec sont divisées par deux sur la fiche et dans la prévision.
- [ ] Tour suivant : se déplacer, puis « Déposer » ; seules les cases libres et franchissables sont proposées ; l'unité déposée est grisée et l'état Alourdi disparaît.
- [ ] Avec une unité portée, « Échanger » avec un allié adjacent : cocher l'unité portée ; l'état Alourdi change de porteur et l'action n'est pas utilisée.
- [ ] Un joueur prend l'unité d'un autre joueur (MJ connecté).
- [ ] Le porteur tombe au combat : l'unité portée réapparaît à côté.
- [ ] MJ : réafficher à la main le jeton d'une unité portée retire Alourdi à son porteur.

## 0.18.1 : nouveaux paliers du Canto (26/12/2026)

Demandé par Teco le 26/12/2026.

- **Canto inférieur** (Écuyer, Coursier) : 3 cases au plus après une action, au lieu de 1.
- **Canto** (Cavalier, Chevalier Pégase, Monteur de hibou, Chevalier vouivre, Troubadour) : 5 cases au plus, au lieu de 2.
- **Canto supérieur** (élites, à venir) : 7 cases au plus, au lieu de 3. À reprendre quand les classes d'élite seront écrites.
- La limite du Mouvement restant ne change pas. Le trait reste à annoncer : le joueur déplace le jeton lui-même.
- Migration : le texte du trait est mis à jour sur les fiches au premier lancement en 0.18.1.

### Checklist 0.18.1

- [ ] Fiche existante d'un Écuyer ou d'un Coursier : Canto inférieur indique 3 cases après la mise à jour.
- [ ] Fiche existante d'un Cavalier : Canto indique 5 cases.
- [ ] Compendium *FE – Catalogue* et journal des règles : mêmes valeurs.

## 0.18.0 : sprites des classes avancées (23/12/2026)

Demandé par Teco le 23/12/2026.

- Les **18 classes avancées** ont leur sprite (30 fichiers), avec la même règle que les classes de base : version sans suffixe par défaut, sinon (M), sinon (F), et le champ *Genre* choisit. Berserker : version sans suffixe et (M). Chevalier, Lancier, Chevalier Pégase, Chevalier vouivre, Monteur de hibou et Occultiste n'ont qu'une version.
- **Grands sprites** (débordent sur la case du dessus) : Berserker, Cavalier, Chevalier Pégase, Chevalier vouivre, Guerrier, Lancier, Monteur de hibou, Prêtre de bataille, Troubadour. Leur portrait est cadré depuis le bas comme celui de l'Écuyer.
- **Promotion** : l'unité prend le sprite de sa classe avancée (portrait et jeton), sauf image choisie à la main. Les unités déjà promues reçoivent le leur au premier lancement en 0.18.0.
- Les sprites des classes de base renvoyés sont identiques à ceux du système : rien ne change pour elles.

### Checklist 0.18.0

- [ ] Promouvoir un Soldat en Cavalier : portrait et jeton du Cavalier, qui déborde sur la case du dessus.
- [ ] Unité promue avant la mise à jour : son sprite de classe avancée après le premier lancement.
- [ ] Berserker sans genre : version sans suffixe ; genre Masculin : version (M) ; Féminin : version sans suffixe.

## 0.17.1 : onglet Matériaux du convoi et de la boutique (23/12/2026)

Demandé par Teco le 23/12/2026.

- Nouvel onglet **Matériaux** dans la fiche du **convoi** (deuxième icône à gauche, la pierre rouge) et dans *FE – Boutique* : les 16 matériaux et leur quantité au convoi. Le MJ change une quantité directement, sans payer ; 0 retire l'objet du convoi. Les joueurs voient les quantités sans pouvoir les changer.

### Checklist 0.17.1

- [ ] MJ : mettre Poisson à 3 et Miel à 2, la fiche du convoi montre les deux objets ; remettre Miel à 0, il disparaît.
- [ ] Enchaîner plusieurs champs avec Tab : aucune saisie n'est perdue.
- [ ] Fiche du convoi, onglet Matériaux : changer plusieurs quantités à la suite avec Tab.
- [ ] Joueur : l'onglet montre les quantités, sans champ.

## 0.17.0 : Spectre du Shaman (22/12/2026)

Profil validé par Teco (19/12/2026), codé le 22/12/2026.

- **Spectre** (trait du Shaman, 6 PM) devient une capacité du **menu d'action** : 10 jetons Esprit, le Spectre apparaît sur une case adjacente libre au choix (nord, sud, ouest, est). Compte comme l'action du Shaman ; le Spectre agit à partir de la phase suivante. Pas de limite de nombre.
- **Stats**, fixées à l'invocation d'après la Mag et la Rés du Shaman (bonus du moment compris, moitiés à l'inférieur) : PV 10 + Mag, For 6 + Mag/2, Mag 6 + Mag/2, Déf 3 + Rés/2, Rés 7 + Rés/2, Tech 5 + Mag/2, Vit 5 + Mag/2 ; Mvt 5, mot-clé Volant, rang D en Griffe.
- Nouvelle catégorie d'arme **Griffe** (physique, hors triangle, icône `icone-gr.png`), masquée des fiches qui n'y ont pas de rang et des filtres du convoi. **Griffe spectrale** : 4 Pui, 80 Préc, 5 Crit, 1 Poids, durabilité infinie (spécial « Durabilité infinie »), ne se vend pas. Dossier *Armes › Griffes (invocations)* du catalogue.
- **Tranche esprit** (art, Griffe spectrale, à 1 case) : Mag contre Rés ; coûte 5 PV au Spectre au lieu de la durabilité (payés au début du combat, il faut plus de 5 PV). Nouvelle option d'art `coutPV`. Dossier *Traits › Invocations*.
- Le Spectre est un acteur du dossier *Spectres*, avec les droits du Shaman, l'image du Shaman en transparence bleutée. Il ne gagne pas d'EXP et ne reçoit pas de blessure. Il disparaît s'il tombe, quand son Shaman tombe en combat (tous ses Spectres) et à la fin de la bataille (*FE – Fin de carte*, *FE – Nouveau chapitre*). Création et suppression passent par le MJ connecté.
- Règles : encadré *Invocation : le Spectre du Shaman* dans la page des traits, table des Griffes dans le catalogue.
- Migration : le trait Spectre des fiches prend son nouveau type et son effet.

### Checklist 0.17.0

- [ ] Shaman avec Spectre équipé et 10 jetons Esprit : *Alt+A* propose « Spectre » ; choisir une case pose un jeton bleuté, le Shaman perd 10 jetons et a agi, le chat donne les stats. Avec 9 jetons, l'entrée n'apparaît pas.
- [ ] Le joueur du Shaman peut déplacer le Spectre à la phase suivante ; sa fiche montre le rang D en Griffe, la Griffe spectrale équipée et Tranche esprit.
- [ ] Attaque du Spectre avec Tranche esprit : la prévision indique « −5 PV », l'attaque est magique (Rés de la cible), les PV du Spectre baissent de 5 et la durabilité de la griffe ne bouge pas.
- [ ] Spectre vaincu : « tombe et se dissipe » dans le message, jeton et fiche supprimés, pas de blessure. Shaman vaincu : ses Spectres disparaissent avec lui.
- [ ] *FE – Fin de carte* : les Spectres restants disparaissent, sans EXP.

## 0.16.2 : règles et guide réécrits (22/12/2026)

Le texte suit maintenant le système tel qu'il est. Une seule règle change, validée par Teco : le rang D s'achète.

- **Rang D achetable** : un type d'arme ouvert par une promotion commence au rang E, et le rang D y coûte 1 PM (*Acheter un rang d'arme*).
- **Journal des règles** réécrit, plus court. Deux pages nouvelles : *Intermède* et *Boutique et forge*. Leurs tableaux sont générés depuis `camp-rules.js` et `forge-rules.js`.
- **Corrigé** : une classe avancée ne donne pas le rang D ; les rangs s'achètent avec des PM ; les tomes de Lumière ne sont pas efficaces contre les morts-vivants (c'est l'art Séraphin) ; tous les partenaires proches soutiennent une unité, sans choix à faire ; les blessures se soignent avec l'action Repos.
- **Renommée** : valeur libre, sans effet, laissée au MJ.
- **Guide du MJ** : nouveau fichier `GUIDE.md`, qui remplace l'ancien guide du module.

### Checklist 0.16.2

- [ ] Promouvoir une Brute en Héros, puis *Acheter un rang d'arme* : l'épée propose E → D pour 1 PM, puis C pour 4 PM.
- [ ] *FE – Règles du jeu* ouvre le journal : 20 pages, dont *Intermède* et *Boutique et forge*.
- [ ] Si une copie du journal existe dans l'onglet Journaux du monde, la supprimer : la macro ouvre celle du monde avant celle du compendium.

## 0.16.1 : fin de carte sans groupe de soutien, objectif secondaire (22/12/2026)

Validé par Teco le 22/12/2026 : l'intermède (repas, entraînement, étude) donne déjà des points de soutien.

- La macro *FE – Fin de carte* ne propose plus le **groupe de soutien** (+15 à une paire choisie par le MJ). Restent : +50 EXP par unité déployée, le pool d'EXP de l'objectif principal et +5 de soutien à chaque paire déployée ensemble, puis les montées de rang.
- **Objectif secondaire** : la case de *FE – Fin de carte* donne **+1 point d'action** au prochain intermède (gardé sur le convoi). *FE – Préparer l'interlude* le rappelle et l'ajoute au total quand on commence un nouvel intermède. Le MJ fixe toujours lui-même les points d'action de chaque intermède (repère dans les règles : environ la moitié de l'armée), rien n'est calculé d'après le nombre d'unités.
- Pages *Tour de jeu* et *Soutiens* du journal des règles, et aide de *Gérer les soutiens*, mises à jour.

### Checklist 0.16.1

- [ ] *FE – Fin de carte* : la fenêtre n'a plus de liste « Groupe de soutien » ; les paires déployées ensemble gagnent +5 et les jauges pleines montent d'un rang.
- [ ] *FE – Fin de carte* avec « Objectif secondaire » coché : ligne « +1 point d'action » dans le chat. Puis *FE – Préparer l'interlude* : rappel sous les points d'action ; avec « Commencer un nouvel intermède », le total affiché dans le camp a +1 et le rappel disparaît ensuite.
- [ ] Journal des règles, page *Soutiens* : le tableau des gains n'a plus que deux lignes (combat ou sceptre, fin de chapitre).

## 0.16.0 : carte d'interlude, gestion de l'armée, fenêtre de création (21/12/2026)

Maquettes choisies par Teco : Interlude B, Armée B (tableau), Génération A, Boutique D, Forge (centre de C).

### Type de carte

- À la création d'une scène, le MJ choisit **Bataille**, **Interlude** ou **Autre**. Le choix se change dans la configuration de la scène (*Type de carte FE*). Les scènes d'avant restent des batailles.
- *Autre* : le cadre garde le titre, sans tour ni phase.

### Interlude

- Teco fournit l'image de fond. La macro **FE – Préparer l'interlude** pose les Tiles et règle ce que le MJ propose : entraînements, lieux de fouille, plats, soins (*Tirer au hasard* en propose).
- Nouvelles **Zones FE** dans la configuration d'une Tile : cinq lieux (Entraînement, Étude, Fouille, Repas, Repos), le panneau de l'action, la barre des unités. Un lieu garde l'image de sa Tile ; un clic ouvre son action dans le panneau.
- **Alt+B** affiche le panneau et la barre dans la fenêtre flottante, comme le cadre de bataille.
- Tous les joueurs voient le même programme. Le MJ clique sur *Résoudre* : prix, dés, EXP, PM, motivation, blessures, soutien, or et matériaux du convoi sont appliqués, avec un message dans le chat.
- Motivation : 0 à 3 par unité, +1 à chaque nouvel intermède. Les goûts d'une unité sont ceux de son onglet Bio ; ils se règlent aussi pendant un repas (crayon sous son portrait).
- Un entraînement réussi baisse le prix du prochain rang d'arme, compté dans *Acheter un rang d'arme*.

### Gestion de l'armée

- Macro **FE – Gestion de l'armée** : tableau flottant, triable et filtrable par joueur. À côté de *Combat*, le MJ change le joueur de l'unité ; l'ancien joueur peut encore voir la fiche.
- *Poser sur la carte* place les unités choisies dans la Région dont le nom contient « déploiement », sinon au centre de la vue. Maximum de 8, modifiable en haut du tableau.

### Création d'une unité

- **FE – Générer un ennemi** et **FE – Nouvelle unité** ouvrent la même fenêtre (Ennemi ou Personnage). L'aperçu montre les vraies stats : l'unité créée est celle qu'on voit, même avec la croissance aux dés.

### Boutique

- Macro **FE – Boutique** : onglets Armurerie, Bazar et Marché, articles, vendeur, acheteur, inventaire et comparaison avec l'arme équipée. Un clic sur l'acheteur montre la liste des personnages.
- Le MJ clique sur *Préparer* pour choisir les articles, leur stock (vide = illimité), le nom, le portrait et la phrase de chaque vendeur, ou retirer un rayon. *Ouvrir aux joueurs* affiche la fenêtre chez eux ; la refermer la ferme.
- L'or vient du convoi. Armes et objets vont à l'unité, matériaux au convoi. Prix du catalogue ; boosters et gemmes ne s'achètent pas. La revente n'est pas encore faite.

### Forge et armes brisées

- Onglet **Forge** de la boutique : réparer ou forger (+1 à +4) les armes d'une unité ou du convoi. Prix en or et en matériaux du document « Intermède et tests hors combat ». Le MJ peut retirer la forge de l'étape (*Préparer*).
- Nouveau champ **Forge (0 à 4)** sur les armes, tomes et sceptres. La Puissance et les autres valeurs de l'objet ne changent pas : le bonus s'ajoute à la lecture, et le nom s'affiche avec « +2 ».
- **Règle changée** : une arme à 0 de durabilité n'est plus inutilisable, elle est *brisée* (Pui ÷ 2, Préc −25, Crit −5, ni art, ni effet spécial, ni bonus de forge). Une arme qui se brise en plein combat ne frappe plus jusqu'à la fin de ce combat.
- Sceptres de soin brisés : soins ÷ 2. Restauration : inutilisable jusqu'à la réparation. Silence, Sommeil, Folie, Secours, Téléporte : détruits à 0.
- Une arme de rang « Perso » se paie comme un rang S.

### Checklist 0.16.0

- [ ] Nouvelle scène : la question du type apparaît. Choisir Interlude, mettre l'image, lancer FE – Préparer l'interlude : 7 Tiles.
- [ ] Déplacer et redimensionner une Tile de lieu, lui donner une image : l'étiquette suit et l'image reste visible.
- [ ] Un joueur ajoute une action, le MJ la voit et la résout : or du convoi, EXP et motivation changent.
- [ ] Repas : régler les goûts, vérifier que les matériaux sortent du convoi.
- [ ] Alt+B sur la carte d'interlude : fenêtre « Camp ». Sur une bataille : le cadre habituel.
- [ ] FE – Gestion de l'armée : changer le joueur d'une unité ; ce joueur peut ouvrir et modifier la fiche.
- [ ] Région « Déploiement » puis Poser sur la carte : les unités arrivent dans la zone.
- [ ] Boutique : préparer un stock de 1, ouvrir aux joueurs ; un joueur achète, l'or du convoi baisse, l'article est épuisé chez tout le monde.
- [ ] Boutique : changer d'acheteur, mettre un portrait de vendeur, acheter un matériau (il va au convoi).
- [ ] Forge : réparer, puis forger une arme depuis un joueur ; or et matériaux du convoi baissent, le nom prend « +1 », la prévision de combat monte.
- [ ] Arme à 0 de durabilité : elle attaque avec son malus ; un sceptre Silence à 0 disparaît.
- [ ] Ennemi aux dés : les stats de la fiche sont celles de l'aperçu. Personnage : points et dés placés, bon joueur.

## 0.15.0 : onglet Bio de la fiche d'unité (21/12/2026)

Demandé par Teco le 21/12/2026 pour le côté RP.

- Nouvel onglet **Bio** après Profil : Âge, Origine, Avant l'armée (une ligne chacun), puis Personnalité, Motivation, Histoire et Liens (texte libre).
- Bloc **Repas** : deux goûts préférés et un détesté (sucré, salé, épicé, acide, amer), deux aliments préférés et un détesté (poisson, viande, légumes, fruits, céréales), pour les repas de l'intermède.
- Champ **Secret** : affiché seulement au propriétaire de l'unité et au MJ (les autres joueurs qui voient la fiche ne le voient pas).
- Le champ Notes reste dans l'onglet Profil. Les fiches existantes ont des champs Bio vides, rien à migrer.

### Checklist 0.15.0

- [ ] Fiche d'unité : l'onglet Bio apparaît après Profil ; remplir chaque champ, fermer et rouvrir la fiche : les textes sont gardés.
- [ ] Joueur observateur sur la fiche d'un autre : l'onglet Bio s'affiche sans le Secret.
- [ ] Bloc Repas : les six listes proposent « — » puis les goûts ou les aliments ; le choix est gardé.
- [ ] Propriétaire et MJ : le Secret s'affiche, avec un trait rouge à gauche.

## 0.14.2 : animations des sceptres et des objets, impact compté depuis la fin (19/12/2026)

### Moment de l'impact

- Le son, les chiffres et le tremblement d'un coup se règlent maintenant **depuis la fin de l'animation d'arme** : réglage *Moment de l'impact (ms depuis la fin de l'animation)*, -250 par défaut. -200 = 200 ms avant la fin, 0 = à la fin, 100 = 100 ms après. Le coup suivant commence juste après l'impact.
- *Moment de l'impact par type d'arme (JSON)* remplace le réglage global pour un type, avec la même règle : `{"arc": -100, "anima": -400}`.
- Les anciens réglages (délai depuis le début, décalage) disparaissent : ils n'ont plus de sens avec des animations de durées différentes tirées au hasard. Une animation en plusieurs étapes (Purge) se règle sur la fin de sa dernière étape.

### Sceptres et objets (liste de Teco)

| Fonction | Clé | Animation |
|---|---|---|
| Soin, Guérison, Fortifiant | `soin` | `jb2a.healing_generic.200px.green` |
| Recouvrement | `recouvrement` | `jb2a.cure_wounds.400px.green` |
| Halo (sur le lanceur ; chaque allié soigné joue `soin`) | `halo` | `jb2a.template_circle.out_pulse.02.burst.greenorange` |
| Restauration | `restauration` | `jb2a.markers.light.complete.green` |
| Silence | `silence` | `jb2a.markers.mute.purple.02` |
| Sommeil | `sommeil` | `jb2a.sleep.target.dark_purple` |
| Folie | `folie` | `jb2a.markers.stun.purple.01` |
| Téléporte, Secours (sur l'allié déplacé) | `teleporte` | `jb2a.teleport.01.green` |
| Objets : Potion, Concoction, Élixir, Antidote, boosters, Eau bénite, Peau de pierre | `objet` | comme `soin` |

Avant, Sommeil et Folie jouaient l'animation du Silence, et l'Antidote, les boosters et les bonus temporaires n'en jouaient aucune.

### Checklist 0.14.2

- [ ] Réglage à 0 : les chiffres apparaissent quand l'animation d'arme se termine ; à -300, un peu avant.
- [ ] `{"arc": 0}` dans le réglage par type : seul l'arc change.
- [ ] Sceptres Soin, Recouvrement, Halo, Restauration, Silence, Sommeil, Folie, Secours : chacun joue son animation.
- [ ] Potion et Antidote depuis la fiche (▶) : l'animation de soin se joue sur le jeton.

## 0.14.1 : grands sprites à l'échelle 0,75 (20/12/2026)

- Les grands sprites (Écuyer, Coursier) passent aussi à l'échelle 0,75, comme les sprites 1 × 1. Le jeton rétrécit autour de son ancre : leurs pieds restent à la même hauteur que ceux des sprites carrés. Les jetons posés sont mis à jour au premier lancement.

## 0.14.0 : grands sprites et profondeur des jetons (19/12/2026)

- **Portrait des grands sprites** (Écuyer, Coursier : 16 × 32 px de jeu) : carré cadré depuis le bas, remonté de 4 px de jeu pour couper le sol. `tools/sprite-portraits.sh` refait les portraits de tous les sprites (à relancer quand on en ajoute).
- **Jetons à sprite** : l'image prend la largeur d'une case sans être déformée (ajustement « largeur »). Un grand sprite déborde vers le haut : 1 case de large, 2 de haut, les pieds sur le bas de sa case. Le jeton occupe toujours une seule case (déplacement, portée, sélection). Échelle des jetons à sprite carré (1 × 1) : 0,75 (aussi les grands sprites depuis la 0.14.1) ; la macro *Couleurs des jetons* et le changement de type d'unité la gardent.
- **Profondeur des jetons** (réglage, coché par défaut) : un jeton plus bas sur la carte passe devant ceux du dessus, en suivant sa position pendant un déplacement ; les jetons sélectionnés ou ciblés passent devant tout le monde. Affichage seulement : rien n'est écrit dans la scène. L'élévation reste prioritaire.
- **Mondes existants** : au premier lancement en 0.14.0, les jetons qui montrent un sprite de classe sont remis à la bonne taille.
- L'anneau dynamique est pensé pour des jetons carrés : avec un grand sprite, le débordement se voit mieux anneau décoché.

### Checklist 0.14.0

- [ ] Brute posée : échelle 0,75 ; changer son type d'unité ne la remet pas à 1.
- [ ] Écuyer posé : 1 case de large, 2 de haut, pieds sur sa case, sprite non déformé ; FE Palettes le recolore toujours.
- [ ] Écuyer sous une autre unité : l'unité du dessous passe devant ; en le déplaçant vers le bas, il passe devant.
- [ ] Sélectionner ou cibler une unité derrière un Écuyer : elle passe devant.
- [ ] Portrait de l'Écuyer et du Coursier sur la fiche : carré, cadré depuis le bas (le haut de la tête et la pointe de la lance sont coupés).

## 0.13.0 : anneau dynamique au choix (19/12/2026)

- **Réglage du monde** *Anneau dynamique des jetons* (coché par défaut, comme avant) : coché, les jetons des unités ont l'anneau dynamique de Foundry, coloré selon le type d'unité ; décoché, le sprite seul, sans anneau.
- Changer la case met à jour toutes les unités (jeton prototype) et les jetons posés sur les scènes. Les nouvelles unités, les ennemis générés, la macro *Couleurs des jetons* et le changement de type d'unité suivent le réglage. Un jeton peut toujours être réglé à la main dans sa configuration.

### Checklist 0.13.0

- [ ] Décocher le réglage : les jetons posés perdent l'anneau, le sprite animé reste à sa taille.
- [ ] Générer un ennemi réglage décoché : pas d'anneau. Recocher : l'anneau rouge revient partout.
- [ ] Avec FE Palettes et l'anneau : vérifier que la couleur de l'anneau n'est pas modifiée par la palette.

## 0.12.0 : sprites des classes de base (19/12/2026)

- **Sprites** : les 12 classes de base ont un sprite animé (`assets/sprites/*.webm`, 128 px, fond transparent), utilisé comme **jeton par défaut**. Le **portrait** est la première image du sprite (`.png`), pour qu'il s'affiche partout (fiche, barre latérale, HUD de bataille, chat), agrandi sans flou.
- **Genre** : nouveau champ *Genre* dans l'onglet Profil : *Par défaut*, *Masculin* ou *Féminin*. Par défaut, le sprite est la version sans suffixe, sinon (M), sinon (F) (le Shaman a les trois : sans suffixe, la version à capuche). Avec un genre, sa version si elle existe, sinon celle par défaut. Brute, Coursier, Sauvage et Soldat n'ont qu'un sprite.
- **Au hasard** : le générateur d'ennemis a un choix *Sprite* (au hasard par défaut) qui tire une des versions de la classe ; la macro *Nouvelle unité* a un choix *Genre* (par défaut, M, F ou au hasard).
- **Quand** : à la création d'une unité qui a déjà une classe, quand on lui donne ou retire une classe, et quand on change son genre. Une classe avancée sans sprite garde celui de la classe de base.
- **Images choisies à la main** : jamais remplacées. Seuls la silhouette de Foundry, une image vide ou un autre sprite de classe sont changés. Les jetons liés déjà posés sur les scènes suivent, s'ils ont aussi une image par défaut.
- **Mondes existants** : au premier lancement en 0.12.0, les unités dont le portrait ou le jeton est encore l'image par défaut reçoivent le sprite de leur classe.
- Le module FE Palettes recolore ces sprites tels quels (palette Base à régler sur leurs bleus).

### Checklist 0.12.0

- [ ] Nouvelle unité, choisir Voleur : portrait et jeton du Voleur M ; passer le Genre à Féminin : les deux deviennent Voleur F.
- [ ] Nouvelle unité Shaman, genre par défaut : la version à capuche.
- [ ] Générer plusieurs ennemis Shaman avec Sprite « Au hasard » : les trois versions sortent.
- [ ] Poser le jeton sur une scène : le sprite est animé.
- [ ] Unité avec un portrait personnalisé : changer de classe ne le remplace pas.
- [ ] Promouvoir un Soldat en Chevalier : le sprite du Soldat reste.
- [ ] Monde existant : les unités à silhouette ont leur sprite après la mise à jour.

## 0.11.0 : bilan d'équilibrage des traits (19/12/2026)

Décisions de Teco après le bilan d'équilibrage (artefact « Classes et traits »).

- **Classes de base** : Lame puissante +3 Puissance ; Sermon 3 PV ; Piqué +10 Préc et +10 Esq ; Fente +5 Puissance et −10 Préc ; Dépeçage n'est plus une efficacité : +3 Puissance et +10 Préc contre les Bêtes et les Cavaliers ; Charge précise « jusqu'à la fin de la phase ».
- **Nouveau, Écuyer** : Fauchage (art, 4 PM ; lance, à 1 case) : +15 Critique contre une cible à pied (Infanterie).
- **Interposition** : plus de coût en jetons. Un Soldat adjacent au défenseur qui a le trait se propose dans la prévision avec sa chance (Déf + 2 × jetons Bouclier) ; le d100 est lancé quand l'attaque part (message dans le chat). S'il réussit, il prend les coups ; après le combat, il perd tous ses jetons Bouclier. Les jetons restent pendant le combat, donc Pavois peut se déclencher.
- **Canto en trois niveaux** : Canto inférieur (Écuyer, Coursier ; gratuit, par défaut ; 1 case après une action), Canto (Cavalier, Chevalier Pégase, Monteur de hibou, Chevalier vouivre, Troubadour ; 2 cases ; remplace Canto inférieur à la promotion), Canto supérieur (élites, 3 cases, à venir). L'Écuyer ne paie plus Canto.
- **Transport retiré** : plus d'action « Récupérer un allié » ; un allié déjà porté peut encore être posé.
- **Classes avancées** : Muscles d'acier (1d100 ≤ Tech + PV manquants/2, −30 %) ; Cœur pur 4 PM ; Ralliement Précision +10 ; Ralliement Force 4 PM ; Prémonition (après un KO, 1d100 ≤ Tech double l'EXP du combat) ; Incantation 2 PM ; Plongeon nocturne 4 PM ; Concentration +15 Crit ; Litanie 4 PM ; Soif de sang 6 PM ; Second souffle 4 PM.
- **Nouveaux traits avancés** : Bouclier en avant (Chevalier, art 6 PM, lance ou hache, à 1 case : si le coup touche, la cible recule et l'unité avance ; si la cible ne peut pas reculer, personne ne bouge et elle subit 5 dégâts, sans tomber sous 1 PV) ; Flèche lourde partagée avec le Guerrier ; Magie +2 (Prêtre de bataille, boost 4 PM).
- **Ralliements** : la famille complète est prête dans le menu d'action (Esquive +10, Critique +10, Magie +2, Défense +3 en plus de Précision, Force et Résistance). Esquive, Critique, Magie et Défense n'ont pas encore de classe.
- **Mondes existants** : au premier lancement en 0.11.0, les traits des fiches sont mis à jour ; un Canto acheté par un Écuyer devient Canto inférieur et ses PM sont remboursés ; les Écuyers et Coursiers sans Canto reçoivent Canto inférieur. Les prix déjà payés des autres traits ne changent pas.

### Checklist 0.11.0

- [ ] Nouvelle unité Écuyer : Canto inférieur sur la fiche, gratuit. Coursier : Ailé et Canto inférieur.
- [ ] Promouvoir un Écuyer en Cavalier : Canto remplace Canto inférieur.
- [ ] Monde existant avec un Écuyer qui avait acheté Canto : après la mise à jour, Canto inférieur et +6 PM.
- [ ] Soldat avec Interposition à côté d'un allié attaqué : la liste montre sa chance en %, le d100 part dans le chat à l'attaque ; s'il réussit, il prend les coups et finit à 0 jeton Bouclier.
- [ ] Écuyer avec Fauchage contre un fantassin : +15 Crit sur l'art ; contre un volant, rien.
- [ ] Sauvage avec Dépeçage contre un cavalier : +3 Atq et +10 Préc, plus d'efficacité.
- [ ] Chevalier avec Bouclier en avant (lance) : la cible recule, le Chevalier avance ; contre une cible dos au mur : 5 dégâts.
- [ ] Guerrier blessé avec Muscles d'acier : le journal montre le seuil (Tech + PV manquants/2) et −30 %.
- [ ] Druide avec Prémonition qui met un ennemi KO : jet de Tech, l'EXP du combat est doublée si réussi.

## 0.10.0 : animations au choix de Teco, tirées au hasard

- **Plusieurs chemins par fonction** : à chaque fois, un des chemins installés est tiré au hasard (avant : le premier trouvé). Les chemins absents (module non installé) sont ignorés.
- **Une animation par arme** : l'arme cherche d'abord son nom (`cuiracide`, `epee_longue`, `dague`, `dague_de_jet`, `fer_letal`, `caballucide`, `lance_letale`, `hache_noire`, `purge`, `eclipse`, `luna`, `fulguration`, `epee_fine`, `arc_venin`…), puis sa variante (`epee_magique`, `lance_distance` et `hache_distance` à 2 cases ou plus, `anima_feu` / `anima_vent` / `anima_foudre`, `baliste`), puis son type. L'Épée bronze joue donc la liste `epee`.
- **Distance automatique** : les chemins des tirs n'ont plus de longueur (15ft, 30ft…) ; Sequencer prend celle qui correspond à la distance.
- **Étapes** : une entrée peut être `{"lanceur": [...], "projectile": [...], "cible": [...]}`. Purge joue le Châtiment divin sur le lanceur puis sur la cible ; Foudre (`lightning_strike`), Éclipse et Luna tombent sur la cible.
- **Nouvelles animations** : impact d'un coup physique, message « Critique », fumée d'esquive et « Miss », crâne sur l'unité vaincue, Miracle, Requiem, rayon de Nosferatu (de la cible vers l'attaquant), Hache noire qui blesse son porteur.
- **Socle de combat** : pendant un combat, un socle animé sous les deux jetons, bleu (allié), rouge (ennemi) ou vert (neutre), selon la disposition du jeton. Il disparaît à la fin des coups.
- Réglage **Animations personnalisées (JSON)** : une clé indiquée remplace sa liste par défaut ; l'aide du réglage liste toutes les clés.
- Le moment de l'impact reste réglé par type d'arme (*Moment de l'impact par arme*).

### Checklist 0.10.0

- [ ] Plusieurs attaques à l'Épée fer : l'animation change entre les variantes 1, 3 et 5.
- [ ] Cuiracide, Épée longue, Dague, Fer létal, Caballucide, Lance létale, Hache noire : chacune a son animation.
- [ ] Javelot à 2 cases : la lance est lancée ; au contact, coup de lance.
- [ ] Baliste à 3 cases puis à 8 cases : le carreau n'est pas déformé.
- [ ] Thoron : la foudre tombe sur la cible ; Purge : Châtiment sur le lanceur puis sur la cible.
- [ ] Coup critique : charge, craquement, message « Critique » ; esquive : fumée et « Miss » ; unité vaincue : crâne.
- [ ] Pendant le combat : socle bleu sous l'allié, rouge sous l'ennemi ; il disparaît à la fin.
- [ ] Sans Sequencer ou sans JB2A : le combat se déroule sans erreur dans la console.

## 0.9.1 : corrections validées par Teco

- Les classes avancées **n'offrent plus de rang d'arme** : seules les classes de base donnent le rang D, à la création. Les rangs s'achètent avec des PM. Au lancement, les classes avancées des fiches passent à « aucun rang offert » ; un rang D déjà reçu en 0.9.0 reste sur la fiche (à corriger à la main si besoin).
- **Représailles** et **Épines** ne font plus tomber sous 1 PV. Hache tournoyante peut toujours tuer.
- **Soutien Protection** confirmé : +1 point dans la ligne Protection.

## 0.9.0 : classes avancées

Les 18 classes avancées validées par Teco (révision du 19/12/2026, artefact « Classes avancées ») entrent dans le système, avec leurs 4 à 5 traits chacune.

- **Classes** : objets Classe de palier 2 dans le catalogue (dossier Classes › Avancées) : bonus de promotion, 2 dés, Mouvement, armes, mots-clés, trait(s) par défaut gratuits. Chaque classe de base indique ses promotions ; l'éligibilité le signale sans bloquer. Aucun rang offert (0.9.1).
- **Changements de l'arbre** : Brute → Prêtre de bataille ; Canto chez toutes les classes montées (gratuit pour elles, 6 PM pour l'Écuyer) ; Boost [+10 PV] devient **PV +5** (2 PM) ; Vision nocturne partagée Voleur (2 PM) / Monteur de hibou (4 PM) ; prix par classe pour les traits partagés.
- **Rangs d'arme** : achat de D→C (4 PM), C→B (6), B→A (8) depuis la fiche (« Acheter un rang ») ou la macro *FE – Acheter un rang d'arme*.
- **Jetons Fureur** (Berserker, max 10, Folie Furieuse à 10) et état **Entravé** (Mouvement 0). Nouveau terrain **Intérieur**.
- **Arts de combat avancés** (6 PM) : bonus, coût en Dur, élan (case cochée automatiquement après 4 cases parcourues), dépense de jetons (Lance céleste dépense le maximum), coup magique, double garanti, recul automatique si la case est libre, poison, malus et Entravé posés après le combat.
- **Automatisés en combat** : vantage (Contre-charge, Avantage), Contre rapproché, Écailles, Brise-épée, Furtivité, Contre-sort, Plongeon nocturne, Furie, Ferveur des tomes, Déchaînement et Pacte (cases de la prévision), procs Létalité, Pavois, Muscles d'acier (arrondi), Cœur pur, Sol, Second souffle (1 fois par bataille), Miraculé (Miracle temporaire posé par le sceptre), gains de jetons (Frénésie, Vent arrière, Âme liée 15).
- **Bonus de situation** : Combat en intérieur / en plaine, Phalange, Patience, Formation, Tantivy, Concentration, Communion, Incantation, Maléfice.
- **Après le combat** : boutons Représailles, Épines, Soif de sang, Litanie, Moisson, Prémonition et Repli (Hache tournoyante peut mettre KO, pas Représailles ni Épines).
- **Menu d'action** : Ralliements (Précision, Force, Résistance, Rugissement), Imposition, Engeance impie, Hache tournoyante, Permutation.
- **Phases et chapitres** : Frénésie −2 en fin de phase, Soulagement, Communion, Escorte au début ; jetons de départ (Carapace, Vent arrière) et jets de Contrat au nouveau chapitre.
- **Soutien Protection** est lu comme « +1 point de soutien dans la ligne Protection » (confirmé).
- Restent manuels : Vision nocturne, gains du Contrat, Serres, déplacement de Repli.
- **Mondes existants** : au premier lancement en 0.9.0, le MJ met à jour les traits (PV +5, prix par classe) et les promotions des classes de base.

### Checklist 0.9.0

- [ ] Promouvoir un Soldat en Chevalier : bonus +8 PV, +2 For, +5 Déf, −1 Rés, Mvt 4, trait Carapace gratuit.
- [ ] Chevalier avec 7 Bouclier et Coup de bouclier : +3 Pui sur l'art, −5 Dur.
- [ ] Cavalier qui parcourt 4 cases avant Piétinement : élan coché, +4 Pui, la cible recule d'une case.
- [ ] Lancier avec Contre-charge attaqué par un cavalier : la riposte frappe en premier.
- [ ] Berserker : jetons Fureur après chaque coup, Folie Furieuse à 10, −2 en fin de phase.
- [ ] Troubadour avec Ralliement Résistance : menu d'action, +4 Rés aux alliés à 2 cases jusqu'à leur prochaine phase.
- [ ] Acheter un rang C→B : 6 PM retirés, rang mis à jour.

## 0.8.0 : révision des traits des classes de base

Révision validée par Teco le 18/12/2026, inspirée des arts de combat de Three Houses (détail dans l'artefact « Tableau des traits »). L'arbre des classes ne change pas.

- **Arts de combat** (nouveau type de trait, 4 PM) : Coup de poignard, Lame puissante, Piqué, Fente, Dépeçage, Tir au pigeon, Tir travaillé, Tir courbé, Séraphin, Surcharge, Tornade. Ils se choisissent dans la prévision (liste « Art de combat »), seulement quand l'unité initie. Ils ne portent que sur le premier coup (le double est une attaque normale) et ce coup consomme 5 de durabilité au total. Leur bonus d'Esquive vaut contre la riposte qui suit. « À 2-3 cases » est la distance d'utilisation ; Tir courbé donne +1 portée (prise en compte par la prévision, le menu d'action et les zones).
- **Capacité spéciale** (nouveau type, compte comme l'action) : **Siphon** et **Transport** dans le menu d'action (« Siphon », « Récupérer un allié », « Placer l'allié »). Siphon ne fait jamais tomber sous 1 PV. L'allié porté est caché et reposé sur une case libre adjacente.
- **Automatisés** : Plumage (+1 Esq par jeton Ailé), Rage (−3 Déf), Recueillement, Mur de boucliers (aura tant que 8 jetons), Garde ferme (case de départ de la phase), Larcin (or au convoi), Interposition (choix « Interposition » de la prévision, le Soldat prend les coups, −10 Bouclier).
- **Fin de phase** (bouton du MJ) : Garde ferme (+2 Déf jusqu'au début de la prochaine phase), Lecture (+5 Mag pour la prochaine phase si l'unité n'a pas agi), Bénédiction, Sermon et Méditation au début de la phase.
- **Après le combat** : boutons **Hantise** et **Barrel Roll** dans le message quand la condition est remplie (le joueur de l'unité ou le MJ clique ; Barrel Roll dépense les jetons, le déplacement se fait à la main).
- **Retirés** : Vétéran, Fracas, Boost [+10 Esquive], Studieuse. **Renommés** : Redéploiement → Canto, Transport ailé → Transport, Chasteté → Recueillement, Grande corde → Tir courbé. Lecture n'est plus chez le Scribe. Transport est aussi chez l'Écuyer.
- **Tomes de Lumière** : Éclat, Rayon, Aura et Divin ne sont plus efficaces contre les Morts-vivants (c'est l'art Séraphin).
- **Catalogue** : les traits sont rangés en dossiers (Traits › Communs, Base › une classe par dossier, Partagés). La macro *FE – Régénérer le catalogue* reprend ces dossiers.
- **Mondes existants** : au premier lancement en 0.8.0, le MJ met à jour les traits des fiches (noms, types, effets). Le prix déjà payé ne change pas ; les traits retirés restent sur la fiche avec la mention « (retiré) » et n'ont plus d'effet.
- Restent manuels : Crochetage, Canto (le déplacement n'est pas bloqué après une action), Charge (case à cocher dans la prévision) et Spectre (règles d'invocation à écrire).

### Checklist 0.8.0

- [ ] Voleur avec Coup de poignard et une épée, à 1 case : la prévision propose l'art ; Critique +10 sur le premier coup seulement, « puis » pour le second ; −5 Dur.
- [ ] Chasseur avec Tir courbé et un arc 2 : la cible à 3 cases apparaît dans le menu d'action ; sans l'art, la prévision dit « hors de portée ».
- [ ] Soldat à 8 jetons Bouclier : un allié adjacent attaqué a « Mur de boucliers » dans la prévision.
- [ ] Soldat qui ne bouge pas : à la Fin de phase, effet « Garde ferme (+2 Déf) » jusqu'à la fin de la phase ennemie.
- [ ] Shaman blessé avec 4 Esprit : bouton Hantise dans le message ; un clic pose le malus et retire 4 jetons.
- [ ] Shaman avec 5 Esprit à côté d'un ennemi : Siphon dans le menu d'action.
- [ ] Coursier avec Transport : Récupérer un allié (jeton caché), puis Placer l'allié.
- [ ] Monde 0.7.2 avec un Écuyer qui a Redéploiement : après le lancement, le trait s'appelle Canto.
- [ ] Compendium FE – Catalogue : Traits › Communs, Base › Voleur…, Partagés.

## 0.7.2 : macro « FE – Régénérer le catalogue »

- Nouvelle macro (MJ, dossier **Campagne et MJ**) : remet le dossier **FE – Catalogue** de l'onglet Objets à jour avec le catalogue du système, avec les mêmes sous-dossiers que le compendium. Les objets de même nom et de même type sont mis à jour, les nouveaux sont ajoutés, ceux retirés du jeu et les doublons sont supprimés, puis les sous-dossiers vides sont effacés. Le dossier est créé s'il n'existe pas.
- Les objets portés par les unités ne changent pas. Une modification faite à la main dans ce dossier est écrasée (une fenêtre le rappelle avant de lancer).

### Checklist 0.7.2

- [ ] Dans un monde avec un ancien dossier « FE – Catalogue » : la macro retire Épée héros, ajoute Épée dual, met Épée fer à 5 Pui ; le chat résume les nombres.
- [ ] Dans un monde sans ce dossier : la macro le crée avec tout le catalogue.

## 0.7.1 : icônes du catalogue et dossiers de macros

- **Icônes** : les armes, tomes et sceptres du compendium **FE – Catalogue** pointaient vers `modules/fe-tactique/…` (l'ancien module) et s'affichaient cassés. Ils pointent maintenant vers `systems/fe-tactique/…`. Au premier lancement en 0.7.1, le MJ répare aussi les objets déjà tirés du compendium (objets du monde, fiches, jetons non liés).
- **Macros rangées** : le compendium **FE – Macros** a quatre dossiers (Combat, Unités et progression, Carte et affichage, Campagne et MJ). Le dossier « FE Tactique » du monde prend les mêmes sous-dossiers à la prochaine installation des macros.

### Checklist 0.7.1

- [ ] Compendium FE – Catalogue : Épée dual, Flamme, Requiem ont leur icône de type d'arme.
- [ ] Une fiche avec une arme tirée du compendium en 0.7.0 : l'icône est réparée après le rechargement du MJ.
- [ ] Compendium FE – Macros : quatre dossiers, chaque macro dans le sien.

## 0.7.0 : révision des armes, sceptres et objets

Révision validée par Teco le 17/12/2026 (détail dans l'artefact « Tableau des armes »). Le catalogue du compendium, le générateur d'ennemis et le journal des règles suivent les nouvelles valeurs.

- **Catalogue remplacé** : 52 armes, 31 tomes, 11 sceptres, 23 objets. Métaux à +3 Pui / −5 Préc / +1 Poids / −10 Dur par palier, bronze à −5 Crit. Plus d'arme de rang S ni « Perso » pour l'instant. Retirés : Lame acier/argent, Wo Dao, armes héros, Fer impérial, Rex Hasta, Basilikos, Arbalète, Feu, Grand feu, Fimbulvetr, Étincelle, l'ancien Brasier perso, Éclair, Luce, Auréole, Ombre, Gespenst, Booster générique, Fleur.
- **Armes de départ** : Scribe → Éclat, Apprentie → Flamme, Shaman → Miasme.
- **Dual** (Épée, Lance, Hache, Arc dual) : double attaque garantie, en attaque et en riposte, sans cumul avec la Vitesse.
- **Magique** (Épée-lumière, Épée runique) : Mag + Pui contre la Rés, à toute distance, critique possible. La runique ne draine plus.
- **Hache noire** : 25 % (1 chance sur 4).
- **Luna** : ignore la Rés, ne double jamais.
- **Arc venin** : état **Empoisonné**, −5 PV au début de chaque phase de la cible pendant 3 tours (jamais sous 1 PV, la durée repart sans cumul). Empoisonné en ripostant pendant sa propre phase : premier effet à la fin du combat. Le tic se fait au bouton Fin de phase.
- **Flash, Fange, Nuée, Banshee** : malus posé sur la cible touchée (−20 Préc, −5 Déf, −5 Vit, −2 Mouvement) jusqu'au début de la prochaine phase du lanceur. Les effets temporaires peuvent maintenant modifier le Mouvement.
- **Aegis** : quand le porteur engage un combat, +5 Déf/Rés aux alliés adjacents jusqu'au début de sa prochaine phase.
- **Dôme** : n'attaque pas et ne riposte pas, +5 Déf/Rés équipé. L'obstacle du Dôme protecteur est posé **par le MJ** (10 + 2 × Mag PV, −1 durabilité à noter à la main).
- **Requiem** : une fois par combat, un coup mortel laisse le porteur à 5 PV et il riposte aussitôt avec Pui × 2 à toute distance (journal du combat : « Requiem » puis « Riposte du Requiem »).
- **Sceptres** : portée « 1 à Mag/2 » (case *Portée max = Mag / 2*), soins + Mag/2. Nouveaux effets : Restauration (retire poison, sommeil, Silence, folie, malus), Halo (alliés adjacents au lanceur), Sommeil (état **Endormi** : ni attaque ni riposte), Folie (état **Folie**, 3 tours, l'unité est jouée par le MJ), Secours et Téléporte (le jeton se déplace à la main). Silence bloque aussi les sceptres. Les altérations touchent toujours.
- **Mots-clés** : **Bête** (sans effet pour l'instant), **Mort-vivant** (cible des tomes Éclat, Rayon, Aura, Divin), **Insensible** (ignore Silence, Sommeil, Folie et poison ; `insensible-sommeil` etc. pour une seule altération).
- **Objets** : Concoction, Antidote, Peau de pierre, Torche, Mine, 8 boosters nommés (Robe sainte, Bague vita, Poussière d'esprit, Tome secret, Aile éclair, Écu dragon, Talisman, Bottes ; champ *Booster : stat*), gemmes (se revendent). Butin des ennemis : le « Booster » devient un des 8 boosters au hasard, et l'Élixir du niveau 5 devient une Concoction (même soin de 20 PV qu'avant).
- **Nouveaux champs** : armes et tomes *Bonus de défense*, *Malus infligé : stat / valeur* ; sceptres *Portée max = Mag / 2* ; objets *Booster : stat*. Nouvelles valeurs de *Spécial* : dual, magique, poison, malus, aegis, dome, requiem.
- **Mondes existants** : les armes déjà posées sur les fiches gardent leurs anciennes valeurs (brave, lumière et runique fonctionnent comme avant). Pour passer une unité à la révision, remplace l'objet par celui du compendium **FE – Catalogue**.

### Checklist 0.7.0

- [ ] Compendium FE – Catalogue : les dossiers d'armes montrent la nouvelle liste ; Dôme affiche « Bonus de défense 5 ».
- [ ] Épée dual contre une unité plus rapide : la prévision affiche ×2 et « Dual ».
- [ ] Arc venin qui touche : la cible porte l'état Empoisonné ; à la fin de phase suivante, elle perd 5 PV au début de sa phase.
- [ ] Flash qui touche : la fiche de la cible montre « Préc −20 » qui expire à la fin de sa phase.
- [ ] Aegis : un allié adjacent reçoit +5 Déf/Rés après l'attaque.
- [ ] Requiem : coup mortel → 5 PV et riposte dans le journal.
- [ ] Sceptre Silence avec Mag 9 : portée 1-4 ; Sommeil sur un ennemi Insensible : « aucun effet ».
- [ ] Bague vita : +2 For sans fenêtre de choix.

## 0.6.0 : nouveau système de soutien (retours des joueurs)

Règles validées par Teco le 17/12/2026, appliquées par le moteur et décrites dans la page **Soutiens** du journal.

- **Jauge par relation** : +1 point avec chaque allié lié à 2 cases ou moins à chaque combat (en attaque ou en défense) et à chaque sceptre, compté automatiquement. Échanger, parler, le convoi ou attendre ne comptent pas.
- **Fin de carte** (macro *FE – Fin de carte*) : +5 aux paires déployées ensemble, +15 au **groupe de soutien** choisi par le MJ dans la fenêtre, puis chaque jauge pleine fait monter sa paire d'**un rang au plus** (surplus reporté). Le résumé du chat liste les conversations à jouer au camp.
- **Seuils** : C 30, B 45, A 60, S 75 (la jauge se vide à chaque rang). Réglage du monde « Seuils des jauges de soutien ».
- **Rang S unique** : réglage du monde, décoché par défaut.
- **Profil de soutien fixe** : 5 points à la création, 3 au plus par ligne, 1 point par ligne (Puissance et Protection comprises). Bouton **Valider le profil** (ensuite seul le MJ le modifie ou le remet à zéro). Les points de soutien ne s'achètent plus avec des PM : la macro *FE – Acheter un point de soutien* et le réglage de son prix sont retirés (l'ancienne macro d'un monde affiche juste un message).
- **Multiplicateurs** : C ×1, B ×1,5, A ×2, S ×2,5.
- **Cumul en combat** : tous les partenaires à 2 cases ou moins comptent (plus de choix dans la prévision). Les bonus exacts sont additionnés, arrondis au supérieur une fois, puis plafonnés : +15 en Esq/Préc/Crit et +5 en Atq/Déf/Rés, +25/+7 avec **Camaraderie**, +40/+10 avec **Amitié**.
- **Traits communs** Camaraderie (4 PM, un soutien de rang B) et Amitié (4 PM, un soutien de rang A, remplace Camaraderie), dans le catalogue.
- **Requis / Remplace** : nouveaux champs des traits. Un trait « Requis » absent coûte +2 PM ; un trait « Remplace » absent coûte aussi son prix ; les surcoûts se cumulent le long de la chaîne. Le trait remplacé quitte la fiche sans remboursement (le nouveau reprend son emplacement s'il était équipé). Retirer un trait rembourse ce qui a été payé. Le soutien requis bloque l'achat pour un joueur (simple avertissement pour le MJ).
- **Ennemis** : pas de soutiens, sauf si « Soutiens actifs » est coché sur leur fiche (le MJ les lie entre eux, sans jauge).
- **Fiche, onglet Soutiens** : tableau du profil (une ligne par stat, une colonne par rang), plafond reçu, relations avec jauge (🔒 si la progression est bloquée). **Gérer les soutiens** (MJ) règle le rang, les points et le blocage de chaque relation.
- Les profils existants sont gardés, non validés : chaque joueur vérifie ses 5 points puis valide.

### Checklist 0.6.0

- [ ] Onglet Soutiens : changer un point met à jour les colonnes C, B, A, S ; 4 points dans une ligne affichent une alerte ; Valider le profil verrouille les champs pour un joueur.
- [ ] Gérer les soutiens (MJ) : ajouter une relation, régler rang, points et 🔒 ; les deux fiches suivent.
- [ ] Prévision : avec deux partenaires à 2 cases, la liste montre les deux et le total ; avec Camaraderie équipée, le plafond passe à +25/+7.
- [ ] Après un combat ou un sceptre, la ligne 🤝 du chat montre les points gagnés et les jauges avancent.
- [ ] Fin de carte : choisir un groupe de soutien ; le chat liste les gains et les nouveaux rangs.
- [ ] Glisser Amitié sur une unité qui a Camaraderie : 4 PM, Camaraderie disparaît ; sans Camaraderie : 8 PM.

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

## Checklist de base (10 minutes)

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
