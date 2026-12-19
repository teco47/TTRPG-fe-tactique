#!/usr/bin/env bash
# Construit le paquet du module FE Palettes : dist/fe-palettes-<version>.zip (module.json à la racine du zip).
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./modules/fe-palettes/module.json").version')
out="$PWD/dist/fe-palettes-${version}.zip"
mkdir -p dist
rm -f "$out"
(cd modules/fe-palettes && zip -qr "$out" module.json README.md scripts styles icons -x '*.DS_Store')
echo "dist/fe-palettes-${version}.zip"
