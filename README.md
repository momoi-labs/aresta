<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/lockup-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/lockup-light.svg">
    <img alt="Aresta" src="assets/brand/lockup-light.svg" width="360">
  </picture>
</h1>

<p align="center">A crafted desktop, with rounded edges.</p>

Aresta is a desktop look for [Omarchy](https://omarchy.org) 4.6 or newer,
inspired by macOS.

| Part | What you get |
| --- | --- |
| [Menu bar](#menu-bar) | A slim top bar in place of the Omarchy bar |
| [Dock](#dock) | A dock with pinned apps, recent apps and minimized windows |
| [Control Center](#control-center) | Floating controls for Wi-Fi, Bluetooth, Focus, theme, Night Light, display, sound and media |
| [Search](#search) | The Omarchy menu as one search field |
| [Title bars](#title-bars-and-windows) | Traffic lights on floating workspaces and rounded window corners |
| [Themes](#themes) | Works with every Omarchy theme, plus Aresta Light and Aresta Dark |
| [Quake Console](#quake-console) | Default app, position, size, motion and shortcuts for the drop-down console |
| [Animations](#animations) | Crossfade, Omarchy wipe and Katana transitions for theme, wallpaper and window changes |
| [Authorization](#authorization) | A system prompt with the account, command and optional AI explanations |
| [Shortcuts](#keyboard-shortcuts) | Super+Tab, Super+Q and other app keys on Super |
| [Aresta Settings](#aresta-settings) | Optional app for preferences, health checks and backups |

Each part has a switch. Turning one off gives back Omarchy's own behavior.
See [Install](#install) to get started.

## Menu bar

![Turning on the Aresta menu bar in Aresta Settings to replace the default Omarchy bar](docs/media/menu-bar.gif)

The menu bar replaces the Omarchy bar.

- The left side shows the menu button and the focused app's name. You can
  also show your desktops in the bar.
- The right side shows the clock and status widgets, including third-party
  widgets.
- Text and icons use your theme's bar text color. The translucent bar blurs
  the background by default. It uses SF Pro when installed, then Inter or
  Noto Sans.

## Dock

![The dock at the bottom of the screen, with pinned apps, a recent app, a minimized window, Downloads and Trash](docs/media/dock.png)

The dock replaces the Omarchy dock at the bottom of the screen. It is a
frosted glass panel, light or dark with your theme.

- **Pinned apps** come first, in the order you set. Drag an icon to move it.
  Right-click an app to keep it in the dock or to remove it. A click starts
  the app or focuses its window, and a dot shows under an app that is open.
- **Recent apps** come next: open apps that are not pinned, then the last 3
  apps that are not pinned. The dock remembers them when the shell restarts.
- **Minimized windows** each get their own item, with a picture of the window
  and its app icon. A click puts that window back on the workspace it came
  from.
- **Downloads and Trash** stay at the right end. The first icon in the dock
  opens the app grid. You can also run `omarchy-shell omarchy.dock apps`.
- **Autohide** tucks the dock under the screen edge and frees its space. Move
  the pointer to the bottom edge to show it.
- **Windows stay clear of the dock.** Hyprland keeps only tiled
  windows out of the dock's space, so the dock moves a floating window up when
  it opens over the dock. A window taller than the free space shrinks to fit.
  Fullscreen windows, the Quake console and minimized windows stay as they are.
  This does nothing while the dock hides.

The dock uses the pins of the Omarchy dock, so your pins stay when you switch
between the two.

## Control Center

![Opening the Control Center pills, then the Wi-Fi and the sound panels, in the top-right corner](docs/media/control-center.gif)

The Control Center button sits next to the clock. It opens a group of
floating pills in the top-right corner. The pills:

- turn Wi-Fi, Bluetooth and Focus on or off;
- switch between the light and the dark theme, and turn the night light on
  or off;
- set the display brightness and the volume;
- control the media that plays.

A chevron shows when you point at a pill. It opens Omarchy's own panel, such
as the Wi-Fi or the sound panel, in the same corner.

While it is on, the bar hides Omarchy's network, Bluetooth, sound and system
monitor icons by default. You can show those icons and control whether the
battery icon appears in Aresta Settings.

## Search

![Aresta Search finds the calculator, evaluates 1+1,22 and closes with Escape](docs/media/search.gif)

Super+Space, the bar's menu button and `omarchy-menu` open one search field
with a blinking cursor. Results show apps first, then menu rows with their
path.

- **Math:** an expression such as `2^10`, `sqrt(2)*pi` or `1+1,22` shows its
  result in the field and on a card above the results. Decimals take a dot or
  a comma. Enter or the copy button copies the result and closes the search.
  Esc closes it.
- **Submenus:** a submenu shows as a chip in the field. Backspace on an empty
  field goes back.
- **Sections:** Ctrl+1 to Ctrl+9 open Apps, as an icon grid, or a menu
  section, because Super+1 to Super+9 switch workspaces. An optional row of
  filter buttons under the field does the same. Each button shows its name
  and shortcut on hover.
- **Size and place:** the card grows with the results up to the screen edge,
  then scrolls. Drag the card by its field or its sides to move it, or by its
  top or bottom edge to change its height. It opens that way next time on
  that display.
- **Scripts:** scripts that use the menu as a picker, such as
  `omarchy-menu-keybindings`, keep working.

## Title bars and windows

![Turning a workspace floating, then opening and focusing windows with title bars](docs/media/title-bars.gif)

- **Windows on floating workspaces** get a title bar with traffic lights:
  close, minimize and maximize on the left, grey when the window is
  unfocused, icons on hover, and the title centered. The bar can show the
  title, the app icon or both. Omarchy's tile button stays hidden unless you
  turn it on, and then it is a grey light after the other three.
- **Tiled windows** get title bars only when **Always show title bars** is on.
- **Every window** gets rounded corners, a blurred shadow and a thin dark
  outline instead of a colored border. The shadow is a Gaussian blur of the
  window shape, moved down, so it is strong under the window and weak above
  it. The outline follows the theme: light themes get a faint line, dark
  themes get a strong line. Tiled shadows stay in the gaps and outer margins.
- **Under a title bar** the app's content starts with square corners, so the
  bar never shows through and no text is cut. The bottom corners stay round.
- A small Hyprland plugin, `aresta-windows`, draws the square seam and the
  blurred shadow. Without the plugin, Aresta keeps round corners under the
  title bar and an even shadow with no offset.
- **Use the Aresta window style**, the first switch on the Windows page,
  turns the corners, the outline and the shadow off together. Windows then
  look as Omarchy draws them: square corners, the theme's colored border and
  Omarchy's own shadow on floating workspaces. The plugin goes back to
  Hyprland's stock shadow shader. The title bars stay, and the page keeps
  your values for when you turn the style on again.

Turn a workspace floating with Omarchy's workspace layout toggle to see the
title bars.

## Themes

![Aresta Light on the left and Aresta Dark on the right](docs/media/themes.png)

Every installed Omarchy theme is supported. The menu bar, Control Center,
Aresta Search, title bars, app switcher, authorization dialog and Aresta
Settings follow the active theme. The dock is light or dark with the theme.
In **Aresta Settings > Appearance**, pick an installed theme for each mode.
Switch manually or use Auto with sunrise and sunset or a custom schedule.

The two included themes, **Aresta Light** and **Aresta Dark**, select Yaru Blue
icons when installed. They include five wallpapers in the colors of the
Aresta logo. The aurora is the default. Each wallpaper has a light and a dark
version, and a theme switch keeps the same one. Pick the themes in Aresta
Settings, the Omarchy theme menu or with
`omarchy-theme-set "Aresta Light"`.

## Quake Console

![Selecting Ghostty as the Quake console default app in Aresta Settings, then expanding the console from the menu bar](docs/media/quake-console.gif)

Press `` Super+Alt+` `` to toggle the console with the default shortcuts.
With the Aresta menu bar on, the console expands from the bar and retracts
completely when closed. While the console is open, the bar takes the color of
the console window, read from its top-left corner. Turn off **Match the bar to
the window** to use the theme background instead. The bar returns to its
configured opacity when the console closes.

By default, the console opens in the center at 60% of the screen width
and 60% of the available height. It has a 24 px corner radius and a
180 ms animation. Custom shortcuts are off by default.

Click outside, click the middle of the bottom edge or pull it up to close.
Drag an edge to resize, or a corner to change both dimensions. Escape cancels
a drag. The Aresta layout applies to an empty console or one tiled window.
Aresta restores the full-width layout if a second window enters or a window
floats.

In **Aresta Settings > Quake Console**, choose the **Default app** that opens
when the console starts empty. By default it uses Omarchy's default agent
(`omarchy-agent`). Pick an installed desktop shortcut (`.desktop`) from the
searchable list, or click **Choose…** to pick any `.desktop` shortcut or
executable file by path. Apps that hand off new windows to an already running
instance may still open on their existing workspace.

Set **Console position** to
**Left**, **Center**, **Right** or **Free**.
The preview follows the proportions of your monitor. In **Free** mode, drag
the handle or use the arrow keys to move the console. The handle disappears
at maximum width. Select **Center** under **Console position** to recenter it.
Set **Style** under **Motion** to **Slide**, **Fade**, **Curtain**, **Dynamic** or **None**.
Slide moves the whole console down from the bar, Fade shows it in place,
Curtain reveals it from the top, and Dynamic grows it out of the bar. None
shows and hides the console, its dim and the bar color at once. An older
`aresta-windows` plugin keeps the Hyprland dim animation for None. Dynamic is the
default. **Duration** sets the speed of every style except None, and the new
style applies the next time the console opens or closes.
The preview plays the opening animation when you enable the console or
change the style or the duration. With system animations off, the preview opens
immediately and the duration slider is unavailable. The slider is also
unavailable for None, and it keeps its value for the other styles. When the Aresta layout
is available, **Preview** under the preview briefly opens a closed console.

Turn off **Use the Aresta Quake console** to restore Omarchy's slide and
layout without reloading Hyprland. The preview shows the standard centered
console at half the usable screen height. The other controls stay disabled
until you turn it back on. Aresta keeps your settings.

Turning off either the console customization or **Use custom shortcuts**
disables the saved Quake bindings. Other active shortcuts take priority.
Quake uses `` Super+Shift+` `` to move a window and `` Super+` `` to toggle
the console when those keys are free. If Cycle windows or another command
uses `` Super+` ``, Quake tries `` Super+Alt+` ``. If both are in use, turn on
**Use custom shortcuts** and pick a free toggle key. Clearing a custom
shortcut leaves that action unbound.

## Animations

![Previewing the Crossfade, Omarchy wipe and Katana transition styles in Aresta Settings](docs/media/animations.gif)

When you switch themes, pick a wallpaper or change a window setting, Aresta
holds a picture of the screen, applies the change underneath and reveals the
result in one pass. Sliders stay live.

Three transition styles are built in:

- **Crossfade** (default): fades the previous screen out over the new one.
- **Omarchy wipe**: sweeps a slanted reveal across the screen.
- **Katana**: slices across the screen and splits the previous frame apart.

Pick a style and preview it in Aresta Settings under Animations, or turn
**Use the Aresta transitions** off to go back to Omarchy's default transitions.
Animations runs as its own shell plugin (`plugins/animations`), and uses
compiled Qt 6 shaders for Omarchy wipe and Katana.

## Authorization

![The Authorization preview in Aresta Settings shows a command and reveals its sample explanation](docs/media/authorization.gif)

Aresta turns on its Polkit dialog at install time, including installs without
Settings. Open **Aresta Settings > Authorization** and turn off **Use the
Aresta authorization dialog** to use the Omarchy dialog. Turn it back on to use Aresta.
Finish any open requests first. Switching swaps the Polkit agent live without
restarting the Omarchy shell, falling back to a shell restart only if needed.
Updates keep your choice. Imports and Restore Defaults leave the agent alone.

Check the account and command before you enter a password. The dialog follows
your theme and the corner, border and shadow settings in **Windows**. The app
icon is a hint. For a 1Password system request, use your Linux password.
Press Esc to cancel. The dialog loads only when needed and clears the typed
value on submission. A fixed mask stays visible during verification.

The three command options apply to the next request.

- **Show the original system message** switches the heading to Omarchy's
  wording (`Authorize running command`) while keeping the formatted command
  box. You can also toggle it with the info button.
- **Offer AI explanations** is on by default. **Explain command** (`Ctrl+E`)
  asks Omarchy's default agent (`omarchy-default-agent`) while keeping password
  entry ready. Turning it off hides explanations. The dialog skips AI for
  private, shortened and drive requests.
- **Explain commands automatically** (off by default, available when **Offer AI
  explanations** is on) starts the AI explanation as soon as the dialog opens.

Try the dialog with `pkexec /usr/bin/echo oi`. Without Settings, run
`./scripts/aresta-polkit disable` or `./scripts/aresta-polkit enable`.
Set `authorization_ai = false` in `~/.config/aresta/settings.toml` to hide
the AI option. If a switch stops midway, use **Retry switch** or run
`~/.local/state/aresta/polkit/current/aresta-polkit retry`.

## Keyboard shortcuts

![The app switcher strip in the middle of the screen, over three windows](docs/media/switcher.png)

| Shortcut | Action |
| --- | --- |
| Super+Tab | App switcher, like Cmd+Tab |
| Super+Q | Quit the app: close every window of its class, on all workspaces |
| Super+W | Close only the window (unchanged) |
| Super+M | Minimize the window to the dock (Omarchy's binding, unchanged) |
| `` Super+` `` | Cycle between windows of the same app, skipping minimized ones |
| `` Super+Alt+` `` | Toggle the Quake console with the default Cycle windows binding. See [Quake Console](#quake-console) for other bindings. |

The app switcher shows one icon per app in most-recently-used order, in a
rounded strip in the middle of the screen. Hold Super, press Tab or Shift+Tab
or point at an icon to move, and release Super to switch. Click an icon to
switch at once, or press Esc to cancel. Switching to a minimized app brings
its window back.

The switcher replaces Omarchy's next and previous workspace bindings on
Super+Tab and Super+Shift+Tab. It is its own shell plugin, so it keeps
working when you switch back to the Omarchy bar.

## Aresta Settings

![Doctor in Aresta Settings, with health checks and Backup & Restore](docs/media/settings.png)

Open **Aresta Settings** from the app launcher or run `aresta-settings`.
The optional Linux app uses GTK 4, nsh and kiso-nsh.

| Section | What you set |
| --- | --- |
| Appearance | Light, Dark or Auto, with live lists of installed themes. Auto follows sunrise and sunset or two times you set. Adjust panel transparency and opacity for Control Center, Search and App Switcher, or align Control Center and status panels to the top-right. **Blur behind panels** is on by default for the menu bar, Dock, app grid, Search, Control Center and App Switcher. It needs translucent panels and GPU rendering. |
| Wallpaper | The current wallpaper and a switch that keeps it when the theme changes. It lists the pictures of the theme, of `~/.config/omarchy/backgrounds/<theme>` and of folders you add. Add Photo copies a picture into `~/.config/omarchy/backgrounds/<theme>`. |
| Menu Bar | The menu bar itself with a preview (off gives back the Omarchy bar and dims the settings); desktops in the bar (after the menus, in the center or before the status icons, as numbers or dots, optionally only desktops with windows); the bar background opacity; the bar height, status icon size and space per status item; the clock format. |
| Dock | The dock itself, with a preview (off gives back the Omarchy dock); icon size; magnification under the pointer; autohide; the dots under open apps; recent apps. |
| Search | Aresta Search itself (off gives back the Omarchy menu); size from 80% to 150%; a gray or theme accent selected row; the filter buttons; open with only the search field until you type; keyboard hints at the bottom of the card; lock the card's place and size; put it back at its default place and height. |
| Title Bars | The title bars themselves, with a preview of focused, hovered and unfocused bars; title bars on tiled windows too; button position (left or right); grey traffic lights on unfocused windows; icons in the traffic lights on hover; title, app icon or both in the bar; title alignment; the tile button; traffic light size. Off gives back Omarchy's own title bars. |
| Windows | The Aresta window style itself, with a preview of focused and unfocused windows and an enlarged corner (off gives back Omarchy's windows); rounded corners and their radius and shape; the thin border and its light and dark opacity; the shadow size, vertical offset and focused or unfocused strength. |
| Control Center | The Control Center itself (off gives back Omarchy's bar icons); the optional panel frame; the controls the panel shows; the Omarchy icons that also stay in the menu bar. |
| App Switcher | The Aresta App Switcher itself, with a preview of the strip on your wallpaper (off gives back Omarchy's Super+Tab and Super+Shift+Tab, which go to the next and previous workspace); new shortcuts for Switch apps and Switch apps backwards. |
| Quake Console | Choose the default app, preview the console and adjust its position, size, corners, timing and shortcuts. |
| Animations | Use the Aresta transitions on or off (off brings back Omarchy's default transitions); a live 1:1 preview with a Preview button; the transition style (**Crossfade**, **Omarchy wipe** or **Katana**). |
| Authorization | Use the Aresta authorization dialog, preview a command, show the original system message, offer AI explanations and explain commands automatically. |
| Shortcuts | Enable or change the Quit app and Cycle windows shortcuts. Omarchy's own bindings show as read-only. |
| Doctor | Checks the Aresta setup and offers fixes where available. Backup & Restore exports and imports settings and plugin states in a TOML file. Imports validate the file, back up current settings to `~/.config/aresta/backups/` and keep your local Quake default app unchanged. The selected authorization agent is managed on the Authorization page. |

**Doctor → Backup & Restore → Restore Omarchy defaults** switches to Tokyo
Night and its first wallpaper, restores the stock bar layout and dock pins,
and switches off Aresta features, including managed authorization and panel
blur. It resets the preferences behind each switch so you can turn features
back on one at a time with their original Aresta settings; panel blur has its
own switch under Appearance. Other shell preferences stay in place.

Settings saves the previous preferences and plugin choices in a TOML file and
the bar and dock layouts in a matching `.shell.json` file under
`~/.config/aresta/backups/`. **Undo** returns to the desktop from before
the first reset, including its theme and wallpaper. You can use it after
trying the switches, until you close Settings or import a file.

Turning a part off restores Omarchy's own behavior. **Restore Defaults** resets
a page's settings and is active when a resettable setting differs from its
default. An **Undo** button lets you revert the reset.

Changes apply at once. The app saves them to
`~/.config/aresta/settings.toml`, which the Hyprland config and shell plugins
read. If the file is missing, Aresta uses the defaults.

The timer runs `aresta-settings --auto` every minute. This calls a Python 3
helper without opening the app. To apply the current schedule again after a
manual theme change, run `aresta-settings --auto --force`. Both commands leave
your theme alone when Auto is off.

To check and package the app from a checkout with mise, run these commands.
The package includes the GTK runner, QuickJS bundle and assets. Keep the
runner next to its `nsh/` directory.

```sh
mise trust
mise install
npm run check:settings:nsh
mise exec -- bash scripts/package-settings.sh app-nsh/.nsh/out
"app-nsh/.nsh/out/Aresta Settings/ArestaSettings"
```

## Install

Install [mise](https://mise.jdx.dev) first. The installer checks for `mise`
on your `PATH` before making any changes, even with `--without-settings`.

Run this command to install or update to the latest published GitHub Release.

```sh
curl -fsSL https://raw.githubusercontent.com/momoi-labs/aresta/main/install.sh | bash
```

The script comes from `main`. It looks up the release on GitHub, checks out
that tag in `~/.local/share/aresta` and runs the release's installer. Run the
same command again to move a clean checkout to the latest release. If GitHub
does not return a release tag, the installer stops before changing the checkout.

To follow the development branch, set `ARESTA_REF=main` on the `bash` side
of the pipe. You can also set `ARESTA_REF` to a specific tag.

```sh
curl -fsSL https://raw.githubusercontent.com/momoi-labs/aresta/main/install.sh | ARESTA_REF=main bash
```

Pass installer options through `bash -s --`. This example skips Settings.

```sh
curl -fsSL https://raw.githubusercontent.com/momoi-labs/aresta/main/install.sh | bash -s -- --without-settings
```

To install from a manual checkout, run `./install.sh` there. It uses the
files in that directory and leaves the current branch or tag in place.

```sh
git clone https://github.com/momoi-labs/aresta
cd aresta
./install.sh
```

On x86_64, `./install.sh` downloads the Settings package for the checkout's
version. It verifies the archive against `SHA256SUMS` and checks the runner's
shared libraries with `ldd`. Settings needs GTK 4.14 or newer.

If the download or verification fails, or on another architecture, the
installer builds Settings locally. It uses mise to install the version of
`nsh` pinned in `mise.toml` and package `app-nsh/`. You don't need to install
`nsh` separately. Pass `--build-from-source` to skip the download. If the
build fails, the installer warns you and continues without updating Settings.
Use `--without-settings` to skip the app, launcher, icon and Auto timer.
All seven plugins, Hyprland rules and themes work without the app.

The installer takes these steps.

- Checks target symlinks before cloning or changing anything and refuses to
  replace unrelated files or links. In a terminal, it asks before updating
  an existing install or moving links from another checkout. Decline to
  leave everything untouched. Pass `-y` or `--yes` to confirm automatically.
  Noninteractive installs require this flag to move links between checkouts.
- Uses the precompiled transition shaders in `plugins/animations/shaders/`.
  If they are missing, `scripts/build-shaders.sh` builds them with `qsb`
  from `qt6-shadertools`.
- Links `hypr/aresta.lua` into `~/.config/hypr`, backs up
  `~/.config/hypr/hyprland.lua` to `$ARESTA_BACKUP_DIR/hyprland.lua.orig`
  (default `/tmp/aresta`), adds `require("hypr.aresta")` before
  `require("default.hypr.toggles")`, and reloads Hyprland.
- Links six shell plugins under `plugins/` into
  `~/.config/omarchy/plugins` (`plugins/bar`, `plugins/menu`,
  `plugins/switcher`, `plugins/animations`, `plugins/control-center` and
  `plugins/dock`), backs up `~/.config/omarchy/shell.json` to
  `$ARESTA_BACKUP_DIR/shell.json.orig`, selects the Aresta bar, and enables
  Aresta Search, App Switcher, Animations, Control Center and Dock (which turns
  off the Omarchy menu and dock, and disables Rafael Bertholdo's macOS Dock
  plugin when enabled).
- Installs the [authorization dialog](#authorization) from `plugins/polkit`
  with Python 3. The installer saves the original Polkit agent and keeps a
  private backup for each update in `~/.local/state/aresta/polkit/`.
- Links `themes/aresta-light` and `themes/aresta-dark` into
  `~/.config/omarchy/themes`, links `hooks/aresta-wallpaper` into
  `~/.config/omarchy/hooks/theme-set.d` (which keeps the current wallpaper on a
  theme switch unless you turn that off), and links `hooks/aresta-post-update`
  and `hooks/aresta-post-boot` into `~/.config/omarchy/hooks/post-update.d` and
  `post-boot.d`.
- Installs `~/.local/bin/aresta-update` to update Aresta to the latest release
  and rebuild `aresta-windows.so` automatically on `omarchy update` (or on boot
  after a direct `pacman -Syu` Hyprland upgrade).
- Builds the `aresta-windows` Hyprland plugin from `hypr/windows` with `make`
  and `g++` against the installed Hyprland headers, and installs it to
  `~/.local/lib/aresta/aresta-windows.so` with its shadow shader in
  `~/.local/lib/aresta/shaders/`. `hypr/aresta.lua` loads the plugin when that
  file exists. When the build or the load fails, the script prints the reason
  and Aresta keeps working, with round corners under the title bar and an even
  shadow. The installed hooks rebuild the plugin automatically when Hyprland
  updates; you can also run `aresta-update --windows-only` manually.
- Installs the Settings package and Python helper in
  `~/.local/lib/aresta/settings/` and the launcher in
  `~/.local/bin/aresta-settings`. The desktop entry in
  `~/.local/share/applications/dev.momoi-labs.aresta.settings.desktop`
  matches the GTK app ID and uses the Aresta icon in
  `~/.local/share/icons/hicolor/scalable/apps/`.
- Enables the `aresta-auto` systemd user timer with Settings. For sunrise
  and sunset, Auto reads `~/.local/state/omarchy/settings/weather.json`
  first. If needed, it gets coordinates from `https://geo.omarchy.org/`
  and caches them for 24 hours. The custom schedule uses local time and
  needs no location.
- Restarts the Omarchy shell. Re-running the script safely updates an existing
  install while keeping your settings.

## Update

After installing, run `aresta-update` anytime to check for a new GitHub Release
and keep `aresta-windows.so` built for the installed Hyprland version.

```sh
aresta-update
```

`aresta-update` exits without restarting the shell when you are already on the
latest release and `aresta-windows.so` matches your Hyprland headers. Use
`aresta-update --windows-only` to rebuild only the Hyprland plugin offline, or
`aresta-update --ref main` to follow `main`.

The installer also links two Omarchy hooks:

- `~/.config/omarchy/hooks/post-update.d/aresta-update` runs during
  `omarchy update` to pull new Aresta releases and rebuild `aresta-windows.so`
  against upgraded Hyprland headers (deferring load until Hyprland restarts if
  the running session is still on the previous Hyprland version).
- `~/.config/omarchy/hooks/post-boot.d/aresta-windows` checks at startup and
  rebuilds `aresta-windows.so` if Hyprland was updated outside `omarchy update`.

## Uninstall

```sh
~/.local/share/aresta/uninstall.sh
```

If you installed from a manual clone, run `./uninstall.sh` inside that
checkout instead.

It restores the original Polkit agent, even if you used a third-party agent.
If that agent is gone, it uses Omarchy. It then restores `shell.json` from
the backup (or selects the default bar if the file has changed), disables
Aresta Search so the Omarchy menu
comes back, disables the dock so the Omarchy dock comes back, disables the
Control Center, the app switcher and the animations, removes the seven plugin
links (including any legacy ones), the theme links, the hook links, the
`require` line, the Hyprland link, `aresta-update`, the Settings package, Python helper, launcher,
desktop entry and icon, the `aresta-windows` plugin and the `aresta-auto` timer.
It then reloads Hyprland. It keeps your settings file, and you can remove
`~/.local/share/aresta` afterwards if you want.

## Credits

The title bar code, dock and install logic draw on Rafael Bertholdo's
[macOS Dock plugin](https://github.com/rafabertholdo/omarchy-macos) (MIT), which
builds on Omarchy's dock. The app switcher draws on the
[Switch Magic plugin](https://github.com/renanmt/switch-magic) by Renan
Tonheiro (MIT). See [LICENSE](LICENSE).

The wordmark uses [Urbanist](https://fonts.google.com/specimen/Urbanist) (SIL
Open Font License 1.1).

macOS is a trademark of Apple Inc. Aresta is not affiliated with Apple.
