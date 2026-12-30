#!/bin/bash

set -euo pipefail

out=$(readlink -m "${1:?usage: package-settings.sh OUTPUT_DIR}")
cd "$(dirname "$0")/.."
cli=$(readlink -f "$(command -v nsh)")
runtime=$(dirname "$(dirname "$cli")")/runtime
if [[ -x $runtime/linux/nsh-linux-app ]]; then
  export NSH_RUNTIME="$runtime"
fi
dir="$out/Aresta Settings"
rm -rf "$dir"
nsh package --target linux app-nsh --icon assets/brand/icon.svg --out "$out"
install -m755 scripts/aresta-auto scripts/aresta-settings scripts/aresta-shell-defaults "$dir/"
install -m644 LICENSE "$dir/"
bash scripts/check-settings.sh "$dir"
