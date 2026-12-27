#!/usr/bin/env bash
# Portraits des sprites de classe : première image de chaque assets/sprites/*.webm, en .png.
# Les sprites font 24 × 24 ou 24 × 32 px de jeu, avec une marge autour du personnage. Le portrait est un carré de
# 20 × 20 px de jeu (1 px de jeu = largeur / 24) : 2 px retirés à gauche et à droite ; en bas, 2 px sous un sprite carré,
# 6 px sous un grand sprite (le sol et les pieds sont coupés pour garder la tête).
set -euo pipefail
cd "$(dirname "$0")/../assets/sprites"
for f in *.webm; do
  read -r w h < <(ffprobe -v error -show_entries stream=width,height -of csv=p=0 "$f" | tr ',' ' ')
  u=$(( w / 24 )); side=$(( 20 * u ))
  if (( h > w )); then bas=$(( 6 * u )); else bas=$(( 2 * u )); fi
  ffmpeg -v error -y -c:v libvpx-vp9 -i "$f" -vf "crop=${side}:${side}:$(( 2 * u )):$(( h - side - bas ))" -frames:v 1 "${f%.webm}.png"
done
