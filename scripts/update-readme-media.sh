#!/bin/bash
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MEDIA="$REPO/docs/media"
OMARCHY_PATH="${OMARCHY_PATH:-/usr/share/omarchy}"
PLUGIN=dev.momoi-labs.aresta
GIFS=(menu-bar control-center search title-bars quake-console animations authorization)
PNGS=(themes switcher settings dock)
WIDTH=1280
HEIGHT=720
SCALE=1.25
GIF_FPS=25
GIF_LIMIT=$((4 * 1024 * 1024))
HOST_RUNTIME="${XDG_RUNTIME_DIR:-/run/user/$UID}"
DEMO_APPS=(omawrite omacalc com.mitchellh.ghostty org.gnome.Papers)
WRITER=omawrite
SETTINGS=dev.momoi-labs.aresta.settings
CALCULATOR=omacalc
TERMINAL=com.mitchellh.ghostty

WORK=""
RECORDER=""
SANDBOX=()
NESTED_DISPLAY=""
NESTED_SIGNATURE=""

fail() {
  echo "update-readme-media.sh: $*" >&2
  exit 1
}

usage() {
  cat <<EOF
Usage: scripts/update-readme-media.sh [--list] [--gifs] [--pngs] [target...]

Regenerates the README media in docs/media inside a sandboxed, nested
Hyprland session. Without a target it regenerates every asset.

Targets: ${GIFS[*]} ${PNGS[*]}
EOF
}

check_session() {
  [[ -n $NESTED_DISPLAY && -S $WORK/runtime/$NESTED_DISPLAY && -S $WORK/runtime/hypr/$NESTED_SIGNATURE/.socket.sock ]] ||
    fail "nested session sockets are unavailable"
}

in_session() {
  check_session
  timeout 20 "${SANDBOX[@]}" \
    --setenv WAYLAND_DISPLAY "$NESTED_DISPLAY" \
    --setenv HYPRLAND_INSTANCE_SIGNATURE "$NESTED_SIGNATURE" \
    "$@"
}

hypr() {
  in_session hyprctl dispatch "$1" >/dev/null
}

shell() {
  in_session omarchy-shell "$@" >/dev/null
}

keys() {
  in_session wtype "$@"
}

