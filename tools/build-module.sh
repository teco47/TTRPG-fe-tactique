#!/usr/bin/env bash
# Construit le paquet du module CSB : dist/fe-tactique-<version>.zip (dossier fe-tactique/ dans le zip).
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./module.json").version')
out="$PWD/dist/fe-tactique-${version}.zip"
tmp=$(mktemp -d)
mkdir -p dist "$tmp/fe-tactique/scripts" "$tmp/fe-tactique/styles"
cp -r README.md assets data module.json "$tmp/fe-tactique/"
cp scripts/*.js "$tmp/fe-tactique/scripts/"
cp styles/fe-tactique.css "$tmp/fe-tactique/styles/"
rm -f "$out"
(cd "$tmp" && zip -qr "$out" fe-tactique)
rm -rf "$tmp"
echo "$out"
