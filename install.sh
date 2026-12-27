#!/bin/bash

set -euo pipefail

USE_COLOR=false
if [[ -t 1 && -z ${NO_COLOR:-} && ${TERM:-} != dumb ]]; then
  USE_COLOR=true
fi

if [[ $USE_COLOR == true ]]; then
  C_RESET='\033[0m'
  C_BOLD='\033[1m'
  C_DIM='\033[2m'
  C_GREEN='\033[1;32m'
  C_YELLOW='\033[1;33m'
  C_RED='\033[1;31m'
  C_CYAN='\033[1;36m'
else
  C_RESET=''
  C_BOLD=''
  C_DIM=''
  C_GREEN=''
  C_YELLOW=''
  C_RED=''
  C_CYAN=''
fi

header() {
  printf '  %b◆%b %bAresta%b %b— A crafted desktop, with rounded edges.%b\n\n' \
    "$C_GREEN" "$C_RESET" "$C_BOLD" "$C_RESET" "$C_DIM" "$C_RESET"
}

status() { printf '%b%12s%b  %s\n' "$C_GREEN" "$1" "$C_RESET" "$2"; }
skip() { printf '%b%12s%b  %s\n' "$C_CYAN" "Skipping" "$C_RESET" "$1"; }
warn() { printf '%b%12s%b  %s\n' "$C_YELLOW" "Warning" "$C_RESET" "$1" >&2; }
hint() { printf '%b%12s%b  %s\n' "$C_DIM" "hint" "$C_RESET" "$1"; }
err_hint() { printf '%b%12s%b  %s\n' "$C_CYAN" "hint:" "$C_RESET" "$1" >&2; }

fail() {
  local msg=$1 advice=${2:-}
  printf '%b%12s%b  %s\n' "$C_RED" "error:" "$C_RESET" "$msg" >&2
  if [[ -n $advice ]]; then
    err_hint "$advice"
  fi
  exit 1
}

now_ms() {
  local raw="$EPOCHREALTIME"
  local sec="${raw%%[.,]*}"
  local frac="${raw#*[.,]}"
  frac="${frac}000"
  printf '%s' "$(( 10#$sec * 1000 + 10#${frac:0:3} ))"
}

elapsed_text() {
  local delta=$(( $(now_ms) - START_MS ))
  (( delta < 0 )) && delta=0
  local tenths=$(( (delta + 50) / 100 ))
  printf '%d.%ds' "$(( tenths / 10 ))" "$(( tenths % 10 ))"
}

