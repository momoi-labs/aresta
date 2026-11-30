#!/bin/bash

set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SHADERS="$REPO/plugins/animations/shaders"
OUT="${1:-$SHADERS}"

if [[ -z ${QSB+x} ]]; then
  if command -v qsb >/dev/null; then
    QSB=qsb
  elif [[ -x /usr/lib/qt6/bin/qsb ]]; then
    QSB=/usr/lib/qt6/bin/qsb
  else
    QSB=""
  fi
fi

mkdir -p "$OUT"
if [[ -n $QSB ]]; then
  for shader in "$SHADERS"/*.frag; do
    "$QSB" --glsl "100es,120,150" --hlsl 50 --msl 12 -o "$OUT/$(basename "$shader").qsb" "$shader"
  done
else
  out_real="$(cd "$OUT" && pwd -P)"
  shaders_real="$(cd "$SHADERS" && pwd -P)"
  for shader in "$SHADERS"/*.frag; do
    prebuilt="${shader}.qsb"
    if [[ ! -s $prebuilt ]]; then
      echo "build-shaders.sh: qsb not found and precompiled $prebuilt is missing; install qt6-shadertools" >&2
      exit 1
    fi
    if [[ $out_real != "$shaders_real" ]]; then
      cp "$prebuilt" "$OUT/$(basename "$prebuilt")"
    fi
  done
fi
