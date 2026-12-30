#!/bin/bash

set -euo pipefail

fail() {
  printf 'check-settings: %s: %s\n' "$1" "$2" >&2
  exit 1
}

dir=${1:?usage: check-settings.sh PACKAGE_DIR}
id=dev.momoi-labs.aresta.settings
package="$(dirname "$0")/../package.json"
version=$(jq -er .version "$package") || fail "$package" "cannot read version"
[[ -d $dir && ! -L $dir ]] || fail "$dir" "missing package directory or symlinked path"
unexpected=$(find "$dir" ! -type f ! -type d -print -quit) || fail "$dir" "cannot inspect package"
[[ -z $unexpected ]] || fail "$unexpected" "expected a regular file or directory"
for file in ArestaSettings aresta-settings aresta-auto aresta-shell-defaults; do
  [[ -f $dir/$file && -s $dir/$file && -x $dir/$file ]] || fail "$dir/$file" "expected a nonempty executable"
done
for file in nsh/bundle.nshc nsh/capabilities.json nsh/assets/assets/icons/appearance.svg \
  "$id.desktop" "$id.png" "$id.metainfo.xml" LICENSE; do
  [[ -f $dir/$file && -s $dir/$file ]] || fail "$dir/$file" "expected a nonempty file"
done
jq -e --arg id "$id" --arg version "$version" \
  '.id == $id and .name == "Aresta Settings" and .version == $version' "$dir/nsh/app.json" >/dev/null ||
  fail "$dir/nsh/app.json" "expected Aresta Settings ($id) version $version"
for field in "Name=Aresta Settings" "StartupWMClass=$id"; do
  grep -Fxq "$field" "$dir/$id.desktop" || fail "$dir/$id.desktop" "missing $field"
done
libs=$(LC_ALL=C ldd "$dir/ArestaSettings" 2>&1) || fail "$dir/ArestaSettings" "ldd failed: $libs"
if missing=$(grep 'not found' <<<"$libs"); then
  fail "$dir/ArestaSettings" "$missing"
fi
printf '%s\n' "$libs"
