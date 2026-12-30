# aresta

## 0.9.0

### Minor Changes

- 9ca6eed: Add **Restore Omarchy defaults** under **Doctor > Backup & Restore** to switch
  back to Tokyo Night, restore Omarchy's default bar and dock pins, turn off
  Aresta features and managed authorization, and reset each feature's settings to
  Aresta defaults after saving a backup. **Undo** returns to the previous setup,
  including theme, wallpaper, and shell layouts.
  
  Fix the menu bar staying hidden or loading without widgets when switching
  between Aresta's bar and Omarchy's bar: `plugins/bar/Bar.qml` now honors
  Omarchy's `bar-off` toggle and `syncHidden` IPC, clears `bar-off` on bar
  switches, and requests a plugin rescan when placed widgets arrive without
  compiled components.

## 0.8.0

### Minor Changes

- 032cc67: Add `aresta-update` (`~/.local/bin/aresta-update`) and Omarchy `post-update` and
  `post-boot` hooks so `omarchy update` keeps Aresta up to date and automatically
  rebuilds `aresta-windows.so` whenever Hyprland updates, deferring plugin load
  until restart when the running compositor is still on the previous ABI.
- a0ddedc: Replace the Qt version of Aresta Settings with a Linux GTK 4 app packaged
  with nsh. The launcher, menu bar and dock now use the Aresta name and icon.
  Auto switches themes with a Python helper without opening the app.

### Patch Changes

- 34006e4: Piping `install.sh` to Bash now installs or updates Aresta to the latest
  published GitHub Release. All installs require mise. For local Settings
  builds, mise installs the version of nsh pinned in `mise.toml`.
- ec1d96d: Use a thinner focus ring on the authorization dialog's password field to match
  the preview in Aresta Settings.
- 6eb9554: Fix the Quake console freezing and closing on Hyprland 0.57.2 when it receives
  a numeric monitor ID. Refresh the console settings when the menu bar changes.
  Use an opaque fill for the Quake menu bar and curved shoulders so translucent
  windows keep their background color without clipping bright colors to white.
- a8505d0: Keep wide controls inside their card in narrow Aresta Settings windows, such as
  the Quake Console animation and the Menu Bar desktops position.
- a94e8ae: Settings: after you use Restore Defaults, an Undo button brings back the
  previous values. Each sidebar icon has its own color, group titles stand out
  from their rows, and off switches have an outline. When the Dock preview hides
  itself, a handle and a caption show how to reveal it.
- 42d38ba: Make every Aresta Settings page follow the same layout: the main switch, a
  preview and titled groups. When a feature is off, its preview shows what
  Omarchy uses instead. Control Center and Quake Console link to Menu Bar when
  they need it. Search finds each Control Center item separately, and keyboard
  focus and link text are easier to see.

## 0.7.1

### Patch Changes

- b686527: Hide the Quake console shoulders, solid bar fill, and resize handles while the
  console is empty, clear the cached bar color when the console window leaves or
  changes, refresh toplevels on window events, and resample the console color
  more quickly after startup.

## 0.7.0

### Minor Changes

- d4ec364: Add a **Default app** setting on the Quake Console page to choose which app opens when the console starts empty. Pick from installed `.desktop` shortcuts or select any executable file or `.desktop` shortcut with **Choose…**, falling back to Omarchy's default agent when unset.

### Patch Changes

- 0252325: While the Quake console is open, the menu bar takes the color of the console
  window instead of the theme background. Turn off **Match the bar to the
  window** in Aresta Settings > Quake Console to keep the theme background.
- 7db8656: Choose how the Quake console opens and closes in **Aresta Settings > Quake
  Console > Animation**: Slide, Fade, Curtain, Dynamic or None. Dynamic stays the
  default, and the preview plays the selected style. None opens and closes the
  console, its dim and the bar color at once, and disables Duration while keeping
  its value for the other styles.
  
  With the updated `aresta-windows` plugin, Hyprland owns the console dim
  directly using its `dim_special` strength and animation settings. This stops
  the bright flash on open and snaps the dim for None. With an older plugin,
  Aresta falls back to drawing the bar dim itself and None keeps Hyprland's dim
  animation.
  
  Animated closes capture the console and wait for the cover frame to present
  before hiding the window. If capture or presentation misses its 65 ms bound,
  Aresta falls back to an instant close instead of animating without a ready
  frame. The menu bar keeps the console color until the close finishes.
  
  Desktop clicks recover and no longer get blocked after the console closes or a
  toggle stalls. The full-screen panel layer stays hidden at rest and drops its
  input mask when idle, while serialized commands, timeouts and a recovery guard
  clear stuck open, close or drag states.
  
  When window color matching is on, the menu bar samples the console color once
  more, one second after the first read. Apps that paint their final background
  shortly after opening update the bar instead of keeping their startup color.
  Sampling stops after that single retry, so later background changes wait until
  the next open.

