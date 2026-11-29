#!/bin/bash

set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SHADERS="$REPO/plugins/animations/shaders"
OUT="${1:-$SHADERS}"

if command -v qsb >/dev/null; then
  QSB=qsb
elif [[ -x /usr/lib/qt6/bin/qsb ]]; then
  QSB=/usr/lib/qt6/bin/qsb
else
  echo "build-shaders.sh: qsb not found; install the Qt 6 shader tools (qt6-shadertools)" >&2
  exit 1
fi

mkdir -p "$OUT"
for shader in "$SHADERS"/*.frag; do
  "$QSB" --glsl "100es,120,150" --hlsl 50 --msl 12 -o "$OUT/$(basename "$shader").qsb" "$shader"
done
