#!/bin/bash

set -euo pipefail

say() { echo -e "\e[32m==>\e[0m $*"; }
warn() { echo -e "install.sh: $*" >&2; }
fail() { warn "$*"; exit 1; }

usage() {
  cat <<'EOF'
Usage: ./install.sh [OPTIONS]

Install Aresta shell plugins, Hyprland rules, themes, and optionally Aresta Settings.

Options:
  --without-settings  Skip building and installing Aresta Settings, its desktop
                      entry, icon, and Auto appearance timer.
  -h, --help          Show this help message and exit.

If cargo is not found on PATH, Aresta Settings is skipped automatically.
EOF
}

WITHOUT_SETTINGS=false
while (( $# > 0 )); do
  case "$1" in
    --without-settings)
      WITHOUT_SETTINGS=true
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      fail "unknown option: $1 (see --help)"
      ;;
  esac
  shift
done

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
HYPR_DIR="$HOME/.config/hypr"
CONFIG="$HYPR_DIR/hyprland.lua"
SOURCE="$REPO/hypr/aresta.lua"
TARGET="$HYPR_DIR/aresta.lua"
REQUIRE='require("hypr.aresta")'
TOGGLES='require("default.hypr.toggles")'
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
OLD_DOCK_ID="io.github.rafabertholdo.macos-dock"
SHELL_CONFIG="$HOME/.config/omarchy/shell.json"
THEMES_DIR="$HOME/.config/omarchy/themes"
HOOK_SOURCE="$REPO/hooks/aresta-wallpaper"
HOOK_LINK="$HOME/.config/omarchy/hooks/theme-set.d/aresta-wallpaper"
LAST_THEME_FILE="$HOME/.local/state/omarchy/aresta-last-theme"
APP_BIN="$HOME/.local/bin/aresta-settings"
APP_DESKTOP="$HOME/.local/share/applications/aresta-settings.desktop"
ICON_THEME="$HOME/.local/share/icons/hicolor"
APP_ICON="$ICON_THEME/scalable/apps/$PLUGIN_ID.svg"
UNIT_DIR="$HOME/.config/systemd/user"
WINDOWS_DIR="$REPO/hypr/windows"
WINDOWS_PLUGIN="$HOME/.local/lib/aresta/aresta-windows.so"
WINDOWS_SHADER="$HOME/.local/lib/aresta/shaders/shadow.glsl"

check_link() {
  local link=$1 expected=$2 legacy=${3:-} resolved
  if [[ ! -e $link && ! -L $link ]]; then
    return 0
  fi
  if [[ -L $link ]]; then
    resolved="$(readlink -m "$link")"
    if [[ $resolved == "$expected" || ( -n $legacy && $resolved == "$legacy" ) ]]; then
      return 0
    fi
  fi
  fail "$link already exists and is not a link to $expected"
}

[[ -f $CONFIG ]] || fail "$CONFIG not found"
grep -qxF "$TOGGLES" "$CONFIG" || grep -qxF "$REQUIRE" "$CONFIG" ||
  fail "can't find $TOGGLES in $CONFIG; add $REQUIRE before it by hand"

check_link "$TARGET" "$(readlink -m "$SOURCE")"
check_link "$PLUGIN_LINK" "$REPO/plugins/bar" "$REPO"
check_link "$MENU_LINK" "$REPO/plugins/menu" "$REPO/menu"
check_link "$SWITCHER_LINK" "$REPO/plugins/switcher" "$REPO/switcher"
check_link "$ANIMATIONS_LINK" "$REPO/plugins/animations" "$REPO/animations"
check_link "$CONTROL_CENTER_LINK" "$REPO/plugins/control-center" "$REPO/control-center"
check_link "$DOCK_LINK" "$REPO/plugins/dock" "$REPO/dock"
for theme in "$REPO"/themes/*/; do
  theme="${theme%/}"
  check_link "$THEMES_DIR/$(basename "$theme")" "$(readlink -m "$theme")"
done
check_link "$HOOK_LINK" "$(readlink -m "$HOOK_SOURCE")"

INSTALL_SETTINGS=true
SETTINGS_SKIP_REASON=""
if [[ $WITHOUT_SETTINGS == true ]]; then
  INSTALL_SETTINGS=false
  SETTINGS_SKIP_REASON="flag"
elif ! command -v cargo >/dev/null; then
  INSTALL_SETTINGS=false
  SETTINGS_SKIP_REASON="no-cargo"
fi

say "Building the transition shaders"
"$REPO/scripts/build-shaders.sh" || fail "the transition shaders did not build (error above)"

if [[ $INSTALL_SETTINGS == true ]]; then
  say "Building Aresta Settings"
  cargo build --release --locked --manifest-path "$REPO/app/Cargo.toml"
fi

say "Building the window plugin"
if ! make -C "$WINDOWS_DIR" -B; then
  warn "the window plugin did not build (error above); Aresta keeps the rounded seam under the title bar and the even shadow"
  hyprctl plugin unload "$WINDOWS_PLUGIN" >/dev/null 2>&1 || true
  rm -f "$WINDOWS_PLUGIN" "$WINDOWS_SHADER"
elif ! cmp -s "$WINDOWS_DIR/aresta-windows.so" "$WINDOWS_PLUGIN" ||
  ! cmp -s "$WINDOWS_DIR/shaders/shadow.glsl" "$WINDOWS_SHADER"; then
  hyprctl plugin unload "$WINDOWS_PLUGIN" >/dev/null 2>&1 || true
  install -Dm644 "$WINDOWS_DIR/shaders/shadow.glsl" "$WINDOWS_SHADER"
  install -Dm755 "$WINDOWS_DIR/aresta-windows.so" "$WINDOWS_PLUGIN"
fi

if [[ ! -L $TARGET ]]; then
  say "Linking $TARGET"
  ln -s "$SOURCE" "$TARGET"
fi

if ! grep -qxF "$REQUIRE" "$CONFIG"; then
  mkdir -p "$BACKUP_DIR"
  cp "$CONFIG" "$BACKUP_DIR/hyprland.lua.orig"
  say "Backed up $CONFIG to $BACKUP_DIR/hyprland.lua.orig"
  say "Adding $REQUIRE to $CONFIG"
  sed -i "s/^require(\"default\.hypr\.toggles\")\$/require(\"hypr.aresta\")\n&/" "$CONFIG"
fi

say "Reloading Hyprland"
hyprctl reload >/dev/null
sleep 1
errors="$(hyprctl configerrors)"
[[ -z ${errors//[[:space:]]/} ]] || fail "Hyprland reported config errors:\n$errors"

if [[ -f $WINDOWS_PLUGIN ]] && ! hyprctl plugin list | grep -q '^Plugin aresta-windows '; then
  reply="$(hyprctl plugin load "$WINDOWS_PLUGIN" 2>&1 || true)"
  [[ $reply == ok ]] ||
    warn "Hyprland did not load the window plugin: $reply\nAresta keeps the rounded seam under the title bar and the even shadow"
fi

PLUGINS_CHANGED=false

link_plugin() {
  local link=$1 expected=$2 legacy=$3 resolved
  if [[ -L $link ]]; then
    resolved="$(readlink -m "$link")"
    if [[ $resolved == "$expected" ]]; then
      return 0
    fi
    if [[ $resolved == "$legacy" ]]; then
      say "Updating $link"
      ln -sfn "$expected" "$link"
      PLUGINS_CHANGED=true
      return 0
    fi
  fi
  say "Linking $link"
  mkdir -p "$(dirname "$link")"
  ln -s "$expected" "$link"
  PLUGINS_CHANGED=true
}

link_plugin "$PLUGIN_LINK" "$REPO/plugins/bar" "$REPO"
link_plugin "$MENU_LINK" "$REPO/plugins/menu" "$REPO/menu"
link_plugin "$SWITCHER_LINK" "$REPO/plugins/switcher" "$REPO/switcher"
link_plugin "$ANIMATIONS_LINK" "$REPO/plugins/animations" "$REPO/animations"
link_plugin "$CONTROL_CENTER_LINK" "$REPO/plugins/control-center" "$REPO/control-center"
link_plugin "$DOCK_LINK" "$REPO/plugins/dock" "$REPO/dock"

if [[ $PLUGINS_CHANGED == true ]]; then
  omarchy-shell shell rescanPlugins >/dev/null
fi

if ! omarchy-plugin-list | grep -qE "^$MENU_ID +enabled "; then
  say "Enabling Aresta Search"
  omarchy-plugin-enable "$MENU_ID" >/dev/null
fi

if ! omarchy-plugin-list | grep -qE "^$SWITCHER_ID +enabled "; then
  say "Enabling the app switcher"
  omarchy-plugin-enable "$SWITCHER_ID" >/dev/null
fi

if ! omarchy-plugin-list | grep -qE "^$ANIMATIONS_ID +enabled "; then
  say "Enabling the animations"
  omarchy-plugin-enable "$ANIMATIONS_ID" >/dev/null
fi

if ! omarchy-plugin-list | grep -qE "^$CONTROL_CENTER_ID +enabled "; then
  say "Enabling the Control Center"
  omarchy-plugin-enable "$CONTROL_CENTER_ID" >/dev/null
fi

if omarchy-plugin-list | grep -qE "^$OLD_DOCK_ID +enabled "; then
  say "Disabling the macOS Dock plugin, which the Aresta Dock replaces"
  omarchy-plugin-disable "$OLD_DOCK_ID" >/dev/null
fi

if ! omarchy-plugin-list | grep -qE "^$DOCK_ID +enabled "; then
  say "Enabling the dock"
  omarchy-plugin-enable "$DOCK_ID" >/dev/null
fi

if [[ $(jq -r '.bar.id // ""' "$SHELL_CONFIG" 2>/dev/null) != "$PLUGIN_ID" ]]; then
  if [[ -f $SHELL_CONFIG ]]; then
    mkdir -p "$BACKUP_DIR"
    cp "$SHELL_CONFIG" "$BACKUP_DIR/shell.json.orig"
    say "Backed up $SHELL_CONFIG to $BACKUP_DIR/shell.json.orig"
  fi
  say "Selecting the Aresta bar"
  omarchy-bar use "$PLUGIN_ID" >/dev/null
fi

for theme in "$REPO"/themes/*/; do
  theme="${theme%/}"
  link="$THEMES_DIR/$(basename "$theme")"
  if [[ ! -L $link ]]; then
    say "Linking $link"
    mkdir -p "$THEMES_DIR"
    ln -s "$theme" "$link"
  fi
done

if [[ ! -L $HOOK_LINK ]]; then
  say "Linking $HOOK_LINK"
  mkdir -p "$(dirname "$HOOK_LINK")"
  ln -s "$HOOK_SOURCE" "$HOOK_LINK"
fi

if [[ ! -f $LAST_THEME_FILE && -f $HOME/.local/state/omarchy/current/theme.name ]]; then
  cp "$HOME/.local/state/omarchy/current/theme.name" "$LAST_THEME_FILE"
fi

if [[ $INSTALL_SETTINGS == true ]]; then
  say "Installing $APP_BIN"
  install -Dm755 "$REPO/app/target/release/aresta-settings" "$APP_BIN"
  install -Dm644 "$REPO/assets/brand/icon.svg" "$APP_ICON"
  if command -v gtk-update-icon-cache >/dev/null; then
    gtk-update-icon-cache -q -t -f "$ICON_THEME" || true
  fi
  mkdir -p "$(dirname "$APP_DESKTOP")"
  cat >"$APP_DESKTOP" <<EOF
[Desktop Entry]
Type=Application
Name=Aresta Settings
Comment=Settings for Aresta
Exec=$APP_BIN
Icon=$PLUGIN_ID
Categories=Settings;
StartupWMClass=aresta-settings
EOF

  say "Installing the Auto appearance timer"
  mkdir -p "$UNIT_DIR"
  cat >"$UNIT_DIR/aresta-auto.service" <<EOF
[Unit]
Description=Aresta Settings Auto appearance

[Service]
Type=oneshot
KillMode=process
ExecStart=$APP_BIN --auto
EOF
  cat >"$UNIT_DIR/aresta-auto.timer" <<EOF
[Unit]
Description=Aresta Settings Auto appearance

[Timer]
OnCalendar=minutely
OnStartupSec=15
AccuracySec=1s
Persistent=true

[Install]
WantedBy=timers.target
EOF
  systemctl --user daemon-reload
  systemctl --user enable --now aresta-auto.timer >/dev/null 2>&1
else
  if [[ $SETTINGS_SKIP_REASON == no-cargo ]]; then
    say "Skipping Aresta Settings (cargo not found on PATH)"
    echo "All 6 plugins, Hyprland rules, themes, and ~/.config/aresta/settings.toml defaults work without Aresta Settings."
    echo "To install Aresta Settings later, install Rust/Cargo and re-run ./install.sh."
  else
    say "Skipping Aresta Settings (--without-settings)"
    echo "All 6 plugins, Hyprland rules, themes, and ~/.config/aresta/settings.toml defaults work without Aresta Settings."
    echo "To install Aresta Settings later, re-run ./install.sh without --without-settings."
  fi
fi

say "Restarting the Omarchy shell"
omarchy-restart-shell ||
  fail "Aresta is installed, but omarchy-restart-shell failed with the error above; run it again to load the new version"

say "Done."