## 0.6.0

### Minor Changes

- 8febdb3: Aresta now handles Polkit requests by default. The dialog follows the theme
  and window settings. Press Ctrl+E to ask Omarchy's default agent to explain a
  command. In Aresta Settings > Authorization, enable automatic explanations,
  turn off AI explanations, or switch back to the Omarchy dialog.
- f8e0a58: The Quake console expands from the menu bar and retracts completely when closed. Drag its edges and corners to resize it. The new Quake Console page in Aresta Settings lets you position the panel in a preview and adjust its corners, timing and keyboard shortcuts.

## 0.5.0

### Minor Changes

- 3af92ad: Aresta Settings can export and import your settings. The Doctor page has a Backup & Restore card. Export writes the settings and the on or off state of the Aresta plugins to a TOML file. Import also takes a plain `settings.toml`. It checks the whole file before it changes anything and shows the line and reason of each error. It saves the current settings to `~/.config/aresta/backups/` first, then applies the file and reloads like a normal change.
- f903f35: Panels now have frosted glass. Hyprland blurs what is behind the menu bar, the Dock, the app grid, Aresta Search, Control Center and the app switcher. Appearance > Panels has a "Blur behind panels" switch, on by default. It needs "Translucent panels". Off gives back the translucent panels without blur and leaves Hyprland's blur settings alone. Aresta also skips blur when Omarchy renders on the CPU. With blur on, Search and Control Center use a lighter background so the blur shows through, and the app switcher keeps at least 50% opacity. Doctor reports when another config turns Hyprland blur off.

### Patch Changes

- af7386b: Keyboard shortcuts keep working after you release Super before Tab or press Esc while holding Super+Tab on Hyprland 0.57.

## 0.4.2

### Patch Changes

- 433a71b: The Aresta Search calculator accepts a comma as the decimal separator, so `1+1,22` gives `2.22` like `1+1.22`, and Enter copies that result. Malformed numbers such as `1,,2` or `1,2,3` stay rejected. Esc closes the search while it shows a result, instead of only clearing the field.
- 80a1d83: Omarchy 4.6 added a tile button and an app icon to its title bars, and Aresta showed the tile button as a large first button before the traffic lights. Aresta now hides it by default. A new Title Bars setting shows it as a grey light after the other three, at their size. Another new setting picks what the bar shows: the title, the app icon or both. Turning Aresta's title bars off still gives back Omarchy's own.

## 0.4.1

### Patch Changes

- fb2f276: Work with Omarchy 4.6 and Hyprland 0.57. The dock and the menu bar start again without errors, because they no longer use the window remap guard and the indicator peek that Omarchy 4.6 removed. The `aresta-windows` plugin builds against the Hyprland 0.57 headers and keeps the square title bar seam, the blurred shadow and the tiled shadow isolation. Aresta Search opens Omarchy's new keybindings list from Super+K, the Learn menu and `omarchy-menu-keybindings`, and the menu button opens the search without a round trip through the CLI. The Quake console keys move off `` Super+` `` again under Omarchy 4.6's keycode bindings, so the window cycle key has a single binding.

## 0.4.0

### Minor Changes

- 08ee1a6: Add self-bootstrapping `curl | bash` install and fast-forward update support in `install.sh` via `~/.local/share/aresta`.
- a9d1c2c: Support idempotent upgrades and cross-checkout symlink migrations in `install.sh` with interactive `gum confirm` prompts and `-y` / `--yes` auto-confirmation.

### Patch Changes

- c291485: Make Aresta Search readable over busy, light, and dark backgrounds: the card now uses the Control Center opacity floor, a soft drop shadow, and stronger detail text. The "No matches" state gets room above and below instead of touching the bottom border.
- 8444aa4: Keep tiled windows from casting shadows on each other. The blurred shadow of a tiled window now shows only in the gaps and outer margins, so the focused pane no longer darkens the pane next to it, also with semi-transparent terminals. Floating windows still cast their full shadow over the tiled panes below. With Aresta windows off, Hyprland's stock shadows come back unchanged.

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