write_home() {
  local mode=$1 cursor=$2 bar=$3 dock=$4 scale=$5
  local home="$WORK/home" repo="$WORK/repo"
  local plugins="$home/.config/omarchy/plugins" state="$home/.local/state/omarchy"
  local invisible=true app dock_plugin=""

  mkdir -p "$WORK"/{runtime,apps,repo} "$plugins" "$home/.config/aresta" "$home/.config/hypr" \
    "$state/current" "$state/toggles/hypr" "$state/workspace-layouts" "$home/.config/omarchy/hooks/theme-set.d" \
    "$home/.local/lib/aresta/shaders" "$home/.cache" "$home/.local/share/icons/hicolor/scalable/apps" \
    "$home"/{Documents,Downloads,Music,Pictures,Videos}
  chmod 700 "$WORK/runtime"

  ln -s "$repo/plugins/bar" "$plugins/$PLUGIN"
  ln -s "$repo/plugins/menu" "$plugins/$PLUGIN.menu"
  ln -s "$repo/plugins/switcher" "$plugins/$PLUGIN.switcher"
  ln -s "$repo/plugins/animations" "$plugins/$PLUGIN.animations"
  ln -s "$repo/plugins/dock" "$plugins/$PLUGIN.dock"
  ln -s "$repo/plugins/polkit" "$plugins/$PLUGIN.polkit"
  ln -s "$repo/plugins/control-center" "$plugins/$PLUGIN.control-center"
  ln -s "$repo/hypr/aresta.lua" "$home/.config/hypr/aresta.lua"
  ln -s "$repo/hooks/aresta-wallpaper" "$home/.config/omarchy/hooks/theme-set.d/aresta-wallpaper"
  ln -s "$repo/hypr/windows/aresta-windows.so" "$home/.local/lib/aresta/aresta-windows.so"
  ln -s "$repo/hypr/windows/shaders/shadow.glsl" "$home/.local/lib/aresta/shaders/shadow.glsl"
  cp "$REPO/assets/brand/icon.svg" "$home/.local/share/icons/hicolor/scalable/apps/$PLUGIN.svg"
  printf '# Aresta\n\nA desktop for Omarchy.\n' >"$home/Documents/Welcome.md"
  cp -r "$REPO/themes" "$home/.config/omarchy/themes"
  write_theme aresta-light

  echo 'o.workspace_mode({ workspace = "9", mode = "floating" })' >"$state/workspace-layouts/9.lua"
  if [[ $mode == floating ]]; then
    echo 'o.workspace_mode({ workspace = "1", mode = "floating" })' >"$state/workspace-layouts/1.lua"
  fi

  for app in "${DEMO_APPS[@]}"; do
    [[ -f /usr/share/applications/$app.desktop ]] && cp "/usr/share/applications/$app.desktop" "$WORK/apps/"
  done
  ln -s "$repo/app-nsh/.nsh/out/Aresta Settings/ArestaSettings" "$WORK/aresta-settings"
  cat >"$WORK/apps/$SETTINGS.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Aresta Settings
Exec=$WORK/aresta-settings
Icon=$PLUGIN
Categories=Settings;
StartupWMClass=$SETTINGS
EOF

  [[ $dock == on ]] && dock_plugin=", { \"id\": \"$PLUGIN.dock\" }"
  cat >"$home/.config/omarchy/shell.json" <<EOF
{
  "version": 1,
  "idle": { "screensaver": 0, "lock": 0 },
  "bar": {
    "id": "$bar",
    "position": "top",
    "background": "opaque",
    "layout": {
      "left": [{ "id": "$PLUGIN.menu" }, { "id": "omarchy.workspaces" }],
      "center": [{ "id": "omarchy.clock", "format": "ddd d MMM  HH:mm" }],
      "centerEnd": [{ "id": "$PLUGIN.control-center" }],
      "right": [{ "id": "omarchy.bluetooth" }, { "id": "omarchy.network" }, { "id": "omarchy.audio" }, { "id": "omarchy.monitor" }, { "id": "omarchy.power" }],
      "tray": []
    }
  },
  "disabledPlugins": ["omarchy.dock", "omarchy.polkit", "omarchy.menu"],
  "dock": { "pinned": ["$WRITER", "$CALCULATOR", "$SETTINGS", "org.gnome.Papers"] },
  "plugins": [{ "id": "$PLUGIN.switcher" }, { "id": "$PLUGIN.animations" }, { "id": "$PLUGIN.polkit" }$dock_plugin]
}
EOF

  cat >"$home/.config/aresta/settings.toml" <<'EOF'
panels_translucent = true
panels_align_right = true
control_center_enabled = true
EOF

  [[ $cursor == shown ]] && invisible=false
  cat >"$home/.config/hypr/hyprland.lua" <<EOF
dofile(os.getenv("OMARCHY_PATH") .. "/default/hypr/bootstrap.lua")
package.loaded["default.hypr.autostart"] = true
require("default.hypr.omarchy")
require("hypr.aresta")
require("default.hypr.toggles")
hl.env("XCURSOR_THEME", "Adwaita")
hl.env("XCURSOR_SIZE", "48")
hl.env("HYPRCURSOR_SIZE", "48")
hl.config({
  misc = { disable_hyprland_logo = true, disable_splash_rendering = true, disable_watchdog_warning = true },
  debug = { suppress_errors = true },
  ecosystem = { no_update_news = true, no_donation_nag = true },
  cursor = { no_hardware_cursors = 1, invisible = $invisible },
})
hl.monitor({ output = "", mode = "${WIDTH}x${HEIGHT}@60", position = "0x0", scale = $scale })
EOF
}

write_control_center_demo() {
  local plugin="$WORK/home/.config/omarchy/plugins/$PLUGIN.control-center"

  rm "$plugin"
  cp -r "$REPO/plugins/control-center" "$plugin"
  cat >"$plugin/data.sh" <<'EOF'
#!/bin/bash
cat <<'JSON'
{"wifi":{"on":true,"ssid":"Home Wi-Fi","signal":82},"bt":{"on":true,"devices":["Keyboard","Headphones"]},"focus":{"on":false},"nightlight":{"on":false},"display":{"percent":70},"sound":{"percent":45,"muted":false,"sink":"Speakers"},"media":{"bus":"org.mpris.MediaPlayer2.demo","player":"Music","status":"Playing","title":"Morning Light","artist":"Sample Artist","art":""}}
JSON
EOF
  printf '#!/bin/bash\nexit 0\n' >"$plugin/act.sh"
  chmod +x "$plugin/data.sh" "$plugin/act.sh"
}

write_authorization_demo() {
  local config="$WORK/home/.config/omarchy" state=".local/state/aresta/polkit"
  local backup="$WORK/home/$state/backup-demo" agent="$PLUGIN.polkit"

  mkdir -p "$backup"
  cp -r "$REPO/plugins/polkit" "$backup/plugin"
  cp "$REPO/scripts/aresta-polkit" "$backup/aresta-polkit"
  printf 'omarchy.polkit' >"$backup/previous"
  jq --arg agent "$agent" '
    .plugins |= map(select(.id != $agent))
    | .disabledPlugins -= ["omarchy.polkit"]
  ' "$config/shell.json" >"$backup/shell.json"
  jq --arg agent "$agent" '.cloneSourceRestores = [$agent]' "$config/shell.json" >"$config/shell.json.demo"
  mv "$config/shell.json.demo" "$config/shell.json"
  ln -s backup-demo "$WORK/home/$state/current"
  ln -sfn "$HOME/$state/current/plugin" "$config/plugins/$agent"
}

