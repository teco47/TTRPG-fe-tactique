# FE Palettes

Module Foundry VTT (v13 et v14) : échange de palette des jetons, comme Fire Emblem sur GBA.
Le sprite du jeton est redessiné, à sa taille réelle, dans une texture recoloriée que le jeton affiche à la place
de l'originale (une par sprite et par palette, redessinée à chaque image pour les .webm).
Un seul sprite par classe ; la macro le passe en rouge, vert, gris… sans toucher au fichier.
Marche sur les images (.png, .webp) et les vidéos animées (.webm). Fait pour FE Tactique, utilisable avec n'importe quel système.

## Installation

- **Par URL** : *Modules complémentaires > Installer un module*, manifeste
  `https://raw.githubusercontent.com/teco47/TTRPG-fe-tactique/main/modules/fe-palettes/module.json`
- **À la main** : dézippe `dist/fe-palettes-<version>.zip` dans `Data/modules/fe-palettes/`.

Active le module dans le monde. Au premier lancement, le MJ reçoit la macro **FE – Recolorier les jetons**.

## Régler les palettes

*Réglages du jeu > Configurer les réglages > FE Palettes > Modifier les palettes* :

- **Base** : les couleurs à remplacer dans tes sprites (par exemple les bleus de l'uniforme). Les autres couleurs
  (peau, contour, arme) ne bougent pas.
- **Ennemie, Neutre, Grisé…** : pour chaque couleur de la Base, sa remplaçante, sur la même ligne.
  *Griser le reste* passe aussi les couleurs hors palette en niveaux de gris (unité qui a déjà agi).
- **+ Palette / + Couleur** : jusqu'à 32 couleurs, autant de palettes que tu veux.
- **Aperçu** : *Choisir un sprite* montre ses couleurs exactes (clique sur une couleur pour l'ajouter à la Base) et
  le rendu de chaque palette.
- **Taille des pixels du dessin** : détectée toute seule (8 × 8 pour un sprite 16 px agrandi en 128 px).
  Chaque pixel du dessin est lu en son centre, dans l'image d'origine. Le navigateur décode les .webm avec des bords
  de couleur flous (chrominance 4:2:0 lissée) ; lus au centre, ces bords n'existent plus et chaque pixel retrouve
  sa couleur exacte.
- **Tolérance** : écart permis entre la couleur lue et celle de la Base (16 par défaut), pour les petits écarts
  de décodage. L'augmenter beaucoup n'est pas utile : une couleur mélangée finirait sur la mauvaise couleur.
- **Pixel art** : affiche les jetons recoloriés sans lissage.
- **Palette automatique selon la disposition** : par exemple Hostiles → Ennemie. Le choix fait avec la macro passe avant.

Les palettes livrées sont les 4 palettes d'unité de Fire Emblem GBA, 15 couleurs chacune : **Base** (Ally, avec les
valeurs exactes des sprites FE Tactique), **Ennemie** (Enemy), **Neutre** (Neutral) et **Grisé** (Gray, tour fini).
Le bouton *Palettes Fire Emblem* de l'éditeur les remet si tu les as modifiées.

## Macro

Sélectionne des jetons puis lance **FE – Recolorier les jetons** : une fenêtre propose les palettes,
*Base (couleurs d'origine)* et *Selon la disposition du jeton*. Le choix est gardé dans le jeton, tout le monde le voit.

Pour une macro par palette, sans fenêtre :

```js
game.modules.get("fe-palettes").api.setPalette("Ennemie");   // jetons sélectionnés
game.modules.get("fe-palettes").api.setPalette("base");      // couleurs d'origine
game.modules.get("fe-palettes").api.setPalette(null);        // suivre la disposition
```

`setPalette(nom, jetons)` accepte aussi une liste de jetons. Un joueur ne recolorie que ses propres jetons.

## Contraintes des sprites

- Tous les sprites doivent utiliser les **mêmes couleurs exactes** pour la partie à recolorier.
- Évite les sprites lissés ou compressés avec perte : leurs bords mélangent les couleurs et ne sont plus reconnus.
  Les .webm en VP9 *lossless* passent très bien.
