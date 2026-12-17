#!/usr/bin/env bash
# Construit le paquet du système autonome : dist/fe-tactique-systeme-<version>.zip
# (system.json à la racine du zip, comme Foundry l'attend).
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./system.json").version')
out="dist/fe-tactique-systeme-${version}.zip"
mkdir -p dist
rm -f "$out"
zip -qr "$out" system.json scripts styles/fe-tactique.css styles/fe-systeme.css templates assets packs -x '*.DS_Store' 'assets/maps/*' 'packs/_source/*' 'packs/*/LOCK' 'packs/*/LOG*'
echo "$out"
