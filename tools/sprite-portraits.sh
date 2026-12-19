#!/usr/bin/env bash
# Portraits des sprites de classe : première image de chaque assets/sprites/*.webm, en .png.
# Sprite carré (16 × 16 px de jeu) : image entière. Grand sprite (plus haut que large, ex. 16 × 32) :
# carré cadré depuis le bas, remonté de 4 px de jeu (largeur / 4 en pixels d'image) pour couper le sol.
set -euo pipefail
cd "$(dirname "$0")/../assets/sprites"
for f in *.webm; do
  read -r w h < <(ffprobe -v error -show_entries stream=width,height -of csv=p=0 "$f" | tr ',' ' ')
  if (( h > w )); then vf="crop=${w}:${w}:0:$(( h - w - w / 4 ))"; else vf="null"; fi
  ffmpeg -v error -y -c:v libvpx-vp9 -i "$f" -vf "$vf" -frames:v 1 "${f%.webm}.png"
done
