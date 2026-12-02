# aresta

## 0.3.1

### Patch Changes

- 5763d12: Fix a false positive in Doctor where unpadded hex Hyprland gradient colors (such as low-alpha light theme borders) were reported as set outside Aresta.

## 0.3.0

### Minor Changes

- 5a718be: Extend the Aresta Settings Doctor page with system, plugin, service, and file health checks (`settings.toml` validation, `hyprbars` and `aresta-windows` Hyprland plugins, `aresta-auto.timer`, `aresta.lua` wiring, and shell plugin, theme, and wallpaper hook symlinks), error-severity status badges, and copyable fix commands with clipboard confirmation.

### Patch Changes

- 60a332c: Rename the package and repository references to `aresta` (`momoi-labs/aresta`) and update `install.sh` to download prebuilt `aresta-settings` releases from `momoi-labs/aresta`.

## 0.2.0

### Minor Changes

- d4bbb25: Add a Doctor page to Aresta Settings that scans effective Hyprland options against Aresta's expected values, groups Omarchy toggle overrides by cause with one-click turn off, backup, and undo, collapses passed checks, copies a brew-doctor-style plain text report, and links open and per-page warnings to Doctor via Details….

### Patch Changes

- 219a484: Download the prebuilt `aresta-settings` binary from the GitHub release on x86_64 (verifying `SHA256SUMS` and shared libraries via `ldd`), falling back to building from source or when `--build-from-source` is passed.

## 0.1.0

### Minor Changes

- 4184c9b: Initial release of Aresta for Omarchy 4.5 and newer:
  
  - Menu bar (`plugins/bar`) replacing the Omarchy bar with the menu button, active app name, status widgets, and clock.
  - Dock (`plugins/dock`) with pinned apps, recent apps, minimized window previews, Downloads, Trash, and autohide.
  - Control Center (`plugins/control-center`) with floating controls for Wi-Fi, Bluetooth, Focus, theme, Night Light, brightness, volume, and media.
  - Aresta Search (`plugins/menu`) combining apps, Omarchy menu entries, inline math, submenus, and section filters in one field.
  - App Switcher (`plugins/switcher`) and Hyprland shortcuts for `Super+Tab`, `Super+Q`, same-app window cycling, and the Quake console.
  - Animations (`plugins/animations`) with Crossfade, Omarchy wipe, and Katana transitions for theme, wallpaper, and window setting changes.
  - Title bars with traffic lights on floating workspaces. Every window gets rounded corners, thin theme-matched outlines, and shadows, with offset blurred shadows and square title bar seams from the `aresta-windows` Hyprland plugin.
  - Aresta Light and Aresta Dark themes with five light and dark wallpaper pairs, plus support for all installed Omarchy themes.
  - Optional `aresta-settings` app to configure or toggle each part and schedule automatic light/dark theme switching.
  - `install.sh` and `uninstall.sh` scripts to link plugins, themes, hooks, and Hyprland rules, build `aresta-windows`, and optionally build `aresta-settings`.

### Patch Changes

- 3013b46: Stop `install.sh` and `uninstall.sh` from sometimes skipping enabled plugins when the plugin list check hits SIGPIPE.
- a467170: Disable settings overridden by active Omarchy toggles and show a notice at the top of each affected page.
