#!/bin/bash

set -euo pipefail

if [[ -d /usr/share/omarchy ]]; then
  export OMARCHY_PATH="${OMARCHY_PATH:-/usr/share/omarchy}"
fi

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
HYPR_DIR="$HOME/.config/hypr"
CONFIG="$HYPR_DIR/hyprland.lua"
SOURCE="$REPO/hypr/aresta.lua"
TARGET="$HYPR_DIR/aresta.lua"
REQUIRE='require("hypr.aresta")'
BACKUP_DIR="${ARESTA_BACKUP_DIR:-${TMPDIR:-/tmp}/aresta}"
PLUGIN_ID="$(jq -r .id "$REPO/plugins/bar/manifest.json")"
PLUGIN_LINK="$HOME/.config/omarchy/plugins/$PLUGIN_ID"
MENU_ID="$(jq -r .id "$REPO/plugins/menu/manifest.json")"
MENU_LINK="$HOME/.config/omarchy/plugins/$MENU_ID"
SWITCHER_ID="$(jq -r .id "$REPO/plugins/switcher/manifest.json")"
SWITCHER_LINK="$HOME/.config/omarchy/plugins/$SWITCHER_ID"
ANIMATIONS_ID="$(jq -r .id "$REPO/plugins/animations/manifest.json")"
ANIMATIONS_LINK="$HOME/.config/omarchy/plugins/$ANIMATIONS_ID"
CONTROL_CENTER_ID="$(jq -r .id "$REPO/plugins/control-center/manifest.json")"
CONTROL_CENTER_LINK="$HOME/.config/omarchy/plugins/$CONTROL_CENTER_ID"
DOCK_ID="$(jq -r .id "$REPO/plugins/dock/manifest.json")"
DOCK_LINK="$HOME/.config/omarchy/plugins/$DOCK_ID"
SHELL_CONFIG="$HOME/.config/omarchy/shell.json"
SHELL_BACKUP="$BACKUP_DIR/shell.json.orig"
THEMES_DIR="$HOME/.config/omarchy/themes"
HOOK_SOURCE="$REPO/hooks/aresta-wallpaper"
HOOK_LINK="$HOME/.config/omarchy/hooks/theme-set.d/aresta-wallpaper"
POST_UPDATE_HOOK_SOURCE="$REPO/hooks/aresta-post-update"
POST_UPDATE_HOOK_LINK="$HOME/.config/omarchy/hooks/post-update.d/aresta-update"
POST_BOOT_HOOK_SOURCE="$REPO/hooks/aresta-post-boot"
POST_BOOT_HOOK_LINK="$HOME/.config/omarchy/hooks/post-boot.d/aresta-windows"
UPDATE_BIN="$HOME/.local/bin/aresta-update"
LAST_THEME_FILE="$HOME/.local/state/omarchy/aresta-last-theme"
source "$REPO/scripts/settings-files.sh"
ICON_THEME="$HOME/.local/share/icons/hicolor"
APP_ICON="$ICON_THEME/scalable/apps/$PLUGIN_ID.svg"
UNIT_DIR="$HOME/.config/systemd/user"
WINDOWS_PLUGIN="$HOME/.local/lib/aresta/aresta-windows.so"
WINDOWS_SHADER="$HOME/.local/lib/aresta/shaders/shadow.glsl"
WINDOWS_STAMP="$HOME/.local/lib/aresta/aresta-windows.hyprland"

say() { echo -e "\e[32m==>\e[0m $*"; }

if [[ -L "$HOME/.local/state/aresta/polkit/current" ]]; then
  "$REPO/scripts/aresta-polkit" restore
fi

if [[ -f $SHELL_CONFIG && $(jq -r '.bar.id // ""' "$SHELL_CONFIG") == "$PLUGIN_ID" ]]; then
  if [[ -f $SHELL_BACKUP ]] &&
    [[ $(jq -S 'del(.bar.id)' "$SHELL_CONFIG") == "$(jq -S 'del(.bar.id)' "$SHELL_BACKUP")" ]]; then
    say "Restoring $SHELL_CONFIG from $SHELL_BACKUP"
    cp "$SHELL_BACKUP" "$SHELL_CONFIG"
  else
    say "Selecting the default Omarchy bar"
    omarchy-bar reset >/dev/null
  fi
fi

PLUGINS_CHANGED=false

unlink_plugin() {
  local link=$1 expected=$2 legacy=$3 resolved
  if [[ -L $link ]]; then
    resolved="$(readlink -m "$link")"
    if [[ $resolved == "$expected" || $resolved == "$legacy" ]]; then
      say "Removing $link"
      rm "$link"
      PLUGINS_CHANGED=true
    fi
  fi
}

