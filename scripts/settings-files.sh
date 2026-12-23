APP_ID=dev.momoi-labs.aresta.settings
APP_BIN="$HOME/.local/bin/aresta-settings"
APP_DIR="$HOME/.local/lib/aresta/settings"
APPLICATIONS="$HOME/.local/share/applications"
APP_DESKTOP="$APPLICATIONS/$APP_ID.desktop"

managed_settings() {
  [[ -d $APP_DIR && ! -L $APP_DIR && -d $APP_DIR/nsh && ! -L $APP_DIR/nsh &&
    -f $APP_DIR/nsh/app.json && ! -L $APP_DIR/nsh/app.json ]] &&
    jq -e --arg id "$APP_ID" '.id == $id' "$APP_DIR/nsh/app.json" >/dev/null 2>&1
}

settings_desktop() {
  [[ -f $1 && ! -L $1 ]] && grep -Fxq "Name=Aresta Settings" "$1" &&
    grep -Fxq -e "Exec=$APP_BIN" -e "Exec=aresta-settings" "$1"
}

development_desktop() {
  [[ -f $1 && ! -L $1 ]] && grep -Fxq 'X-NSH-Development=true' "$1"
}

clean_settings_desktops() {
  local file="$APPLICATIONS/aresta-settings.desktop"
  if settings_desktop "$file"; then
    rm -f "$file"
  fi
  for file in "$APPLICATIONS/dev.momoilabs.aresta.settings.desktop" "$APP_DESKTOP"; do
    if development_desktop "$file"; then
      rm -f "$file"
    fi
  done
}
