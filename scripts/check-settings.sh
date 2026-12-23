#!/bin/bash

set -euo pipefail

dir=${1:?usage: check-settings.sh PACKAGE_DIR}
id=dev.momoi-labs.aresta.settings
version=$(jq -er .version "$(dirname "$0")/../package.json")
[[ -d $dir && ! -L $dir ]]
unexpected=$(find "$dir" ! -type f ! -type d -print -quit)
[[ -z $unexpected ]]
for file in ArestaSettings aresta-settings aresta-auto; do
  [[ -f $dir/$file && -s $dir/$file && -x $dir/$file ]]
done
for file in nsh/bundle.nshc nsh/capabilities.json nsh/assets/assets/icons/appearance.svg \
  "$id.desktop" "$id.png" "$id.metainfo.xml" LICENSE; do
  [[ -f $dir/$file && -s $dir/$file ]]
done
jq -e --arg id "$id" --arg version "$version" \
  '.id == $id and .name == "Aresta Settings" and .version == $version' "$dir/nsh/app.json" >/dev/null
grep -Fxq "Name=Aresta Settings" "$dir/$id.desktop"
grep -Fxq "StartupWMClass=$id" "$dir/$id.desktop"
libs=$(LC_ALL=C ldd "$dir/ArestaSettings")
printf '%s\n' "$libs"
if grep -q 'not found' <<<"$libs"; then
  exit 1
fi
