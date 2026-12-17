#!/usr/bin/env bash
# Builds the Chrome Web Store ZIP: runs the tests, then packs the files the extension loads.
set -euo pipefail
cd "$(dirname "$0")/.."

node --test

version=$(node -p "require('./manifest.json').version")
out="dist/multi-tz-$version.zip"

mkdir -p dist
rm -f "$out"  # zip adds to an existing archive, so files deleted since would stay in
zip -r -X -q "$out" manifest.json src icons LICENSE -x '*.DS_Store'
unzip -l "$out"
echo "Built $out"