show_log_tail() {
  local file=$1 count=${2:-20}
  [[ $VERBOSE == false && -s $file ]] || return 0
  local lines=()
  mapfile -t lines <"$file"
  local total=${#lines[@]}
  local start=0
  (( total > count )) && start=$(( total - count ))
  local i
  for (( i = start; i < total; i++ )); do
    printf '              %s\n' "${lines[$i]}" >&2
  done
}

usage() {
  cat <<'EOF'
Usage: ./install.sh [OPTIONS]

Install Aresta shell plugins, Hyprland rules, themes, and optionally Aresta Settings.

Options:
  --without-settings   Skip installing Aresta Settings, its desktop entry,
                       icon, and Auto appearance timer.
  --build-from-source  Build Aresta Settings from source instead of downloading
                       the prebuilt release package.
  -y, --yes            Auto-confirm upgrading or migrating an existing
                       installation without prompting.
  -v, --verbose        Stream full build and shell output instead of logging it.
  -h, --help           Show this help message and exit.

All installs require mise, even with --without-settings.
Piping the installer to bash installs or updates to the latest published
GitHub Release. Set ARESTA_REF to select a branch or tag instead.

On x86_64, install.sh downloads Aresta Settings for the checkout's version
and verifies its SHA-256 checksum. If that fails or you use another architecture,
mise installs the nsh version in mise.toml and builds Settings locally.
EOF
}

run_git() {
  if [[ $VERBOSE == true ]]; then
    git "$@"
    return $?
  fi
  local out rc=0
  out="$(git "$@" 2>&1)" || rc=$?
  if (( rc != 0 )) && [[ -n $out ]]; then
    printf '%s\n' "$out" >&2
  fi
  return "$rc"
}

resolve_checkout_repo() {
  local script_source="${BASH_SOURCE[0]:-}"
  [[ -n $script_source && -f $script_source && -r $script_source ]] || return 1
  local dir
  dir="$(cd "$(dirname "$script_source")" 2>/dev/null && pwd -P)" || return 1
  [[ -f "$dir/plugins/bar/manifest.json" && -f "$dir/hypr/aresta.lua" ]] || return 1
  printf '%s' "$dir"
}

is_empty_dir() {
  local dir=$1
  [[ -d $dir ]] || return 1
  (
    shopt -s nullglob dotglob
    local items=("$dir"/*)
    (( ${#items[@]} == 0 ))
  )
}

join_by() {
  local sep=$1
  shift
  local out="" item
  for item in "$@"; do
    if [[ -n $out ]]; then
      out+="${sep}${item}"
    else
      out="$item"
    fi
  done
  printf '%s' "$out"
}

is_interactive() {
  [[ -t 1 || -t 2 ]] && [[ -r /dev/tty && -w /dev/tty ]] && { : </dev/tty >/dev/tty; } 2>/dev/null
}

confirm_action() {
  local prompt=$1
  if [[ $ASSUME_YES == true || ${ARESTA_CONFIRMED:-0} == 1 ]]; then
    return 0
  fi
  if command -v gum >/dev/null; then
    gum confirm "$prompt" </dev/tty >/dev/tty 2>/dev/tty
    return $?
  fi
  local reply=""
  printf '%s [y/N] ' "$prompt" >/dev/tty
  read -r reply </dev/tty || return 1
  [[ $reply =~ ^[Yy]([Ee][Ss])?$ ]]
}

read_manifest_id() {
  local manifest=$1
  [[ -f $manifest ]] || return 1
  if command -v jq >/dev/null; then
    jq -r '.id // empty' "$manifest" 2>/dev/null
    return 0
  fi
  sed -n '/"id"[[:space:]]*:/{ s/.*"id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p; q; }' "$manifest"
}

record_other_root() {
  local root=$1 existing
  [[ -n $root ]] || return 0
  if (( ${#OTHER_ROOTS[@]} > 0 )); then
    for existing in "${OTHER_ROOTS[@]}"; do
      [[ $existing == "$root" ]] && return 0
    done
  fi
  OTHER_ROOTS+=("$root")
}

classify_target() {
  local link=$1 target_root=$2 rel_path=$3 legacy_rel=${4:-} manifest_id=${5:-}
  local expected="$target_root/$rel_path"
  local legacy=""
  if [[ $legacy_rel == "." ]]; then
    legacy="$target_root"
  elif [[ -n $legacy_rel ]]; then
    legacy="$target_root/$legacy_rel"
  fi

  if [[ ! -e $link && ! -L $link ]]; then
    return 0
  fi

  if [[ ! -L $link ]]; then
    fail "$link already exists and is not a link to $expected"
  fi

  local resolved
  resolved="$(readlink -m "$link")"

  if [[ $resolved == "$expected" || ( -n $legacy && $resolved == "$legacy" ) ]]; then
    INSTALLED_SAME=true
    return 0
  fi

  local detected_root=""
  if [[ -n $manifest_id && -f "$resolved/manifest.json" ]]; then
    local actual_id
    actual_id="$(read_manifest_id "$resolved/manifest.json" || true)"
    if [[ -n $actual_id && $actual_id != "$manifest_id" ]]; then
      fail "$link already exists and is not a link to $expected"
    fi
    if [[ $actual_id == "$manifest_id" ]]; then
      if [[ $resolved == */"$rel_path" ]]; then
        detected_root="${resolved%/"$rel_path"}"
      elif [[ -n $legacy_rel && $legacy_rel != "." && $resolved == */"$legacy_rel" ]]; then
        detected_root="${resolved%/"$legacy_rel"}"
      else
        detected_root="$resolved"
      fi
    fi
  fi

  if [[ -z $detected_root ]]; then
    if [[ $resolved == */"$rel_path" ]]; then
      detected_root="${resolved%/"$rel_path"}"
    elif [[ -n $legacy_rel && $legacy_rel != "." && $resolved == */"$legacy_rel" ]]; then
      detected_root="${resolved%/"$legacy_rel"}"
    elif [[ $legacy_rel == "." ]]; then
      if [[ -f "$resolved/hypr/aresta.lua" && -f "$resolved/install.sh" ]]; then
        detected_root="$resolved"
      elif (( ${#OTHER_ROOTS[@]} > 0 )); then
        local known
        for known in "${OTHER_ROOTS[@]}"; do
          if [[ $resolved == "$known" ]]; then
            detected_root="$resolved"
            break
          fi
        done
      fi
    fi
  fi

  if [[ -n $detected_root ]]; then
    record_other_root "$detected_root"
    return 0
  fi

  fail "$link already exists and is not a link to $expected"
}

inspect_install_targets() {
  local target_root repo_dir=${2:-}
  target_root="$(readlink -m "$1")"

  INSTALLED_SAME=false
  OTHER_ROOTS=()

  local plugin_id="dev.momoi-labs.aresta"
  local menu_id="dev.momoi-labs.aresta.menu"
  local switcher_id="dev.momoi-labs.aresta.switcher"
  local animations_id="dev.momoi-labs.aresta.animations"
  local control_center_id="dev.momoi-labs.aresta.control-center"
  local dock_id="dev.momoi-labs.aresta.dock"

  if [[ -n $repo_dir ]]; then
    plugin_id="$(read_manifest_id "$repo_dir/plugins/bar/manifest.json")"
    menu_id="$(read_manifest_id "$repo_dir/plugins/menu/manifest.json")"
    switcher_id="$(read_manifest_id "$repo_dir/plugins/switcher/manifest.json")"
    animations_id="$(read_manifest_id "$repo_dir/plugins/animations/manifest.json")"
    control_center_id="$(read_manifest_id "$repo_dir/plugins/control-center/manifest.json")"
    dock_id="$(read_manifest_id "$repo_dir/plugins/dock/manifest.json")"
  fi

  local plugins_dir="$HOME/.config/omarchy/plugins"
  local themes_dir="$HOME/.config/omarchy/themes"
  local agent="$plugins_dir/dev.momoi-labs.aresta.polkit"
  local active="$HOME/.local/state/aresta/polkit/current"
  if [[ -e $agent || -L $agent || -e $active || -L $active ]]; then
    [[ -L $agent && -L $active && -d $active/plugin && -f $active/aresta-polkit &&
      $(readlink -m "$agent") == "$(readlink -m "$active/plugin")" &&
      $(dirname "$(readlink -m "$active")") == "$(readlink -m "$(dirname "$active")")" ]] ||
      fail "unmanaged authorization plugin at $agent"
    [[ ! -e $active/pending ]] || fail "unfinished authorization switch" "run $active/aresta-polkit retry"
  fi

  classify_target "$HOME/.config/hypr/aresta.lua" "$target_root" "hypr/aresta.lua"
  classify_target "$plugins_dir/$menu_id" "$target_root" "plugins/menu" "menu" "$menu_id"
  classify_target "$plugins_dir/$switcher_id" "$target_root" "plugins/switcher" "switcher" "$switcher_id"
  classify_target "$plugins_dir/$animations_id" "$target_root" "plugins/animations" "animations" "$animations_id"
  classify_target "$plugins_dir/$control_center_id" "$target_root" "plugins/control-center" "control-center" "$control_center_id"
  classify_target "$plugins_dir/$dock_id" "$target_root" "plugins/dock" "dock" "$dock_id"
  if [[ -n $repo_dir ]]; then
    local theme theme_name
    for theme in "$repo_dir"/themes/*/; do
      theme="${theme%/}"
      theme_name="$(basename "$theme")"
      classify_target "$themes_dir/$theme_name" "$target_root" "themes/$theme_name"
    done
  else
    classify_target "$themes_dir/aresta-light" "$target_root" "themes/aresta-light"
    classify_target "$themes_dir/aresta-dark" "$target_root" "themes/aresta-dark"
  fi
  classify_target "$HOME/.config/omarchy/hooks/theme-set.d/aresta-wallpaper" "$target_root" "hooks/aresta-wallpaper"
  classify_target "$HOME/.config/omarchy/hooks/post-update.d/aresta-update" "$target_root" "hooks/aresta-post-update"
  classify_target "$HOME/.config/omarchy/hooks/post-boot.d/aresta-windows" "$target_root" "hooks/aresta-post-boot"
  classify_target "$plugins_dir/$plugin_id" "$target_root" "plugins/bar" "." "$plugin_id"
}

confirm_existing_install() {
  local target_root=$1 is_bootstrap=$2
  local prompt=""

  if (( ${#OTHER_ROOTS[@]} > 0 )); then
    local old_roots
    old_roots="$(join_by ", " "${OTHER_ROOTS[@]}")"
    if [[ $ASSUME_YES == true || ${ARESTA_CONFIRMED:-0} == 1 ]]; then
      return 0
    fi
    if ! is_interactive; then
      fail "Aresta is currently installed from $old_roots" \
        "re-run with --yes to update and migrate links to $target_root"
    fi
    prompt="Aresta is currently installed from $old_roots. Update and migrate links to $target_root?"
  elif [[ $INSTALLED_SAME == true ]]; then
    if [[ $ASSUME_YES == true || ${ARESTA_CONFIRMED:-0} == 1 ]]; then
      return 0
    fi
    if ! is_interactive; then
      return 0
    fi
    if [[ $is_bootstrap == true ]]; then
      prompt="Aresta is already installed in $target_root. Update?"
    else
      prompt="Aresta is already installed. Update?"
    fi
  else
    return 0
  fi

  if ! confirm_action "$prompt"; then
    skip "update cancelled"
    exit 0
  fi
  ARESTA_CONFIRMED=1
}

latest_release_tag() {
  local url="${ARESTA_LATEST_RELEASE_URL:-https://github.com/momoi-labs/aresta/releases/latest}"
  local redirect='^[[:blank:]]*(https://[^/?#[:space:]]+)?(/[^/?#[:space:]]+)*/releases/tag/([[:alnum:]_][[:alnum:]_.+-]*)[[:blank:]]*$'
  local headers line tag
  headers="$(curl -fsSI --proto '=https' --connect-timeout 15 "$url")" || return 1
  while IFS= read -r line; do
    [[ ${line,,} == location:* ]] || continue
    line=${line%$'\r'}
    [[ ${line#*:} =~ $redirect ]] || return 1
    tag=${BASH_REMATCH[3]}
    git check-ref-format "refs/tags/$tag" || return 1
    printf '%s' "$tag"
    return 0
  done <<<"$headers"
  return 1
}

bootstrap_and_exec() {
  command -v git >/dev/null || fail "git is required to install Aresta" "install git and re-run the installer"

  local aresta_dir="${ARESTA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/aresta}"
  [[ $aresta_dir != / ]] && aresta_dir="${aresta_dir%/}"
  local repo_url="${ARESTA_REPO_URL:-https://github.com/momoi-labs/aresta.git}"
  local ref="${ARESTA_REF:-}" tag="" updating=false

  inspect_install_targets "$aresta_dir"
  confirm_existing_install "$aresta_dir" true

  if [[ -z $ref ]]; then
    command -v curl >/dev/null || fail "curl is required to find the latest GitHub Release" "install curl or set ARESTA_REF=main"
    tag="$(latest_release_tag)" || fail "could not resolve the latest published GitHub Release" \
      "try again later or set ARESTA_REF=main to install the development branch"
  fi

  if [[ ! -e $aresta_dir && ! -L $aresta_dir ]] || { [[ ! -e $aresta_dir/.git ]] && is_empty_dir "$aresta_dir"; }; then
    mkdir -p "$(dirname "$aresta_dir")"
    status "Cloning" "$aresta_dir"
    run_git clone "$repo_url" "$aresta_dir" || fail "failed to clone $repo_url into $aresta_dir"
  elif [[ -e $aresta_dir/.git ]]; then
    local dirty
    dirty="$(git -C "$aresta_dir" status --porcelain)" || fail "failed to inspect $aresta_dir"
    if [[ -n $dirty ]]; then
      fail "$aresta_dir has uncommitted changes" "commit or stash your changes, or run $aresta_dir/install.sh directly"
    fi
    status "Updating" "$aresta_dir"
    run_git -C "$aresta_dir" fetch --tags origin || fail "failed to fetch updates in $aresta_dir"
    updating=true
  else
    fail "$aresta_dir already exists and is not a git repository" "move or remove it, or set ARESTA_DIR to another path"
  fi

  if [[ -n $tag ]]; then
    git -C "$aresta_dir" rev-parse --verify --quiet "refs/tags/$tag^{commit}" >/dev/null ||
      fail "release tag $tag not found in $aresta_dir"
    run_git -C "$aresta_dir" checkout --detach "refs/tags/$tag" || fail "failed to check out release $tag in $aresta_dir"
  else
    run_git -C "$aresta_dir" checkout "$ref" || fail "failed to check out $ref in $aresta_dir"
    if [[ $updating == true ]] && git -C "$aresta_dir" rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1; then
      run_git -C "$aresta_dir" merge --ff-only '@{u}' || fail "failed to fast-forward $aresta_dir"
    fi
  fi

  [[ -f "$aresta_dir/install.sh" ]] || fail "install.sh not found in $aresta_dir"
  if [[ ${ARESTA_CONFIRMED:-0} == 1 ]]; then
    export ARESTA_CONFIRMED=1
  fi
  if (( $# > 0 )); then
    exec bash "$aresta_dir/install.sh" "$@"
  else
    exec bash "$aresta_dir/install.sh"
  fi
}

main() {
local original_args=("$@")
WITHOUT_SETTINGS=false
BUILD_FROM_SOURCE=false
ASSUME_YES=false
VERBOSE=false
INSTALLED_SAME=false
OTHER_ROOTS=()
while (( $# > 0 )); do
  case "$1" in
    --without-settings)
      WITHOUT_SETTINGS=true
      ;;
    --build-from-source)
      BUILD_FROM_SOURCE=true
      ;;
    -y | --yes)
      ASSUME_YES=true
      ;;
    -v | --verbose)
      VERBOSE=true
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

command -v mise >/dev/null || fail "mise is required to install Aresta" "install mise (https://mise.jdx.dev) and re-run the installer"

REPO="$(resolve_checkout_repo || true)"
if [[ -z $REPO ]]; then
  if (( ${#original_args[@]} > 0 )); then
    bootstrap_and_exec "${original_args[@]}"
  else
    bootstrap_and_exec
  fi
fi

SETTINGS_TMP=""
SETTINGS_WORK=""
SETTINGS_PREV=""
SETTINGS_PENDING=false
SETTINGS_FILES=()

install_settings_file() {
  local mode=$1 source=$2 dest=$3
  if [[ -f $dest || -L $dest ]]; then
    cp -a "$dest" "$SETTINGS_WORK/${dest##*/}"
  elif [[ -e $dest ]]; then
    fail "expected a file at $dest"
  fi
  SETTINGS_FILES+=("$dest")
  install -DTm"$mode" "$source" "$dest"
}

cleanup() {
  local dest backup
  if [[ $SETTINGS_PENDING == true ]]; then
    mv -T "$APP_DIR" "$SETTINGS_WORK/failed"
  fi
  if [[ -n $SETTINGS_PREV ]]; then
    mv -T "$SETTINGS_PREV" "$APP_DIR"
  fi
  if [[ $SETTINGS_PENDING == true ]]; then
    for dest in "${SETTINGS_FILES[@]}"; do
      backup="$SETTINGS_WORK/${dest##*/}"
      if [[ -e $backup || -L $backup ]]; then
        mv -T "$backup" "$dest"
      else
        rm -f "$dest"
      fi
    done
  fi
  if [[ -n $SETTINGS_WORK ]]; then
    rm -rf "$SETTINGS_WORK"
  fi
  if [[ -n $SETTINGS_TMP ]]; then
    rm -rf "$SETTINGS_TMP"
  fi
}
trap cleanup EXIT

USE_SPINNER=false
if [[ $USE_COLOR == true && $VERBOSE == false && -t 2 ]] && command -v gum >/dev/null; then
  USE_SPINNER=true
fi

if [[ -d /usr/share/omarchy ]]; then
  export OMARCHY_PATH="${OMARCHY_PATH:-/usr/share/omarchy}"
fi

HYPR_DIR="$HOME/.config/hypr"
CONFIG="$HYPR_DIR/hyprland.lua"
SOURCE="$REPO/hypr/aresta.lua"
TARGET="$HYPR_DIR/aresta.lua"
REQUIRE='require("hypr.aresta")'
TOGGLES='require("default.hypr.toggles")'
BACKUP_DIR="${ARESTA_BACKUP_DIR:-${TMPDIR:-/tmp}/aresta}"
INSTALL_LOG="$BACKUP_DIR/install.log"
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
installed_hyprland_commit() {
  local header="${ARESTA_HYPRLAND_VERSION_HEADER:-/usr/include/hyprland/src/version.h}"
  local hash=""
  if [[ -r $header ]]; then
    hash="$(sed -nE '/^[[:space:]]*#[[:space:]]*define[[:space:]]+GIT_COMMIT_HASH[[:space:]]+"([^"]+)"/{ s//\1/; p; q; }' "$header")"
  fi
  if [[ -n $hash ]]; then
    printf '%s' "$hash"
    return 0
  fi
  if command -v pacman >/dev/null 2>&1; then
    pacman -Q hyprland 2>/dev/null || true
  fi
}

running_hyprland_commit() {
  command -v hyprctl >/dev/null 2>&1 || return 0
  command -v jq >/dev/null 2>&1 || return 0
  hyprctl version -j 2>/dev/null | jq -r '.commit // empty' 2>/dev/null || true
}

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
WINDOWS_DIR="$REPO/hypr/windows"
WINDOWS_PLUGIN="$HOME/.local/lib/aresta/aresta-windows.so"
WINDOWS_SHADER="$HOME/.local/lib/aresta/shaders/shadow.glsl"
WINDOWS_STAMP="$HOME/.local/lib/aresta/aresta-windows.hyprland"

command -v python3 >/dev/null || fail "python3 is required for authorization setup"
[[ -f $CONFIG ]] || fail "$CONFIG not found"
grep -qxF "$TOGGLES" "$CONFIG" || grep -qxF "$REQUIRE" "$CONFIG" ||
  fail "can't find $TOGGLES in $CONFIG; add $REQUIRE before it by hand"

inspect_install_targets "$REPO" "$REPO"
confirm_existing_install "$REPO" false
"$REPO/scripts/aresta-polkit" prepare

START_MS="$(now_ms)"
header

if (( ${#OTHER_ROOTS[@]} > 0 )); then
  status "Migrating" "$(join_by ", " "${OTHER_ROOTS[@]}") -> $REPO"
fi

if [[ $VERBOSE == false ]]; then
  mkdir -p "$BACKUP_DIR"
  : >"$INSTALL_LOG"
fi

run_logged() {
  if [[ $VERBOSE == true ]]; then
    "$@"
    return $?
  fi
  {
    printf '\n$ '
    printf '%q ' "$@"
    printf '\n'
  } >>"$INSTALL_LOG"
  "$@" >>"$INSTALL_LOG" 2>&1
}

run_step() {
  local verb=$1 label=$2
  shift 2
  if [[ $VERBOSE == true ]]; then
    status "$verb" "$label"
    "$@"
    return $?
  fi
  {
    printf '\n$ '
    printf '%q ' "$@"
    printf '\n'
  } >>"$INSTALL_LOG"
  local rc=0
  if [[ $USE_SPINNER == true ]]; then
    local title
    title="$(printf '%10s  %s' "$verb" "$label")"
    gum spin --spinner dot --spinner.foreground 2 --title "$title" -- \
      bash -c 'exec >>"$1" 2>&1; shift; "$@"' _ "$INSTALL_LOG" "$@" || rc=$?
  else
    "$@" >>"$INSTALL_LOG" 2>&1 || rc=$?
  fi
  if (( rc == 0 )); then
    status "$verb" "$label"
  fi
  return "$rc"
}

shaders_ready() {
  local shader found=false
  for shader in "$REPO/plugins/animations/shaders"/*.frag; do
    [[ -f $shader ]] || continue
    found=true
    [[ -s "${shader}.qsb" ]] || return 1
  done
  [[ $found == true ]]
}

if shaders_ready; then
  status "Shaders" "precompiled (.frag.qsb)"
else
  if ! run_logged "$REPO/scripts/build-shaders.sh"; then
    show_log_tail "$INSTALL_LOG" 20
    if [[ $VERBOSE == true ]]; then
      fail "transition shaders failed to build" "install qt6-shadertools and re-run ./install.sh"
    else
      fail "transition shaders failed to build" "install qt6-shadertools or inspect $INSTALL_LOG"
    fi
  fi
  status "Shaders" "compiled (.frag.qsb)"
fi

WINDOWS_BUILT=false
if run_step "Building" "aresta-windows.so" make -C "$WINDOWS_DIR" -B; then
  WINDOWS_BUILT=true
else
  warn "aresta-windows.so failed to build; keeping default window seam & shadow"
  show_log_tail "$INSTALL_LOG" 12
  if [[ $VERBOSE == false ]]; then
    err_hint "full log: $INSTALL_LOG (or re-run with --verbose)"
  fi
  hyprctl plugin unload "$WINDOWS_PLUGIN" >/dev/null 2>&1 || true
  rm -f "$WINDOWS_PLUGIN" "$WINDOWS_SHADER" "$WINDOWS_STAMP"
fi

INSTALL_SETTINGS=false
SETTINGS_PACKAGE=""
if [[ $WITHOUT_SETTINGS == true ]]; then
  skip "aresta-settings (--without-settings)"
  hint "all 7 plugins and ~/.config/aresta/settings.toml work without it"
else
  SETTINGS_TMP="$(mktemp -d)"
  if [[ $BUILD_FROM_SOURCE == false && $(uname -m) == x86_64 ]]; then
    APP_VERSION="$(jq -r '.version // empty' "$REPO/package.json" 2>/dev/null || true)"
    if [[ -z $APP_VERSION ]]; then
      warn "could not read version from package.json; falling back to source build"
    else
      APP_PKG="aresta-settings-v${APP_VERSION}-linux-x86_64"
      if run_step "Downloading" "aresta-settings v$APP_VERSION" \
        bash -c '
          set -euo pipefail
          version=$1 dest=$2
          pkg="aresta-settings-v${version}-linux-x86_64"
          archive="${pkg}.tar.gz"
          base="https://github.com/momoi-labs/aresta/releases/download/v${version}"
          curl -fsSL --proto "=https" --connect-timeout 15 -o "$dest/SHA256SUMS" "$base/SHA256SUMS"
          re="^[0-9a-fA-F]{64} [ *](.+)$"
          checksum_line=""
          while IFS= read -r line || [[ -n $line ]]; do
            if [[ $line =~ $re && ${BASH_REMATCH[1]} == "$archive" ]]; then
              checksum_line="$line"
              break
            fi
          done <"$dest/SHA256SUMS"
          if [[ -z $checksum_line ]]; then
            printf "checksum for %s not found in SHA256SUMS\n" "$archive" >&2
            exit 1
          fi
          curl -fsSL --proto "=https" --connect-timeout 15 -o "$dest/$archive" "$base/$archive"
          (cd "$dest" && sha256sum -c - <<<"$checksum_line")
          tar -xzf "$dest/$archive" -C "$dest" -- "$pkg"
          bash "$3/scripts/check-settings.sh" "$dest/$pkg"
        ' _ "$APP_VERSION" "$SETTINGS_TMP" "$REPO"; then
        SETTINGS_PACKAGE="$SETTINGS_TMP/$APP_PKG"
        INSTALL_SETTINGS=true
      else
        warn "aresta-settings v$APP_VERSION download failed; falling back to source build"
      fi
    fi
  fi

  if [[ $INSTALL_SETTINGS == false ]]; then
    if run_step "Building" "aresta-settings" bash -c '
      cd "$1" &&
        mise trust "$1/mise.toml" </dev/null &&
        mise install </dev/null &&
        mise exec -- bash scripts/package-settings.sh "$2"
    ' _ "$REPO" "$SETTINGS_TMP/source"; then
      SETTINGS_PACKAGE="$SETTINGS_TMP/source/Aresta Settings"
      INSTALL_SETTINGS=true
    else
      warn "aresta-settings failed to build; continuing without it"
      show_log_tail "$INSTALL_LOG" 15
      err_hint "check GTK 4 and mise, then re-run ./install.sh --verbose"
    fi
  fi
  if [[ $INSTALL_SETTINGS == true ]]; then
    if [[ -e $APP_DIR || -L $APP_DIR ]] && ! managed_settings; then
      fail "unmanaged settings directory at $APP_DIR"
    fi
    if [[ -e $APP_DESKTOP || -L $APP_DESKTOP ]] && ! settings_desktop "$APP_DESKTOP" &&
      ! development_desktop "$APP_DESKTOP"; then
      fail "unmanaged desktop entry at $APP_DESKTOP"
    fi
  fi
fi

INSTALLED_HYPRLAND="$(installed_hyprland_commit)"
RUNNING_HYPRLAND="$(running_hyprland_commit)"
WINDOWS_DEFER=false
if [[ $WINDOWS_BUILT == true && -n $INSTALLED_HYPRLAND && -n $RUNNING_HYPRLAND &&
  $INSTALLED_HYPRLAND != "$RUNNING_HYPRLAND" ]]; then
  WINDOWS_DEFER=true
fi

if [[ $WINDOWS_BUILT == true && $WINDOWS_DEFER == false ]]; then
  if ! cmp -s "$WINDOWS_DIR/aresta-windows.so" "$WINDOWS_PLUGIN" ||
    ! cmp -s "$WINDOWS_DIR/shaders/shadow.glsl" "$WINDOWS_SHADER"; then
    hyprctl plugin unload "$WINDOWS_PLUGIN" >/dev/null 2>&1 || true
    install -Dm644 "$WINDOWS_DIR/shaders/shadow.glsl" "$WINDOWS_SHADER"
    install -Dm755 "$WINDOWS_DIR/aresta-windows.so" "$WINDOWS_PLUGIN"
  fi
  [[ -n $INSTALLED_HYPRLAND ]] && printf '%s\n' "$INSTALLED_HYPRLAND" >"$WINDOWS_STAMP"
fi

if [[ ! -L $TARGET || $(readlink -m "$TARGET") != "$(readlink -m "$SOURCE")" ]]; then
  ln -sfn "$SOURCE" "$TARGET"
fi

if ! grep -qxF "$REQUIRE" "$CONFIG"; then
  mkdir -p "$BACKUP_DIR"
  cp "$CONFIG" "$BACKUP_DIR/hyprland.lua.orig"
  sed -i "s/^require(\"default\.hypr\.toggles\")\$/require(\"hypr.aresta\")\n&/" "$CONFIG"
fi

hyprctl reload >/dev/null
sleep 1
errors="$(hyprctl configerrors)"
[[ -z ${errors//[[:space:]]/} ]] || fail "Hyprland reported config errors" "$errors"

if [[ $WINDOWS_DEFER == true ]]; then
  install -Dm644 "$WINDOWS_DIR/shaders/shadow.glsl" "$WINDOWS_SHADER"
  install -Dm755 "$WINDOWS_DIR/aresta-windows.so" "$WINDOWS_PLUGIN"
  printf '%s\n' "$INSTALLED_HYPRLAND" >"$WINDOWS_STAMP"
  hint "aresta-windows.so rebuilt for updated Hyprland (activates after Hyprland restart)"
elif [[ -f $WINDOWS_PLUGIN ]] && ! grep -q '^Plugin aresta-windows ' <<<"$(hyprctl plugin list)"; then
  reply="$(hyprctl plugin load "$WINDOWS_PLUGIN" 2>&1 || true)"
  [[ $reply == ok ]] ||
    warn "Hyprland did not load aresta-windows.so: $reply"
fi

install -Dm755 "$REPO/scripts/aresta-update" "$UPDATE_BIN"

if [[ $INSTALL_SETTINGS == true ]]; then
  cat >"$SETTINGS_TMP/settings.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Aresta Settings
Comment=Settings for Aresta
Exec=$APP_BIN
Icon=$PLUGIN_ID
Categories=Settings;
StartupWMClass=$APP_ID
EOF
  mkdir -p "$(dirname "$APP_DIR")"
  SETTINGS_WORK=$(mktemp -d "$APP_DIR.XXXXXX")
  SETTINGS_STAGE="$SETTINGS_WORK/new"
  cp -a "$SETTINGS_PACKAGE" "$SETTINGS_STAGE"
  if [[ -d $APP_DIR ]] && mv -T --exchange "$SETTINGS_STAGE" "$APP_DIR" 2>/dev/null; then
    SETTINGS_PREV="$SETTINGS_STAGE"
  else
    if [[ -d $APP_DIR ]]; then
      mv -T "$APP_DIR" "$SETTINGS_WORK/previous"
      SETTINGS_PREV="$SETTINGS_WORK/previous"
    fi
    mv -T "$SETTINGS_STAGE" "$APP_DIR"
  fi
  SETTINGS_PENDING=true
  install_settings_file 755 "$APP_DIR/aresta-settings" "$APP_BIN"
  install_settings_file 644 "$REPO/assets/brand/icon.svg" "$APP_ICON"
  install_settings_file 644 "$SETTINGS_TMP/settings.desktop" "$APP_DESKTOP"
  SETTINGS_PREV=""
  SETTINGS_PENDING=false
  clean_settings_desktops
  if command -v gtk-update-icon-cache >/dev/null; then
    gtk-update-icon-cache -q -t -f "$ICON_THEME" || true
  fi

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
fi

if [[ $WINDOWS_BUILT == true && $INSTALL_SETTINGS == true ]]; then
  status "Installing" "Hyprland config, window plugin & aresta-settings"
elif [[ $WINDOWS_BUILT == true ]]; then
  status "Installing" "Hyprland config & window plugin"
elif [[ $INSTALL_SETTINGS == true ]]; then
  status "Installing" "Hyprland config & aresta-settings"
else
  status "Installing" "Hyprland config"
fi

PLUGINS_CHANGED=false

link_plugin() {
  local link=$1 expected resolved
  expected="$(readlink -m "$2")"
  if [[ -L $link ]]; then
    resolved="$(readlink -m "$link")"
    if [[ $resolved == "$expected" ]]; then
      return 0
    fi
    ln -sfn "$expected" "$link"
    PLUGINS_CHANGED=true
    return 0
  fi
  mkdir -p "$(dirname "$link")"
  ln -sfn "$expected" "$link"
  PLUGINS_CHANGED=true
}

link_plugin "$PLUGIN_LINK" "$REPO/plugins/bar"
link_plugin "$MENU_LINK" "$REPO/plugins/menu"
link_plugin "$SWITCHER_LINK" "$REPO/plugins/switcher"
link_plugin "$ANIMATIONS_LINK" "$REPO/plugins/animations"
link_plugin "$CONTROL_CENTER_LINK" "$REPO/plugins/control-center"
link_plugin "$DOCK_LINK" "$REPO/plugins/dock"

if [[ $PLUGINS_CHANGED == true ]]; then
  omarchy-shell shell rescanPlugins >/dev/null
fi

if ! grep -qE "^$MENU_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  omarchy-plugin-enable "$MENU_ID" >/dev/null
fi

if ! grep -qE "^$SWITCHER_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  omarchy-plugin-enable "$SWITCHER_ID" >/dev/null
fi

if ! grep -qE "^$ANIMATIONS_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  omarchy-plugin-enable "$ANIMATIONS_ID" >/dev/null
fi

if ! grep -qE "^$CONTROL_CENTER_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  omarchy-plugin-enable "$CONTROL_CENTER_ID" >/dev/null
fi

if grep -qE "^$OLD_DOCK_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  omarchy-plugin-disable "$OLD_DOCK_ID" >/dev/null
fi

if ! grep -qE "^$DOCK_ID +enabled " <<<"$(omarchy-plugin-list)"; then
  omarchy-plugin-enable "$DOCK_ID" >/dev/null
fi

if [[ $(jq -r '.bar.id // ""' "$SHELL_CONFIG" 2>/dev/null) != "$PLUGIN_ID" ]]; then
  if [[ -f $SHELL_CONFIG ]]; then
    mkdir -p "$BACKUP_DIR"
    cp "$SHELL_CONFIG" "$BACKUP_DIR/shell.json.orig"
  fi
  omarchy-bar use "$PLUGIN_ID" >/dev/null
fi

migrate_settings_pin() (
  target=$(readlink -f "$SHELL_CONFIG") || exit 1
  [[ -f $target ]] || exit 1
  updated=$(jq --arg id "$APP_ID" '
    (.dock.pinned | arrays | index("aresta-settings")) as $pos |
    select($pos != null) |
    .dock.pinned |= ((.[:$pos] - [$id]) + [$id] + (.[$pos:] - ["aresta-settings", $id]))
  ' "$target") || exit 1
  [[ -n $updated ]] || exit 0
  [[ -w $target && $(stat -c %A "$target") == *w* ]] || exit 1
  tmp=$(mktemp "$target.XXXXXX") || exit 1
  trap 'rm -f "$tmp"' EXIT
  printf '%s\n' "$updated" >"$tmp" &&
    chmod --reference="$target" "$tmp" &&
    mv -T "$tmp" "$target"
)

if [[ $INSTALL_SETTINGS == true && ( -f $SHELL_CONFIG || -L $SHELL_CONFIG ) ]]; then
  migrate_settings_pin || warn "could not update the Settings dock pin in $SHELL_CONFIG"
fi

status "Enabling" "bar, dock, menu, switcher, control-center, animations"

for theme in "$REPO"/themes/*/; do
  theme="${theme%/}"
  link="$THEMES_DIR/$(basename "$theme")"
  if [[ ! -L $link || $(readlink -m "$link") != "$(readlink -m "$theme")" ]]; then
    mkdir -p "$THEMES_DIR"
    ln -sfn "$theme" "$link"
  fi
done

link_file() {
  local src=$1 dst=$2
  if [[ ! -L $dst || $(readlink -m "$dst") != "$(readlink -m "$src")" ]]; then
    mkdir -p "$(dirname "$dst")"
    ln -sfn "$src" "$dst"
  fi
}

link_file "$HOOK_SOURCE" "$HOOK_LINK"
link_file "$POST_UPDATE_HOOK_SOURCE" "$POST_UPDATE_HOOK_LINK"
link_file "$POST_BOOT_HOOK_SOURCE" "$POST_BOOT_HOOK_LINK"

if [[ ! -f $LAST_THEME_FILE && -f $HOME/.local/state/omarchy/current/theme.name ]]; then
  mkdir -p "$(dirname "$LAST_THEME_FILE")"
  cp "$HOME/.local/state/omarchy/current/theme.name" "$LAST_THEME_FILE"
fi

status "Linking" "Aresta Light, Aresta Dark & Omarchy hooks"

if ! run_step "Restarting" "Omarchy shell with authorization" "$REPO/scripts/aresta-polkit" install; then
  show_log_tail "$INSTALL_LOG" 15
  if [[ $VERBOSE == true ]]; then
    fail "authorization setup failed" "check the error and run ./install.sh again"
  else
    fail "authorization setup failed" "check the error and run ./install.sh again (log: $INSTALL_LOG)"
  fi
fi

printf '\n'
status "Finished" "in $(elapsed_text)"
hint "Super+Space (Search) · Super+Tab (Switcher) · Backups: $BACKUP_DIR"
}

main "$@"