if grep -qE "^$MENU_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  say "Disabling Aresta Search"
  omarchy-plugin-disable "$MENU_ID" >/dev/null
fi
unlink_plugin "$MENU_LINK" "$REPO/plugins/menu" "$REPO/menu"

if grep -qE "^$CONTROL_CENTER_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  say "Disabling the Control Center"
  omarchy-plugin-disable "$CONTROL_CENTER_ID" >/dev/null
fi
unlink_plugin "$CONTROL_CENTER_LINK" "$REPO/plugins/control-center" "$REPO/control-center"

if grep -qE "^$DOCK_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  say "Disabling the dock"
  omarchy-plugin-disable "$DOCK_ID" >/dev/null
fi
unlink_plugin "$DOCK_LINK" "$REPO/plugins/dock" "$REPO/dock"

if grep -qE "^$ANIMATIONS_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  say "Disabling the animations"
  omarchy-plugin-disable "$ANIMATIONS_ID" >/dev/null
fi
unlink_plugin "$ANIMATIONS_LINK" "$REPO/plugins/animations" "$REPO/animations"

if grep -qE "^$SWITCHER_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  say "Disabling the app switcher"
  omarchy-plugin-disable "$SWITCHER_ID" >/dev/null
fi
unlink_plugin "$SWITCHER_LINK" "$REPO/plugins/switcher" "$REPO/switcher"

unlink_plugin "$PLUGIN_LINK" "$REPO/plugins/bar" "$REPO"

if [[ $PLUGINS_CHANGED == true ]]; then
  omarchy-shell shell rescanPlugins >/dev/null
fi

if [[ -f $CONFIG ]] && grep -qxF "$REQUIRE" "$CONFIG"; then
  say "Removing $REQUIRE from $CONFIG"
  sed -i '/^require("hypr\.aresta")$/d' "$CONFIG"
fi

if [[ -L $TARGET && $(readlink -m "$TARGET") == "$(readlink -m "$SOURCE")" ]]; then
  say "Removing $TARGET"
  rm "$TARGET"
fi

for theme in "$REPO"/themes/*/; do
  theme="${theme%/}"
  link="$THEMES_DIR/$(basename "$theme")"
  if [[ -L $link && $(readlink -m "$link") == "$(readlink -m "$theme")" ]]; then
    say "Removing $link"
    rm "$link"
  fi
done

unlink_file() {
  local src=$1 dst=$2
  if [[ -L $dst && $(readlink -m "$dst") == "$(readlink -m "$src")" ]]; then
    say "Removing $dst"
    rm "$dst"
  fi
}

unlink_file "$HOOK_SOURCE" "$HOOK_LINK"
unlink_file "$POST_UPDATE_HOOK_SOURCE" "$POST_UPDATE_HOOK_LINK"
unlink_file "$POST_BOOT_HOOK_SOURCE" "$POST_BOOT_HOOK_LINK"
rm -f "$LAST_THEME_FILE"

UNITS_REMOVED=false
if [[ -f $UNIT_DIR/aresta-auto.timer ]]; then
  say "Removing the Auto appearance timer"
  systemctl --user disable --now aresta-auto.timer >/dev/null 2>&1 || true
  UNITS_REMOVED=true
elif [[ -f $UNIT_DIR/aresta-auto.service ]]; then
  UNITS_REMOVED=true
fi

hyprctl plugin unload "$WINDOWS_PLUGIN" >/dev/null 2>&1 || true

clean_settings_desktops
if settings_desktop "$APP_DESKTOP"; then
  rm -f "$APP_DESKTOP"
fi
if managed_settings; then
  say "Removing $APP_DIR"
  rm -rf "$APP_DIR"
fi

ICON_REMOVED=false
for file in "$APP_BIN" "$UPDATE_BIN" "$APP_ICON" "$WINDOWS_PLUGIN" "$WINDOWS_SHADER" "$WINDOWS_STAMP" "$UNIT_DIR/aresta-auto.timer" "$UNIT_DIR/aresta-auto.service"; do
  if [[ -f $file ]]; then
    say "Removing $file"
    rm "$file"
    [[ $file == "$APP_ICON" ]] && ICON_REMOVED=true
  fi
done

rmdir "$(dirname "$WINDOWS_SHADER")" "$(dirname "$WINDOWS_PLUGIN")" 2>/dev/null || true

if [[ $ICON_REMOVED == true ]] && command -v gtk-update-icon-cache >/dev/null && [[ -d $ICON_THEME ]]; then
  gtk-update-icon-cache -q -t -f "$ICON_THEME" || true
fi

if [[ $UNITS_REMOVED == true ]] && command -v systemctl >/dev/null; then
  systemctl --user daemon-reload >/dev/null 2>&1 || true
fi

say "Reloading Hyprland"
hyprctl reload >/dev/null

say "Done."
