#!/usr/bin/env bash
# build_viewer.sh — turn atlas.json into one self-contained, offline HTML file.
#
#   bash build_viewer.sh <atlas_dir> [output.html]
#
# <atlas_dir> must contain atlas.json (from merge_atlas.py) and may contain
# screens/*.png|jpg|webp screenshots. The viewer template is copied to
# <atlas_dir>/.viewer-build so node_modules is reused on later builds.
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ATLAS_DIR="$(cd "${1:?usage: build_viewer.sh <atlas_dir> [output.html]}" && pwd)"
OUT="${2:-$ATLAS_DIR/code-atlas.html}"
case "$OUT" in /*|[A-Za-z]:*) ;; *) OUT="$PWD/$OUT" ;; esac
BUILD="$ATLAS_DIR/.viewer-build"

[ -f "$ATLAS_DIR/atlas.json" ] || { echo "✗ $ATLAS_DIR/atlas.json not found — run merge_atlas.py first"; exit 1; }
command -v node >/dev/null || { echo "✗ Node.js 18+ is required"; exit 1; }

mkdir -p "$BUILD"
# copy template sources (not node_modules), keep an existing install
( cd "$SKILL_DIR/assets/viewer" && tar --exclude=node_modules --exclude=dist -cf - . ) | ( cd "$BUILD" && tar -xf - )

rm -rf "$BUILD/src/data/screens" && mkdir -p "$BUILD/src/data/screens"
cp "$ATLAS_DIR/atlas.json" "$BUILD/src/data/atlas.json"
if [ -d "$ATLAS_DIR/screens" ]; then
  find "$ATLAS_DIR/screens" -maxdepth 1 -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.webp' \) -exec cp {} "$BUILD/src/data/screens/" \;
fi

cd "$BUILD"
if [ ! -d node_modules ] || [ package.json -nt node_modules ]; then
  echo "→ installing viewer dependencies (first build only)…"
  if command -v pnpm >/dev/null && [ -f pnpm-lock.yaml ]; then pnpm install --silent; else npm install --no-audit --no-fund --loglevel=error; fi
  touch node_modules
fi

echo "→ building…"
npx --no-install tsc --noEmit || { echo "✗ type errors in the viewer (see above)"; exit 1; }
npx --no-install vite build --logLevel warn

mkdir -p "$(dirname "$OUT")"
cp dist/index.html "$OUT"
SIZE=$(du -k "$OUT" | cut -f1)
echo "✓ $OUT (${SIZE} KB) — open it in any browser, no server needed"