write_theme() {
  local theme=$1 current="$WORK/home/.local/state/omarchy/current"
  local themes="$WORK/home/.config/omarchy/themes" background

  rm -rf "$current/theme" "$current/background"
  cp -r "$themes/$theme" "$current/theme"
  background=$(find "$themes/$theme/backgrounds" -type f | sort | head -n1)
  ln -s "$HOME/${background#"$WORK/home/"}" "$current/background"
  printf '%s\n' "$theme" >"$current/theme.name"
}

write_sandbox() {
  local path wayland_socket=$WAYLAND_DISPLAY

  [[ $wayland_socket == /* ]] || wayland_socket="$HOST_RUNTIME/$WAYLAND_DISPLAY"
  SANDBOX=(
    bwrap --die-with-parent --unshare-pid --unshare-net --clearenv --dev-bind / / --proc /proc
    --tmpfs /dev/snd
    --tmpfs /run/dbus
    --bind "$WORK/runtime" "$HOST_RUNTIME"
    --bind "$WORK/home" "$HOME"
    --bind "$WORK" "$WORK"
    --ro-bind "$REPO" "$WORK/repo"
    --ro-bind "$WORK/apps" /usr/share/applications
    --setenv HOME "$HOME"
    --setenv USER demo
    --setenv LOGNAME demo
    --setenv PS1 'demo $ '
    --setenv LANG "${LANG:-C.UTF-8}"
    --setenv XDG_RUNTIME_DIR "$HOST_RUNTIME"
    --setenv XDG_DATA_DIRS /usr/share
    --setenv XDG_CURRENT_DESKTOP Hyprland
    --setenv XDG_SESSION_DESKTOP Hyprland
    --setenv XDG_SESSION_TYPE wayland
    --setenv QT_QPA_PLATFORM wayland
    --setenv GDK_BACKEND wayland
    --setenv XCURSOR_THEME Adwaita
    --setenv XCURSOR_SIZE 48
    --setenv HYPRCURSOR_SIZE 48
    --setenv OMARCHY_PATH "$OMARCHY_PATH"
    --setenv PATH "$OMARCHY_PATH/bin:/usr/local/bin:/usr/bin"
    --setenv PULSE_SERVER /dev/null
    --setenv PIPEWIRE_REMOTE /dev/null
    --setenv DBUS_SESSION_BUS_ADDRESS "unix:path=$HOST_RUNTIME/bus"
    --setenv QS_DISABLE_FILE_WATCHER 1
    --setenv QS_NO_RELOAD_POPUP 1
    --setenv NO_AT_BRIDGE 1
  )
  [[ -n ${LC_ALL:-} ]] && SANDBOX+=(--setenv LC_ALL "$LC_ALL")
  for path in /dev/v4l /dev/media "$OMARCHY_PATH/applications" /usr/local/share/applications; do
    [[ -d $path ]] && SANDBOX+=(--tmpfs "$path")
  done
  for path in /dev/video* /dev/media*; do
    [[ -c $path ]] && SANDBOX+=(--bind /dev/null "$path")
  done
  for path in /usr/bin/pipewire /usr/bin/pipewire-pulse /usr/bin/wireplumber /usr/bin/pulseaudio; do
    [[ -f $path && ! -L $path ]] && SANDBOX+=(--ro-bind /dev/null "$path")
  done
  for path in .local/share/fonts .config/fontconfig; do
    [[ -d $HOME/$path ]] && SANDBOX+=(--ro-bind "$HOME/$path" "$HOME/$path")
  done
  SANDBOX+=(--ro-bind "$wayland_socket" "$HOST_RUNTIME/host-wayland")

  {
    printf '#!/bin/bash\necho $$ >%q\nexec ' "$WORK/pid"
    printf '%q ' "${SANDBOX[@]}" --setenv WAYLAND_DISPLAY host-wayland --unsetenv HYPRLAND_INSTANCE_SIGNATURE \
      bash -c 'dbus-daemon --session --address="$DBUS_SESSION_BUS_ADDRESS" --fork --nopidfile; exec Hyprland -c "$1"' \
      _ "$HOME/.config/hypr/hyprland.lua"
    printf '>%q 2>&1\n' "$WORK/hyprland.log"
  } >"$WORK/launch.sh"
  chmod +x "$WORK/launch.sh"
}

launch() {
  local rules="{ workspace = 'name:aresta-media silent', no_initial_focus = true, float = true, size = { $WIDTH, $HEIGHT }, render_unfocused = true }"

  hyprctl eval "hl.exec_cmd('$WORK/launch.sh', $rules)" >/dev/null
}

is_descendant() {
  local pid=$1 ancestor=$2 ppid

  while [[ $pid =~ ^[0-9]+$ ]] && (( pid > 1 )); do
    [[ $pid == "$ancestor" ]] && return 0
    ppid=$(awk '/^PPid:/ { print $2 }' "/proc/$pid/status" 2>/dev/null) || return 1
    [[ -n $ppid && $ppid != "$pid" ]] || return 1
    pid=$ppid
  done
  return 1
}

host_window_ready() {
  local bpid address pid floating w h

  [[ -s $WORK/pid ]] || return 1
  bpid=$(<"$WORK/pid")
  while IFS=$'\t' read -r address pid floating w h; do
    is_descendant "$pid" "$bpid" || continue
    if [[ $floating == true && $w == "$WIDTH" && $h == "$HEIGHT" ]]; then
      return 0
    fi
    hyprctl eval "hl.dispatch(hl.dsp.window.set_prop({ prop = 'render_unfocused', value = '1', window = 'address:$address' })); hl.dispatch(hl.dsp.window.float({ action = 'on', window = 'address:$address' })); hl.dispatch(hl.dsp.window.resize({ x = $WIDTH, y = $HEIGHT, relative = false, window = 'address:$address' }))" >/dev/null
    break
  done < <(hyprctl clients -j | jq -r '.[] | select(.class == "aquamarine") | [.address, .pid, .floating, .size[]] | @tsv')
  return 1
}

wait_for_session() {
  local _ stable=0

  for _ in $(seq 1 120); do
    NESTED_DISPLAY="$(find "$WORK/runtime" -maxdepth 1 -name 'wayland-[0-9]*' ! -name '*.lock' -printf '%f\n' | head -n1)"
    NESTED_SIGNATURE="$(find "$WORK/runtime/hypr" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' 2>/dev/null | head -n1 || true)"
    if host_window_ready &&
      [[ -n $NESTED_DISPLAY && -S $WORK/runtime/hypr/$NESTED_SIGNATURE/.socket.sock ]] &&
      in_session hyprctl monitors -j 2>/dev/null | jq -e --argjson w "$WIDTH" --argjson h "$HEIGHT" 'any(.[]; .width == $w and .height == $h)' >/dev/null 2>&1; then
      stable=$((stable + 1))
      (( stable >= 2 )) && break
    else
      stable=0
    fi
    sleep 0.25
  done
  if (( stable < 2 )); then
    tail -n 20 "$WORK/hyprland.log" >&2 || true
    fail "the nested session did not start"
  fi

  in_session gsettings set org.gnome.desktop.interface color-scheme prefer-light
  set_icons aresta-light
  start_shell 2
}

start_shell() {
  local settle=$1 icon_theme=${2:-} _

  in_session hyprctl eval "hl.exec_cmd('env QT_QPA_PLATFORMTHEME=gtk3 ${icon_theme:+QS_ICON_THEME=$icon_theme }quickshell -n -p ' .. os.getenv('OMARCHY_PATH') .. '/shell')" >/dev/null
  for _ in $(seq 1 80); do
    if [[ $(in_session omarchy-shell shell ping 2>/dev/null) == ok ]]; then
      sleep "$settle"
      return
    fi
    sleep 0.25
  done
  tail -n 20 "$WORK/hyprland.log" >&2 || true
  fail "omarchy-shell did not start"
}

restart_shell() {
  local _

  in_session quickshell kill -p "$OMARCHY_PATH/shell" --any-display >/dev/null
  for _ in $(seq 1 80); do
    [[ $(in_session omarchy-shell shell ping 2>/dev/null) != ok ]] && break
    sleep 0.05
  done
  start_shell 0.6 "${1:-}"
}

start_session() {
  local mode=${1:-tiled} cursor=${2:-hidden} bar=${3:-$PLUGIN} dock=${4:-off} scale=${5:-$SCALE}
  local demo=${6:-}

  WORK="$(mktemp -d "${TMPDIR:-/tmp}/aresta-media.XXXXXX")"
  write_home "$mode" "$cursor" "$bar" "$dock" "$scale"
  case $demo in
    control-center) write_control_center_demo ;;
    authorization) write_authorization_demo ;;
  esac
  write_sandbox
  launch
  wait_for_session
  in_session hyprctl reload >/dev/null
  in_session hyprctl plugin list | grep -q aresta-windows || fail "aresta-windows did not load"
  if [[ $cursor == shown ]]; then
    in_session gsettings set org.gnome.desktop.interface cursor-theme Adwaita
    in_session gsettings set org.gnome.desktop.interface cursor-size 48
    in_session hyprctl setcursor Adwaita 48 >/dev/null 2>&1 || true
  fi
  hypr "hl.dsp.cursor.move({ x = 620, y = 540 })"
}

stop_session() {
  local pid _

  [[ -n $WORK ]] || return 0
  if [[ -n $RECORDER ]]; then
    touch "$WORK/stop"
  fi
  if [[ ! -s $WORK/pid && -x $WORK/launch.sh ]]; then
    for _ in $(seq 1 10); do
      [[ -s $WORK/pid ]] && break
      sleep 0.05
    done
  fi
  if [[ -s $WORK/pid ]]; then
    pid=$(<"$WORK/pid")
    kill "$pid" 2>/dev/null || true
    for _ in $(seq 1 40); do
      kill -0 "$pid" 2>/dev/null || break
      sleep 0.1
    done
    kill -KILL "$pid" 2>/dev/null || true
  fi
  if [[ -n $RECORDER ]]; then
    for _ in $(seq 1 30); do
      kill -0 "$RECORDER" 2>/dev/null || break
      sleep 0.1
    done
    kill "$RECORDER" 2>/dev/null || true
    wait "$RECORDER" 2>/dev/null || true
    RECORDER=""
  fi
  rm -rf "$WORK"
  WORK=""
}

set_icons() {
  local icons

  icons=$(<"$REPO/themes/$1/icons.theme")
  [[ -d /usr/share/icons/$icons ]] || icons=Adwaita
  in_session gsettings set org.gnome.desktop.interface icon-theme "$icons"
}

set_theme() {
  local theme=$1 scheme=prefer-light background colors

  [[ $theme == *dark* ]] && scheme=prefer-dark
  write_theme "$theme"
  background="$(readlink "$WORK/home/.local/state/omarchy/current/background")"
  colors="$(base64 -w 0 "$REPO/themes/$theme/colors.toml")"
  shell background themeTransition "" "$background" "$background" "$colors" "" ||
    shell shell applyTheme "$colors" ""
  in_session gsettings set org.gnome.desktop.interface color-scheme "$scheme"
  set_icons "$theme"
  in_session hyprctl reload >/dev/null
}

open_app() {
  local class=$1 command=$2 rules=${3:-} _

  hypr "hl.dsp.exec_cmd('$command'${rules:+, $rules})"
  for _ in $(seq 1 60); do
    if in_session hyprctl clients -j | jq -e --arg class "$class" 'any(.[]; .class == $class)' >/dev/null; then
      sleep 0.3
      return
    fi
    sleep 0.25
  done
  fail "$class did not open"
}

open_writer() {
  open_app "$WRITER" "env QT_SCALE_FACTOR=0.8 omawrite ~/Documents/Welcome.md"
}

open_terminal() {
  open_app "$TERMINAL" "ghostty --gtk-titlebar=false --background=ffffff --foreground=272727 --shell-integration=none --cursor-style-blink=false --resize-overlay=never --window-padding-x=14 --window-padding-y=10 --font-size=15 -e bash --noprofile --norc -i"
}

open_settings() {
  open_app "$SETTINGS" "$WORK/aresta-settings"
}

open_calculator() {
  open_app "$CALCULATOR" omacalc "{ move = { 690, 120 }, size = { 300, 430 } }"
}

place() {
  local class=$1 x=$2 y=$3 width=$4 height=$5

  hypr "hl.dsp.window.resize({ x = $width, y = $height, relative = false, window = 'class:$class' })"
  hypr "hl.dsp.window.move({ x = $x, y = $y, relative = false, window = 'class:$class' })"
}

focus() {
  hypr "hl.dsp.focus({ window = 'class:$1' })"
  hypr "hl.dsp.window.alter_zorder({ mode = 'top', window = 'class:$1' })"
}

glide() {
  local x1=$1 y1=$2 x2=$3 y2=$4 duration_ms=${5:-260}

  in_session bash -ce '
    x1=$1 y1=$2 x2=$3 y2=$4 dur=$5
    steps=$((dur / 16))
    if (( steps < 8 )); then steps=8; fi
    start=${EPOCHREALTIME/[.,]/}
    for (( i = 1; i <= steps; i++ )); do
      t=$((i * 1000 / steps))
      e=$(((3 * t * t - 2 * t * t * t / 1000) / 1000))
      x=$((x1 + (x2 - x1) * e / 1000))
      y=$((y1 + (y2 - y1) * e / 1000))
      hyprctl dispatch "hl.dsp.cursor.move({ x = $x, y = $y })" >/dev/null
      target=$((start + i * dur * 1000 / steps))
      now=${EPOCHREALTIME/[.,]/}
      if (( target > now )); then
        rem=$((target - now))
        sleep "$((rem / 1000000)).$(printf %06d $((rem % 1000000)))"
      fi
    done' _ "$x1" "$y1" "$x2" "$y2" "$duration_ms"
}

click() {
  in_session bash -ce '
    hyprctl dispatch "hl.dsp.cursor.move({ x = $1, y = $2 })" >/dev/null
    sleep 0.14
    hyprctl dispatch "hl.dsp.send_shortcut({ mods = \"\", key = \"mouse:272\" })" >/dev/null
    hyprctl dispatch "hl.dsp.cursor.move({ x = $(($1 + 1)), y = $2 })" >/dev/null
  ' _ "$1" "$2"
}

record() {
  check_session
  rm -f "$WORK/stop"
  "${SANDBOX[@]}" \
    --setenv WAYLAND_DISPLAY "$NESTED_DISPLAY" \
    --setenv HYPRLAND_INSTANCE_SIGNATURE "$NESTED_SIGNATURE" \
    bash -c '
      while [[ ! -e $1/stop ]]; do
        if [[ -e $1/pause ]]; then
          sleep 0.04
        else
          grim -t ppm - || break
        fi
      done' _ "$WORK" |
    ffmpeg -loglevel error -y -use_wallclock_as_timestamps 1 -framerate 1000 \
      -f image2pipe -c:v ppm -i - -fps_mode vfr \
      -c:v libx264rgb -preset ultrafast -crf 0 "$WORK/frames.mkv" &
  RECORDER=$!
}

encode_gif() {
  local width=$1 height=$2
  local frame="fps=$GIF_FPS,scale=$width:$height:force_original_aspect_ratio=increase:flags=lanczos,crop=$width:$height"

  ffmpeg -loglevel error -y -i "$WORK/frames.mkv" -vf "$frame,palettegen=stats_mode=diff" "$WORK/palette.png"
  ffmpeg -loglevel error -y -i "$WORK/frames.mkv" -i "$WORK/palette.png" \
    -lavfi "${frame}[frames];[frames][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" "$WORK/out.gif"
}

write_gif() {
  touch "$WORK/stop"
  wait "$RECORDER"
  RECORDER=""
  encode_gif "$WIDTH" "$HEIGHT"
  if [[ $1 != authorization ]] && (( $(stat -c %s "$WORK/out.gif") > GIF_LIMIT )); then
    encode_gif 1024 576
  fi
  if [[ $1 != authorization ]] && (( $(stat -c %s "$WORK/out.gif") > GIF_LIMIT )); then
    encode_gif 960 540
  fi
  (( $(stat -c %s "$WORK/out.gif") <= GIF_LIMIT )) || fail "$1.gif exceeds 4 MiB"
  mv "$WORK/out.gif" "$MEDIA/$1.gif"
}

shot() {
  sleep 0.4
  in_session grim -t ppm "$1"
}

write_png() {
  local source=$1 out="$WORK/out.png"

  magick "$source" -resize "${WIDTH}x${HEIGHT}^" -gravity center -extent "${WIDTH}x${HEIGHT}" \
    -strip -define png:compression-level=9 "$out"
  if command -v pngquant >/dev/null; then
    pngquant --force --skip-if-larger --quality 85-100 --output "$out" "$out" || true
  elif command -v optipng >/dev/null; then
    optipng -quiet "$out"
  fi
  mv "$out" "$MEDIA/$2.png"
}

target_menu_bar() {
  start_session floating shown omarchy.bar
  open_writer
  open_settings
  place "$WRITER" 60 80 600 420
  place "$SETTINGS" 232 68 760 480
  focus "$SETTINGS"
  click 316 217
  hypr "hl.dsp.cursor.move({ x = 620, y = 290 })"
  sleep 1.4
  record
  sleep 0.6
  glide 620 290 935 148 280
  sleep 0.15
  touch "$WORK/pause"
  click 935 148
  sleep 0.9
  jq -e --arg id "$PLUGIN" '.bar.id == $id' "$WORK/home/.config/omarchy/shell.json" >/dev/null ||
    fail "the Menu Bar toggle did not select Aresta"
  restart_shell
  sleep 1
  rm "$WORK/pause"
  sleep 0.9
  glide 935 148 120 440 280
  sleep 0.12
  focus "$WRITER"
  sleep 0.85
  glide 360 290 760 115 260
  sleep 0.12
  focus "$SETTINGS"
  sleep 0.95
  write_gif menu-bar
}

target_control_center() {
  start_session floating shown "$PLUGIN" off "$SCALE" control-center
  open_writer
  place "$WRITER" 235 70 660 390
  hypr "hl.dsp.cursor.move({ x = 680, y = 260 })"
  sleep 0.6
  record
  sleep 0.45
  glide 680 260 877 14 280
  sleep 0.14
  shell aresta-control-center reveal
  sleep 0.95
  glide 877 14 832 72 180
  sleep 0.2
  shell aresta-control-center dismiss
  shell shell toggle omarchy.network
  sleep 1.1
  glide 832 72 877 14 180
  sleep 0.14
  shell shell toggle omarchy.network
  shell aresta-control-center reveal
  sleep 0.6
  glide 877 14 995 390 280
  sleep 0.2
  shell aresta-control-center dismiss
  shell shell toggle omarchy.audio
  sleep 1.1
  glide 995 390 680 260 260
  sleep 0.14
  shell shell toggle omarchy.audio
  sleep 0.55
  write_gif control-center
}

target_search() {
  start_session
  record
  sleep 0.5
  shell shell toggle omarchy.menu '{"menu":"root"}'
  sleep 0.85
  keys -d 65 calc
  sleep 1.1
  keys -d 45 -k BackSpace -k BackSpace -k BackSpace -k BackSpace
  sleep 0.25
  keys -d 75 '1+1,22'
  sleep 1.25
  keys -k Escape
  sleep 0.55
  in_session hyprctl layers -j | jq -e '[.. | objects | .namespace?] | index("omarchy-menu") == null' >/dev/null ||
    fail "Search stayed open after Escape"
  write_gif search
}

target_title_bars() {
  start_session
  in_session hyprctl eval 'hl.config({ dwindle = { default_split_ratio = 0.5 } })' >/dev/null
  open_writer
  open_settings
  click 340 283
  sleep 0.6
  record
  sleep 0.65
  in_session hyprctl eval 'o.workspace_mode({ workspace = "1", mode = "floating" })' >/dev/null
  sleep 0.75
  place "$WRITER" 36 70 500 360
  place "$SETTINGS" 250 86 760 480
  sleep 0.85
  open_calculator
  sleep 0.7
  focus "$WRITER"
  sleep 0.85
  focus "$SETTINGS"
  sleep 0.85
  focus "$CALCULATOR"
  sleep 0.95
  write_gif title-bars
}

target_quake_console() {
  start_session floating shown
  mkdir -p "$WORK/home/.config/ghostty"
  cat >"$WORK/home/.config/ghostty/config" <<'EOF'
gtk-titlebar = false
background = d5ebff
foreground = 272727
shell-integration = none
cursor-style-blink = false
resize-overlay = never
window-padding-x = 14
window-padding-y = 10
font-size = 15
command = bash --noprofile --norc -i
EOF
  cat >>"$WORK/home/.config/aresta/settings.toml" <<'EOF'
quake_duration = 360
EOF
  open_settings
  place "$SETTINGS" 162 58 700 508
  focus "$SETTINGS"
  click 258 445
  hypr "hl.dsp.cursor.move({ x = 560, y = 260 })"
  sleep 1.4
  record
  sleep 0.5
  glide 560 260 668 528 320
  click 668 528
  sleep 0.55
  keys -d 55 Ghostty
  sleep 0.55
  keys -k Return
  sleep 0.55
  grep -qx 'quake_app = "/usr/share/applications/com.mitchellh.ghostty.desktop"' "$WORK/home/.config/aresta/settings.toml" ||
    fail "the Quake Default app picker did not select Ghostty"
  hypr "hl.dsp.global('aresta:quake')"
  for _ in $(seq 1 40); do
    if in_session hyprctl clients -j | jq -e --arg class "$TERMINAL" 'any(.[]; .class == $class and .workspace.name == "special:qconsole")' >/dev/null; then
      break
    fi
    sleep 0.1
  done
  in_session hyprctl clients -j | jq -e --arg class "$TERMINAL" 'any(.[]; .class == $class and .workspace.name == "special:qconsole")' >/dev/null ||
    fail "the configured Quake default app did not launch into special:qconsole"
  sleep 1.6
  keys -d 45 'echo "Aresta Quake console"'
  keys -k Return
  sleep 1.1
  hypr "hl.dsp.global('aresta:quake')"
  sleep 0.65
  keys -M ctrl -k f -m ctrl
  keys -d 55 "quake style"
  glide 668 528 252 143 400
  click 252 143
  glide 252 143 651 241 280
  sleep 1.3
  hypr "hl.dsp.global('aresta:quake')"
  sleep 1.35
  hypr "hl.dsp.global('aresta:quake')"
  sleep 0.65
  in_session hyprctl monitors -j | jq -e 'all(.[]; .specialWorkspace.name != "special:qconsole")' >/dev/null ||
    fail "the Quake console did not close"
  write_gif quake-console
}

target_animations() {
  start_session floating shown
  open_settings
  place "$SETTINGS" 162 58 700 508
  focus "$SETTINGS"
  click 258 479
  hypr "hl.dsp.cursor.move({ x = 560, y = 260 })"
  sleep 0.6
  record
  sleep 0.5
  glide 560 260 778 424 280
  click 778 424
  sleep 1.15
  glide 778 424 701 530 220
  click 701 530
  sleep 1.15
  grep -qx 'transitions_style = "wipe"' "$WORK/home/.config/aresta/settings.toml" ||
    fail "the Omarchy wipe preview was not selected"
  glide 701 530 790 530 200
  click 790 530
  sleep 1.05
  grep -qx 'transitions_style = "katana"' "$WORK/home/.config/aresta/settings.toml" ||
    fail "the Katana preview was not selected"
  write_gif animations
}

target_authorization() {
  WIDTH=1600 HEIGHT=900 start_session floating shown "$PLUGIN" off 1 authorization
  open_settings
  place "$SETTINGS" 238 78 1124 800
  focus "$SETTINGS"
  click 270 547
  sleep 0.8
  click 298 581
  hypr "hl.dsp.cursor.move({ x = 676, y = 512 })"
  sleep 0.6
  record
  sleep 0.5
  glide 676 512 270 547 270
  click 270 547
  sleep 1.3
  glide 270 547 1251 849 500
  click 1251 849
  sleep 1.4
  grep -qx 'authorization_summary = true' "$WORK/home/.config/aresta/settings.toml" ||
    fail "the Authorization toggle did not reveal the explanation"
  write_gif authorization
}

target_themes() {
  start_session floating
  open_writer
  open_settings
  place "$WRITER" 60 80 600 420
  place "$SETTINGS" 232 68 760 480
  focus "$SETTINGS"
  click 316 183
  sleep 1
  shot "$WORK/light.ppm"
  set_theme aresta-dark
  focus "$WRITER"
  sleep 0.3
  focus "$SETTINGS"
  sleep 2.5
  shot "$WORK/dark.ppm"
  magick "$WORK/light.ppm" \
    \( "$WORK/dark.ppm" \( -size "${WIDTH}x${HEIGHT}" xc:black -fill white \
      -draw "polygon $((WIDTH * 65 / 100)),0 $WIDTH,0 $WIDTH,$HEIGHT $((WIDTH * 35 / 100)),$HEIGHT" \) \
      -alpha off -compose CopyOpacity -composite \) \
    -compose Over -composite "$WORK/themes.ppm"
  write_png "$WORK/themes.ppm" themes
}

target_switcher() {
  start_session floating
  open_writer
  open_settings
  place "$WRITER" 36 70 500 360
  place "$SETTINGS" 250 86 760 480
  click 334 200
  open_calculator
  sleep 1
  hypr "hl.dsp.global('aresta:next')"
  sleep 1.2
  shot "$WORK/switcher.ppm"
  hypr "hl.dsp.global('aresta:cancel')"
  write_png "$WORK/switcher.ppm" switcher
}

target_settings() {
  start_session floating hidden "$PLUGIN" off 1
  open_settings
  place "$SETTINGS" 119 62 1040 630
  focus "$SETTINGS"
  click 225 615
  sleep 1
  shot "$WORK/settings.ppm"
  write_png "$WORK/settings.ppm" settings
}

target_dock() {
  local address icons

  start_session floating hidden "$PLUGIN" on
  icons=$(<"$REPO/themes/aresta-light/icons.theme")
  [[ -d /usr/share/icons/$icons ]] || icons=AdwaitaLegacy
  restart_shell "$icons"
  open_writer
  open_calculator
  open_terminal
  place "$TERMINAL" 110 110 580 345
  place "$CALCULATOR" 700 71 300 400
  address="$(in_session hyprctl clients -j | jq -r --arg class "$WRITER" '.[] | select(.class == $class) | .address')"
  in_session omarchy-hyprland-window-minimize "$address"
  focus "$CALCULATOR"
  sleep 2
  shot "$WORK/dock.ppm"
  write_png "$WORK/dock.ppm" dock
}

main() {
  local targets=() argument target

  for argument in "$@"; do
    case $argument in
      --list)
        printf '%s\n' "${GIFS[@]}" "${PNGS[@]}"
        exit 0
        ;;
      --gifs) targets+=("${GIFS[@]}") ;;
      --pngs) targets+=("${PNGS[@]}") ;;
      -h | --help)
        usage
        exit 0
        ;;
      menu-bar | control-center | search | title-bars | quake-console | animations | authorization | themes | switcher | settings | dock)
        targets+=("$argument")
        ;;
      *)
        fail "unknown target: $argument (see --list)"
        ;;
    esac
  done
  (( ${#targets[@]} )) || targets=("${GIFS[@]}" "${PNGS[@]}")

  for target in bwrap Hyprland hyprctl quickshell dbus-daemon gsettings grim wtype ffmpeg magick jq mise make g++ ghostty omawrite omacalc; do
    command -v "$target" >/dev/null || fail "$target not found"
  done
  [[ -x $OMARCHY_PATH/bin/omarchy-shell ]] || command -v omarchy-shell >/dev/null || fail "omarchy-shell not found"
  [[ -n ${WAYLAND_DISPLAY:-} ]] || fail "no Wayland session to host the nested Hyprland"
  [[ -n ${HYPRLAND_INSTANCE_SIGNATURE:-} ]] || fail "no Hyprland instance to host the nested session"
  [[ -d $OMARCHY_PATH/shell ]] || fail "$OMARCHY_PATH/shell not found"

  mise x nsh@0.10.1 -- bash "$REPO/scripts/package-settings.sh" "$REPO/app-nsh/.nsh/out"
  make -C "$REPO/hypr/windows" -B
  mkdir -p "$MEDIA"

  trap stop_session EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM

  for target in "${targets[@]}"; do
    echo "==> $target"
    "target_${target//-/_}"
    stop_session
  done
}

main "$@"
