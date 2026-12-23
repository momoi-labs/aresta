APP_ID=dev.momoi-labs.aresta.settings
APP_BIN="$HOME/.local/bin/aresta-settings"
APP_DIR="$HOME/.local/lib/aresta/settings"
APPLICATIONS="$HOME/.local/share/applications"
APP_DESKTOP="$APPLICATIONS/$APP_ID.desktop"

managed_settings() {
  [[ ! -L $APP_DIR && -f $APP_DIR/nsh/app.json ]] &&
    jq -e --arg id "$APP_ID" '.id == $id' "$APP_DIR/nsh/app.json" >/dev/null
}

settings_desktop() {
  [[ -f $1 ]] && grep -Fxq "Name=Aresta Settings" "$1" &&
    grep -Fxq -e "Exec=$APP_BIN" -e "Exec=aresta-settings" "$1"
}

clean_settings_desktops() {
  local file="$APPLICATIONS/aresta-settings.desktop"
  if settings_desktop "$file"; then
    rm -f "$file"
  fi
  for file in "$APPLICATIONS/dev.momoilabs.aresta.settings.desktop" "$APP_DESKTOP"; do
    if [[ -f $file ]] && grep -Fxq 'X-NSH-Development=true' "$file"; then
      rm -f "$file"
    fi
  done
}
