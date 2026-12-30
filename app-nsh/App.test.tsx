import { describe, expect, open, test } from "nsh/test";
import { createOmarchyThemeOverrides, KISO_NSH_THEMES } from "kiso-nsh";
import { appName, autoHint, canonicalChord, clampQuakeCenter, currentDesktops, DEFAULTS, FIXTURE_APPS, FIXTURE_NOW, FIXTURE_THEMES, formatShortcutKeys, luminance, normalizeChord, PAGES, parseColors, parseDesktopEntry, pickerItems, quakeCenterBounds, quakeMinWidth, quakeWidth, recordShortcut, restoreDefaults, restorePage, savedApp, screenSize, searchHits, SECTIONS, sectionMatches, shortcutConflict, themeCount, themeFromColors, uiSwatches, unavailableTheme, validTime, visibleInDesktop, type Settings } from "./data";
import { createPreviewMotion } from "./preview-motion";
import { dockCaption, dockHover, drawAuthorization, drawDock, drawFallback, drawStockBar, drawSwitcher, drawTheme, formatClock, galleryColumns, wallpaperImage, windowLayout } from "./previews";
import { katanaPieces, katanaSlash, wipePieces } from "./shaders";
import { quakeMotion, quakeOutline, quakePanel } from "./quake";
import { badgeInk, contrast, drawCorner, drawWindow, elevatedSurface, inkOn, lightsRow, linkColor, mutedColor, palette, softShadow } from "./drawing";
import { accountName, applicationDirs, bootState, describeApp, executableExists, emptySnapshot, FIXTURE_SNAPSHOT, pluginState, readDesktopApps, readHostSnapshot, refreshHostSnapshot, themeFor, type HostSnapshot } from "./host";
import manifest from "./nsh.json";
import startTheme from "./theme.json";
import { parseBackup, readSettings, renderBackup, SAVED_KEYS, serialize, validateText } from "./toml";
import { failedRun, memoryActions, xdgRoot, type MemoryActions } from "./actions";
import { authorizationStatus, createAuthorizationStatus, type AuthorizationState } from "./authorization";
import { chooseMode, createBackend, writeAtomic, type Backend, type Gallery, type Message } from "./backend";
import { createRefresh } from "./refresh";
import { chordFromKey, gridKeyIndex, rangeText } from "./ui";
import { SECTION_ICONS } from "./section-icons";
import { activeTheme as liveTheme } from "./host";
import { loadsAresta, optionLine } from "./lua";
import { installedPlugins, pluginMissing, withPlugins } from "./plugins";
import { atDefaults, atOmarchyDefaults, dropReverted, OMARCHY_PLUGIN_OFF, OMARCHY_SAVED_OFF, persistChanges, persistUndo, restorePlan, themeOff, undoPlan } from "./restore";
import settingsPackage from "./package.json";
import rootPackage from "../package.json";
import { doctorReport, effectiveValue, NO_SCAN, pageWarning, rowDisabled, scanChecks, scanHost } from "./doctor";

const SAVED_DEFAULTS: Record<string, string | number | boolean> = {
  windows_enabled: true,
  corners_enabled: true,
  border_enabled: true,
  traffic_lights_enabled: true,
  switcher_enabled: true,
  quit_enabled: true,
  cycle_enabled: true,
  quake_enabled: false,
  quake_expand: true,
  quake_app: "",
  panels_translucent: true,
  panels_blur: true,
  window_rounding: 24,
  window_rounding_power: 3.1,
  border_size: 1,
  border_light_opacity: 5,
  border_dark_opacity: 15,
  shadow_enabled: true,
  shadow_range: 45,
  shadow_offset: 18,
  shadow_active_opacity: 20,
  shadow_inactive_opacity: 13,
  traffic_light_size: 14,
  traffic_lights_position: "left",
  traffic_lights_grey_inactive: true,
  traffic_light_icons_on_hover: true,
  title_align: "center",
  title_bar_content: "title",
  title_bar_tile_button: false,
  title_bars_always: false,
  shortcut_quit: "SUPER + Q",
  shortcut_cycle: "SUPER + code:49",
  shortcut_switcher_next: "SUPER + code:23",
  shortcut_switcher_previous: "SUPER + SHIFT + code:23",
  shortcut_quake_toggle: "SUPER + ALT + code:49",
  shortcut_quake_move: "SUPER + SHIFT + code:49",
  bar_height: 29,
  bar_opacity: 50,
  clock_format: "ddd d MMM  HH:mm",
  status_icon_scale: 120,
  status_item_space: 28,
  bar_desktops: false,
  bar_desktops_position: "menus",
  bar_desktops_style: "numbers",
  bar_desktops_occupied_only: false,
  search_size: 100,
  search_selection: "gray",
  search_filters: false,
  search_menu_on_open: true,
  search_shortcuts: false,
  search_movable: true,
  dock_autohide: false,
  dock_recents: true,
  dock_indicators: true,
  dock_magnification: true,
  dock_size: 58,
  light_theme: "aresta-light",
  dark_theme: "aresta-dark",
  appearance_auto: false,
  appearance_auto_schedule: "solar",
  appearance_auto_light: "07:00",
  appearance_auto_dark: "19:00",
  panels_opacity: 70,
  panels_align_right: true,
  authorization_original: false,
  authorization_summary: false,
  authorization_ai: true,
  quake_position: "center",
  quake_center: 50,
  quake_width: 60,
  quake_height: 60,
  quake_radius: 24,
  quake_style: "dynamic",
  quake_duration: 180,
  quake_match_window: true,
  transitions_enabled: true,
  transitions_style: "crossfade",
  wallpaper_keep: true,
  control_center_enabled: true,
  control_center_halo: false,
  cc_wifi: true,
  cc_bluetooth: true,
  cc_focus: true,
  cc_display: true,
  cc_sound: true,
  cc_media: true,
  cc_bar_network: false,
  cc_bar_bluetooth: false,
  cc_bar_audio: false,
  cc_bar_monitor: false,
  cc_bar_power: true,
};


function findNode(root: any, predicate: (node: any) => boolean): any {
  if (!root) return null;
  if (predicate(root)) return root;
  for (const child of root.children ?? []) {
    const hit = findNode(child, predicate);
    if (hit) return hit;
  }
  return null;
}

function node(app: any, role: string, name: string): any {
  return findNode(app.accessibility(), (n) => n.role === role && n.name === name);
}

function fakeFiles(tree: Record<string, string | number | { link: string }>) {
  const fail = (code: string) => Object.assign(new Error(code), { code });
  const at = (path: string) => {
    if (path.startsWith("/opt/")) throw fail("ERR_ACCESS_DENIED");
    const file = tree[path];
    if (typeof file === "object") throw fail("EACCES");
    return file;
  };
  const inside = (dir: string) => Object.keys(tree).filter((path) => path.startsWith(`${dir}/`)).map((path) => path.slice(dir.length + 1));
  return {
    readdir: async (dir: string) => {
      const names = new Set(inside(dir).map((path) => path.split("/")[0]));
      if (!names.size) throw fail("ENOENT");
      return [...names].map((name) => ({ name, isDirectory: () => inside(`${dir}/${name}`).length > 0 }));
    },
    readFile: async (path: string) => {
      const file = at(path);
      if (typeof file !== "string") throw fail("ENOENT");
      return file;
    },
    readlink: async (path: string) => (tree[path] as { link: string }).link,
    stat: async (path: string) => {
      const file = at(path);
      if (file === undefined && !inside(path).length) throw fail("ENOENT");
      return { mode: typeof file === "number" ? file : 0o644, isFile: () => file !== undefined };
    },
  } as never;
}

const DESKTOP = { width: 1280, height: 860, platform: "macos" as const };
const PHONE = { width: 390, height: 844, platform: "macos" as const };

describe("aresta-settings on nsh + kiso-nsh", () => {
  test("derives Omarchy overrides for Nosferatu Light and Aresta Dark", () => {
    const light = FIXTURE_THEMES.find((t) => t.id === "nosferatu-light")!;
    const dark = FIXTURE_THEMES.find((t) => t.id === "aresta-dark")!;
    expect(createOmarchyThemeOverrides(light).mode).toBe("light");
    expect(createOmarchyThemeOverrides(dark).mode).toBe("dark");
    const parsed = themeFromColors("nosferatu-light", 'background = "#f4f1ea"\nforeground = "#2a2d31"\naccent = "#9a8058"\ncolor1 = "#c2413a"\n');
    expect(parsed?.name).toBe("Nosferatu Light");
    expect(parsed?.light).toBe(true);
    expect(parsed?.ansi.length).toBe(1);
    expect(parseColors('accent = "#007aff"').accent).toBe("#007aff");
    const settings = readSettings('panels_translucent = false\npanels_opacity = 55\ntitle_align = "left"\n');
    expect(settings.panels_translucent).toBe(false);
    expect(settings.panels_opacity).toBe(55);
    expect(settings.title_align).toBe("left");
  });

  test("reads Omarchy v4 mode and named ANSI keys", () => {
    const v4 = (mode: string, bg: string) =>
      `mode = "${mode}"\naccent = "#9a8058"\nbackground = "${bg}"\nforeground = "#2a2d31"\nred = "#c4473a"\nyellow = "#a67a10"\norange = "#c8661a"\ngreen = "#5f7a45"\ncyan = "#4f7f88"\nblue = "#4f6b82"\nmagenta = "#9a5a73"\ncolor1 = "#000001"\n`;
    const light = themeFromColors("nosferatu-light", v4("light", "#17191b"));
    expect(light?.light).toBe(true);
    expect(light?.ansi.join(",")).toBe("#c4473a,#c8661a,#a67a10,#5f7a45,#4f7f88,#4f6b82,#9a5a73");
    const dark = themeFromColors("nosferatu", v4("dark", "#f4f1ea"));
    expect(dark?.light).toBe(false);
    expect(dark?.ansi.length).toBe(7);
    const legacy = themeFromColors("old", 'background = "#ffffff"\nforeground = "#000000"\naccent = "#007aff"\ncolor1 = "#ff0000"\ncolor2 = "#00ff00"\n');
    expect(legacy?.ansi.join(",")).toBe("#ff0000,#00ff00");
  });

  test("formats Hyprland shortcut strings into clean chords", () => {
    expect(formatShortcutKeys("SUPER + code:49").join("|")).toBe("Super|`");
    expect(formatShortcutKeys("SUPER + Q").join("|")).toBe("Super|Q");
    expect(formatShortcutKeys("SUPER + SHIFT + code:23").join("|")).toBe("Super|Shift|Tab");
    expect(formatShortcutKeys("control+alt + T").join("|")).toBe("Ctrl|Alt|T");
    expect(formatShortcutKeys(String(DEFAULTS.shortcut_cycle)).join("|")).toBe("Super|`");
  });

  test("boots into the live Omarchy theme from the host", () => {
    const live = themeFromColors("nosferatu", 'mode = "dark"\nbackground = "#17191b"\nforeground = "#d2d0cb"\naccent = "#ee9440"\n')!;
    const installed = bootState({ ...FIXTURE_SNAPSHOT, source: "host", current: live, currentName: "Nosferatu" }, DEFAULTS);
    expect(installed.settings.appearance_mode).toBe("dark");
    expect(installed.settings.dark_theme).toBe("nosferatu");
    expect(installed.themes.length).toBe(FIXTURE_THEMES.length);
    const custom = themeFromColors("my-theme", 'mode = "light"\nbackground = "#fafafa"\nforeground = "#111111"\naccent = "#ff00aa"\n')!;
    const added = bootState({ ...FIXTURE_SNAPSHOT, source: "host", current: custom, currentName: "My Theme" }, DEFAULTS);
    expect(added.settings.appearance_mode).toBe("light");
    expect(added.settings.light_theme).toBe("my-theme");
    expect(added.themes.find((t) => t.id === "my-theme")?.name).toBe("My Theme");
    expect(bootState(FIXTURE_SNAPSHOT, DEFAULTS).settings.light_theme).toBe("aresta-light");
  });

  test("boots with the Aresta preset, all 14 sections and the Appearance screen", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(SECTIONS.length).toBe(14);
    for (const s of SECTIONS) expect(app.shows(`text:${s.name}`)).toBe(true);
    expect(app.shows("text:Each list shows only themes of its mode. \"Aresta Light\" and \"Aresta Dark\" are the defaults.")).toBe(true);
    expect(app.shows("text:ANSI")).toBe(true);
    expect(app.shows("label:Theme preview")).toBe(true);
    expect(app.shows("text:Restore Defaults")).toBe(true);
  });

  test("search filters sections and rows, shows an empty state, and clears", async () => {
    expect(sectionMatches(SECTIONS.find((s) => s.id === "windows")!, "squircle")).toBe(true);
    expect(sectionMatches(SECTIONS.find((s) => s.id === "dock")!, "squircle")).toBe(false);
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.type("label:Search", "squircle");
    await app.waitUntil(() => !app.shows("text:Dock"));
    expect(app.shows("text:Windows")).toBe(true);
    await app.clear("label:Search");
    await app.type("label:Search", "zzzz");
    await app.waitFor('text:No Results');
    await app.clear("label:Search");
    await app.waitFor("text:Dock");
    expect(app.shows("text:Doctor")).toBe(true);
  });

  test("Back and Forward walk the section history", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(app.enabled("role:button[Back]")).toBe(false);
    await app.press("text:Windows");
    await app.waitFor("text:Corners");
    await app.press("text:Shortcuts");
    await app.waitFor("text:Managed by Omarchy");
    await app.press("role:button[Back]");
    await app.waitFor("text:Corners");
    await app.press("role:button[Back]");
    await app.waitFor("text:Translucent panels");
    await app.press("role:button[Forward]");
    await app.waitFor("text:Corners");
  });

  test("Appearance segmented control, schedule, dependent rows and Restore Defaults", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(app.shows("text:Schedule")).toBe(false);
    await app.press("role:radio[Auto]");
    await app.waitFor("text:Schedule");
    expect(app.shows("text:Switches to Dark at sunset")).toBe(true);
    await app.press("role:radio[Custom]");
    await app.waitFor("text:Light at");
    expect(app.shows("text:Dark at")).toBe(true);
    await app.press("role:radio[Dark]");
    await app.waitUntil(() => !app.shows("text:Schedule"));

    expect(app.enabled("role:switch[Blur behind panels]")).toBe(true);
    expect(app.enabled("role:adjustable[Panel background opacity]")).toBe(true);
    await app.press("role:switch[Translucent panels]");
    expect(node(app, "switch", "Translucent panels")?.checked).toBe("false");
    await app.waitUntil(() => !app.enabled("role:switch[Blur behind panels]"));
    expect(app.enabled("role:adjustable[Panel background opacity]")).toBe(false);

    await app.press("text:Windows");
    await app.waitFor("text:Corners");
    await app.press("role:switch[Rounded corners]");
    await app.waitUntil(() => !app.enabled("role:adjustable[Corner radius]"));
    await app.press("text:Appearance");
    await app.waitFor("text:Translucent panels");

    await app.press("role:button[Restore Defaults]");
    await app.waitUntil(() => app.enabled("role:switch[Blur behind panels]"));
    expect(node(app, "switch", "Translucent panels")?.checked).toBe("true");
    expect(node(app, "radio", "Dark")?.checked).toBe("true");
    await app.press("text:Windows");
    await app.waitFor("text:Corners");
    expect(node(app, "switch", "Rounded corners")?.checked).toBe("false");
    expect(app.enabled("role:adjustable[Corner radius]")).toBe(false);
  });

  test("Appearance Restore Defaults ignores dark mode and never leaves it", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(app.enabled("role:button[Restore Defaults]")).toBe(false);
    await app.press("role:radio[Dark]");
    await app.waitUntil(() => node(app, "radio", "Dark")?.checked === "true");
    expect(app.enabled("role:button[Restore Defaults]")).toBe(false);
    await app.press("role:switch[Translucent panels]");
    await app.waitUntil(() => app.enabled("role:button[Restore Defaults]"));
    await app.press("role:button[Restore Defaults]");
    await app.waitUntil(() => node(app, "switch", "Translucent panels")?.checked === "true");
    expect(node(app, "radio", "Dark")?.checked).toBe("true");
    expect(app.enabled("role:button[Restore Defaults]")).toBe(false);
    const dark = { ...DEFAULTS, appearance_mode: "dark", panels_opacity: 20 };
    expect(restorePage(dark, "appearance")).toEqual({ ...DEFAULTS, appearance_mode: "dark" });
  });

  test("Doctor Turn Off shows the Reverted card and Undo restores the override", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Doctor");
    await app.waitFor('text:Omarchy "Sharp corners" is on');
    expect(app.shows("text:Reverted")).toBe(false);
    await app.press("role:button[Turn Off Sharp corners]");
    await app.waitFor("text:Reverted");
    expect(app.shows("text:Sharp corners turned off")).toBe(true);
    expect(app.shows("text:Backup: ~/.local/state/aresta/backups/toggles/20261222-140000/corners-sharp.lua")).toBe(true);
    expect(app.shows('text:Omarchy "Sharp corners" is on')).toBe(false);
    expect(app.shows("text:2 issues found")).toBe(true);
    await app.press("role:button[Undo Sharp corners]");
    await app.waitFor('text:Omarchy "Sharp corners" is on');
    expect(app.shows("text:Reverted")).toBe(false);
    expect(app.shows("text:3 issues found")).toBe(true);
  });

  test("Windows sliders and steppers follow their parent toggles", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Windows");
    await app.waitFor("text:Corners");
    expect(app.enabled("role:adjustable[Corner radius]")).toBe(true);
    expect(app.shows("text:Border width")).toBe(true);
    await app.press("role:switch[Rounded corners]");
    await app.waitUntil(() => !app.enabled("role:adjustable[Corner radius]"));
    await app.press("role:switch[Use the Aresta window style]");
    await app.waitUntil(() => !app.enabled("role:switch[Thin neutral border]"));
    expect(app.enabled("role:adjustable[Shadow size]")).toBe(false);
  });

  test("Shortcuts show Kbd chords and Doctor shows its badge and checks", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(app.shows("text:3")).toBe(true);
    await app.press("text:Shortcuts");
    await app.waitFor("text:Managed by Omarchy");
    expect(app.shows("label:Quit app: Super+Q")).toBe(true);
    expect(app.shows("label:Close window: Super+W")).toBe(true);
    expect(app.shows("label:Cycle windows of the same app: Super+`")).toBe(true);
    expect(app.shows("text:Super")).toBe(true);
    await app.press("text:Doctor");
    await app.waitFor("text:3 issues found");
    expect(app.shows("text:Polkit agent running")).toBe(true);
    expect(app.shows("text:err")).toBe(false);
    expect(app.shows("text:warn")).toBe(false);
    expect(app.shows("text:Backup & Restore")).toBe(true);
    expect(app.shows("role:button[First Aid]")).toBe(false);
  });

  test("defaults match saved settings and every page restores only its keys", () => {
    for (const [key, value] of Object.entries(SAVED_DEFAULTS)) expect(`${key}=${DEFAULTS[key]}`).toBe(`${key}=${value}`);
    expect(Object.keys(PAGES).length).toBe(13);
    for (const s of SECTIONS.filter((x) => x.id !== "doctor")) expect(PAGES[s.id] !== undefined).toBe(true);
    const dirty = { ...DEFAULTS, appearance_auto: true, appearance_auto_schedule: "custom", appearance_auto_light: "06:00", window_rounding: 3 };
    const restored = restorePage(dirty, "appearance");
    expect(restored.appearance_auto).toBe(false);
    expect(restored.appearance_auto_schedule).toBe("solar");
    expect(restored.appearance_auto_light).toBe("07:00");
    expect(restored.window_rounding).toBe(3);
    expect(restorePage(dirty, "windows").window_rounding).toBe(24);
    const off = { ...DEFAULTS, plugin_bar: false, plugin_dock: false, plugin_search: false, wallpaper_current: "4-tiles" };
    expect(restorePage(off, "menubar").plugin_bar).toBe(true);
    expect(restorePage(off, "dock").plugin_dock).toBe(true);
    expect(restorePage(off, "search").plugin_search).toBe(true);
    expect(restorePage(off, "wallpaper").wallpaper_current).toBe(DEFAULTS.wallpaper_current);
    expect(restorePage(off, "dock").plugin_bar).toBe(false);
  });

  test("option values mirror Main.qml so saved settings select their control", () => {
    const opts = (key: string) => SECTIONS.flatMap((s) => s.groups.flatMap((g) => g.rows)).find((r) => r.key === key)?.options?.map((o) => o.value).join(",");
    expect(opts("bar_desktops_position")).toBe("menus,center,status");
    expect(opts("search_selection")).toBe("gray,accent");
    expect(opts("title_bar_content")).toBe("title,icon,both");
    expect(opts("transitions_style")).toBe("crossfade,wipe,katana");
    expect(opts("quake_position")).toBe("left,center,right,free");
    expect(opts("quake_style")).toBe("slide,fade,curtain,dynamic,none");
    expect(opts("traffic_lights_position")).toBe("left,right");
    expect(opts("title_align")).toBe("left,center,right");
    expect(opts("bar_desktops_style")).toBe("numbers,dots");
  });

  test("WCAG luminance, HH:mm validation and the Auto hint follow the clock", () => {
    expect(luminance("#f4f1ea").toFixed(2)).toBe("0.88");
    expect(luminance("#1e1e1e") < 0.5).toBe(true);
    expect(validTime("07:00")).toBe(true);
    expect(validTime("23:59")).toBe(true);
    expect(validTime("24:00")).toBe(false);
    expect(validTime("7:00")).toBe(false);
    const custom = { ...DEFAULTS, appearance_auto: true, appearance_auto_schedule: "custom", appearance_auto_light: "07:00", appearance_auto_dark: "19:00" };
    const at = (h: number, m = 0) => new Date(2026, 11, 22, h, m);
    expect(autoHint(custom, at(6))).toBe("Switches to Light today at 07:00");
    expect(autoHint(custom, at(12))).toBe("Switches to Dark today at 19:00");
    expect(autoHint(custom, at(21))).toBe("Switches to Light tomorrow at 07:00");
    expect(autoHint({ ...custom, appearance_auto_dark: "25:00" }, at(12))).toBe("Fix the times below to schedule the switch");
    expect(autoHint({ ...custom, appearance_auto_dark: "07:00" }, at(12))).toBe("Light and Dark use the same time, so it never switches");
    const solar = { ...custom, appearance_auto_schedule: "solar" };
    expect(autoHint(solar, new Date(FIXTURE_NOW))).toBe("Switches to Dark at sunset");
    expect(autoHint({ ...solar, appearance_mode: "dark" }, new Date(FIXTURE_NOW))).toBe("Switches to Light at sunrise");
    expect(autoHint(solar, at(22))).toBe("Switches to Dark at sunset");
  });

  test("live current palette wins and refresh keeps local edits", () => {
    const override = themeFromColors("nosferatu-light", 'mode = "light"\nbackground = "#fffaf0"\nforeground = "#2a2d31"\naccent = "#123456"\n')!;
    const snap = { ...FIXTURE_SNAPSHOT, source: "host" as const, current: override, currentName: "Nosferatu Light" };
    const boot = bootState(snap, DEFAULTS);
    expect(boot.themes.find((t) => t.id === "nosferatu-light")?.accent).toBe("#123456");
    expect(boot.themes.find((t) => t.id === "nosferatu-light")?.name).toBe("Nosferatu Light");
    const edited = { ...boot.settings, window_rounding: 9 };
    const dark = themeFromColors("nosferatu", 'mode = "dark"\nbackground = "#17191b"\nforeground = "#d2d0cb"\naccent = "#ee9440"\n')!;
    const next = refreshHostSnapshot(snap, edited, { ...snap, current: dark, currentName: "Nosferatu" });
    expect(next.settings.appearance_mode).toBe("dark");
    expect(next.settings.dark_theme).toBe("nosferatu");
    expect(next.settings.window_rounding).toBe(9);
    const same = refreshHostSnapshot(snap, { ...edited, light_theme: "aresta-light" }, snap);
    expect(same.settings.light_theme).toBe("aresta-light");
  });

  test("plugin and authorization state come from shell.json", () => {
    const shell = JSON.stringify({
      bar: { id: "dev.momoi-labs.aresta", layout: { left: [{ id: "dev.momoi-labs.aresta.menu" }] } },
      plugins: [{ id: "dev.momoi-labs.aresta.polkit" }],
      cloneSourceRestores: ["dev.momoi-labs.aresta.dock"],
      disabledPlugins: ["omarchy.polkit", "dev.momoi-labs.aresta.dock"],
    });
    const state = pluginState(shell)!;
    expect(state.plugin_bar).toBe(true);
    expect(state.plugin_search).toBe(true);
    expect(state.plugin_dock).toBe(false);
    expect(state.authorization_enabled).toBe(true);
    expect(pluginState(null)).toBe(null);
    expect(pluginState("{")).toBe(null);
    expect(pluginState("null")).toBe(null);
    expect(pluginState("[]")).toBe(null);
    expect(pluginState("42")).toBe(null);
    const strings = pluginState(JSON.stringify({ bar: { id: "dev.momoi-labs.aresta", layout: { left: ["dev.momoi-labs.aresta.menu"], right: ["dev.momoi-labs.aresta.search"] } }, plugins: ["dev.momoi-labs.aresta.dock"], disabledPlugins: [] }))!;
    expect(strings.plugin_bar).toBe(true);
    expect(strings.plugin_search).toBe(true);
    expect(strings.plugin_dock).toBe(true);
    const restoresOnly = pluginState(JSON.stringify({ bar: { layout: {} }, plugins: [], cloneSourceRestores: ["dev.momoi-labs.aresta.dock"], disabledPlugins: [] }))!;
    expect(restoresOnly.plugin_dock).toBe(false);
  });

  test("search lists visible rows, navigates and highlights the target", async () => {
    const hidden = searchHits("light at", (r) => r.type !== "time");
    expect(hidden.some((hit) => hit.section === "appearance")).toBe(false);
    const appearance = SECTIONS.find((s) => s.id === "appearance")!;
    expect(sectionMatches(appearance, "light at", () => true)).toBe(true);
    expect(sectionMatches(appearance, "light at", (r) => r.type !== "time")).toBe(false);
    expect(searchHits("e", () => true).length > 8).toBe(true);
    expect(searchHits("squircle", () => true)[0]?.label).toBe("Corner shape");
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.type("label:Search", "squircle");
    await app.waitFor("label:Corner shape in Windows");
    await app.press("label:Corner shape in Windows");
    await app.waitFor("text:Corners");
    expect(app.shows("label:Found: Corner shape")).toBe(true);
    expect(node(app, "textbox", "Search")?.value ?? "").toBe("");
  });

  test("shortcuts edit and reset, actions are enabled, previews react", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Shortcuts");
    await app.waitFor("text:Managed by Omarchy");
    await app.press("role:button[Edit Quit app]");
    await app.waitFor("label:Quit app shortcut");
    await app.press("role:button[Cancel]");
    await app.waitFor("label:Quit app: Super+Q");
    expect(app.shows("label:Quit app shortcut")).toBe(false);
    await app.press("role:switch[Use Quit app]");
    await app.waitUntil(() => !app.enabled("role:button[Edit Quit app]"));
    expect(app.shows("role:button[Edit Close window]")).toBe(false);
    await app.press("text:Search");
    await app.waitFor("label:Search preview");
    expect(app.enabled("role:button[Reset position]")).toBe(true);
    await app.press("text:Doctor");
    await app.waitFor("text:Backup & Restore");
    expect(app.enabled("role:button[Export…]")).toBe(true);
    expect(app.enabled("role:button[Import…]")).toBe(true);
    expect(app.enabled("role:button[Check Again]")).toBe(true);
    expect(app.shows("text:Sample checks (no host files read) · 3 checks passed")).toBe(true);
    expect(app.shows("text:3 checks passed · Last checked today at 14:00")).toBe(false);
    await app.press("text:Quake Console");
    await app.waitFor("label:Quake preview");
    expect(app.shows("label:Move Quake horizontally")).toBe(false);
    await app.press("role:radio[Free]");
    await app.waitFor("label:Move Quake horizontally");
    await app.press("text:Animations");
    await app.waitFor("label:Transition preview");
    expect(app.shows("text:Next: Light to Dark")).toBe(true);
    await app.press("role:radio[Katana]");
    await app.waitFor("text:Next: Dark to Light");
    await app.press("role:button[Preview]");
    await app.waitFor("text:Next: Light to Dark");
    await app.press("role:button[Preview]");
    await app.waitFor("text:Next: Dark to Light");
    await app.press("role:switch[Use the Aresta transitions]");
    await app.waitFor("text:Omarchy's default transitions");
    expect(app.enabled("role:button[Preview]")).toBe(false);
    await app.press("text:Wallpaper");
    await app.waitFor("label:Wallpaper gallery");
    expect(app.shows("text:1 Aurora")).toBe(true);
    expect(app.shows("role:button[Show All (5)]")).toBe(false);
    await app.press("role:button[Wallpaper 5 Chamfer]");
    await app.waitFor("text:5 Chamfer");
    expect(app.shows("role:button[Add Photo…]")).toBe(true);
    expect(app.enabled("role:button[Add Photo…]")).toBe(true);
    expect(app.enabled("role:button[Add Folder…]")).toBe(true);
    expect(app.shows("text:Stays when you change the theme.")).toBe(true);
    await app.press("role:switch[Keep this wallpaper when the theme changes]");
    await app.waitFor("text:Light and dark show the matching wallpaper.");
    for (const id of ["Menu Bar", "Dock", "Title Bars", "Control Center", "App Switcher", "Authorization"]) {
      await app.press(`text:${id}`);
      await app.waitFor("role:button[Restore Defaults]");
    }
  });

  test("quake center bounds follow Quake.js and clamp when the width changes", async () => {
    expect(JSON.stringify(quakeCenterBounds(60))).toBe('{"min":32,"max":68}');
    expect(JSON.stringify(quakeCenterBounds(96))).toBe('{"min":50,"max":50}');
    expect(clampQuakeCenter({ ...DEFAULTS, quake_width: 80, quake_center: 20 }).quake_center).toBe(42);
    expect(clampQuakeCenter({ ...DEFAULTS, quake_width: 60, quake_center: 50 }).quake_center).toBe(50);
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Quake Console");
    await app.press("role:radio[Free]");
    const grip = "label:Move Quake horizontally";
    await app.waitFor(grip);
    await app.drag(grip, { x: -2000, y: 0 });
    expect(app.accessibility(grip)?.value).toBe("32%");
    await app.drag(grip, { x: 2000, y: 0 });
    expect(app.accessibility(grip)?.value).toBe("68%");
  });

  test("quake_width 0 resolves to the automatic Quake.js width", () => {
    expect(Math.round(quakeWidth(0) * 100) / 100).toBe(54.74);
    expect(quakeWidth(20)).toBe(34);
    expect(JSON.stringify(quakeCenterBounds(0))).toBe('{"min":29.4,"max":70.6}');
    expect(clampQuakeCenter({ ...DEFAULTS, quake_width: 0, quake_center: 10 }).quake_center).toBe(29.4);
  });

  test("quake auto width and center bounds use the real screen and console area", () => {
    expect(quakeWidth(0, 1280, Math.max(1, 1024 - 29))).toBe(75);
    expect(quakeWidth(0, 1280, Math.max(1, 1024 - 0))).toBe(75);
    expect(JSON.stringify(quakeCenterBounds(0, 1280, 1024 - 29))).toBe('{"min":39.5,"max":60.5}');
    expect(JSON.stringify(quakeCenterBounds(0, 1280, 1024))).toBe('{"min":39.5,"max":60.5}');
    expect(clampQuakeCenter({ ...DEFAULTS, quake_width: 0, quake_center: 10 }, 1280, 995).quake_center).toBe(39.5);
    expect(clampQuakeCenter({ ...DEFAULTS, quake_width: 95, quake_center: 49.5 }).quake_center).toBe(49.5);
    expect(Math.round(quakeWidth(0, 2560, 1440 - 29) * 100) / 100).toBe(55.12);
    expect(quakeWidth(0, 800, 400)).toBe(50);
  });

  test("the Quake geometry reads the display and falls back to 1920x1080", () => {
    const width = (size: Parameters<typeof screenSize>[0]) => {
      const screen = screenSize(size);
      return Math.round(quakeWidth(0, screen.width, screen.height - 29));
    };
    expect(width({ width: 2560, height: 1080 })).toBe(41);
    expect(width({ width: 1920, height: 1080 })).toBe(55);
    for (const size of [null, undefined, { width: 0, height: 0 }, { width: 2560, height: 0 }, { width: -1, height: 1080 }]) expect(JSON.stringify(screenSize(size))).toBe('{"width":1920,"height":1080}');
  });

  test("the Quake width slider follows the screen, not the window size", async () => {
    expect(quakeMinWidth()).toBe(34);
    expect(quakeMinWidth(1280)).toBe(34);
    expect(quakeMinWidth(390)).toBe(66);
    expect(Math.round(quakeWidth(60, 390, 844 - 29))).toBe(66);
    expect(quakeWidth(0, 390, 844 - 29)).toBe(75);
    expect(Math.round(quakeWidth(60, 1280, 860 - 29))).toBe(60);
    const phone = await open("App.tsx", PHONE);
    await phone.waitFor("text:Translucent panels");
    await phone.press("text:More");
    await phone.press("text:Quake Console");
    await phone.waitFor("label:Quake preview");
    expect(node(phone, "adjustable", "Width")?.value).toBe("60");
    const desktop = await open("App.tsx", DESKTOP);
    await desktop.waitFor("text:Translucent panels");
    await desktop.press("text:Quake Console");
    await desktop.waitFor("label:Quake preview");
    expect(node(desktop, "adjustable", "Width")?.value).toBe("60");
    expect(desktop.shows("text:60%")).toBe(true);
    await desktop.drag("role:adjustable[Width]", { x: -1000, y: 0 });
    await desktop.waitUntil(() => node(desktop, "adjustable", "Width")?.value === "34");
  });

  test("sliders sit on the middle of their row", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Quake Console");
    await app.waitFor("label:Quake preview");
    const flat = (nodes: any[]): any[] => nodes.flatMap((n) => [n, ...flat(n.children)]);
    const middle = (n: any) => n.frame.y + n.frame.height / 2;
    const rows = flat(app.layoutTree()).filter((n) => n.frame.height === 42 && n.children.length === 2);
    const offsets = rows.flatMap((row) => flat(row.children).filter((n) => n.frame.width === 150 && n.frame.height === 20).map((n) => middle(n) - middle(row)));
    expect(offsets.length >= 4).toBe(true);
    expect(offsets.every((offset) => offset === 0)).toBe(true);
  });

  test("rows keep wide controls inside the card and wrap when the title does not fit", async () => {
    for (const [page, title, option] of [["Quake Console", "Style", "None"], ["Menu Bar", "Position", "Before the status icons"]]) {
      const app = await open("App.tsx", { ...DESKTOP, width: 760 });
      await app.waitFor("text:Translucent panels");
      await app.press(`text:${page}`);
      await app.waitFor(`role:radio[${option}]`);
      const flat = (nodes: any[]): any[] => nodes.flatMap((n) => [n, ...flat(n.children)]);
      const row = () => {
        const label = app.layout(`text:${title}`);
        const last = app.layout(`role:radio[${option}]`);
        const card = flat(app.layoutTree()).filter((n) => n.children.length === 2 && n.frame.height >= 42 && n.frame.y <= label.y && n.frame.y + n.frame.height >= last.y + last.height).pop().frame;
        const group = app.layout(`label:${title}`);
        return { label, last, card, group };
      };
      for (const width of [760, 1040, 390]) {
        app.setViewport(width, 860);
        await app.waitUntil(() => app.shows(`role:radio[${option}]`));
        const { label, last, card, group } = row();
        expect(card.width < width).toBe(true);
        expect(last.x + last.width <= card.x + card.width - 12).toBe(true);
        expect(group.x >= card.x + 12 && group.x + group.width <= card.x + card.width - 12).toBe(true);
        expect(last.y >= label.y + label.height).toBe(width === 390);
      }
    }
  });

  test("changing the transition style plays it, and turning transitions off stops playback", async () => {
    const app = await open("App.tsx", { ...DESKTOP, clock: {} });
    await app.waitFor("text:Translucent panels");
    await app.press("text:Animations");
    await app.waitFor("label:Transition at rest");
    await app.clock!.pause();
    await app.press("role:radio[Omarchy wipe]");
    expect(app.shows("label:Transition playing")).toBe(true);
    expect(app.shows("text:Next: Dark to Light")).toBe(true);
    await app.clock!.runFor(1000);
    expect(app.shows("label:Transition at rest")).toBe(true);
    await app.press("role:button[Preview]");
    expect(app.shows("label:Transition playing")).toBe(true);
    await app.clock!.runFor(200);
    expect(app.shows("label:Transition playing")).toBe(true);
    await app.press("role:switch[Use the Aresta transitions]");
    expect(app.shows("label:Transition at rest")).toBe(true);
    await app.press("role:switch[Use the Aresta transitions]");
    expect(app.shows("label:Transition at rest")).toBe(true);
    expect(app.shows("label:Transition playing")).toBe(false);
    await app.press("role:radio[Katana]");
    expect(app.shows("label:Transition playing")).toBe(true);
  });

  test("shortcut chords need a modifier and a key, and duplicates are refused", async () => {
    expect(JSON.stringify(normalizeChord("super + x"))).toBe('{"chord":"SUPER + code:53"}');
    expect(formatShortcutKeys("SUPER + code:53").join("+")).toBe("Super+X");
    expect(formatShortcutKeys("SUPER + code:25").join("+")).toBe("Super+W");
    expect(formatShortcutKeys("SUPER + code:44").join("+")).toBe("Super+J");
    expect(JSON.stringify(normalizeChord("SHIFT + X"))).toBe('{"error":"Add Super, Ctrl or Alt to the key"}');
    expect(JSON.stringify(normalizeChord("SUPER + code:50"))).toBe('{"error":"A modifier key cannot be the main key"}');
    expect(JSON.stringify(normalizeChord("SUPER + code:133"))).toBe('{"error":"A modifier key cannot be the main key"}');
    expect(JSON.stringify(normalizeChord("CTRL + code:8"))).toBe('{"error":"A modifier key cannot be the main key"}');
    expect(canonicalChord("Super+W")).toBe(canonicalChord("SUPER + code:25"));
    expect(shortcutConflict(DEFAULTS, "shortcut_quit", "SUPER + code:25")).toBe("Close window (Omarchy)");
    expect(shortcutConflict({ ...DEFAULTS, shortcut_cycle: "SUPER + code:44" }, "shortcut_quit", "SUPER + J")).toBe("Cycle windows of the same app");
    expect(shortcutConflict({ ...DEFAULTS, shortcut_cycle: "SUPER + J" }, "shortcut_quit", "SUPER + code:44")).toBe("Cycle windows of the same app");
    expect(JSON.stringify(normalizeChord("ALT + SUPER + `"))).toBe('{"chord":"SUPER + ALT + code:49"}');
    expect("error" in normalizeChord("X")).toBe(true);
    expect("error" in normalizeChord("SUPER + SHIFT")).toBe(true);
    expect("error" in normalizeChord("SUPER + hello")).toBe(true);
    expect(shortcutConflict(DEFAULTS, "shortcut_quit", "SUPER + W")).toBe("Close window (Omarchy)");
    expect(shortcutConflict(DEFAULTS, "shortcut_quit", "SUPER + `")).toBe("Cycle windows of the same app");
    expect(shortcutConflict(DEFAULTS, "shortcut_quit", "SUPER + Q")).toBe(null);
    const record = (raw: string, settings = DEFAULTS) => JSON.stringify(recordShortcut(settings, "shortcut_quit", raw));
    expect(record("SUPER + W")).toBe('{"error":"Super+W is already used by Close window (Omarchy)"}');
    expect(record("SUPER + `")).toBe('{"error":"Super+` is already used by Cycle windows of the same app"}');
    expect(record("SUPER + CTRL + K")).toBe('{"chord":"SUPER + CTRL + code:45"}');
    expect(record("SUPER + VolumeUp").includes("error")).toBe(true);
    expect(record("")).toBe('{"chord":""}');
  });

  test("a recorded chord reads the physical key and every modifier", () => {
    const none = { platform: false, control: false, alt: false, shift: false, altGraph: false };
    const chord = (key: string, code: string, held: Partial<typeof none>) => chordFromKey({ key, code, modifiers: { ...none, ...held } });
    expect(chord("K", "KeyK", { platform: true, shift: true })).toBe("SUPER + SHIFT + K");
    expect(chord("!", "Digit1", { control: true, shift: true })).toBe("CTRL + SHIFT + 1");
    expect(chord("~", "Backquote", { alt: true, shift: true })).toBe("ALT + SHIFT + `");
    expect(chord("ArrowLeft", "", { platform: true })).toBe("SUPER + Left");
    expect(chord("Meta", "MetaLeft", { platform: true })).toBe(null);
    expect(chord("X", "KeyX", { shift: true })).toBe(null);
  });

  test("explicit Omarchy palette tokens win over synthesized swatches", () => {
    const explicit = themeFromColors("x", 'background = "#101010"\nforeground = "#f0f0f0"\naccent = "#ff0000"\nselection = "#223344"\ndarker_background = "#050505"\nmuted = "#777777"\ndark_foreground = "#999999"');
    const swatches = Object.fromEntries(uiSwatches(explicit!));
    expect(swatches.Selection).toBe("#223344");
    expect(swatches["Darker Background"]).toBe("#050505");
    expect(swatches.Muted).toBe("#777777");
    expect(explicit?.dark_foreground).toBe("#999999");
    const fallback = Object.fromEntries(uiSwatches(themeFromColors("y", 'background = "#101010"\nforeground = "#f0f0f0"\naccent = "#ff0000"')!));
    expect(fallback.Selection).toBe("#ff000055");
    expect(fallback.Muted).toBe("#f0f0f088");
    const aresta = Object.fromEntries(uiSwatches(FIXTURE_THEMES.find((t) => t.id === "aresta-light")!));
    expect(aresta.Selection).toBe("#b3d7ff");
    expect(aresta["Darker Background"]).toBe("#e5e5e5");
  });

  test("Doctor discloses sample checks without a fake check time", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Doctor");
    await app.waitFor("text:Backup & Restore");
    expect(app.shows("text:Sample checks (no host files read) · 3 checks passed")).toBe(true);
  });

  test("compact phone layout renders Appearance", async () => {
    const app = await open("App.tsx", PHONE);
    await app.waitFor("text:Translucent panels");
    expect(app.shows("text:Panel background opacity")).toBe(true);
    expect(app.shows("text:Theme Preview")).toBe(true);
    expect(app.shows("role:button[Apply]")).toBe(true);
  });

  test("Restore Defaults and Reset skip a default shortcut that is already in use", async () => {
    const taken = { ...DEFAULTS, shortcut_switcher_next: "SUPER + K", shortcut_quit: "SUPER + code:23", switcher_enabled: false };
    const r = restoreDefaults(taken, "switcher");
    expect(r.settings.shortcut_switcher_next).toBe("SUPER + K");
    expect(r.settings.switcher_enabled).toBe(true);
    expect(JSON.stringify(r.held)).toBe('["SUPER + code:23"]');
    const both = restoreDefaults({ ...DEFAULTS, shortcut_switcher_next: "SUPER + SHIFT + code:23", shortcut_switcher_previous: "SUPER + code:23" }, "switcher");
    expect(both.held.length).toBe(0);
    expect(both.settings.shortcut_switcher_next).toBe("SUPER + code:23");
  });

  test("the quake geometry matches the vectors of plugins/bar/Quake.js", () => {
    for (const [args, expected] of QUAKE_VECTORS.panels) {
      const [width, height, position, size, tall, center] = args;
      expect(Object.values(quakePanel(width, height, position, size, tall, center)).join()).toBe(expected.join());
    }
    for (const [style, progress, expected] of QUAKE_VECTORS.motions) {
      const m = quakeMotion(style, progress, 227, 273, 143, 164, 17);
      expect([m.x, m.y, m.width, m.height, m.shift, m.opacity, m.growth, m.barFill, m.content, m.hollow].map((v) => Number(v.toFixed(9))).join()).toBe(expected.join());
    }
    for (const [[width, height, radius, shoulders], expected] of QUAKE_VECTORS.outlines) expect(quakeOutline(width, height, radius, shoulders)).toBe(expected);
  });

  test("dragging the quake grip moves the console", async () => {
    const grip = "label:Move Quake horizontally";
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Quake Console");
    await app.waitFor("label:Quake preview");
    await app.press("role:radio[Free]");
    await app.waitFor(grip);
    const now = () => app.accessibility(grip)?.value;
    expect(now()).toBe("50%");
    await app.drag(grip, { x: 20, y: 0 });
    const dropped = Number.parseInt(now() ?? "", 10);
    expect(dropped > 50 && dropped < 68).toBe(true);
  });

  test("the quake grip keeps tenths at 95% width", async () => {
    const grip = "label:Move Quake horizontally";
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Quake Console");
    await app.waitFor("label:Quake preview");
    await app.press("role:radio[Free]");
    await app.waitFor(grip);
    const width = () => Number(node(app, "adjustable", "Width")?.value);
    for (let i = 0; i < 60 && width() !== 95; i++) await app.drag("role:adjustable[Width]", { x: width() < 95 ? Math.max(2, (95 - width()) * 2) : -2, y: 0 });
    expect(node(app, "adjustable", "Width")?.value).toBe("95");
    await app.drag(grip, { x: -300, y: 0 });
    expect(app.accessibility(grip)?.value).toBe("49.5%");
    await app.drag(grip, { x: 300, y: 0 });
    expect(app.accessibility(grip)?.value).toBe("50.5%");
  });

  test("the preview motion closes, waits and opens the quake, and slides the dock", async () => {
    const until = async (done: () => boolean) => {
      for (let i = 0; i < 400 && !done(); i++) await new Promise((resolve) => setTimeout(resolve, 5));
      expect(done()).toBe(true);
    };
    let settings = { ...DEFAULTS, quake_style: "dynamic" };
    const motion = createPreviewMotion(() => settings);
    motion.settleQuake();
    expect(motion.progress()).toBe(1);
    settings = { ...settings, quake_style: "slide" };
    motion.quakeStyleChanged();
    expect(motion.displayStyle()).toBe("dynamic");
    await until(() => motion.progress() === 0);
    expect(motion.displayStyle()).toBe("slide");
    await until(() => motion.progress() === 1);
    motion.quakeDurationChanged();
    expect(motion.progress()).toBe(1);
    await until(() => motion.progress() < 1);
    settings = { ...settings, quake_style: "none" };
    motion.quakeStyleChanged();
    expect(motion.progress()).toBe(1);
    expect(motion.displayStyle()).toBe("none");
    motion.moveDock(true, false);
    expect(motion.dockHidden()).toBe(1);
    motion.moveDock(false, true);
    expect(motion.dockHidden()).toBe(1);
    await until(() => motion.dockHidden() === 0);
  });

  test("a hidden dock leaves nothing on the stage and a shown one keeps its place", () => {
    const [w, h] = [680, 150];
    for (const [dock_size, dock_magnification] of [[32, false], [50, true], [80, true]] as const) {
      const s = { ...DEFAULTS, dock_size, dock_magnification };
      const motion = createPreviewMotion(() => s);
      const drawn = () => {
        const tops: number[] = [];
        const cx = new Proxy({} as Record<string, unknown>, { get: (target, key: string) => (key === "roundRect" ? (_: number, y: number) => tops.push(y) : key in target ? target[key] : () => undefined) });
        drawDock(cx as never, previewProps({ s, motion }), w, h);
        return tops.slice(1);
      };
      const panel = dock_size * 0.5 + 12;
      expect(drawn()[0]).toBe(h - panel - 4 + 1);
      motion.moveDock(true, false);
      expect(Math.min(...drawn()) > h).toBe(true);
    }
  });

  test("the pointer reveals an auto-hidden dock and hides it again", async () => {
    const settled = async (motion: ReturnType<typeof createPreviewMotion>, value: number) => {
      for (let i = 0; i < 400 && motion.dockHidden() !== value; i++) await wait(5);
      expect(motion.dockHidden()).toBe(value);
    };
    const s = { ...DEFAULTS, dock_autohide: true };
    const motion = createPreviewMotion(() => s);
    motion.moveDock(true, false);
    const hover = dockHover(previewProps({ s, motion }));
    hover.onMouseEnter();
    expect(motion.dockHidden()).toBe(1);
    await settled(motion, 0);
    hover.onMouseLeave();
    expect(motion.dockHidden()).toBe(0);
    await settled(motion, 1);
    const shown = createPreviewMotion(() => DEFAULTS);
    dockHover(previewProps({ motion: shown })).onMouseLeave();
    await wait(250);
    expect(shown.dockHidden()).toBe(0);
  });

  test("the Dock page redraws its preview for the pointer only with auto-hide on", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.press("text:Dock");
    await app.waitFor("label:Dock preview");
    const redraws = async (selector: string) => {
      const before = app.workCounts().ops;
      await app.hover(selector);
      await wait(250);
      return app.workCounts().ops - before;
    };
    await app.hover("text:Size");
    expect(await redraws("text:Lettering")).toBe(0);
    await app.press("label:Automatically hide and show the Dock");
    await app.hover("text:Size");
    await wait(250);
    expect((await redraws("text:Lettering")) > 0).toBe(true);
    expect((await redraws("text:Size")) > 0).toBe(true);
  });

  test("the system text size does not scale the window", async () => {
    const app = await open("./App.tsx", { ...DESKTOP, fontScale: 1.1818 });
    await app.waitFor("text:Translucent panels");
    expect(app.layout("text:Translucent panels")!.height).toBe(18);
  });

  test("clock formats follow the Qt.formatDateTime tokens", () => {
    const now = new Date("2026-12-22T14:05:08");
    const cases = {
      "h:m:s": "14:5:8",
      "h:mm AP": "2:05 PM",
      "hh:mm ap": "02:05 pm",
      "H:mm a": "14:05 pm",
      "h A": "2 PM",
      "HH:mm:ss": "14:05:08",
      "ddd d MMM  HH:mm": "Tue 22 Dec  14:05",
      "h 'at' m": "14 at 5",
      "h 'o''clock'": "14 o'clock",
      "h''m": "14'5",
    };
    for (const [format, expected] of Object.entries(cases)) expect(formatClock(now, format)).toBe(expected);
    expect(formatClock(new Date("2026-12-22T00:05:08"), "h:mm AP")).toBe("12:05 AM");
    const afternoon = new Date("2026-12-22T14:05:08.123");
    for (const format of ["h:mm Ap", "h:mm aP", "h:mm AP"]) expect(formatClock(afternoon, format)).toBe("2:05 PM");
    expect(formatClock(afternoon, "h:mm ap")).toBe("2:05 pm");
    expect(formatClock(afternoon, "HH:mm:ss.zzz")).toBe("14:05:08.123");
    expect(formatClock(afternoon, "HH:mm:ss.z")).toBe("14:05:08.123");
    const fractions: [number, string, string][] = [[0, "000", "0"], [7, "007", "007"], [45, "045", "045"], [200, "200", "2"], [450, "450", "45"]];
    for (const [ms, padded, short] of fractions) {
      expect(formatClock(new Date(2026, 11, 22, 14, 5, 8, ms), "zz")).toBe(short);
      expect(formatClock(new Date(2026, 11, 22, 14, 5, 8, ms), "zzz")).toBe(padded);
      expect(formatClock(new Date(2026, 11, 22, 14, 5, 8, ms), "z")).toBe(short);
    }
  });

  test("window shadows keep getting darker past 50%", () => {
    const cover = (strength: number, blurred: number) => {
      const { cx, shadows } = recorder();
      softShadow(cx, "M0 0 H10 V10 Z", 10, strength, 0);
      return 1 - shadows.reduce((left, alpha) => left * (1 - alpha * blurred), 1);
    };
    expect(cover(0.4, 0.5).toFixed(3)).toBe("0.200");
    expect(cover(1, 0.5).toFixed(3)).toBe("0.500");
    expect(cover(1.5, 0.5).toFixed(3)).toBe("0.625");
    expect(cover(2, 0.5).toFixed(3)).toBe("0.750");
    const drawn = (opacity: number) => {
      const { cx, shadows } = recorder();
      drawWindow(cx, { ...WINDOW, s: { ...DEFAULTS, shadow_active_opacity: opacity } });
      return shadows.join();
    };
    expect(drawn(50) === drawn(100)).toBe(false);
  });

  test("traffic light icons show while the pointer is over their row", async () => {
    const icons = (hovered: boolean, settings = {}) => {
      const { cx, texts } = recorder();
      drawWindow(cx, { ...WINDOW, s: { ...DEFAULTS, ...settings }, hovered });
      return texts.filter((text) => "×−□◫".includes(text)).join("");
    };
    expect(icons(false)).toBe("");
    expect(icons(true)).toBe("×−□");
    expect(icons(true, { title_bar_tile_button: true })).toBe("×−□◫");
    expect(icons(false, { traffic_light_icons_on_hover: false })).toBe("×−□");
    const left = lightsRow(DEFAULTS, 300);
    const right = lightsRow({ ...DEFAULTS, traffic_lights_position: "right" }, 300);
    expect(right.x).toBe(300 - left.w - left.x);
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Title Bars");
    await app.waitFor("label:Title bar preview");
    const redraws = async (selector: string) => {
      const before = app.workCounts().ops;
      await app.hover(selector);
      return app.workCounts().ops - before;
    };
    await app.hover("text:Doctor");
    expect((await redraws("id:lights-bar-focused")) > 0).toBe(true);
    expect((await redraws("id:lights-bar-unfocused")) > 0).toBe(true);
  });

  test("Appearance draws without any host theme", () => {
    const { cx, colors } = recorder();
    drawTheme(cx, previewProps({ themes: [], t: { ...FIXTURE_THEMES[0], ansi: [] } }), 680, 236, []);
    expect(colors.includes(FIXTURE_THEMES[0].ansi[0])).toBe(false);
    expect(colors.includes(unavailableTheme("", false).ansi[0])).toBe(true);
  });

  test("Authorization shows the current account", () => {
    expect(accountName(" alex ", "/home/seba")).toBe("alex");
    expect(accountName(undefined, "/home/alex")).toBe("alex");
    expect(manifest.capabilities.process.env.includes("USER")).toBe(true);
    expect(accountName("", "/")).toBe("user");
    expect(FIXTURE_SNAPSHOT.user).toBe("seba");
    const { cx, texts } = recorder();
    drawAuthorization(cx, previewProps({ user: "alex" }), 680);
    expect(texts.includes("alex")).toBe(true);
    expect(texts.includes("A")).toBe(true);
    expect(texts.includes("seba")).toBe(false);
  });

  test("blocked previews dim to 0.4 when the menu bar is off", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Menu Bar");
    await app.waitFor("label:Menu bar preview");
    const opacity = (selector: string) => app.viewStyle(selector)?.opacity.toFixed(2);
    expect(opacity("label:Menu bar preview")).toBe("1.00");
    await app.press("role:switch[Use the Aresta menu bar]");
    await app.waitFor("text:Omarchy's bar");
    expect(opacity("label:Menu bar preview")).toBe("1.00");
    await app.press("text:Control Center");
    await app.waitFor("label:Control Center preview");
    expect(opacity("label:Control Center preview")).toBe("0.40");
  });

  test("the canvas fallbacks keep the slanted wipe and the two katana halves", () => {
    const round = (value: number) => Math.round(value * 100) / 100;
    const [left, right] = wipePieces(400, 200, 0.5);
    expect(round(left[1][0] - left[2][0])).toBe(36);
    expect(round(right[1][0] - right[2][0])).toBe(36);
    expect(round(right[1][0] - left[1][0])).toBe(222);
    const [upper, lower] = katanaPieces(400, 200, 0.6);
    const angle = (piece: { clip: [number, number][] }) => (Math.atan2(piece.clip[1][1] - piece.clip[0][1], piece.clip[1][0] - piece.clip[0][0]) * 180) / Math.PI;
    expect(round(angle(upper))).toBe(-30);
    expect(round(angle(lower))).toBe(-30);
    expect(round(upper.dx + lower.dx)).toBe(0);
    expect(round(upper.dy + lower.dy)).toBe(0);
    expect(lower.dy > 0 && lower.dx > 0).toBe(true);
    expect(upper.shadow !== null && lower.seam !== null).toBe(true);
    for (const progress of [0, 1]) expect(katanaSlash(400, 200, progress).length).toBe(0);
  });

  test("the katana fallback jolts and draws the moving slash before the halves separate", () => {
    const opening = katanaPieces(400, 200, 0.12);
    const jolt = Math.max(...opening.map((piece) => Math.hypot(piece.dx, piece.dy)));
    expect(jolt > 1 && jolt < 1.3).toBe(true);
    for (const piece of opening) expect(Math.abs(piece.dx * Math.sin(-Math.PI / 6) - piece.dy * Math.cos(-Math.PI / 6)) < 0.001).toBe(true);
    expect(opening.some((piece) => piece.seam) && opening.every((piece) => !piece.shadow)).toBe(true);
    const spread = (progress: number) => Math.max(...katanaPieces(400, 200, progress).map((piece) => Math.abs(piece.dx * 0.5 + piece.dy * Math.cos(Math.PI / 6))));
    expect(spread(0.25) < 0.001).toBe(true);
    expect(spread(0.5) > 10).toBe(true);
    const slash = katanaSlash(400, 200, 0.12);
    expect(slash.map((shape) => shape.color).join(",")).toBe("#2a2d31,#f4f1ea,#c4473a");
    const reach = (progress: number, pick: (...values: number[]) => number) => pick(...katanaSlash(400, 200, progress)[1].points.map(([x]) => x));
    expect(reach(0.12, Math.max) > reach(0.05, Math.max)).toBe(true);
    expect(reach(0.2, Math.min) > reach(0.12, Math.min)).toBe(true);
    const { cx, colors } = recorder("fill");
    const motion = { ...createPreviewMotion(() => DEFAULTS), cover: () => 0.88, playing: () => true, playingStyle: () => "katana" };
    drawFallback(cx, previewProps({ motion }), 400, 200, []);
    for (const color of ["#2a2d31", "#f4f1ea", "#c4473a"]) expect(colors.includes(color)).toBe(true);
  });

  test("the outgoing scene rests invisible on the current theme between transitions", async () => {
    const motion = createPreviewMotion(() => ({ ...DEFAULTS, transitions_enabled: true, transitions_style: "katana" }));
    const rests = () => !motion.playing() && motion.cover() === 0 && motion.fromDark() === motion.dark();
    expect(rests()).toBe(true);
    motion.playTransition();
    expect(motion.playing() && motion.cover() === 1 && motion.fromDark() !== motion.dark()).toBe(true);
    motion.stopTransition();
    expect(motion.dark() && rests()).toBe(true);
  });

  test("the default app picker is one line and stays searchable", async () => {
    expect(appName("")).toBe("Omarchy default");
    expect(appName("/usr/share/applications/foot.desktop")).toBe("foot");
    expect(searchHits("desktop shortcuts", () => true).some((hit) => hit.label === "Default app")).toBe(true);
    for (const label of ["Add Photo", "Add Folder"]) expect(searchHits(label, () => true).some((hit) => hit.label === label)).toBe(true);
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Quake Console");
    await app.waitFor("role:button[Default app: Omarchy default]");
    expect(app.enabled("role:button[Choose app file or desktop shortcut]")).toBe(true);
    expect(findNode(app.accessibility(), (n) => String(n.name ?? "").startsWith("Opens when the Aresta Quake"))).toBe(null);
  });

  test("the app picker filters like AppPicker.qml", () => {
    const names = (value: string, query: string) => pickerItems(FIXTURE_APPS, value, query).map((item) => item.name);
    expect(names("", "").join(",")).toBe("Omarchy default,Alacritty,Foot,Ghostty,Neovim,Obsidian,Zed");
    expect(names("", "  GHOST ").join(",")).toBe("Ghostty");
    expect(names("", "agent").join(",")).toBe("Omarchy default");
    expect(names("", "nothing here").length).toBe(0);
    expect(names("", "/usr/bin/foot").join(",")).toBe('Use "/usr/bin/foot"');
    expect(names("", "~/bin/my-term").join(",")).toBe('Use "~/bin/my-term"');
    expect(names("", "my.desktop").join(",")).toBe('Use "my.desktop"');
    expect(names("", '/usr/bin/"foot"').length).toBe(0);
    expect(names("", "/usr/share/applications/foot.desktop").join(",")).toBe("Foot");
    expect(names("~/bin/my-term", "").slice(0, 2).join(",")).toBe("Omarchy default,my-term");
    expect(names("~/bin/my-term", "~/bin/my-term").join(",")).toBe("my-term");
    expect(pickerItems(FIXTURE_APPS, "foot.desktop", "").find((item) => item.selected)?.name).toBe("Foot");
  });

  test("desktop entries honor visibility, availability and launch rules", async () => {
    const entry = (extra = "") => `[Desktop Entry]\nType=Application\nName=Foot\nExec=foot\n${extra}\n[Desktop Action new]\nName=New`;
    expect(parseDesktopEntry(entry()).name).toBe("Foot");
    expect(parseDesktopEntry(entry("TryExec=my\\sfoot")).tryExec).toBe("my foot");
    const visible = (extra: string, desktop?: string) => visibleInDesktop(parseDesktopEntry(entry(extra)), currentDesktops(desktop));
    expect(currentDesktops(undefined).join()).toBe("Hyprland");
    expect(currentDesktops(" : ").join()).toBe("Hyprland");
    expect(currentDesktops("sway: GNOME :").join()).toBe("sway,GNOME");
    expect(visible("OnlyShowIn=GNOME;")).toBe(false);
    expect(visible("OnlyShowIn=GNOME;hyprland;")).toBe(true);
    expect(visible("OnlyShowIn=GNOME;", "ubuntu:gnome")).toBe(true);
    expect(visible("NotShowIn=Hyprland;")).toBe(false);
    expect(visible("NotShowIn=Hyprland;", "GNOME")).toBe(true);
    const fs = fakeFiles({
      "/home/alex/.local/share/applications/foot.desktop": entry().replace("Name=Foot", "Name=Mine"),
      "/home/alex/.local/share/applications/kde/okular.desktop": entry().replace("Name=Foot", "Name=Okular"),
      "/usr/share/applications/foot.desktop": entry(),
      "/usr/share/applications/zed.desktop": entry("TryExec=zed").replace("Name=Foot", "Name=Zed"),
      "/usr/share/applications/readme.txt": entry(),
      "/usr/share/applications/hidden.desktop": entry("Hidden=true"),
      "/usr/share/applications/nodisplay.desktop": entry("NoDisplay=true"),
      "/usr/share/applications/gnome.desktop": entry("OnlyShowIn=GNOME;").replace("Name=Foot", "Name=Gnome"),
      "/usr/share/applications/link.desktop": "[Desktop Entry]\nType=Link\nName=Docs",
      "/usr/share/applications/gone.desktop": entry("TryExec=gone"),
      "/usr/share/applications/plain.desktop": entry("TryExec=/usr/bin/plain"),
      "/usr/share/applications/outside.desktop": entry("TryExec=/opt/x/app").replace("Name=Foot", "Name=Outside"),
      "/usr/bin/zed": 0o755,
      "/usr/bin/plain": 0o644,
    });
    const host = { fs, home: "/home/alex", dirs: applicationDirs("/home/alex", undefined, undefined), path: "/opt/bin:/usr/bin", desktops: ["Hyprland"] };
    expect((await readDesktopApps(host)).map((app) => `${app.id} ${app.name} ${app.shortPath}`).join(",")).toBe(
      "foot.desktop Mine ~/.local/share/applications/foot.desktop,kde-okular.desktop Okular ~/.local/share/applications/kde/okular.desktop,outside.desktop Outside /usr/share/applications/outside.desktop,zed.desktop Zed /usr/share/applications/zed.desktop",
    );
    expect((await readDesktopApps({ ...host, desktops: ["GNOME"] })).some((app) => app.name === "Gnome")).toBe(true);
  });

  test("application folders keep their search order", () => {
    const flatpak = ["/home/alex/.local/share/flatpak/exports/share/applications", "/var/lib/flatpak/exports/share/applications"];
    const dirs = (dataHome?: string, dataDirs?: string) => applicationDirs("/home/alex", dataHome, dataDirs).join();
    const defaults = ["/home/alex/.local/share/applications", "/usr/local/share/applications", "/usr/share/applications", ...flatpak].join();
    expect(dirs()).toBe(defaults);
    expect(dirs("relative", "")).toBe(defaults);
    expect(dirs("/data", "/opt/share:relative::/usr/share/")).toBe(["/data/applications", "/opt/share/applications", "/usr/share/applications", ...flatpak].join());
    expect(dirs("/usr/share", "/usr/share:/var/lib/flatpak/exports/share:/usr/share")).toBe(["/usr/share/applications", flatpak[1], flatpak[0]].join());
    for (const root of ["${homeDir}", flatpak[1]]) expect(manifest.capabilities.fs.read.includes(root)).toBe(true);
  });

  test("Flatpak exports are read through their links", async () => {
    const root = "/var/lib/flatpak";
    const text = "[Desktop Entry]\nType=Application\nName=Zen\nExec=flatpak run zen";
    const target = `${root}/app/zen/current/active/export/share/applications/zen.desktop`;
    const fs = fakeFiles({ [target]: text, [`${root}/exports/share/applications/zen.desktop`]: { link: "../../../app/zen/current/active/export/share/applications/zen.desktop" }, [`${root}/exports/share/applications/away.desktop`]: { link: "/opt/away.desktop" } });
    const host = { fs, home: "/home/alex", dirs: applicationDirs("/home/alex", undefined, undefined), path: "/usr/bin", desktops: ["Hyprland"] };
    expect((await readDesktopApps(host)).map((app) => app.name).join()).toBe("Zen");
    expect((await describeApp("zen.desktop", host)).detail).toBe(`${root}/exports/share/applications/zen.desktop`);
    const away = await describeApp("away.desktop", host);
    expect(away.missing).toBe(false);
    expect(away.detail.startsWith("Outside the folders")).toBe(true);
  });

  test("only a readable desktop entry hides the same app in a later folder", async () => {
    const flatpak = "/var/lib/flatpak/exports/share";
    const entry = (extra = "") => `[Desktop Entry]\nType=Application\nName=Zen\nExec=zen\n${extra}`;
    const listed = async (first: string | number | { link: string }) => {
      const fs = fakeFiles({ [`${flatpak}/applications/zen.desktop`]: first, "/usr/share/applications/zen.desktop": entry() });
      const host = { fs, home: "/home/alex", dirs: applicationDirs("/home/alex", undefined, `${flatpak}:/usr/share`), path: "/usr/bin", desktops: ["Hyprland"] };
      return (await readDesktopApps(host)).map((app) => app.path).join();
    };
    expect(await listed(entry())).toBe(`${flatpak}/applications/zen.desktop`);
    for (const broken of [{ link: "../../../app/zen/gone.desktop" }, { link: "/opt/zen.desktop" }, 0o000]) expect(await listed(broken)).toBe("/usr/share/applications/zen.desktop");
    for (const override of [entry("Hidden=true"), entry("NoDisplay=true"), entry("OnlyShowIn=GNOME;"), ""]) expect(await listed(override)).toBe("");
  });

  test("TryExec needs an executable file, and unreadable folders do not hide an app", async () => {
    const fs = fakeFiles({ "/usr/bin/foot": 0o755, "/usr/bin/plain": 0o644, "/usr/bin/away": { link: "/opt/away" }, "/usr/bin/broken": { link: "gone" } });
    const found = (program: string, path: string | undefined = "/opt/bin:/usr/bin") => executableExists(program, path, fs);
    for (const program of ["", "foot", "/usr/bin/foot", "/opt/bin/foot", "away"]) expect(await found(program)).toBe(true);
    for (const program of ["gone", "plain", "broken", "/usr/bin/gone", "/usr/bin/plain", "bin/foot"]) expect(await found(program)).toBe(false);
    expect(await found("gone", "/opt/bin")).toBe(true);
    expect(await found("foot", "")).toBe(false);
    expect(await executableExists("foot", undefined, fs)).toBe(false);
  });

  test("saved apps show the selected launcher or executable", async () => {
    const dir = "/usr/share/applications";
    const entry = (extra = "") => `[Desktop Entry]\nType=Application\nName=Foot\nExec=foot\n${extra}`;
    const fs = fakeFiles({
      [`${dir}/foot.desktop`]: entry("TryExec=foot"),
      [`${dir}/kde/okular.desktop`]: entry(),
      [`${dir}/hidden.desktop`]: entry("Hidden=true"),
      [`${dir}/link.desktop`]: "[Desktop Entry]\nType=Link\nName=Docs",
      [`${dir}/noexec.desktop`]: "[Desktop Entry]\nType=Application\nName=Empty",
      [`${dir}/unnamed.desktop`]: "[Desktop Entry]\nType=Application\nExec=foot",
      [`${dir}/gone.desktop`]: entry("TryExec=gone"),
      "/home/alex/.local/share/applications/mine.desktop": entry(),
      "/home/alex/.local/bin/term": 0o755,
      "/usr/bin/foot": 0o755,
      "/usr/bin/notes": 0o644,
    });
    const host = { fs, home: "/home/alex", dirs: applicationDirs("/home/alex", undefined, undefined), path: "/usr/bin", desktops: ["Hyprland"] };
    const cases: [string, string, string, boolean][] = [
      [`${dir}/foot.desktop`, "Foot", `${dir}/foot.desktop`, false],
      ["foot.desktop", "Foot", `${dir}/foot.desktop`, false],
      ["kde-okular.desktop", "Foot", `${dir}/kde/okular.desktop`, false],
      ["~/.local/share/applications/mine.desktop", "Foot", "~/.local/share/applications/mine.desktop", false],
      [`${dir}/unnamed.desktop`, "unnamed", `${dir}/unnamed.desktop`, false],
      ["hidden.desktop", "Foot", `Hidden desktop shortcut · ${dir}/hidden.desktop`, true],
      ["link.desktop", "Docs", `Not an Application shortcut · ${dir}/link.desktop`, true],
      ["noexec.desktop", "Empty", `Desktop shortcut has no Exec command · ${dir}/noexec.desktop`, true],
      ["gone.desktop", "Foot", `App binary not found (gone) · ${dir}/gone.desktop`, true],
      ["nowhere.desktop", "nowhere", "Not found · nowhere.desktop", true],
      [`${dir}/nowhere.desktop`, "nowhere", `Not found · ${dir}/nowhere.desktop`, true],
      [" ~/.local/bin/term ", "term", "~/.local/bin/term", false],
      ["/usr/bin/foot", "foot", "/usr/bin/foot", false],
      ["/usr/bin/notes", "notes", "Not executable · /usr/bin/notes", true],
      ["/usr/bin/gone", "gone", "Not found · /usr/bin/gone", true],
      ["/usr/bin", "bin", "Not found · /usr/bin", true],
      ["/opt/term", "term", "Outside the folders Aresta Settings can check · /opt/term", false],
      ['/usr/bin/"foot"', '/usr/bin/"foot"', "Invalid path · double quotes and newlines are not supported", true],
      ["/usr/bin/a\nb", "/usr/bin/a\nb", "Invalid path · double quotes and newlines are not supported", true],
      ["foot", "foot", "Choose an executable file path or a .desktop shortcut", true],
    ];
    for (const [spec, label, detail, missing] of cases) expect(JSON.stringify(await describeApp(spec, host))).toBe(JSON.stringify({ label, detail, isDefault: false, missing }));
    for (const spec of ["", "  "]) {
      const summary = await describeApp(spec, host);
      expect(summary.label).toBe("Omarchy default");
      expect(summary.isDefault && !summary.missing).toBe(true);
    }
    const item = pickerItems([], "/usr/bin/gone", "not found", await describeApp("/usr/bin/gone", host))[0];
    expect(`${item.kind} ${item.name} ${item.detail}`).toBe("current gone Not found · /usr/bin/gone");
    expect(savedApp("/usr/bin/foot").missing).toBe(false);
  });

  test("the Default app row warns about a saved app that cannot open", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Quake Console");
    const search = "label:Search desktop apps or enter a path";
    const pick = async (from: string, path: string, to: string) => {
      await app.press(`role:button[Default app: ${from}]`);
      await app.waitFor(search);
      await app.type(search, path);
      await app.press(`text:Use "${path}"`);
      await app.waitFor(`role:button[Default app: ${to}]`);
    };
    await pick("Omarchy default", "/usr/bin/gone", "gone");
    await app.waitFor("text:Not found · /usr/bin/gone");
    await app.press("role:button[Default app: gone]");
    await app.waitFor(search);
    await app.waitUntil(() => app.texts().filter((text) => text === "Not found · /usr/bin/gone").length === 2);
    await app.type(search, "~/notes.txt");
    await app.press('text:Use "~/notes.txt"');
    await app.waitFor("text:Not executable · ~/notes.txt");
    expect(app.shows("text:Not found · /usr/bin/gone")).toBe(false);
    await pick("notes.txt", "~/bin/my-term", "my-term");
    await app.waitFor("text:~/bin/my-term");
    expect(app.shows("text:Not executable · ~/notes.txt")).toBe(false);
  });

  test("the app picker selects another app and a custom path from fresh settings", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Quake Console");
    await app.press("role:button[Default app: Omarchy default]");
    const search = "label:Search desktop apps or enter a path";
    await app.waitFor(search);
    expect(app.shows("text:Alacritty")).toBe(true);
    await app.type(search, "ghost");
    await app.waitUntil(() => !app.shows("text:Alacritty"));
    await app.press("text:Ghostty");
    await app.waitFor("role:button[Default app: Ghostty]");
    await app.press("role:button[Default app: Ghostty]");
    await app.waitFor(search);
    await app.type(search, "~/bin/my-term");
    await app.waitFor('text:Use "~/bin/my-term"');
    await app.press('text:Use "~/bin/my-term"');
    await app.waitFor("role:button[Default app: my-term]");
  });

  test("the wallpaper gallery fits one row and offers Show All only when tiles overflow", async () => {
    expect([684, 713, 100].map(galleryColumns).join(",")).toBe("4,5,1");
    const narrow = await open("App.tsx", { ...DESKTOP, width: 1000 });
    await narrow.waitFor("text:Translucent panels");
    await narrow.press("text:Wallpaper");
    await narrow.waitFor("text:Show All (5)");
    expect(narrow.shows("text:4 Tiles")).toBe(true);
    expect(narrow.shows("role:button[Wallpaper 5 Chamfer]")).toBe(false);
    await narrow.press("text:Show All (5)");
    await narrow.waitFor("role:button[Wallpaper 5 Chamfer]");
    await narrow.press("text:Show Less");
    await narrow.waitFor("text:Show All (5)");
    const wide = await open("App.tsx", DESKTOP);
    await wide.waitFor("text:Translucent panels");
    await wide.press("text:Wallpaper");
    await wide.waitFor("role:button[Wallpaper 5 Chamfer]");
    expect(wide.shows("text:Show All (5)")).toBe(false);
    expect(wide.shows("text:Show Less")).toBe(false);
  });
});

const WINDOW = { s: DEFAULTS, t: FIXTURE_THEMES[0], x: 0, y: 0, w: 300, h: 124, focused: true, title: "Terminal" };

function recorder(record: "fillText" | "fill" = "fillText") {
  const texts: string[] = [];
  const shadows: number[] = [];
  const colors: string[] = [];
  const state: Record<string, unknown> = {};
  const cx = new Proxy(state, {
    get: (target, key: string) => {
      if (key === "measureText") return (text: string) => ({ width: text.length * 7 });
      if (key === "createLinearGradient") return () => ({ addColorStop: () => undefined });
      if (key === "fillText")
        return (text: string) => {
          texts.push(text);
          if (record === "fillText") colors.push(String(target.fillStyle));
        };
      if (key === "fill")
        return () => {
          if (record === "fill") colors.push(String(target.fillStyle));
          if (target.shadowColor) shadows.push(Number(/([\d.]+)\)$/.exec(String(target.shadowColor))?.[1]));
        };
      if (key === "restore") return () => delete target.shadowColor;
      return key in target ? target[key] : () => undefined;
    },
  });
  return { cx: cx as never, texts, shadows, colors };
}

function previewProps(over: Record<string, unknown>) {
  return { s: DEFAULTS, t: FIXTURE_THEMES[0], themes: FIXTURE_THEMES, disabled: false, set: () => undefined, motion: createPreviewMotion(() => DEFAULTS), now: () => new Date(FIXTURE_NOW), user: "seba", width: () => 680, onWidth: () => undefined, ...over } as never;
}

const QUAKE_VECTORS: {
  panels: [[number, number, string, number, number, number], number[]][];
  motions: [string, number, number[]][];
  outlines: [[number, number, number, boolean], string][];
} = {
  panels: [
    [[1920,1051,"center",60,60,50],[60,60,50,34,26,384,384,421]],
    [[1920,1051,"left",0,20,50],[54.739583333333336,26,29.369791666666668,34,26,38,831,778]],
    [[2560,1411,"right",40,99,50],[40,94,78,34,26,1485,51,85]],
    [[1280,691,"free",50,60,5],[50,60,27,34,26,26,614,277]],
    [[390,815,"free",10,60,90],[66,60,65,66,26,125,8,326]]
  ],
  motions: [
    ["dynamic",0,[145,0,164,0,0,1,0,0,0,0]],
    ["dynamic",0.1,[141.316492499,0,171.367015001,6.394675926,0,1,0,0.376157407,0,0]],
    ["dynamic",0.35,[113.22702332,0,227.545953361,24.15455059,0,1,0.056782148,1,0,0]],
    ["dynamic",0.7,[90.5,0,273,99.600816446,0,1,0.655562035,1,0.580118124,0]],
    ["dynamic",1,[90.5,0,273,143,0,1,1,1,1,1]],
    ["slide",0,[90.5,0,273,0,-143,1,1,0,1,1]],
    ["slide",0.1,[90.5,0,273,38.753,-104.247,1,1,1,1,1]],
    ["slide",0.35,[90.5,0,273,103.728625,-39.271375,1,1,1,1,1]],
    ["slide",0.7,[90.5,0,273,139.139,-3.861,1,1,1,1,1]],
    ["slide",1,[90.5,0,273,143,0,1,1,1,1,1]],
    ["fade",0,[90.5,0,273,143,0,0,1,0,1,1]],
    ["fade",0.1,[90.5,0,273,143,0,0.19,1,1,1,1]],
    ["fade",0.35,[90.5,0,273,143,0,0.5775,1,1,1,1]],
    ["fade",0.7,[90.5,0,273,143,0,0.91,1,1,1,1]],
    ["fade",1,[90.5,0,273,143,0,1,1,1,1,1]],
    ["curtain",0,[90.5,0,273,0,0,1,1,0,1,1]],
    ["curtain",0.1,[90.5,0,273,38.753,0,1,1,1,1,1]],
    ["curtain",0.35,[90.5,0,273,103.728625,0,1,1,1,1,1]],
    ["curtain",0.7,[90.5,0,273,139.139,0,1,1,1,1,1]],
    ["curtain",1,[90.5,0,273,143,0,1,1,1,1,1]],
    ["none",0,[90.5,0,273,143,0,0,1,0,1,1]],
    ["none",0.1,[90.5,0,273,143,0,1,1,1,1,1]],
    ["none",0.35,[90.5,0,273,143,0,1,1,1,1,1]],
    ["none",0.7,[90.5,0,273,143,0,1,1,1,1,1]],
    ["none",1,[90.5,0,273,143,0,1,1,1,1,1]]
  ],
  outlines: [
    [[273,143,5.5,false],"M-4.51 0 Q0 0 0 4.51 V137.5 q0 5.5 5.5 5.5 h262 q5.5 0 5.5 -5.5 V4.51 Q273 0 277.51 0 Z"],
    [[164,4,5.5,false],"M-1.8 0 Q0 0 0 1.8 V1.7999999999999998 q0 2.2 2.2 2.2 h159.6 q2.2 0 2.2 -2.2 V1.8 Q164 0 165.8 0 Z"],
    [[273,143,24,true],"M-19.68 0 Q0 0 0 19.68 V0 Z M273 0 V19.68 Q273 0 292.68 0 Z"]
  ],
};

const HOME = "/home/seba";
const SETTINGS_FILE = `${HOME}/.config/aresta/settings.toml`;
const SHELL_FILE = `${HOME}/.config/omarchy/shell.json`;
const THEME_NAME = `${HOME}/.local/state/omarchy/current/theme.name`;
const PLUGINS = `${HOME}/.config/omarchy/plugins`;

function backendOn(tree: Record<string, string> = {}, prepare: (a: MemoryActions) => void = () => undefined) {
  const a = memoryActions(HOME, { [THEME_NAME]: "aresta-light\n", [`${HOME}/.config/omarchy/themes/aresta-light/colors.toml`]: "", [`${HOME}/.config/omarchy/themes/aresta-dark/colors.toml`]: "", ...tree });
  a.replies["omarchy-theme-set"] = () => {
    const slug = a.log.filter((line) => line.startsWith("omarchy-theme-set")).pop()!.split(" ")[1];
    a.files.set(THEME_NAME, `${slug}\n`);
    return {};
  };
  a.replies["omarchy-toggle-bar off"] = () => {
    a.files.delete(`${HOME}/.local/state/omarchy/toggles/bar-off`);
    return {};
  };
  a.replies["aresta-shell-defaults"] = () => {
    const line = a.log[a.log.length - 1];
    if (line.startsWith("aresta-shell-defaults theme ")) a.files.set(THEME_NAME, line.split(" ")[2]);
    return {};
  };
  prepare(a);
  const said: Message[] = [];
  const reverts: Settings[] = [];
  const b = createBackend(a, { say: (message) => said.push(message), rescan: () => undefined, revert: (values) => reverts.push(values) });
  return { a, b, said, reverts, commands: () => a.log.filter((line) => !/^(write|rename|remove|omarchy-plugin-list|systemctl --user is-active) /.test(line)), saved: () => String(a.files.get(SETTINGS_FILE)) };
}

describe("aresta-settings host backend", () => {
  test("settings survive a TOML round trip and bad lines are reported", () => {
    const settings = { ...DEFAULTS, panels_opacity: 47.5, clock_format: "HH:mm x \\\\", wallpaper_folders: ["/home/seba/Pictures/a b", "/quote"], quake_enabled: true };
    const text = serialize(settings);
    const read = { ...DEFAULTS, ...readSettings(text) };
    for (const key of SAVED_KEYS) expect(read[key]).toEqual(settings[key]);
    expect(serialize(read)).toBe(text);
    expect(readSettings(serialize({ ...DEFAULTS, quake_app: 'a"b' })).quake_app).toBe("ab");
    expect(text.includes("appearance_mode")).toBe(false);
    expect(validateText(text)).toEqual([]);
    expect(validateText("quake_height = 60\npanels_opacity = maybe\n").map((e) => e.line)).toEqual([2]);
  });

  test("saves are atomic, keep other keys and join a slider drag", async () => {
    const { a, b, saved, commands } = backendOn({ [SETTINGS_FILE]: 'quake_enabled = true\nclock_format = "HH:mm"\n' });
    await writeAtomic(a, `${HOME}/x/y.toml`, "z");
    expect(a.log).toEqual([`write ${HOME}/x/y.toml.tmp`, `rename ${HOME}/x/y.toml.tmp ${HOME}/x/y.toml`]);
    a.log.length = 0;
    for (let v = 90; v >= 40; v--) void b.change({ ...DEFAULTS, panels_opacity: v }, "panels_opacity");
    await b.idle();
    expect(a.log.filter((line) => line.startsWith("rename")).length <= 2).toBe(true);
    expect(a.log[0]).toBe(`write ${SETTINGS_FILE}.tmp`);
    const text = readSettings(saved());
    expect([text.panels_opacity, text.quake_enabled, text.clock_format]).toEqual([40, true, "HH:mm"]);
    expect(commands()).toEqual([]);
    await b.change({ ...DEFAULTS, quake_height: 44 }, "quake_height");
    await b.idle();
    expect(commands()).toEqual([]);
    await b.change({ ...DEFAULTS, quake_expand: !DEFAULTS.quake_expand }, "quake_expand");
    await b.idle();
    expect(commands().length).toBe(1);
    expect(commands()[0].startsWith("hyprctl eval")).toBe(true);
  });

  test("recording a shortcut holds the Hyprland submap and lets go in order", async () => {
    const { a, b, commands } = backendOn();
    a.replies["hyprctl"] = () => new Promise((done) => setTimeout(() => done({}), a.log.length === 1 ? 20 : 0));
    void b.record(true);
    await b.record(false);
    expect(commands()).toEqual(['hyprctl dispatch hl.dsp.submap("aresta-record")', 'hyprctl dispatch hl.dsp.submap("reset")']);
  });

  test("a failed save says why and leaves the old file", async () => {
    const { a, b, said, saved } = backendOn({ [SETTINGS_FILE]: "dock_size = 50\n" });
    a.fs.rename = async () => {
      throw new Error("disk full");
    };
    await b.change({ ...DEFAULTS, dock_size: 60 }, "dock_size");
    expect(said).toEqual([{ text: "Could not save ~/.config/aresta/settings.toml: disk full", details: undefined, failed: true }]);
    expect(saved()).toBe("dock_size = 50\n");
  });

  test("the active appearance is a no-op and three fast clicks end on the last one", async () => {
    const light = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light" };
    expect(chooseMode(light, "light")).toBe(null);
    expect(chooseMode({ ...light, appearance_auto: true }, "auto")).toBe(null);
    const { a, b, commands } = backendOn();
    await b.applyMode(light, light);
    expect(commands()).toEqual([]);
    const dark = chooseMode(light, "dark")!;
    const again = chooseMode(dark, "light")!;
    const last = chooseMode(again, "dark")!;
    await Promise.all([b.applyMode(dark, light), b.applyMode(again, dark), b.applyMode(last, again)]);
    expect(commands()).toEqual(["omarchy-theme-set aresta-dark"]);
    expect(a.files.get(THEME_NAME)).toBe("aresta-dark\n");
  });

  test("a click while a theme is applying waits for it and then wins", async () => {
    const light = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light" };
    const dark = { ...light, appearance_mode: "dark" };
    let running = 0;
    const { a, b, commands } = backendOn({}, (host) => {
      const reply = host.replies["omarchy-theme-set"] as () => object;
      host.replies["omarchy-theme-set"] = async () => {
        expect(++running).toBe(1);
        await new Promise((resolve) => setTimeout(resolve, 20));
        running--;
        return reply();
      };
    });
    const first = b.applyMode(dark, light);
    while (!commands().length) await new Promise((resolve) => setTimeout(resolve, 1));
    await Promise.all([first, b.applyMode(light, dark), b.applyMode(dark, light), b.applyMode(light, dark)]);
    expect(commands()).toEqual(["omarchy-theme-set aresta-dark", "omarchy-theme-set aresta-light"]);
    expect(a.files.get(THEME_NAME)).toBe("aresta-light\n");
  });

  test("Auto is a saved flag and a theme choice switches only the active mode", async () => {
    const light = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light" };
    const auto = chooseMode(light, "auto")!;
    const { a, b, commands, saved } = backendOn({ [`${HOME}/.config/omarchy/themes/nord/colors.toml`]: "" });
    await b.applyMode(auto, light);
    expect(commands()).toEqual(["aresta-settings --auto --force"]);
    expect(readSettings(saved()).appearance_auto).toBe(true);
    a.log.length = 0;
    await b.applyMode(chooseMode(auto, "light")!, auto);
    expect(commands()).toEqual([]);
    expect(readSettings(saved()).appearance_auto).toBe(false);
    a.log.length = 0;
    await b.change({ ...light, dark_theme: "nord" }, "dark_theme");
    expect(commands()).toEqual([]);
    expect(readSettings(saved()).dark_theme).toBe("nord");
    await b.change({ ...light, light_theme: "nord" }, "light_theme");
    expect(commands()).toEqual(["omarchy-theme-set nord"]);
  });

  test("plugin switches run the Omarchy commands", async () => {
    const { a, b, commands, said } = backendOn({ [`${PLUGINS}/dev.momoi-labs.aresta.polkit/manifest.json`]: "{}" });
    const flip = async (key: string, on: boolean) => {
      a.log.length = 0;
      await b.change({ ...DEFAULTS, [key]: on }, key);
      return commands().filter((line) => line.startsWith("omarchy-"));
    };
    expect(await flip("plugin_bar", false)).toEqual(["omarchy-plugin-enable omarchy.bar"]);
    expect(await flip("plugin_bar", true)).toEqual(["omarchy-plugin-enable dev.momoi-labs.aresta"]);
    expect(await flip("plugin_dock", false)).toEqual(["omarchy-plugin-disable dev.momoi-labs.aresta.dock"]);
    expect(await flip("plugin_search", true)).toEqual(["omarchy-plugin-enable dev.momoi-labs.aresta.menu"]);
    expect(await flip("control_center_enabled", true)).toEqual(["omarchy-plugin-enable dev.momoi-labs.aresta.control-center"]);
    expect(await flip("switcher_enabled", false)).toEqual(["omarchy-plugin-disable dev.momoi-labs.aresta.switcher"]);
    expect(await flip("transitions_enabled", true)).toEqual(["omarchy-plugin-enable dev.momoi-labs.aresta.animations"]);
    a.replies["omarchy-plugin-enable"] = { code: 1, stderr: "no such plugin\n" };
    await flip("plugin_dock", true);
    expect(said.map((m) => m.text)).toEqual(["omarchy-plugin-enable dev.momoi-labs.aresta.dock: no such plugin"]);
  });

  test("wallpapers come from the host, pair across themes and accept photos and folders", async () => {
    const theme = (slug: string) => `${HOME}/.config/omarchy/themes/${slug}/backgrounds`;
    const staged = `${HOME}/.local/state/omarchy/current/theme/backgrounds`;
    const { a, b, commands, saved } = backendOn(
      { [`${theme("aresta-light")}/1-aurora.webp`]: "a", [`${theme("aresta-light")}/2-tiles.webp`]: "b", [`${theme("aresta-dark")}/2-tiles.webp`]: "c", [`${staged}/1-aurora.webp`]: "a", [`${staged}/2-tiles.webp`]: "b", [`${HOME}/Pictures/walls/x.png`]: "x", [`${HOME}/Pictures/walls/notes.txt`]: "" },
      (host) => {
        host.links.set(`${HOME}/.local/state/omarchy/current/background`, `${staged}/2-tiles.webp`);
        host.chosen.folder = `${HOME}/Pictures/walls`;
        host.chosen.image = { name: "me.jpg", data: new Uint8Array([1, 2]) };
      },
    );
    const first = await b.gallery("Aresta Light");
    expect(first.sources.map((source) => [source.title, source.items.map((item) => item.title)])).toEqual([["Aresta Light", ["1 Aurora", "2 Tiles"]], ["Yours for Aresta Light", []]]);
    expect(first.current).toBe(`${theme("aresta-light")}/2-tiles.webp`);
    await b.change({ ...DEFAULTS, wallpaper_current: `${theme("aresta-light")}/1-aurora.webp` }, "wallpaper_current");
    expect(commands()).toEqual([`omarchy-theme-bg-set ${staged}/1-aurora.webp`]);
    expect(await b.addPhoto()).toBe(`${HOME}/.config/omarchy/backgrounds/aresta-light/me.jpg`);
    expect(commands().length).toBe(1);
    expect(await b.addFolder()).toEqual([`${HOME}/Pictures/walls`]);
    expect(await b.addFolder()).toBe(null);
    expect(readSettings(saved()).wallpaper_folders).toEqual([`${HOME}/Pictures/walls`]);
    expect((await b.gallery("Aresta Light")).sources.map((source) => source.items.length)).toEqual([2, 1, 1]);
    const light = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light" };
    await b.applyMode({ ...light, appearance_mode: "dark" }, light);
    expect(a.files.get(`${HOME}/.local/state/omarchy/theme-backgrounds/aresta-dark`)).toBe(`${staged}/2-tiles.webp\n`);
  });

  test("Doctor finds an Omarchy toggle, shows the live value and turns it off", async () => {
    const file = `${HOME}/.local/state/omarchy/toggles/hypr/corners-sharp.lua`;
    const { a, b } = backendOn({ [file]: "-- sharp", [SETTINGS_FILE]: serialize(DEFAULTS) }, (host) => {
      host.replies["hyprctl"] = { code: 1 };
      host.replies["hyprctl getoption decoration:rounding -j"] = { stdout: '{"option":"decoration:rounding","int":0,"set":true}' };
    });
    const scan = await scanHost(a, DEFAULTS, false);
    expect(scan.items.find((item) => item.option === "decoration:rounding")?.source).toEqual({ toggle: "corners-sharp" });
    expect(rowDisabled(scan, "window_rounding")).toBe(true);
    expect(rowDisabled(scan, "panels_opacity")).toBe(false);
    expect(effectiveValue(scan, DEFAULTS, "corners_enabled")).toBe(false);
    expect(effectiveValue(scan, DEFAULTS, "window_rounding")).toBe(0);
    expect(effectiveValue(scan, DEFAULTS, "border_size")).toBe(undefined);
    expect(pageWarning(scan, "windows")).toBe("Some settings on this page are overridden by Omarchy: Sharp corners.");
    expect(scanChecks(scan).filter((check) => check.toggle).map((check) => check.label)).toEqual(['Omarchy "Sharp corners" is on']);
    expect(doctorReport(scan, "0.1.0", "14:00", HOME).includes("Fix: omarchy-hyprland-corners theme")).toBe(true);
    a.log.length = 0;
    a.replies["hyprctl"] = {};
    const backup = `${HOME}/.local/state/aresta/backups/toggles/20261222-140000/corners-sharp.lua`;
    const entries = await b.turnOff("corners-sharp");
    expect(entries).toEqual([{ toggle: "corners-sharp", backup, shown: backup.replace(HOME, "~") }]);
    expect(a.files.has(file)).toBe(false);
    expect(a.files.get(`${HOME}/.local/state/aresta/backups/toggles/20261222-140000/corners-sharp.lua`) !== undefined).toBe(true);
    expect(a.log.filter((line) => /^(omarchy|hyprctl)/.test(line))).toEqual(["omarchy-hyprland-corners theme", "hyprctl reload"]);
    a.log.length = 0;
    expect(await b.undoTurnOff(entries![0])).toBe(true);
    expect(await a.fs.text(file)).toBe("-- sharp");
    expect(a.log.filter((line) => /^(omarchy|hyprctl)/.test(line))).toEqual(["omarchy-hyprland-corners sharp", "hyprctl reload"]);
    expect((await scanHost(a, DEFAULTS, false)).issues.some((issue) => issue.toggle === "corners-sharp")).toBe(true);
  });

  test("Turn Off backs up both corner toggles and a failed command keeps them", async () => {
    const folder = `${HOME}/.local/state/omarchy/toggles/hypr`;
    const { a, b, said } = backendOn({ [`${folder}/corners-sharp.lua`]: "-- sharp", [`${folder}/corners-rounded.lua`]: "-- rounded" });
    a.replies["omarchy-hyprland-corners"] = { code: 1, stderr: "no luck" };
    expect(await b.turnOff("corners-rounded")).toBe(undefined);
    expect(said[said.length - 1]).toEqual({ text: "no luck", details: undefined, failed: true });
    expect(a.files.has(`${folder}/corners-sharp.lua`)).toBe(true);
    for (const code of [124, 126, 127]) {
      a.replies["omarchy-hyprland-corners"] = { code, stderr: "stopped" };
      expect(await b.turnOff("corners-rounded")).toBe(undefined);
      expect([a.files.has(`${folder}/corners-sharp.lua`), a.files.has(`${folder}/corners-rounded.lua`)]).toEqual([true, true]);
    }
    a.replies["omarchy-hyprland-corners"] = { code: 127, missing: true };
    const entries = await b.turnOff("corners-rounded");
    expect(entries?.map((entry) => entry.toggle)).toEqual(["corners-sharp", "corners-rounded"]);
    expect([...a.files.keys()].some((path) => path.startsWith(folder))).toBe(false);
    await b.undoTurnOff(entries![1]);
    expect(await a.fs.text(`${folder}/corners-rounded.lua`)).toBe("-- rounded");
    expect(a.files.has(`${folder}/corners-sharp.lua`)).toBe(false);
  });

  test("Doctor reports broken settings lines", async () => {
    const { a } = backendOn({ [SETTINGS_FILE]: "quake_height = tall\n" });
    const scan = await scanHost(a, DEFAULTS, false);
    expect(scan.issues.some((issue) => /settings\.toml/.test(`${issue.title} ${issue.subtitle}`))).toBe(true);
  });

  test("Export and Import round trip, back up first and reject a bad file untouched", async () => {
    const dock = "dev.momoi-labs.aresta.dock";
    const tree = { [SETTINGS_FILE]: serialize({ ...DEFAULTS, dock_size: 44, quake_app: "/usr/bin/foot" }), [SHELL_FILE]: JSON.stringify({ bar: {}, plugins: [dock], disabledPlugins: [] }), [`${PLUGINS}/${dock}/manifest.json`]: "{}" };
    const { a, b, said, saved, commands } = backendOn(tree);
    a.chosen.save = `${HOME}/Documents/out.toml`;
    await b.exportSettings();
    const exported = String(a.files.get(`${HOME}/Documents/out.toml`));
    expect(exported.includes("format_version = 1")).toBe(true);
    const parsed = parseBackup(exported);
    expect("errors" in parsed ? parsed.errors : [parsed.settings.dock_size, parsed.plugins]).toEqual([44, [[dock, true]]]);
    a.log.length = 0;
    a.chosen.settings = exported.replace("dock_size = 44", "dock_size = 9000");
    expect(await b.importSettings(() => DEFAULTS)).toBe(null);
    expect(a.log).toEqual([]);
    expect(said[said.length - 1].text).toBe("settings.toml was not imported");
    a.chosen.settings = renderBackup({ ...DEFAULTS, dock_size: 52, quake_app: "/usr/bin/kitty" }, [[dock, false]]);
    const next = await b.importSettings(() => ({ ...DEFAULTS, appearance_mode: "light" }));
    expect([next?.dock_size, next?.quake_app]).toEqual([52, "/usr/bin/foot"]);
    expect(readSettings(saved()).dock_size).toBe(52);
    const backup = parseBackup(String(a.files.get(`${HOME}/.config/aresta/backups/aresta-settings-20261222-140000.toml`)));
    expect("errors" in backup ? backup.errors : backup.settings.dock_size).toBe(44);
    expect(commands()).toEqual([`omarchy-plugin-disable ${dock}`, "hyprctl reload"]);
    expect(said[said.length - 1].text).toBe("Settings and 1 plugin restored");
  });

  test("a changed value updates one row and keeps the page mounted", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    const page = app.workCounts();
    await app.press("role:button[Decrease Panel background opacity]").catch(() => undefined);
    await app.drag("role:adjustable[Panel background opacity]", { x: -30, y: 0 });
    const work = app.workCounts();
    const ops = Number(work.ops) - Number(page.ops);
    expect(ops > 0 && ops < Number(page.ops) / 4).toBe(true);
    expect(app.shows("text:Translucent panels")).toBe(true);
  });
});

const POLKIT = `${HOME}/.local/state/aresta/polkit`;
const POLKIT_LINK = `${PLUGINS}/dev.momoi-labs.aresta.polkit`;
const POLKIT_HELPER = "aresta-polkit";
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const providersOf = (id: string) => [{ id: "omarchy.polkit", enabled: id === "omarchy.polkit" }, { id: "dev.momoi-labs.aresta.polkit", clonedFrom: "omarchy.polkit", enabled: id === "dev.momoi-labs.aresta.polkit" }];

function managedPolkit(active: string) {
  let id = active;
  const host = backendOn({ [`${POLKIT}/backup-1/aresta-polkit`]: "#!/bin/sh", [`${POLKIT}/backup-1/plugin/manifest.json`]: "{}" }, (a) => {
    a.links.set(`${POLKIT}/current`, `${POLKIT}/backup-1`);
    a.links.set(POLKIT_LINK, `${POLKIT}/backup-1/plugin`);
    a.replies["omarchy-plugin-list"] = () => ({ stdout: JSON.stringify(providersOf(id)) });
    a.replies[`${POLKIT_HELPER} enable`] = () => ((id = "dev.momoi-labs.aresta.polkit"), {});
    a.replies[`${POLKIT_HELPER} disable`] = () => ((id = "omarchy.polkit"), {});
  });
  return { ...host, use: (next: string) => (id = next) };
}

describe("aresta-settings review regressions", () => {
  test("authorization switches through the managed helper only", async () => {
    const { b, commands } = managedPolkit("omarchy.polkit");
    expect(await b.authorization()).toBe("off");
    expect(await b.switchAuthorization(true)).toBe(true);
    expect(await b.authorization()).toBe("on");
    expect(await b.switchAuthorization(false)).toBe(true);
    expect(await b.authorization()).toBe("off");
    expect(commands().filter((line) => !line.startsWith("omarchy-plugin-list"))).toEqual([`${POLKIT_HELPER} enable`, `${POLKIT_HELPER} disable`]);
    expect(["aresta-polkit", "omarchy-plugin-list"].every((name) => manifest.capabilities.process.execute.includes(name))).toBe(true);
    expect(manifest.capabilities.process.execute.includes("env")).toBe(false);
    expect(commands().some((line) => /^env\b/.test(line))).toBe(false);
    expect(manifest.capabilities.process.execute.every((name) => /^[a-z-]+$/.test(name))).toBe(true);
  });

  test("authorization refuses a conflict or a foreign provider", async () => {
    const { b, commands, said, use, a } = managedPolkit("someone.polkit");
    a.replies["omarchy-plugin-list"] = () => ({ stdout: JSON.stringify([{ id: "someone.polkit", clonedFrom: "omarchy.polkit", enabled: true }]) });
    expect(await b.authorization()).toBe("conflict");
    expect(await b.switchAuthorization(true)).toBe(undefined);
    expect(said.map((m) => m.text)).toEqual(["The authorization provider changed. Check its status and try again."]);
    expect(commands().every((line) => line.startsWith("omarchy-plugin-list"))).toBe(true);
    use("omarchy.polkit");
    const plain = backendOn().a;
    expect((await authorizationStatus(plain, providersOf("dev.momoi-labs.aresta.polkit"))).state).toBe("external");
    expect((await authorizationStatus(plain, providersOf("omarchy.polkit"))).state).toBe("missing");
    expect((await authorizationStatus(plain, [])).state).toBe("unknown");
    plain.files.set(`${POLKIT_LINK}/manifest.json`, "{}");
    expect((await authorizationStatus(plain, providersOf("omarchy.polkit"))).state).toBe("conflict");
  });

  test("a failed authorization switch is reported and an interrupted one retries", async () => {
    const { a, b, commands, said } = managedPolkit("omarchy.polkit");
    a.replies[`${POLKIT_HELPER} enable`] = { code: 1, stderr: "session is locked\n" };
    expect(await b.switchAuthorization(true)).toBe(undefined);
    expect(said[0]).toEqual({ text: "session is locked", details: undefined, failed: true });
    expect(await b.authorization()).toBe("off");
    a.files.set(`${POLKIT}/backup-1/pending`, "enable");
    expect(await b.authorization()).toBe("retry");
    expect(await b.switchAuthorization(true)).toBe(undefined);
    a.replies[`${POLKIT_HELPER} retry`] = () => (a.files.delete(`${POLKIT}/backup-1/pending`), {});
    expect(await b.switchAuthorization(false)).toBe(true);
    expect(commands().filter((line) => line.startsWith(POLKIT_HELPER))).toEqual([`${POLKIT_HELPER} enable`, `${POLKIT_HELPER} retry`]);
    expect(await b.authorization()).toBe("off");
  });

  test("importing an unchanged backup in the dark keeps the dark theme", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "dark" };
    const { a, b, commands } = backendOn({ [SETTINGS_FILE]: serialize(own), [THEME_NAME]: "aresta-dark\n" });
    a.chosen.settings = renderBackup(own, []);
    const next = await b.importSettings(() => own);
    expect(next?.appearance_mode).toBe("dark");
    expect(commands()).toEqual(["hyprctl reload"]);
    expect(a.files.get(THEME_NAME)).toBe("aresta-dark\n");
  });

  test("a failed save skips the command, says why and puts the saved value back", async () => {
    const { a, b, said, reverts, commands } = backendOn({ [SETTINGS_FILE]: serialize({ ...DEFAULTS, transitions_enabled: false, dock_size: 50 }) });
    a.fs.rename = async () => {
      throw new Error("disk full");
    };
    await b.change({ ...DEFAULTS, transitions_enabled: true }, "transitions_enabled");
    await b.change({ ...DEFAULTS, dock_size: 60 }, "dock_size");
    expect(commands()).toEqual([]);
    expect(reverts).toEqual([{ transitions_enabled: false }, { dock_size: 50 }]);
    expect(said.every((m) => m.failed && m.text.endsWith("disk full"))).toBe(true);
    const light = { ...DEFAULTS, appearance_auto: true, appearance_mode: "light" };
    await b.applyMode({ ...light, appearance_auto: false, appearance_mode: "dark" }, light);
    expect(commands()).toEqual([]);
    expect(reverts[reverts.length - 1]).toEqual({ appearance_mode: "light" });
  });

  test("quitting right after focus is lost waits for the submap release", async () => {
    const { a, b, commands } = backendOn();
    let done = 0;
    a.replies["hyprctl"] = async () => (await wait(15), done++, {});
    void b.record(true);
    void b.record(false);
    await b.settle();
    expect(done).toBe(2);
    expect(commands()[1]).toBe('hyprctl dispatch hl.dsp.submap("reset")');
    void b.record(true);
    await b.settle();
    expect(commands()[commands().length - 1]).toBe('hyprctl dispatch hl.dsp.submap("reset")');
    expect(done).toBe(4);
  });

  test("Light, Auto and Dark clicks share one queue and the last one wins", async () => {
    const light = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light" };
    const auto = { ...light, appearance_auto: true };
    const dark = { ...light, appearance_mode: "dark" };
    const { a, b, commands, saved } = backendOn({ [SETTINGS_FILE]: serialize(light) });
    let running = 0;
    a.replies["aresta-settings"] = async () => {
      expect(++running).toBe(1);
      await wait(20);
      running--;
      a.files.set(THEME_NAME, "aresta-light\n");
      return {};
    };
    const first = b.applyMode(auto, light);
    while (!commands().length) await wait(1);
    await Promise.all([first, b.applyMode(light, auto), b.applyMode(auto, light), b.applyMode(dark, auto)]);
    expect(commands()).toEqual(["aresta-settings --auto --force", "omarchy-theme-set aresta-dark"]);
    expect(readSettings(saved()).appearance_auto).toBe(false);
    expect(commands().some((line) => line.startsWith("systemctl"))).toBe(false);
  });

  test("fast wallpaper clicks run one at a time, keep the last and hold the screen", async () => {
    const animations = "dev.momoi-labs.aresta.animations";
    const { a, b, commands } = backendOn({ [SETTINGS_FILE]: serialize({ ...DEFAULTS, transitions_enabled: true }), [SHELL_FILE]: JSON.stringify({ bar: {}, plugins: [animations], disabledPlugins: [] }) });
    let running = 0;
    a.replies["omarchy-theme-bg-set"] = async () => {
      expect(++running).toBe(1);
      await wait(15);
      running--;
      return {};
    };
    a.replies["hyprctl layers"] = { stdout: "Monitor X\n a: 1, namespace: aresta-transition, b\n" };
    const pick = (name: string) => b.change({ ...DEFAULTS, wallpaper_current: `/w/${name}.png` }, "wallpaper_current");
    const first = pick("1");
    while (!commands().some((line) => line.startsWith("omarchy-theme-bg-set"))) await wait(1);
    await Promise.all([first, pick("2"), pick("3")]);
    expect(commands().filter((line) => line.startsWith("omarchy-theme-bg-set"))).toEqual(["omarchy-theme-bg-set /w/1.png", "omarchy-theme-bg-set /w/3.png"]);
    const holds = commands().filter((line) => /animations (own|thaw)/.test(line)).map((line) => line.split(" ")[2]);
    expect(holds).toEqual(["own", "thaw", "own", "thaw"]);
  });

  test("closing flushes a pending write and its reload", async () => {
    const { b, commands, saved } = backendOn({ [SETTINGS_FILE]: serialize({ ...DEFAULTS, window_rounding: 24 }) });
    void b.change({ ...DEFAULTS, window_rounding: 10 }, "window_rounding");
    void b.change({ ...DEFAULTS, window_rounding: 11 }, "window_rounding");
    await b.settle();
    expect(readSettings(saved()).window_rounding).toBe(11);
    expect(commands()).toEqual(["hyprctl reload"]);
  });

  test("only a missing helper counts as not installed", () => {
    const coded = (code: string) => failedRun("tool", Object.assign(new Error("no"), { code }));
    expect([coded("ENOENT").code, coded("ENOENT").missing]).toEqual([127, true]);
    for (const code of ["ETIMEDOUT", "ERR_ACCESS_DENIED", "EACCES"]) expect([coded(code).code === 0, coded(code).missing]).toEqual([false, undefined]);
    expect(coded("ETIMEDOUT").code).toBe(124);
  });

  test("Restore Defaults covers photo folders and the Search place", () => {
    const wallpaper = restoreDefaults({ ...DEFAULTS, wallpaper_folders: ["/a"] }, "wallpaper").settings;
    expect(wallpaper.wallpaper_folders).toEqual(DEFAULTS.wallpaper_folders);
    const search = restoreDefaults({ ...DEFAULTS, search_position: ["DP-1:10:20"], search_height: ["DP-1:500"] }, "search").settings;
    expect([search.search_position, search.search_height]).toEqual([DEFAULTS.search_position, DEFAULTS.search_height]);
  });

  test("values changed on disk show up and local drafts stay", () => {
    const snap = (settings: Settings) => ({ ...emptySnapshot(), settings });
    const local = { ...DEFAULTS, dock_size: 50, appearance_auto_light: "7:" };
    const merged = refreshHostSnapshot(snap({ dock_size: 50 }), local, snap({ dock_size: 61, search_position: ["DP-1:1:2"], appearance_auto_light: "08:00" })).settings;
    expect([merged.dock_size, merged.search_position]).toEqual([61, ["DP-1:1:2"]]);
    const draft = refreshHostSnapshot(snap({ appearance_auto_light: "08:00" }), local, snap({ appearance_auto_light: "08:00" })).settings;
    expect(draft.appearance_auto_light).toBe("7:");
    const removed = refreshHostSnapshot(snap({ dock_size: 61 }), { ...DEFAULTS, dock_size: 61 }, snap({})).settings;
    expect(removed.dock_size).toBe(DEFAULTS.dock_size);
    const broken = refreshHostSnapshot(snap({ dock_size: 61 }), { ...DEFAULTS, dock_size: 61 }, emptySnapshot("denied")).settings;
    expect(broken.dock_size).toBe(61);
  });

  test("a Linux host without files is empty and an unreadable one says so", async () => {
    const refuse = (code: string) => async () => {
      throw Object.assign(new Error(code), { code });
    };
    const files = (code: string) => ({ readdir: refuse(code), readFile: refuse(code), readlink: refuse(code), stat: refuse(code) }) as never;
    const empty = await readHostSnapshot(files("ENOENT"), HOME, {});
    expect([empty.source, empty.themes.length, empty.checks.length, empty.current, empty.problem]).toEqual(["host", 0, 0, null, undefined]);
    const denied = await readHostSnapshot(files("ERR_ACCESS_DENIED"), HOME, { XDG_CONFIG_HOME: "/srv/config" });
    expect([denied.source, denied.themes.length, denied.problem]).toEqual(["host", 0, "XDG_CONFIG_HOME points to /srv/config, which Aresta Settings cannot access. Set it to a folder in Documents or Downloads, or unset it."]);
    const usual = await readHostSnapshot(files("ERR_ACCESS_DENIED"), HOME, {});
    expect([usual.problem, usual.warning]).toEqual(["Could not read ~/.config/aresta/settings.toml: ERR_ACCESS_DENIED", undefined]);
    const state = await readHostSnapshot(files("ERR_ACCESS_DENIED"), HOME, { XDG_STATE_HOME: "/srv/state" });
    expect(state.warning).toBe("XDG_STATE_HOME points to /srv/state, which Aresta Settings cannot access. Set it to a folder in Documents or Downloads, or unset it.");
  });

  test("Import rejects shortcuts that Hyprland cannot bind", async () => {
    const { a, b, said } = backendOn({ [SETTINGS_FILE]: serialize(DEFAULTS) });
    const good = renderBackup(DEFAULTS, []);
    const line = `shortcut_quit = "${DEFAULTS.shortcut_quit}"`;
    expect(good.includes(line)).toBe(true);
    const before = a.files.get(SETTINGS_FILE);
    for (const bad of ["SUPER + code:8", "SUPER + code:120", "SHIFT + code:24", "HYPER + code:24", "SUPER + nonsense"]) {
      a.chosen.settings = good.replace(line, `shortcut_quit = "${bad}"`);
      expect(await b.importSettings(() => DEFAULTS)).toBe(null);
      expect(said[said.length - 1].text).toBe("settings.toml was not imported");
      expect(a.log).toEqual([]);
      expect(a.files.get(SETTINGS_FILE)).toBe(before);
    }
    for (const fine of ["SUPER + code:9", "SUPER + ALT + code:119"]) expect("errors" in parseBackup(good.replace(line, `shortcut_quit = "${fine}"`))).toBe(false);
  });

  test("an app path with a quote or a newline is refused before it is saved", async () => {
    const { a, b, said, reverts } = backendOn({ [SETTINGS_FILE]: serialize({ ...DEFAULTS, quake_app: "/usr/bin/foot" }) });
    for (const path of ['/opt/a"b', "/opt/a\nb"]) {
      a.chosen.file = path;
      expect(await b.chooseApp()).toBe(undefined);
      await b.change({ ...DEFAULTS, quake_app: path }, "quake_app");
    }
    expect(said.map((m) => m.text)).toEqual(Array(4).fill("App paths cannot contain double quotes or newlines"));
    expect(reverts).toEqual([{ quake_app: "/usr/bin/foot" }, { quake_app: "/usr/bin/foot" }]);
    expect(a.log).toEqual([]);
  });

  test("absolute XDG folders are used for settings, backups and Doctor", async () => {
    expect([xdgRoot("/x/", "/f"), xdgRoot("rel", "/f"), xdgRoot(undefined, "/f"), xdgRoot("", "/f")]).toEqual(["/x", "/f", "/f", "/f"]);
    const env = { XDG_CONFIG_HOME: "/srv/config", XDG_STATE_HOME: "/srv/state" };
    const toggle = "/srv/state/omarchy/toggles/hypr/corners-sharp.lua";
    const a = memoryActions(HOME, { "/srv/config/aresta/settings.toml": serialize({ ...DEFAULTS, dock_size: 44 }), [toggle]: "-- sharp" }, env);
    const b = createBackend(a, { say: () => undefined, rescan: () => undefined });
    await b.change({ ...DEFAULTS, dock_size: 47 }, "dock_size");
    expect(readSettings(String(a.files.get("/srv/config/aresta/settings.toml"))).dock_size).toBe(47);
    expect(a.files.has(SETTINGS_FILE)).toBe(false);
    a.chosen.settings = renderBackup(DEFAULTS, []);
    await b.importSettings(() => DEFAULTS);
    expect([...a.files.keys()].some((path) => path.startsWith("/srv/config/aresta/backups/"))).toBe(true);
    a.replies["hyprctl getoption decoration:rounding -j"] = { stdout: '{"option":"decoration:rounding","int":0,"set":true}' };
    expect((await scanHost(a, DEFAULTS, false)).issues.some((issue) => issue.toggle === "corners-sharp")).toBe(true);
    const entries = await b.turnOff("corners-sharp");
    expect(entries?.[0].backup.startsWith("/srv/state/aresta/backups/toggles/")).toBe(true);
    const read: string[] = [];
    const missing = (path: string) => (read.push(path), Promise.reject(Object.assign(new Error("gone"), { code: "ENOENT" })));
    await readHostSnapshot({ readdir: missing, readFile: missing, readlink: missing, stat: missing } as never, HOME, env);
    expect(read.includes("/srv/config/aresta/settings.toml")).toBe(true);
    expect(manifest.capabilities.fs.read.includes("/")).toBe(false);
    expect(manifest.capabilities.fs.write).toEqual([
      "${homeDir}/.config/aresta",
      "${homeDir}/.config/omarchy/backgrounds",
      "${homeDir}/.local/state/omarchy/theme-backgrounds",
      "${homeDir}/.local/state/omarchy/toggles/hypr",
      "${homeDir}/.local/state/aresta/backups",
      "${homeDir}/Documents",
      "${homeDir}/Downloads",
    ]);
  });

  test("a toggle that cannot be backed up under XDG_STATE_HOME stays on and says why", async () => {
    const state = `${HOME}/.state`;
    const toggle = `${state}/omarchy/toggles/hypr/corners-sharp.lua`;
    const a = memoryActions(HOME, { [toggle]: "-- sharp" }, { XDG_STATE_HOME: state });
    a.fs.makeFolder = () => Promise.reject(Object.assign(new Error("denied"), { code: "ERR_ACCESS_DENIED" }));
    const said: string[] = [];
    const b = createBackend(a, { say: (message) => said.push(message.text), rescan: () => undefined });
    expect(await b.turnOff("corners-sharp")).toBe(undefined);
    expect(said).toEqual([`XDG_STATE_HOME points to ${state}, which Aresta Settings cannot access. Set it to a folder in Documents or Downloads, or unset it.`]);
    expect([a.files.get(toggle), a.log.length]).toEqual(["-- sharp", 0]);
  });

  const gate = () => {
    let open = () => undefined as void;
    const passed = new Promise<void>((done) => (open = done));
    return { open: () => open(), passed };
  };

  const pausedRename = (a: MemoryActions, stop: (to: string) => boolean) => {
    const { open, passed } = gate();
    const reached = gate();
    const rename = a.fs.rename;
    let used = false;
    a.fs.rename = async (from, to) => {
      if (!used && stop(to)) {
        used = true;
        reached.open();
        await passed;
      }
      return rename(from, to);
    };
    return { open, reached: reached.passed };
  };

  const refused = async () => {
    throw Object.assign(new Error("access denied"), { code: "EACCES" });
  };

  test("a missing aresta-polkit says how to expose it", async () => {
    const { a, b, said } = managedPolkit("omarchy.polkit");
    a.replies["aresta-polkit enable"] = { code: 127, stderr: "not found", missing: true };
    expect(await b.switchAuthorization(true)).toBe(undefined);
    expect(said).toEqual([{ text: "aresta-polkit was not found in PATH. Re-run ./install.sh to expose it.", details: undefined, failed: true }]);
    expect(await b.authorization()).toBe("off");
  });

  test("a file or a folder at polkit/current is a conflict", async () => {
    for (const path of [`${POLKIT}/current`, `${POLKIT}/current/manifest.json`]) {
      const { a, b, commands } = backendOn({ [path]: "mine" });
      a.replies["omarchy-plugin-list"] = { stdout: JSON.stringify(providersOf("omarchy.polkit")) };
      expect(await b.authorization()).toBe("conflict");
      expect(await b.switchAuthorization(true)).toBe(undefined);
      expect(commands().every((line) => line.startsWith("omarchy-plugin-list"))).toBe(true);
    }
  });

  test("a change made while Import writes keeps both values", async () => {
    const own = { ...DEFAULTS, dock_size: 50, title_align: "center" };
    const { a, b, said } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    a.chosen.settings = renderBackup({ ...own, title_align: "left", dock_size: 55 }, []);
    const pause = pausedRename(a, (to) => to === SETTINGS_FILE);
    const importing = b.importSettings(() => own);
    await pause.reached;
    const changing = b.change({ ...own, search_blur: 33, dock_size: 61 }, "dock_size");
    await wait(20);
    expect(a.log.filter((line) => line === `write ${SETTINGS_FILE}.tmp`).length).toBe(1);
    pause.open();
    const [next] = await Promise.all([importing, changing]);
    const kept = readSettings(String(a.files.get(SETTINGS_FILE)));
    expect([kept.title_align, kept.dock_size]).toEqual(["left", 61]);
    expect([next?.title_align, next?.dock_size]).toEqual(["left", 61]);
    expect(said.some((m) => m.failed)).toBe(false);
  });

  test("a failed save with a failed reread goes back to the last confirmed value", async () => {
    const { a, b, reverts } = backendOn();
    b.confirm({ dock_size: 50 });
    a.files.set(SETTINGS_FILE, serialize({ ...DEFAULTS, dock_size: 50 }));
    const { text, write } = a.fs;
    a.fs.text = refused;
    a.fs.write = refused;
    await b.change({ ...DEFAULTS, dock_size: 60 }, "dock_size");
    expect(reverts).toEqual([{ dock_size: 50 }]);
    a.fs.text = text;
    a.fs.write = write;
    await b.change({ ...DEFAULTS, dock_size: 44 }, "dock_size");
    a.fs.text = refused;
    a.fs.write = refused;
    await b.change({ ...DEFAULTS, dock_size: 70 }, "dock_size");
    expect(reverts).toEqual([{ dock_size: 50 }, { dock_size: 44 }]);
  });

  test("Dark chosen right after a light theme wins over a slow save", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light", dark_theme: "aresta-dark" };
    const { a, b, commands } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    const pause = pausedRename(a, (to) => to === SETTINGS_FILE);
    const picked = { ...own, light_theme: "nosferatu-light" };
    const light = b.change(picked, "light_theme");
    await pause.reached;
    const dark = b.applyMode({ ...picked, appearance_mode: "dark" }, picked);
    await wait(10);
    pause.open();
    await Promise.all([light, dark]);
    await b.idle();
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual(["omarchy-theme-set aresta-dark"]);
    expect(a.files.get(THEME_NAME)).toBe("aresta-dark\n");
    expect(readSettings(String(a.files.get(SETTINGS_FILE))).light_theme).toBe("nosferatu-light");
  });

  test("a theme that could not be saved leaves the earlier choice running", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light" };
    const { a, b, commands } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    const pause = pausedRename(a, (to) => to === SETTINGS_FILE);
    const first = b.change({ ...own, light_theme: "nosferatu-light" }, "light_theme");
    await pause.reached;
    const second = b.change({ ...own, light_theme: "custom" }, "light_theme");
    const write = a.fs.write;
    a.fs.write = async (path, data) => (String(data).includes('light_theme = "custom"') ? refused() : write(path, data));
    pause.open();
    await Promise.all([first, second]);
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual(["omarchy-theme-set nosferatu-light"]);
  });

  test("a slow read never replaces a newer confirmed value", async () => {
    const { a, b, reverts } = backendOn({ [SETTINGS_FILE]: serialize({ ...DEFAULTS, dock_size: 50 }) });
    const { open, passed } = gate();
    const text = a.fs.text;
    const old = String(a.files.get(SETTINGS_FILE));
    a.fs.text = async (path) => (path === SETTINGS_FILE ? passed.then(() => old) : text(path));
    const slow = b.gallery("Aresta Light");
    await wait(5);
    a.fs.text = text;
    await b.change({ ...DEFAULTS, dock_size: 61 }, "dock_size");
    open();
    await slow;
    a.fs.text = refused;
    a.fs.write = refused;
    await b.change({ ...DEFAULTS, dock_size: 70 }, "dock_size");
    expect(reverts).toEqual([{ dock_size: 61 }]);
  });

  test("three quick themes keep the first when the last two fail together", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light" };
    const { a, b, commands, saved } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    const pause = pausedRename(a, (to) => to === SETTINGS_FILE);
    const pick = (light_theme: string) => b.change({ ...own, light_theme }, "light_theme");
    const first = pick("nosferatu-light");
    await pause.reached;
    const write = a.fs.write;
    a.fs.write = async (path, data) => (String(data).includes('light_theme = "last"') ? refused() : write(path, data));
    const second = pick("custom");
    const third = pick("last");
    pause.open();
    await Promise.all([first, second, third]);
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual(["omarchy-theme-set nosferatu-light"]);
    expect(readSettings(saved()).light_theme).toBe("nosferatu-light");
  });

  test("a theme that joins a failing save late leaves the earlier choice running", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light" };
    const { a, b, commands } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    const pick = (light_theme: string) => b.change({ ...own, light_theme }, "light_theme");
    const pause = pausedRename(a, (to) => to === SETTINGS_FILE);
    const first = pick("nosferatu-light");
    await pause.reached;
    const write = a.fs.write;
    a.fs.write = async (path, data) => (String(data).includes('light_theme = "last"') ? refused() : write(path, data));
    const second = pick("custom");
    pause.open();
    await wait(20);
    const third = pick("last");
    await Promise.all([first, second, third]);
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual(["omarchy-theme-set nosferatu-light"]);
  });

  test("a theme that fails to save during Import runs no theme command", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light", dock_size: 50 };
    const { a, b, said, reverts, commands, saved } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    a.chosen.settings = renderBackup({ ...own, dock_size: 55 }, []);
    const pause = pausedRename(a, (to) => to === SETTINGS_FILE);
    const importing = b.importSettings(() => ({ ...own, light_theme: "nosferatu-light" }));
    await pause.reached;
    const write = a.fs.write;
    a.fs.write = async (path, data) => (String(data).includes('light_theme = "nosferatu-light"') ? refused() : write(path, data));
    const changing = b.change({ ...own, light_theme: "nosferatu-light" }, "light_theme");
    pause.open();
    const [next] = await Promise.all([importing, changing]);
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual([]);
    expect(reverts).toEqual([{ light_theme: "aresta-light" }]);
    expect([next?.light_theme, next?.dock_size]).toEqual(["aresta-light", 55]);
    expect([readSettings(saved()).light_theme, readSettings(saved()).dock_size]).toEqual(["aresta-light", 55]);
    expect(said.map((message) => [message.text.split(":")[0], message.failed === true])).toEqual([["Could not save ~/.config/aresta/settings.toml", true], ["Settings restored", false]]);
  });

  test("a second Import is refused while one runs and later edits stay", async () => {
    const own = { ...DEFAULTS, dock_size: 50 };
    const { a, b, said, commands, saved } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    const { open: release, passed } = gate();
    const reached = gate();
    a.replies["hyprctl reload"] = async () => {
      reached.open();
      await passed;
      return {};
    };
    const start = (dock_size: number) => {
      a.chosen.settings = renderBackup({ ...own, dock_size }, []);
      return b.importSettings(() => own);
    };
    const first = start(55);
    await reached.passed;
    const second = start(61);
    await wait(10);
    const edit = b.change({ ...own, dock_size: 66 }, "dock_size");
    await wait(10);
    release();
    const [next, refusedImport] = await Promise.all([first, second, edit]);
    await b.idle();
    expect([next?.dock_size, refusedImport]).toEqual([66, undefined]);
    expect(readSettings(saved()).dock_size).toBe(66);
    expect(said.map((message) => [message.text, message.failed === true])).toEqual([
      ["settings.toml was not imported. Wait for the current import or export to finish, then try again.", true],
      ["Settings restored", false],
    ]);
    expect(commands().includes("hyprctl reload")).toBe(true);
    expect((await start(61))?.dock_size).toBe(61);
    expect(readSettings(saved()).dock_size).toBe(61);
  });

  test("Dark after a dark theme that failed to save applies the confirmed one", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light", dark_theme: "aresta-dark" };
    const { a, b, reverts, commands, saved } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    const write = a.fs.write;
    a.fs.write = async (path, data) => (String(data).includes('dark_theme = "nosferatu"') ? refused() : write(path, data));
    const picked = { ...own, dark_theme: "nosferatu" };
    await Promise.all([b.change(picked, "dark_theme"), b.applyMode({ ...picked, appearance_mode: "dark" }, picked)]);
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual(["omarchy-theme-set aresta-dark"]);
    expect(reverts).toEqual([{ dark_theme: "aresta-dark" }]);
    expect(readSettings(saved()).dark_theme).toBe("aresta-dark");
  });

  test("finished theme requests do not pile up", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light", dark_theme: "aresta-dark" };
    const { b } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    const counts: number[] = [];
    for (const [mode, before] of [["dark", "light"], ["light", "dark"], ["auto", "light"], ["dark", "auto"], ["light", "dark"]]) {
      const at = (name: string) => ({ ...own, appearance_auto: name === "auto", appearance_mode: name === "auto" ? "light" : name });
      await b.applyMode(at(mode), at(before));
      counts.push(b.requests());
    }
    expect(counts).toEqual([1, 1, 1, 1, 1]);
  });

  test("repeated imports without a theme do not pile up requests", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "" };
    const { a, b, commands } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    a.chosen.settings = renderBackup(own, []);
    const counts: number[] = [];
    for (let n = 0; n < 4; n++) {
      expect((await b.importSettings(() => own))?.light_theme).toBe("");
      counts.push(b.requests());
    }
    expect(counts.every((count) => count <= 1)).toBe(true);
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual([]);
  });

  test("an import without a theme cancels a theme queued behind a wallpaper", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light" };
    const { a, b, commands, saved } = backendOn({ [SETTINGS_FILE]: serialize(own), "/w/new.png": "new" });
    const reached = gate();
    const { open, passed } = gate();
    a.replies["omarchy-theme-bg-set"] = async () => {
      reached.open();
      await passed;
      return {};
    };
    const wallpaper = b.change({ ...own, wallpaper_current: "/w/new.png" }, "wallpaper_current");
    await reached.passed;
    const picked = { ...own, light_theme: "nosferatu-light" };
    const theme = b.change(picked, "light_theme");
    while (readSettings(saved()).light_theme !== "nosferatu-light") await wait(1);
    a.chosen.settings = renderBackup({ ...own, light_theme: "" }, []);
    const counts: number[] = [];
    for (let n = 0; n < 3; n++) {
      expect((await b.importSettings(() => picked))?.light_theme).toBe("");
      counts.push(b.requests());
    }
    open();
    await Promise.all([wallpaper, theme]);
    await b.idle();
    counts.push(b.requests());
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual([]);
    expect(readSettings(saved()).light_theme).toBe("");
    expect(counts.every((count) => count <= 1)).toBe(true);
  });

  test("Auto never runs with an empty theme", async () => {
    const empty = { ...DEFAULTS, appearance_mode: "light", light_theme: "", dark_theme: "" };
    const slugs = (settings: Settings | null | undefined) => [settings?.light_theme, settings?.dark_theme];
    const imported = async (appearance_auto: boolean) => {
      const host = backendOn({ [SETTINGS_FILE]: serialize({ ...DEFAULTS, appearance_auto: false }) });
      const seen: unknown[] = [];
      host.a.replies["aresta-settings"] = () => (seen.push(slugs(readSettings(host.saved()))), {});
      host.a.chosen.settings = renderBackup({ ...empty, appearance_auto }, []);
      const next = (await host.b.importSettings(() => DEFAULTS))!;
      await host.b.idle();
      return { ...host, seen, next };
    };
    const defaults = slugs(DEFAULTS);
    const auto = await imported(true);
    expect(slugs(auto.next)).toEqual(defaults);
    expect(auto.seen).toEqual([defaults]);
    const manual = await imported(false);
    expect(slugs(manual.next)).toEqual(["", ""]);
    expect(slugs(readSettings(manual.saved()))).toEqual(["", ""]);
    expect(manual.seen).toEqual([]);
    await manual.b.applyMode(chooseMode(manual.next, "auto")!, manual.next);
    await manual.b.idle();
    expect(manual.seen).toEqual([defaults]);
  });

  test("Dark then Light goes back to the live theme that was never saved", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, light_theme: "aresta-light", dark_theme: "aresta-dark" };
    const { b, commands, saved } = backendOn({ [SETTINGS_FILE]: serialize(own), [THEME_NAME]: "nosferatu-light\n" });
    const live = FIXTURE_THEMES.find((t) => t.id === "nosferatu-light")!;
    const { settings } = bootState({ ...emptySnapshot(), source: "host", settings: own, themes: FIXTURE_THEMES, current: live, currentName: "nosferatu-light" }, DEFAULTS);
    expect([settings.appearance_mode, settings.light_theme]).toEqual(["light", "nosferatu-light"]);
    b.confirm(own);
    const dark = chooseMode(settings, "dark")!;
    await b.applyMode(dark, settings);
    await b.applyMode(chooseMode(dark, "light")!, dark);
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual(["omarchy-theme-set aresta-dark", "omarchy-theme-set nosferatu-light"]);
    expect(readSettings(saved()).light_theme).toBe("aresta-light");
  });

  test("Dark pressed during Import applies the imported dark theme", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light", dark_theme: "aresta-dark" };
    const { a, b, commands } = backendOn({ [SETTINGS_FILE]: serialize(own) });
    a.chosen.settings = renderBackup({ ...own, dark_theme: "nosferatu" }, []);
    const dark = { ...own, appearance_mode: "dark" };
    let pressed: Promise<void> | undefined;
    a.replies["hyprctl reload"] = () => {
      pressed ??= b.applyMode(dark, own);
      return {};
    };
    await b.importSettings(() => (pressed ? dark : own));
    await pressed;
    expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual(["omarchy-theme-set nosferatu"]);
  });

  test("a theme that fails to save while Dark is starting never cancels Dark", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light", dark_theme: "aresta-dark" };
    const dark = { ...own, appearance_mode: "dark" };
    const start = () => {
      const host = backendOn({ [SETTINGS_FILE]: serialize(own) });
      const write = host.a.fs.write;
      host.a.fs.write = async (path, data) => (String(data).includes('dark_theme = "nosferatu"') ? refused() : write(path, data));
      return { ...host, pick: () => host.b.change({ ...dark, dark_theme: "nosferatu" }, "dark_theme") };
    };
    const applied = async ({ a, b, commands, reverts }: ReturnType<typeof start>) => {
      await b.idle();
      expect(commands().filter((line) => line.startsWith("omarchy-theme-set"))).toEqual(["omarchy-theme-set aresta-dark"]);
      expect(a.files.get(THEME_NAME)).toBe("aresta-dark\n");
      expect(reverts).toEqual([{ dark_theme: "aresta-dark" }]);
    };
    const reading = start();
    const text = reading.a.fs.text;
    let picked: Promise<unknown> | undefined;
    reading.a.fs.text = async (path) => {
      if (path === SETTINGS_FILE) picked ??= reading.pick();
      return text(path);
    };
    await reading.b.applyMode(dark, own);
    await picked;
    await applied(reading);
    for (let steps = 0; steps < 40; steps++) {
      const host = start();
      const switching = host.b.applyMode(dark, own);
      for (let n = 0; n < steps; n++) await Promise.resolve();
      await Promise.all([switching, host.pick()]);
      await applied(host);
    }
  });

  test("a refresh during a wallpaper change never brings the old wallpaper back", async () => {
    const link = `${HOME}/.local/state/omarchy/current/background`;
    const { a, b } = backendOn({ [SETTINGS_FILE]: serialize(DEFAULTS), "/w/old.png": "old", "/w/new.png": "new" }, (host) => host.links.set(link, "/w/old.png"));
    const applying = gate();
    const reading = gate();
    a.replies["omarchy-theme-bg-set"] = async () => {
      await applying.passed;
      a.links.set(link, "/w/new.png");
      return {};
    };
    const follow = a.fs.link;
    let reads = 0;
    a.fs.link = async (path) => {
      const target = await follow(path);
      if (path === link && ++reads === 1) await reading.passed;
      return target;
    };
    const cell = <T,>(value: T) => Object.assign(() => value, { set: (next: T) => void (value = next) });
    const settings = cell<Settings>({ ...DEFAULTS, wallpaper_current: "/w/new.png" });
    const shown: unknown[] = [];
    const gallery = cell<Gallery>({ sources: [], current: "/w/old.png" });
    const scanned = gate();
    const { loadGallery } = createRefresh({
      actions: Promise.resolve(a),
      backend: Promise.resolve(b),
      load: async () => ({ ...emptySnapshot(), settings: DEFAULTS }),
      theme: () => FIXTURE_THEMES[0],
      snapshot: cell<HostSnapshot>({ ...emptySnapshot(), settings: DEFAULTS }),
      settings: Object.assign(() => settings(), {
        set: (next: Settings) => {
          shown.push(next.wallpaper_current);
          settings.set(next);
        },
      }),
      gallery,
      scan: cell(NO_SCAN),
      autoStatus: cell(""),
      loaded: () => undefined,
      scanned: () => scanned.open(),
    });
    const change = b.change(settings(), "wallpaper_current");
    while (!a.log.some((line) => line.startsWith("omarchy-theme-bg-set"))) await wait(1);
    const refreshing = loadGallery();
    await wait(10);
    applying.open();
    await change;
    reading.open();
    await refreshing;
    await Promise.race([scanned.passed, wait(1000)]);
    expect(shown.filter((path) => path !== "/w/new.png")).toEqual([]);
    expect([settings().wallpaper_current, gallery().current]).toEqual(["/w/new.png", "/w/new.png"]);
  });

  test("a refresh that a whole save overlapped never brings the old value back", async () => {
    const { a, b, saved } = backendOn({ [SETTINGS_FILE]: serialize({ ...DEFAULTS, dock_size: 50 }) });
    const cell = <T,>(value: T) => Object.assign(() => value, { set: (next: T) => void (value = next) });
    const snap = (): HostSnapshot => ({ ...emptySnapshot(), settings: readSettings(saved()) });
    const settings = cell<Settings>({ ...DEFAULTS, dock_size: 50 });
    const sizes: unknown[] = [];
    const reached = gate();
    const slow = gate();
    let loads = 0;
    const scanned = gate();
    const refresh = createRefresh({
      actions: Promise.resolve(a),
      backend: Promise.resolve(b),
      load: async () => {
        const next = snap();
        if (++loads === 1) {
          reached.open();
          await slow.passed;
        }
        return next;
      },
      theme: () => FIXTURE_THEMES[0],
      snapshot: cell(snap()),
      settings: Object.assign(() => settings(), {
        set: (next: Settings) => {
          sizes.push(next.dock_size);
          settings.set(next);
        },
      }),
      gallery: cell<Gallery>({ sources: [], current: "" }),
      scan: cell(NO_SCAN),
      autoStatus: cell(""),
      loaded: () => undefined,
      scanned: () => scanned.open(),
    });
    const refreshing = refresh.recheck();
    await reached.passed;
    settings.set({ ...settings(), dock_size: 61 });
    await b.change(settings(), "dock_size");
    await b.idle();
    expect(b.busy()).toBe(false);
    slow.open();
    await refreshing;
    await scanned.passed;
    expect(loads).toBe(2);
    expect(settings().dock_size).toBe(61);
    expect(sizes.filter((size) => size !== 61)).toEqual([]);
  });

  test("closing waits for an Import that is still writing its backup", async () => {
    const { a, b } = backendOn({ [SETTINGS_FILE]: serialize(DEFAULTS) });
    a.chosen.settings = renderBackup({ ...DEFAULTS, dock_size: 55 }, []);
    const pause = pausedRename(a, (to) => to.includes("/backups/"));
    const importing = b.importSettings(() => DEFAULTS);
    await pause.reached;
    let settled = false;
    const closing = b.settle().then(() => (settled = true));
    await wait(40);
    expect([settled, b.busy()]).toEqual([false, true]);
    pause.open();
    await closing;
    expect(b.busy()).toBe(false);
    expect(readSettings(String(a.files.get(SETTINGS_FILE))).dock_size).toBe(55);
    await importing;
  });

  test("closing waits for an authorization switch, a plugin and a preview", async () => {
    const cases: [(a: MemoryActions, stop: () => Promise<Record<string, never>>) => void, (b: Backend) => Promise<unknown>][] = [
      [(a, stop) => (a.replies["aresta-polkit"] = stop), (b) => b.switchAuthorization(true)],
      [(a, stop) => (a.replies["omarchy-plugin-disable"] = stop), (b) => b.change({ ...DEFAULTS, plugin_dock: false }, "plugin_dock")],
      [(a, stop) => (a.replies["omarchy-shell"] = stop), (b) => b.previewQuake()],
    ];
    for (const [prepare, act] of cases) {
      const { a, b } = managedPolkit("omarchy.polkit");
      const { open, passed } = gate();
      const started = gate();
      delete a.replies["aresta-polkit enable"];
      prepare(a, async () => (started.open(), await passed, {}));
      const acting = act(b);
      await started.passed;
      let settled = false;
      const closing = b.settle().then(() => (settled = true));
      await wait(10);
      expect([settled, b.busy()]).toEqual([false, true]);
      open();
      await closing;
      expect(b.busy()).toBe(false);
      await acting;
    }
  });

  test("a theme choice changed on disk shows up while the live theme stays", () => {
    const live = FIXTURE_THEMES.find((t) => t.id === "aresta-light")!;
    const snap = (settings: Settings) => ({ ...emptySnapshot(), themes: FIXTURE_THEMES, current: live, currentName: "aresta-light", settings });
    const before = snap({ light_theme: "aresta-light", dark_theme: "aresta-dark" });
    const shown = { ...DEFAULTS, light_theme: "aresta-light", dark_theme: "aresta-dark" };
    const merged = refreshHostSnapshot(before, shown, snap({ light_theme: "custom", dark_theme: "night" })).settings;
    expect([merged.light_theme, merged.dark_theme]).toEqual(["custom", "night"]);
  });

  test("a Linux host without themes or wallpapers shows no fixture", async () => {
    const snap = emptySnapshot();
    const boot = bootState(snap, DEFAULTS);
    expect([boot.themes.length, boot.settings.wallpaper_current]).toEqual([0, ""]);
    for (const dark of [false, true]) {
      const t = themeFor(snap, dark ? "aresta-dark" : "aresta-light", dark);
      expect([t.name, t.light]).toEqual(["Theme unavailable", !dark]);
      expect(FIXTURE_THEMES.some((each) => each.accent === t.accent || each.ansi[0] === t.ansi[0])).toBe(false);
    }
    expect(themeFor(FIXTURE_SNAPSHOT, "aresta-dark", true).name).toBe(FIXTURE_THEMES.find((t) => t.id === "aresta-dark")!.name);
    expect([wallpaperImage(true, ""), wallpaperImage(false, "gone")]).toEqual([null, null]);
    const gone = Object.assign(new Error("gone"), { code: "ENOENT" });
    const none = () => {
      throw gone;
    };
    const app = await open("./App.tsx", { width: 1280, height: 860, platform: "linux", modules: { "fs/promises": { readFile: none, readdir: none, readlink: none, stat: none, writeFile: none, rename: none, mkdir: none, unlink: none } } });
    await app.press("text:Wallpaper");
    const wallpaper = app.texts().join("\n");
    expect(wallpaper).toContain("Wallpaper unavailable");
    await app.press("text:Appearance");
    const all = `${wallpaper}\n${app.texts().join("\n")}`;
    expect(all).toContain("Theme unavailable");
    const saved = [DEFAULTS.light_theme, DEFAULTS.dark_theme];
    for (const name of ["Aurora", ...FIXTURE_THEMES.filter((t) => !saved.includes(t.id)).map((t) => t.name)]) expect(all.includes(name)).toBe(false);
    expect(all).toContain("Aresta Light (not readable)");
  });

  test("a bad value is refused even when a later line repeats the key", () => {
    const good = renderBackup(DEFAULTS, []);
    const problems = (key: string, first: string, second: string) => {
      const old = good.split("\n").find((line) => line.startsWith(`${key} = `))!;
      const parsed = parseBackup(good.replace(old, `${key} = ${first}\n${key} = ${second}`));
      return "errors" in parsed ? parsed.errors.map(({ line }) => good.split("\n").indexOf(old) + 1 - line) : [];
    };
    expect(problems("dock_size", "500", "40")).toEqual([0]);
    expect(problems("shortcut_quit", '"SUPER + nonsense"', `"${DEFAULTS.shortcut_quit}"`)).toEqual([0]);
    expect(problems("dock_size", "41", "40")).toEqual([]);
  });

  test("Import says which host changes failed after the settings were saved", async () => {
    const own = { ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-light" };
    const wanted = { ...own, light_theme: "nosferatu-light", dock_size: 55 };
    const cases: [string, string][] = [
      ["omarchy-theme-set", "Theme did not change: omarchy-theme-set nosferatu-light: broken"],
      ["hyprctl reload", "Hyprland did not reload: hyprctl reload: broken"],
    ];
    for (const [command, detail] of cases) {
      const { a, b, said } = backendOn({ [SETTINGS_FILE]: serialize(own) });
      a.chosen.settings = renderBackup(wanted, []);
      a.replies[command] = { code: 1, stderr: "broken" };
      const next = await b.importSettings(() => own);
      expect(next?.dock_size).toBe(55);
      expect(readSettings(String(a.files.get(SETTINGS_FILE))).dock_size).toBe(55);
      expect(said.length).toBe(1);
      expect([said[0].text, said[0].failed, said[0].details?.[0]]).toEqual(["Settings were saved, but some changes were not applied", true, detail]);
      expect(said[0].details?.some((line) => line.startsWith("Previous settings saved to "))).toBe(true);
    }
  });
});

async function openHost(tree: Record<string, string>, prepare: (a: MemoryActions) => void = () => undefined, size: object = {}) {
  const { a } = backendOn({ [SETTINGS_FILE]: serialize(DEFAULTS), ...tree }, prepare);
  const gone = () => Object.assign(new Error("gone"), { code: "ENOENT" });
  const app = await open("./App.tsx", {
    width: 1040,
    height: 690,
    platform: "linux",
    ...size,
    modules: {
      os: { homedir: HOME },
      "fs/promises": {
        readFile: (path: string) => a.fs.text(path),
        readdir: (path: string) => a.fs.list(path),
        readlink: async (path: string) => (await a.fs.link(path)) ?? Promise.reject(gone()),
        stat: async (path: string) => {
          const kind = await a.fs.kind(path);
          if (kind === "missing") throw gone();
          return { mode: 0o644, isDirectory: () => kind === "folder", isFile: () => kind === "file" };
        },
        writeFile: (path: string, data: string) => a.fs.write(path, data),
        rename: (from: string, to: string) => a.fs.rename(from, to),
        mkdir: async () => undefined,
        unlink: (path: string) => a.fs.remove(path),
      },
    },
  });
  return { app, a };
}

const BAR = "dev.momoi-labs.aresta";
const DOCK = "dev.momoi-labs.aresta.dock";
const MENU = "dev.momoi-labs.aresta.menu";
const ANIMATIONS = "dev.momoi-labs.aresta.animations";
const THEMES = `${HOME}/.config/omarchy/themes`;
const CURRENT = `${HOME}/.local/state/omarchy/current`;
const manifestOf = (id: string) => ({ [`${PLUGINS}/${id}/manifest.json`]: "{}" });
const HOST = { ...FIXTURE_SNAPSHOT, source: "host" as const };
const covering = "Monitor eDP-1:\n\tLayer 1: xywh: 0 0 1 1, a: 1, namespace: aresta-transition, pid: 1\n";

function animated(settings: Settings = DEFAULTS) {
  return backendOn({ [SETTINGS_FILE]: serialize({ ...settings, transitions_enabled: true }), [SHELL_FILE]: JSON.stringify({ plugins: [ANIMATIONS] }) }, (a) => {
    a.replies["hyprctl layers"] = { stdout: covering };
  });
}

function scanning(options: Record<string, string>, tree: Record<string, string> = {}, env: Record<string, string> = {}) {
  const a = memoryActions(HOME, { [SETTINGS_FILE]: serialize(DEFAULTS), ...tree }, env);
  a.replies.hyprctl = { code: 1 };
  for (const [option, stdout] of Object.entries(options)) a.replies[option.startsWith("-") ? `hyprctl ${option}` : `hyprctl getoption ${option} -j`] = { stdout };
  return a;
}

describe("aresta-settings council round 1", () => {
  test("the check stages the linked sample wallpaper and never waits for mise trust", () => {
    const check = rootPackage.scripts["check:settings:nsh"];
    expect(check).toContain("dotfiles-test/wallpapers/sample.png");
    expect(check).toContain(".config/omarchy/backgrounds/nosferatu/sample.png");
    expect(settingsPackage.scripts["test:links"].startsWith("mise x nsh@0.10.1 -- sh -c '")).toBe(true);
  });

  test("checks under a fresh home read the installed packages from the real one", () => {
    for (const script of [rootPackage.scripts["check:settings:nsh"], settingsPackage.scripts["test:links"]]) {
      expect(script).toContain('NSH_HOME="${NSH_HOME:-$HOME/.nsh}" HOME=$home nsh test');
    }
  });

  test("the start theme is the base theme of the pinned kiso-nsh", () => {
    expect(manifest.theme).toBe("theme.json");
    expect(startTheme).toEqual(KISO_NSH_THEMES.base);
  });

  test("switching the menu bar plugin reloads Hyprland and the others do not", async () => {
    const { b, commands } = backendOn(manifestOf(BAR));
    await b.change({ ...DEFAULTS, plugin_dock: true }, "plugin_dock");
    await b.idle();
    expect(commands()).toEqual([`omarchy-plugin-enable ${DOCK}`]);
    await b.change({ ...DEFAULTS, plugin_bar: false }, "plugin_bar");
    await b.idle();
    expect(commands().slice(1)).toEqual(["omarchy-plugin-enable omarchy.bar", "hyprctl reload"]);
  });

  test("a menu bar switch that failed does not reload Hyprland", async () => {
    const { b, commands } = backendOn({}, (a) => void (a.replies["omarchy-plugin-enable"] = { code: 1, stderr: "no" }));
    await b.change({ ...DEFAULTS, plugin_bar: true }, "plugin_bar");
    await b.idle();
    expect(commands()).toEqual([`omarchy-plugin-enable ${BAR}`]);
  });

  test("only a change that is not a number freezes the screen", async () => {
    const freezes = (log: string[]) => log.filter((line) => line.includes('aresta:freeze"')).length;
    const reloads = (log: string[]) => log.filter((line) => line === "hyprctl reload").length;
    const numeric = animated();
    await numeric.b.save({ window_rounding: 20 });
    await numeric.b.idle();
    expect([freezes(numeric.a.log), reloads(numeric.a.log)]).toEqual([0, 1]);
    const flag = animated();
    await flag.b.save({ corners_enabled: false });
    await flag.b.idle();
    expect([freezes(flag.a.log), reloads(flag.a.log)]).toEqual([1, 1]);
    const both = animated();
    await both.b.save({ corners_enabled: false });
    await both.b.save({ window_rounding: 20 });
    await both.b.idle();
    expect([freezes(both.a.log), reloads(both.a.log)]).toEqual([1, 1]);
  });

  test("previews stay still when Hyprland animations are off", async () => {
    const off = await scanHost(scanning({ "-j getoption animations:enabled": '{"option":"animations:enabled","int":0,"set":true}' }), DEFAULTS, false);
    const on = await scanHost(scanning({ "-j getoption animations:enabled": '{"option":"animations:enabled","int":1,"set":true}' }), DEFAULTS, false);
    const unknown = await scanHost(scanning({}), DEFAULTS, false);
    expect([off.still, on.still, unknown.still]).toEqual([true, false, false]);
    expect([off, on, unknown].map((scan) => rowDisabled(scan, "quake_duration"))).toEqual([true, false, false]);
    const played = (still: boolean) => {
      const motion = createPreviewMotion(() => ({ ...DEFAULTS, transitions_enabled: true, quake_enabled: true, quake_style: "slide" }), () => still);
      motion.playTransition();
      motion.quakeActiveChanged();
      motion.moveDock(true, true);
      const seen = [motion.playing(), motion.dockHidden(), motion.progress()];
      motion.stopTransition();
      motion.settleQuake();
      return seen;
    };
    expect(played(true)).toEqual([false, 1, 1]);
    expect(played(false).slice(0, 2)).toEqual([true, 0]);
  });

  test("linked wallpapers resolve relative and nested links", async () => {
    const real = `${HOME}/dotfiles/walls/sample.png`;
    const { b } = backendOn({ [real]: "x" }, (a) => {
      a.links.set(`${HOME}/.config/omarchy/backgrounds`, "../../dotfiles/./other/../links");
      a.links.set(`${HOME}/dotfiles/links`, "walls");
      a.links.set(`${CURRENT}/background`, "../../../../.config/omarchy/backgrounds/sample.png");
    });
    expect((await b.gallery("Aresta Light")).current).toBe(real);
  });

  test("wallpaper addresses escape each part of the path", () => {
    expect(wallpaperImage(true, "/home/seba/My #1/what?.png")).toBe("file:///home/seba/My%20%231/what%3F.png");
  });

  test("a live title alignment replaces the saved one", async () => {
    const scan = await scanHost(
      scanning({ "-j": "", "plugin:hyprbars:bar_text_align": '{"str":"left","set":true}', "plugin:hyprbars:bar_title_enabled": '{"int":1,"set":true}' }, {}, {}),
      DEFAULTS,
      false,
    );
    expect(effectiveValue(scan, DEFAULTS, "title_align")).toBe(undefined);
    const a = scanning({ "plugin:hyprbars:bar_text_align": '{"str":"left","set":true}' });
    a.replies["hyprctl plugin list -j"] = { stdout: '[{"name":"hyprbars"}]' };
    const live = await scanHost(a, DEFAULTS, false);
    expect(effectiveValue(live, DEFAULTS, "title_align")).toBe("left");
  });

  test("a shortcut row that turns off stops recording", async () => {
    const app = await open("./App.tsx", DESKTOP);
    await app.press("text:App Switcher");
    await app.press("label:Edit Switch apps");
    await wait(50);
    expect(app.texts()).toContain("Type the new shortcut");
    await app.press("label:Use the Aresta app switcher");
    await wait(50);
    expect(app.texts().includes("Type the new shortcut")).toBe(false);
    await app.press("label:Use the Aresta app switcher");
    await wait(50);
    expect(app.texts().includes("Type the new shortcut")).toBe(false);
    expect(app.enabled("label:Edit Switch apps")).toBe(true);
  });

  test("theme names that could leave the theme folder are refused", async () => {
    const line = `light_theme = "${DEFAULTS.light_theme}"`;
    const backup = renderBackup(DEFAULTS, []);
    expect(backup).toContain(line);
    for (const bad of ["../evil", "a/b", ".", "..", "a\\\\b", "a\\u0000b"]) expect("errors" in parseBackup(backup.replace(line, `light_theme = "${bad}"`))).toBe(true);
    expect("errors" in parseBackup(backup.replace(line, 'light_theme = "tokyo-night"'))).toBe(false);
    for (const bad of ["../evil", "a/b", "..", "a\\b", ""]) {
      const { a, b, commands } = backendOn();
      await b.change({ ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: bad }, "light_theme");
      await b.idle();
      expect(commands()).toEqual([]);
      expect(a.log.some((entry) => entry.includes("theme-backgrounds"))).toBe(false);
    }
  });

  test("a plugin picked during an import keeps the newest choice", async () => {
    const { a, b, commands } = backendOn({ ...manifestOf(DOCK), ...manifestOf(MENU), [SHELL_FILE]: "{}" });
    a.replies["omarchy-plugin-list"] = { code: 1 };
    a.chosen.settings = renderBackup(DEFAULTS, [[DOCK, true], [MENU, true]]);
    let release = () => {};
    a.replies[`omarchy-plugin-enable ${DOCK}`] = () => new Promise((done) => (release = () => done({})));
    const importing = b.importSettings(() => DEFAULTS);
    for (let i = 0; i < 100 && !commands().includes(`omarchy-plugin-enable ${DOCK}`); i++) await wait(5);
    const picks = [b.change({ ...DEFAULTS, plugin_search: false }, "plugin_search"), b.change({ ...DEFAULTS, plugin_dock: false }, "plugin_dock")];
    await wait(30);
    expect(commands().filter((line) => line.startsWith("omarchy-plugin"))).toEqual([`omarchy-plugin-enable ${DOCK}`]);
    release();
    await Promise.all([importing, ...picks]);
    await b.idle();
    const switched = commands().filter((line) => line.startsWith("omarchy-plugin"));
    expect(switched.filter((line) => line.endsWith(DOCK)).pop()).toBe(`omarchy-plugin-disable ${DOCK}`);
    expect(switched.filter((line) => line.endsWith(MENU)).pop()).toBe(`omarchy-plugin-disable ${MENU}`);
  });

  test("plugins need a manifest and take their state from the plugin list", async () => {
    const shell = JSON.stringify({ plugins: [DOCK, MENU] });
    const { a } = backendOn({ ...manifestOf(DOCK), [`${PLUGINS}/${MENU}/other.json`]: "{}", [SHELL_FILE]: shell });
    a.replies["omarchy-plugin-list"] = { stdout: JSON.stringify([{ id: DOCK, enabled: false }, null, { id: MENU, enabled: true }]) };
    expect([...(await installedPlugins(a, [DOCK, MENU]))]).toEqual([[DOCK, false]]);
    const snap = await withPlugins({ ...HOST, settings: { plugin_dock: true } }, a);
    expect([snap.installed, snap.settings.plugin_dock, snap.settings.plugin_search]).toEqual([[DOCK], false, true]);
    expect([pluginMissing(snap, "plugin_dock"), pluginMissing(snap, "plugin_search"), pluginMissing(snap, "dock_size"), pluginMissing(HOST, "plugin_search")]).toEqual([false, true, false, false]);
    for (const broken of [{ code: 1 }, { stdout: "nope" }, { stdout: "{}" }]) {
      a.replies["omarchy-plugin-list"] = broken;
      expect([...(await installedPlugins(a, [DOCK]))]).toEqual([[DOCK, true]]);
      expect((await withPlugins({ ...HOST, settings: { plugin_dock: true } }, a)).settings.plugin_dock).toBe(true);
    }
  });

  test("Restore Defaults leaves an uninstalled plugin alone", () => {
    const live = FIXTURE_THEMES.find((theme) => theme.id === DEFAULTS.light_theme)!;
    const settings = { ...DEFAULTS, plugin_dock: !DEFAULTS.plugin_dock };
    const gone = { snap: { ...HOST, installed: [] }, live, wallpaper: "" };
    const there = { snap: { ...HOST, installed: [DOCK] }, live, wallpaper: "" };
    expect(restorePlan(settings, "dock", gone).next.plugin_dock).toBe(settings.plugin_dock);
    expect(restorePlan(settings, "dock", there).next.plugin_dock).toBe(DEFAULTS.plugin_dock);
    expect([atDefaults(settings, "dock", gone), atDefaults(settings, "dock", there)]).toEqual([true, false]);
  });

  test("a manual theme waits for the automatic switch and then checks the live theme", async () => {
    let state = "activating";
    const { a, b, commands } = backendOn({}, (host) => void (host.replies["systemctl --user is-active aresta-auto.service"] = () => ({ stdout: `${state}\n` })));
    const picked = b.change({ ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-dark" }, "light_theme");
    await wait(300);
    expect(commands()).toEqual([]);
    a.files.set(THEME_NAME, "aresta-dark\n");
    state = "inactive";
    await picked;
    await b.idle();
    expect(commands()).toEqual([]);
  });

  test("a theme another process replaced is set once more", async () => {
    let sets = 0;
    const { a, b, commands } = backendOn({}, (host) => {
      host.replies["omarchy-theme-set"] = () => (host.files.set(THEME_NAME, ++sets === 1 ? "aresta-light\n" : "aresta-dark\n"), {});
    });
    a.replies["omarchy-theme-set"] = () => (a.files.set(THEME_NAME, ++sets === 1 ? "aresta-light\n" : "aresta-dark\n"), {});
    await b.change({ ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-dark" }, "light_theme");
    await b.idle();
    expect(commands()).toEqual(["omarchy-theme-set aresta-dark", "omarchy-theme-set aresta-dark"]);
  });

  test("a failed theme change keeps the live palette and reads the host again", async () => {
    const a = memoryActions(HOME, { [THEME_NAME]: "aresta-light\n", [`${THEMES}/aresta-dark/colors.toml`]: "" });
    a.replies["omarchy-theme-set"] = { code: 1, stderr: "broken" };
    let rescans = 0;
    const said: Message[] = [];
    const b = createBackend(a, { say: (message) => said.push(message), rescan: () => rescans++, revert: () => undefined });
    await b.change({ ...DEFAULTS, appearance_auto: false, appearance_mode: "light", light_theme: "aresta-dark" }, "light_theme");
    await b.idle();
    expect(rescans > 0).toBe(true);
    expect(said.length).toBe(1);
    const [light, dark] = ["aresta-light", "aresta-dark"].map((id) => FIXTURE_THEMES.find((theme) => theme.id === id)!);
    const snap = { ...HOST, themes: [light, dark], current: light, currentName: "aresta-light" };
    expect(liveTheme(snap, { ...DEFAULTS, appearance_mode: "light", light_theme: "aresta-dark" }).id).toBe("aresta-light");
    expect(liveTheme({ ...snap, current: null, currentName: null }, { ...DEFAULTS, appearance_mode: "dark", dark_theme: "aresta-dark" }).id).toBe("aresta-dark");
  });

  test("a refresh without readable staged colors keeps the named theme", async () => {
    const { a, b } = backendOn({ [SETTINGS_FILE]: serialize(DEFAULTS) });
    const cell = <T,>(value: T) => Object.assign(() => value, { set: (next: T) => void (value = next) });
    const [light, dark] = ["aresta-light", "aresta-dark"].map((id) => FIXTURE_THEMES.find((theme) => theme.id === id)!);
    const saved: Settings = { ...DEFAULTS, appearance_mode: "light", light_theme: "aresta-light" };
    const named = { ...HOST, themes: [light, dark], current: dark, currentName: "Aresta Dark", settings: saved };
    const snapshot = cell<HostSnapshot>(named);
    const settings = cell<Settings>(saved);
    const { recheck } = createRefresh({
      actions: Promise.resolve(a),
      backend: Promise.resolve(b),
      load: async () => ({ ...named, current: null }),
      theme: () => liveTheme(snapshot(), settings()),
      snapshot,
      settings,
      gallery: cell<Gallery>({ sources: [], current: "" }),
      scan: cell(NO_SCAN),
      autoStatus: cell(""),
      loaded: () => undefined,
      scanned: () => undefined,
    });
    await recheck();
    expect(snapshot().current).toBe(null);
    expect(settings().appearance_mode).toBe("light");
    expect(liveTheme(snapshot(), settings()).id).toBe("aresta-dark");
  });

  test("themes follow OMARCHY_PATH, Qt's order, folders and accent fallback", async () => {
    const base = 'background = "#101010"\nforeground = "#f0f0f0"\n';
    const tree = {
      [`${THEMES}/zebra/colors.toml`]: `${base}blue = "#112233"\n`,
      [`${THEMES}/aresta-dark/colors.toml`]: `${base}accent = "#445566"\n`,
      "/custom/themes/aresta-light/colors.toml": base,
      "/custom/themes/alpha/colors.toml": base,
      "/custom/themes/zebra/colors.toml": base,
      "/usr/share/omarchy/themes/stock/colors.toml": base,
    };
    const files = fakeFiles(tree) as unknown as { stat: (path: string) => Promise<object>; readdir: (dir: string) => Promise<{ name: string }[]> };
    const fs = { ...files, readdir: async (dir: string) => (await files.readdir(dir)).map((entry) => entry.name), stat: async (path: string) => ({ ...(await files.stat(path)), isDirectory: () => !(path in tree) }) } as never;
    const { themes } = await readHostSnapshot(fs, HOME, { OMARCHY_PATH: "/custom" });
    expect(themes.map((theme) => theme.id)).toEqual(["aresta-dark", "aresta-light", "alpha", "zebra"]);
    expect(themes.map((theme) => theme.folder)).toEqual(["~/.config/omarchy/themes/aresta-dark", "/custom/themes/aresta-light", "/custom/themes/alpha", "~/.config/omarchy/themes/zebra"]);
    expect(themes.map((theme) => theme.accent)).toEqual(["#445566", "#0a84ff", "#0a84ff", "#112233"]);
    expect((await readHostSnapshot(fs, HOME, {})).themes.map((theme) => theme.id)).toEqual(["aresta-dark", "stock", "zebra"]);
  });

  test("the gallery lists picture files and real folders only", async () => {
    const mine = `${HOME}/.config/omarchy/backgrounds`;
    const { b } = backendOn({ [`${mine}/aresta-light/a.png`]: "x", [`${mine}/aresta-light/folder.png/inner.txt`]: "x", [`${mine}/notes.txt`]: "x", [`${mine}/other/b.jpg`]: "x", [`${HOME}/walls/c.png`]: "x" }, (a) => {
      a.links.set(`${mine}/aresta-light/linked.png`, `${HOME}/walls/c.png`);
      a.links.set(`${mine}/aresta-light/broken.png`, `${HOME}/walls/gone.png`);
      a.links.set(`${mine}/walls`, `${HOME}/walls`);
      a.links.set(`${mine}/lost`, `${HOME}/lost`);
    });
    const { sources } = await b.gallery("Aresta Light");
    const own = sources.find((source) => source.title === "Yours for Aresta Light")!;
    expect(own.items.map((item) => item.id.split("/").pop())).toEqual(["a.png", "linked.png"]);
    expect(sources.filter((source) => source.title === "Folder").map((source) => source.detail)).toEqual(["~/.config/omarchy/backgrounds/other/", "~/.config/omarchy/backgrounds/walls/"]);
  });

  test("the Quake console area uses what each monitor reserves", async () => {
    const monitors = JSON.stringify([{ name: "eDP-1", reserved: [0, 29, 0, 70] }, { name: "DP-2" }]);
    const a = scanning({ "-j monitors": monitors });
    expect((await scanHost(a, DEFAULTS, false)).reserved).toEqual({ "eDP-1": 99, "DP-2": 0 });
    a.replies["hyprctl -j monitors"] = { stdout: "nope" };
    expect((await scanHost(a, DEFAULTS, false)).reserved).toEqual({});
  });

  test("Doctor accepts disabled blur under software rendering", async () => {
    const env = { XDG_RUNTIME_DIR: "/run/user/1000", HYPRLAND_INSTANCE_SIGNATURE: "abc" };
    const marker = { "/run/user/1000/hypr/abc/omarchy-software-rendering": "" };
    const opted = { [`${HOME}/.local/state/omarchy/toggles/animations-without-gpu`]: "" };
    const blur = { "decoration:blur:enabled": '{"int":0,"set":true}' };
    const checked = async (tree: Record<string, string>, session = env) => (await scanHost(scanning(blur, tree, session), DEFAULTS, false)).items.some((item) => item.option === "decoration:blur:enabled");
    expect([await checked({}), await checked(marker), await checked({ ...marker, ...opted }), await checked(marker, {} as never)]).toEqual([true, false, true, true]);
  });

  test("Doctor reads Lua the way Qt does", async () => {
    const source = ['-- hl.config({ decoration = { rounding = 1 } })', 'hl.config({ decoration = { rounding = 2 } })', 'local s = "decoration = { rounding = 3 }"', "hl.config({", '  ["decoration"] = {', "    rounding = 4,", "  },", "})", "--[[ hl.config({ decoration = {", "rounding = 5 } }) ]]", "hl.config({ general = { rounding = 6 } })"].join("\n");
    expect(optionLine(source, "decoration:rounding")).toBe(6);
    expect(optionLine('hl.config({ ["decoration.rounding"] = 1 })', "decoration:rounding")).toBe(1);
    expect(optionLine("hl.config({ decoration = { rounding_power = 2 } })", "decoration:rounding")).toBe(null);
    for (const yes of ['require("hypr.aresta")', "require 'hypr/aresta'", 'pcall(require, "hypr.aresta")', 'dofile(os.getenv("HOME") .. "/.config/hypr/aresta.lua")']) expect(loadsAresta(yes)).toBe(true);
    for (const no of ['-- require("hypr.aresta")', "print('require(\"hypr.aresta\")')", 'require("hypr.aresta-old")', '--[[\nrequire("hypr.aresta")\n]]', 'dofile("my-aresta.lua")']) expect(loadsAresta(no)).toBe(false);
    const hypr = `${HOME}/.config/hypr`;
    const line = "hl.config({ decoration = { rounding = 0 } })";
    const a = scanning({ "decoration:rounding": '{"int":0,"set":true}' }, { [`${hypr}/hyprland.lua`]: `\n\n${line}`, [`${hypr}/zz.lua`]: line, [`${hypr}/aresta.lua`]: line });
    const scan = await scanHost(a, DEFAULTS, false);
    expect(scan.items.find((item) => item.option === "decoration:rounding")?.source).toEqual({ location: "~/.config/hypr/hyprland.lua:3" });
  });

  test("Doctor only turns black colors into an opacity", async () => {
    const shown = async (color: number) => {
      const scan = await scanHost(scanning({ "decoration:shadow:color": `{"int":${color},"set":true}` }), DEFAULTS, false);
      return effectiveValue(scan, DEFAULTS, "shadow_active_opacity");
    };
    expect(await shown(0x80000000)).toBe(50);
    expect(await shown(0x80ff0000)).toBe(undefined);
  });

  test("an older authorization answer never replaces a newer one", async () => {
    const shown: AuthorizationState[] = [];
    const busy: boolean[] = [];
    const status = createAuthorizationStatus((state) => shown.push(state), (on) => busy.push(on));
    const answers: ((state: AuthorizationState) => void)[] = [];
    const read = () => new Promise<AuthorizationState>((done) => answers.push(done));
    const [old, fresh] = [status.refresh(read), status.refresh(read)];
    answers[1]("on");
    await fresh;
    answers[0]("off");
    await old;
    expect(shown).toEqual(["on"]);
    const stale = status.refresh(read);
    const switched = status.change(async () => undefined, async () => "off");
    await status.refresh(async () => "unknown");
    await switched;
    answers[2]("on");
    await stale;
    expect(shown).toEqual(["on", "off"]);
    expect(busy).toEqual([true, false]);
  });

  test("Restore Defaults resets the live theme without changing the mode", () => {
    const [light, dark, other] = [FIXTURE_THEMES.find((t) => t.id === DEFAULTS.light_theme)!, FIXTURE_THEMES.find((t) => t.id === DEFAULTS.dark_theme)!, { ...FIXTURE_THEMES[0], id: "tokyo", light: false }];
    expect([themeOff(light, "appearance"), themeOff(dark, "appearance"), themeOff(other, "appearance"), themeOff(other, "dock")]).toEqual([null, null, "dark_theme", null]);
    const host = { snap: HOST, live: other, wallpaper: "" };
    const settings = { ...DEFAULTS, appearance_mode: "dark" };
    expect([atDefaults(settings, "appearance", host), atDefaults(settings, "appearance", { ...host, live: dark })]).toEqual([false, true]);
    const same = restorePlan(settings, "appearance", host);
    expect([same.retheme, same.next.appearance_mode]).toEqual(["dark_theme", "dark"]);
    const picked = restorePlan({ ...settings, dark_theme: "tokyo" }, "appearance", host);
    expect([picked.retheme, picked.next.dark_theme, picked.next.appearance_mode]).toEqual([null, DEFAULTS.dark_theme, "dark"]);
  });

  test("an uninstalled plugin shows the hint and a disabled toggle", async () => {
    const { app } = await openHost(manifestOf(MENU));
    await app.press("text:Dock");
    await app.waitFor("text:Not installed. Run install.sh to add it to ~/.config/omarchy/plugins.");
    expect(app.enabled("label:Use the Aresta Dock")).toBe(false);
  });

  test("window shortcuts work and wait while a shortcut is recorded", async () => {
    const app = await open("./App.tsx", { ...DESKTOP, platform: "linux" as const });
    const shown = (label: string) => app.texts().includes(label);
    await app.press("text:App Switcher");
    await app.press("text:Dock");
    expect(shown("Use the Aresta Dock")).toBe(true);
    await app.keyboard.press("alt+left");
    expect(shown("Use the Aresta app switcher")).toBe(true);
    await app.keyboard.press("alt+right");
    expect(shown("Use the Aresta Dock")).toBe(true);
    await app.keyboard.press("ctrl+f");
    await app.keyboard.press("d");
    await app.waitUntil(() => app.value("label:Search") === "d");
    await app.keyboard.press("escape");
    await app.keyboard.press("alt+left");
    for (const keys of ["alt+left", "ctrl+w"]) {
      await app.press("label:Edit Switch apps");
      await wait(50);
      await app.keyboard.press(keys);
      await wait(50);
      expect(shown("Use the Aresta app switcher")).toBe(true);
      expect(app.quit()).toBe(false);
      if (shown("Type the new shortcut")) await app.press("label:Cancel");
    }
    await app.keyboard.press("ctrl+w");
    await app.waitUntil(() => app.quit());
  });

  test("Escape clears the search field and leaves it", async () => {
    const app = await open("./App.tsx", DESKTOP);
    await app.keyboard.press("ctrl+f");
    await app.type("label:Search", "dock");
    expect(app.value("label:Search")).toBe("dock");
    await app.keyboard.press("escape");
    await app.waitUntil(() => app.value("label:Search") === "");
    await app.keyboard.press("d");
    await wait(50);
    expect(app.value("label:Search")).toBe("");
  });

  test("a search match scrolls into view and a new section starts at the top", async () => {
    const app = await open("./App.tsx", { ...DESKTOP, height: 600 });
    const label = "Shadow strength, unfocused window";
    const content = "Use the Aresta window style";
    await app.type("label:Search", label);
    await app.press(`label:${label} in Windows`);
    await app.waitUntil(() => app.layout(`text:${label}`)?.clipped === false);
    const row = app.layout(`text:${label}`)!;
    expect(row.y > 0 && row.y + row.height < 600).toBe(true);
    expect(app.layout(`text:${content}`)!.y < 0).toBe(true);
    await app.press("text:Dock");
    await app.press("text:Windows");
    await app.waitUntil(() => app.layout(`text:${content}`)!.y > 0);
    expect(app.layout(`text:${label}`)!.y > 600).toBe(true);
  });

  test("a preview found in the open section scrolls into view", async () => {
    const app = await open("./App.tsx", { ...DESKTOP, height: 420 });
    const title = "text:~/.config/omarchy/current/theme/backgrounds/1-aurora.webp";
    await app.press("text:Wallpaper");
    await app.waitFor(title);
    await app.wheel("text:Keep this wallpaper when the theme changes", { x: 0, y: 600 });
    await app.waitUntil(() => app.layout(title)!.clipped);
    await app.type("label:Search", "Current wallpaper");
    await app.press("label:Current wallpaper in Wallpaper");
    await app.waitUntil(() => !app.layout(title)!.clipped);
    expect(app.accessibility("label:Found: Current wallpaper") !== null).toBe(true);
  });

  test("the theme picker describes the theme under the pointer", async () => {
    const app = await open("./App.tsx", DESKTOP);
    await app.press("label:Light theme");
    await app.waitFor("label:Light theme grid");
    const footer = () => app.texts().slice(-3, -1);
    expect(app.texts().at(-1)).toBe("Arrows move, Return picks, Esc closes");
    expect(footer()).toEqual(["Aresta Light", "Built-in sample themes"]);
    await app.hover("label:Theme Nosferatu Light");
    await app.waitUntil(() => footer()[0] === "Nosferatu Light");
  });

  test("the theme picker fits six themes in a row", async () => {
    const app = await open("./App.tsx", DESKTOP);
    await app.press("label:Dark theme");
    await app.waitFor("label:Dark theme grid");
    expect(app.layout("label:Dark theme grid")!.width).toBe(6 * 112);
  });

  test("theme picker keys move like the Qt grid", () => {
    const names = ["Aresta Light", "Catppuccin Latte", "Flexoki Light", "Lupine", "Rose Pine", "White", "Lumen"];
    expect(gridKeyIndex("ArrowDown", 0, names)).toBe(6);
    expect(gridKeyIndex("ArrowDown", 1, names)).toBe(1);
    expect(gridKeyIndex("ArrowUp", 6, names)).toBe(0);
    expect(gridKeyIndex("ArrowLeft", 0, names)).toBe(0);
    expect(gridKeyIndex("ArrowRight", 5, names)).toBe(6);
    expect(gridKeyIndex("End", 0, names)).toBe(6);
    expect(gridKeyIndex("Home", 4, names)).toBe(0);
    expect(gridKeyIndex("l", 0, names)).toBe(3);
    expect(gridKeyIndex("l", 3, names)).toBe(6);
    expect(gridKeyIndex("z", 2, names)).toBe(2);
  });
});

const OMARCHY_THEMES: [string, string, string, string][] = [
  ["anduril-bluechip", "#0a0b0c", "#d6d4cd", "#3d7bff"],
  ["catppuccin", "#1e1e2e", "#cdd6f4", "#89b4fa"],
  ["catppuccin-latte", "#eff1f5", "#4c4f69", "#1e66f5"],
  ["ethereal", "#060B1E", "#ffcead", "#7d82d9"],
  ["everforest", "#2d353b", "#d3c6aa", "#7fbbb3"],
  ["flexoki-light", "#FFFCF0", "#100F0F", "#205EA6"],
  ["gruvbox", "#282828", "#d4be98", "#7daea3"],
  ["hackerman", "#0B0C16", "#ddf7ff", "#82FB9C"],
  ["jade-horse", "#142620", "#dfede5", "#8bcbb1"],
  ["kanagawa", "#1f1f28", "#dcd7ba", "#dcd7ba"],
  ["last-horizon", "#0c0b0c", "#FAFCFB", "#b59790"],
  ["lumon", "#16242d", "#d6e2ee", "#8bc9eb"],
  ["lupine", "#fafafa", "#212121", "#3264eb"],
  ["matte-black", "#121212", "#bebebe", "#e68e0d"],
  ["miasma", "#222222", "#c2c2b0", "#78824b"],
  ["nord", "#2e3440", "#d8dee9", "#81a1c1"],
  ["retro-82", "#05182e", "#f6dcac", "#faa968"],
  ["ristretto", "#2c2525", "#e6d9db", "#f38d70"],
  ["rose-pine", "#faf4ed", "#575279", "#56949f"],
  ["solitude", "#101315", "#cacccc", "#798186"],
  ["starship", "#1c1c1e", "#f5f5f7", "#ff9f0a"],
  ["tokyo-night", "#1a1b26", "#a9b1d6", "#7aa2f7"],
  ["vantablack", "#000000", "#ffffff", "#8d8d8d"],
  ["white", "#ffffff", "#000000", "#6e6e6e"],
];

function tracer() {
  const texts: { text: string; x: number; y: number }[] = [];
  const fills: string[] = [];
  const strokes: string[] = [];
  const state: Record<string, unknown> = {};
  const moves: [number, number][] = [];
  const stack: [number, number][] = [];
  let [x, y] = [0, 0];
  const calls: Record<string, unknown> = {
    save: () => stack.push([x, y]),
    restore: () => ([x, y] = stack.pop() ?? [0, 0]),
    translate: (dx: number, dy: number) => moves.push(([x, y] = [x + dx, y + dy])),
    measureText: (text: string) => ({ width: text.length * 7 }),
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    fillText: (text: string, left: number, top: number) => texts.push({ text, x: x + left, y: y + top }),
    fill: () => fills.push(String(state.fillStyle)),
    stroke: () => strokes.push(String(state.strokeStyle)),
  };
  const cx = new Proxy(state, { get: (target, key: string) => calls[key] ?? (key in target ? target[key] : () => undefined) });
  return { cx: cx as never, texts, fills, strokes, moves };
}

const hitIds = (query: string) => searchHits(query, () => true).map((hit) => `${hit.section}:${hit.id}`);
const matchedSections = (query: string) => SECTIONS.filter((section) => sectionMatches(section, query)).map((section) => section.id);

describe("aresta-settings UX standard", () => {
  test("renamed labels stay searchable by their old words", () => {
    const corners = ["windows:corners_enabled", "windows:window_rounding", "windows:window_rounding_power"];
    const apps = ["keyboard:quit_enabled", "keyboard:shortcut_quit", "keyboard:cycle_enabled", "keyboard:shortcut_cycle"];
    const expected: Record<string, string[]> = {
      "window corner": corners,
      "window corner radius": ["windows:window_rounding"],
      "window border": ["windows:border_enabled", "windows:border_size", "windows:border_light_opacity", "windows:border_dark_opacity"],
      "window border width": ["windows:border_size"],
      "window title": ["traffic_lights_position", "traffic_light_size", "traffic_lights_grey_inactive", "traffic_light_icons_on_hover", "title_bar_tile_button", "title_bar_content", "title_align", "title_bars_always"].map((key) => `titlebars:${key}`),
      "window title alignment": ["titlebars:title_align"],
      "animation": ["quake:quake_style", "animations:transitions_enabled", "animations:Transition preview", "animations:transitions_style"],
      "sources": ["wallpaper:Add Folder", "wallpaper:Add Photo"],
      "keyboard": ["search:search_shortcuts", ...apps],
      "keyboard shortcuts": ["search:search_shortcuts", ...apps],
      "panel": [...["panels_translucent", "panels_blur", "panels_opacity", "panels_align_right"].map((key) => `appearance:${key}`), ...["control_center_halo", "cc_wifi", "cc_bluetooth", "cc_focus", "cc_display", "cc_sound", "cc_media"].map((key) => `controlcenter:${key}`)],
      "wi-fi in the menu bar": ["controlcenter:cc_bar_network"],
    };
    for (const [query, ids] of Object.entries(expected)) {
      expect([query, ...hitIds(query)]).toEqual([query, ...ids]);
      expect([query, ...matchedSections(query)]).toEqual([query, ...new Set(ids.map((id) => id.split(":")[0]))]);
    }
    expect(hitIds("shortcut").filter((id) => id.startsWith("switcher:"))).toEqual(["switcher:switcher_enabled", "switcher:shortcut_switcher_next", "switcher:shortcut_switcher_previous"]);
    expect(matchedSections("shortcut")).toEqual(["search", "switcher", "quake", "keyboard"]);
  });

  test("Control Center search tells the panel controls from the menu bar icons", async () => {
    for (const [name, control, icon] of [["Wi-Fi", "cc_wifi", "cc_bar_network"], ["Bluetooth", "cc_bluetooth", "cc_bar_bluetooth"], ["Sound", "cc_sound", "cc_bar_audio"]]) {
      const hits = searchHits(name, () => true).filter((hit) => hit.section === "controlcenter");
      expect(hits.map((hit) => [hit.id, hit.displayLabel])).toEqual([[control, name], [icon, `${name} in the menu bar`]]);
      for (const shown of [name, `${name} in the menu bar`]) {
        const app = await open("App.tsx", DESKTOP);
        await app.waitFor("text:Translucent panels");
        await app.type("label:Search", name);
        await app.press(`label:${shown} in Control Center`);
        await app.waitFor(`label:Found: ${shown}`);
        expect(app.shows(`role:switch[${name}]`) && app.shows(`role:switch[${name} in the menu bar]`)).toBe(true);
        const found: string[] = [];
        findNode(app.accessibility(), (n) => { if (String(n.name).startsWith("Found: ")) found.push(n.name); return false; });
        expect(found).toEqual([`Found: ${shown}`]);
      }
    }
  });

  test("Control Center and Quake follow the menu bar and their own switch", async () => {
    const pages = [
      { page: "Control Center", master: "Use the Aresta Control Center", option: "role:switch[Show panel frame]", preview: "label:Control Center preview", stock: ["Omarchy's individual bar icons", "Omarchy's bar"] },
      { page: "Quake Console", master: "Use the Aresta Quake console", option: "role:adjustable[Width]", preview: "label:Quake preview", stock: ["Omarchy's layout and slide", "Omarchy's layout and slide"] },
    ];
    for (const { page, master, option, preview, stock } of pages) {
      for (const [bar, own] of [[true, true], [true, false], [false, true], [false, false]]) {
        const app = await open("App.tsx", DESKTOP);
        await app.waitFor("text:Translucent panels");
        await app.press(`text:${page}`);
        await app.waitFor(preview);
        const free = page === "Quake Console";
        if (free) await app.press("role:radio[Free]");
        if (!own) await app.press(`role:switch[${master}]`);
        if (!bar) {
          await app.press("text:Menu Bar");
          await app.press("role:switch[Use the Aresta menu bar]");
          await app.press(`text:${page}`);
          await app.waitFor(preview);
        }
        const notice = "text:Needs the Aresta menu bar.";
        const go = "role:button[Go to Menu Bar]";
        expect(app.shows(notice)).toBe(!bar);
        expect(app.enabled(`role:switch[${master}]`)).toBe(bar);
        expect(app.enabled(option)).toBe(bar && own);
        expect(app.viewStyle(preview)?.opacity.toFixed(2)).toBe(!bar && own ? "0.40" : "1.00");
        if (free) {
          expect(app.enabled("role:button[Preview]")).toBe(bar && own);
          expect(app.shows("label:Move Quake horizontally")).toBe(bar && own);
        }
        if (!own) expect(app.shows(`text:${stock[bar ? 0 : 1]}`)).toBe(true);
        if (bar) continue;
        expect(app.enabled(go)).toBe(true);
        expect(app.viewStyle(go)?.opacity).toBe(1);
        await app.press(go);
        await app.waitFor("label:Menu bar preview");
        await app.press("role:switch[Use the Aresta menu bar]");
        await app.press(`text:${page}`);
        await app.waitFor(preview);
        expect(app.shows(notice)).toBe(false);
      }
    }
  });

  test("the title stays clear of the traffic lights in every arrangement", () => {
    const width = 302;
    for (const sample of ["Terminal", "Settings", "Files"]) {
      for (const traffic_lights_position of ["left", "right"]) {
        for (const title_align of ["left", "center", "right"]) {
          for (const title_bar_content of ["title", "icon", "both"]) {
            for (const large of [false, true]) {
              const s = { ...DEFAULTS, traffic_lights_position, title_align, title_bar_content, ...(large ? { traffic_light_size: 24, title_bar_tile_button: true } : {}) };
              const { cx, texts } = tracer();
              drawWindow(cx, { ...WINDOW, s, title: sample, w: width, h: 56 });
              const name = [sample, traffic_lights_position, title_align, title_bar_content, large].join();
              const title = texts.find((entry) => entry.text.length > 1);
              expect([name, title !== undefined]).toEqual([name, title_bar_content !== "icon"]);
              if (!title) continue;
              const lights = lightsRow(s, width);
              const [left, right] = [title.x, title.x + title.text.length * 7];
              const trailing = traffic_lights_position === "right";
              const whole = title.text === sample;
              expect([name, whole || (title.text.endsWith("…") && right - left >= 40)]).toEqual([name, true]);
              expect([name, trailing ? right < lights.x : left > lights.x + lights.w]).toEqual([name, true]);
              expect([name, left >= 0 && right <= width]).toEqual([name, true]);
              if (title_align !== "right") continue;
              const edge = trailing ? lights.x - 2 * (lights.y + DEFAULTS.border_size) : width - lights.x;
              expect([name, whole ? right === edge : right <= edge && right > edge - 7]).toEqual([name, true]);
            }
          }
        }
      }
    }
  });

  test("Omarchy's bar keeps its workspaces, clock and status icons apart", () => {
    for (const width of [334, 360, 420, 680]) {
      for (const battery of [true, false]) {
        const { cx, texts, moves } = tracer();
        drawStockBar(cx, previewProps({ battery, now: () => new Date(2026, 11, 23, 23, 50) }), width);
        const clock = texts.find((entry) => entry.text.includes(":"))!;
        const half = (clock.text.length * 7) / 2;
        const lastDesktop = texts.find((entry) => entry.text === "5")!;
        const icons = moves.filter(([x]) => x > width / 2).map(([x]) => x);
        const name = [width, battery].join();
        expect([name, clock.x, icons.length]).toEqual([name, width / 2, battery ? 5 : 4]);
        expect([name, clock.x - half >= lastDesktop.x + 4 + 8]).toEqual([name, true]);
        expect([name, clock.x + half + 8 <= Math.min(...icons)]).toEqual([name, true]);
        expect([name, Math.max(...icons) + 16 <= width]).toEqual([name, true]);
        if (width === 680) expect(clock.text).toBe("Wednesday 23:50");
      }
    }
  });

  test("App Switcher off shows Omarchy's workspaces instead of a dimmed strip", async () => {
    for (const t of FIXTURE_THEMES) {
      const run = (switcher_enabled: boolean) => {
        const trace = tracer();
        drawSwitcher(trace.cx, previewProps({ t, s: { ...DEFAULTS, switcher_enabled } }), 334, 190);
        return trace;
      };
      const [stock, aresta] = [run(false), run(true)];
      expect(aresta.texts.map((entry) => entry.text)).toEqual(["Terminal"]);
      expect(stock.texts.map((entry) => entry.text)).toEqual(["2", "3", "4", "5", "1", "3", "4", "5", "Super", "+", "Tab"]);
      expect([...stock.fills, ...stock.strokes].filter((color) => !/^#[0-9a-f]{6}$/i.test(color))).toEqual([]);
    }
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:App Switcher");
    await app.waitFor("label:App switcher preview");
    await app.waitFor("id:switcher-frost");
    await app.press("role:switch[Use the Aresta app switcher]");
    await app.waitFor("text:Omarchy's workspace shortcuts");
    expect(app.shows("id:switcher-frost")).toBe(false);
    expect(app.viewStyle("label:App switcher preview")?.opacity).toBe(1);
  });

  test("title bar states hover on their own and the theme preview keeps its windows", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(app.shows("id:lights-front") && app.shows("id:lights-back")).toBe(true);
    await app.press("text:Title Bars");
    await app.waitFor("label:Title bar preview");
    const rows = ["bar-focused", "bar-hover", "bar-unfocused"].map((id) => app.layout(`id:lights-${id}`)!);
    expect(rows.every((row, i) => i === 0 || row.y >= rows[i - 1].y + rows[i - 1].height)).toBe(true);
    expect(rows.every((row) => row.x === rows[0].x)).toBe(true);
    await app.press("role:switch[Use the Aresta title bars]");
    await app.waitFor("text:Omarchy's title bars");
    expect(app.shows("id:lights-bar-focused")).toBe(false);
  });

  test("the window preview shows both edges and a corner loupe that never clips", async () => {
    for (const width of [300, 334, 519, 520, 680]) {
      const { height, loupe, windows } = windowLayout(width);
      for (const box of [{ ...loupe, w: loupe.size, h: loupe.size }, ...windows]) expect(box.x >= 0 && box.x + box.w <= width && box.y + box.h <= height).toBe(true);
      const bottom = Math.max(...windows.map((o) => o.y + o.h));
      const right = Math.max(...windows.map((o) => o.x + o.w));
      expect(width < 520 ? loupe.y >= bottom : loupe.x >= right).toBe(true);
    }
    for (const t of FIXTURE_THEMES) {
      const edges = (focused: boolean, s: Settings) => {
        const { cx, fills } = tracer();
        drawWindow(cx, { ...WINDOW, t, s, focused, bare: true });
        return fills.at(-1);
      };
      const off = { ...DEFAULTS, windows_enabled: false };
      expect(edges(true, off)).toBe(t.accent);
      expect(edges(false, off)).toBe("rgba(89,89,89,0.667)");
      expect(edges(true, DEFAULTS)).toBe(edges(false, DEFAULTS));
      const loupe = (s: Settings) => {
        const { cx, fills, strokes } = tracer();
        drawCorner(cx, { s, t, x: 0, y: 0, size: 148, zoom: 4, ink: "#123456" });
        return { edge: fills.at(-1), arc: strokes.includes(t.accent) };
      };
      expect(loupe(off)).toEqual({ edge: t.accent, arc: false });
      expect(loupe(DEFAULTS)).toEqual({ edge: edges(true, DEFAULTS), arc: true });
    }
    for (const [size, height] of [[DESKTOP, 224], [PHONE, 412]] as const) {
      const app = await open("App.tsx", size);
      await app.waitFor("text:Translucent panels");
      if (size === PHONE) await app.press("text:More");
      await app.press("text:Windows");
      await app.waitFor("label:Window preview");
      expect(app.layout("label:Window preview")!.height).toBe(height + 24);
      await app.press("role:switch[Use the Aresta window style]");
      await app.waitFor("text:Omarchy's window style");
      expect(app.viewStyle("label:Window preview")?.opacity).toBe(1);
    }
  });

  test("links, muted text and the Doctor badge keep a 4.5 contrast on every theme", () => {
    for (const vars of [startTheme.cssVars.light, startTheme.cssVars.dark]) {
      for (const surface of [vars.background, vars.card, vars.popover]) expect(contrast(vars.link, surface) >= 4.5).toBe(true);
      expect(contrast(vars.primary, vars["primary-foreground"]) >= 4.5).toBe(true);
    }
    const live = OMARCHY_THEMES.map(([id, background, foreground, accent]) => ({ ...FIXTURE_THEMES[0], id, background, foreground, accent, light: luminance(background) > 0.5 }));
    for (const t of [...FIXTURE_THEMES, ...live]) {
      const { light } = createOmarchyThemeOverrides({ background: t.background, foreground: t.foreground, accent: t.accent, mode: t.light ? "light" : "dark" });
      const surfaces = [t.background, light.card ?? t.background, elevatedSurface(t)];
      const link = linkColor(t, surfaces, 4.5);
      for (const surface of surfaces) expect([t.id, contrast(link, surface) >= 4.5]).toEqual([t.id, true]);
      const secondary = [...surfaces, light.sidebar ?? t.background];
      const muted = mutedColor(t, secondary, 4.5);
      for (const surface of secondary) expect([t.id, contrast(muted, surface) >= 4.5]).toEqual([t.id, true]);
      expect([t.id, contrast(badgeInk(t), palette(t).accentText) >= 4.5]).toEqual([t.id, true]);
    }
    for (const amber of ["#c97400", "#e08600"]) expect(contrast("#151411", amber) >= 4.5).toBe(true);
    expect([inkOn("#ffffff"), inkOn("#000000")]).toEqual(["#000000", "#ffffff"]);
  });

  test("every section still restores each of its settings after regrouping", async () => {
    const rows = (id: string) => SECTIONS.find((section) => section.id === id)!.groups.flatMap((group) => group.rows);
    for (const [id, keys] of Object.entries(PAGES)) {
      const saved = rows(id).map((row) => row.key).filter((key) => key !== undefined && key in DEFAULTS);
      expect([id, ...saved.filter((key) => !keys.includes(key!))]).toEqual(id === "authorization" ? [id, "authorization_enabled"] : [id]);
      expect(restorePage(DEFAULTS, id)).toEqual(DEFAULTS);
    }
    expect(rows("search").find((row) => row.button === "Reset position")?.label).toBe("Position");
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Windows");
    await app.waitFor("text:Corners");
    await app.press("role:switch[Show window shadows]");
    await app.waitUntil(() => app.enabled("role:button[Restore Defaults]"));
    await app.press("role:button[Restore Defaults]");
    await app.waitUntil(() => node(app, "switch", "Show window shadows")?.checked === "true");
    expect(app.enabled("role:button[Restore Defaults]")).toBe(false);
  });

  test("Undo after Restore Defaults brings back the section's values", async () => {
    const app = await open("App.tsx", DESKTOP);
    const switched = (name: string, value: string) => app.waitUntil(() => node(app, "switch", name)?.checked === value);
    await app.press("text:Windows");
    await app.waitFor("text:Corners");
    expect(app.texts().includes("Defaults restored")).toBe(false);
    await app.press("role:switch[Show window shadows]");
    await app.press("role:switch[Rounded corners]");
    await app.waitUntil(() => app.enabled("role:button[Restore Defaults]"));
    const restore = async () => {
      await app.press("role:button[Restore Defaults]");
      await app.waitFor("text:Defaults restored");
      await switched("Show window shadows", "true");
      await switched("Rounded corners", "true");
    };
    await restore();
    await app.press("role:button[Undo]");
    await switched("Show window shadows", "false");
    await switched("Rounded corners", "false");
    expect(app.texts().includes("Defaults restored")).toBe(false);
    expect(app.enabled("role:button[Restore Defaults]")).toBe(true);

    await restore();
    await app.press("role:switch[Show window shadows]");
    await switched("Show window shadows", "false");
    expect(app.texts().includes("Defaults restored")).toBe(false);

    await restore();
    await app.press("text:Dock");
    await app.waitFor("label:Dock preview");
    expect(app.texts().includes("Defaults restored")).toBe(false);
    await app.press("text:Windows");
    await app.waitFor("text:Corners");
    expect(app.texts().includes("Defaults restored")).toBe(false);
    expect(node(app, "switch", "Show window shadows")?.checked).toBe("true");
  });

  test("Undo after Restore Defaults brings back the Appearance theme", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("role:button[Light theme]");
    await app.waitFor("label:Theme Nosferatu Light");
    await app.press("label:Theme Nosferatu Light");
    await app.waitFor("text:Nosferatu Light · L 0.88");
    await app.press("role:button[Restore Defaults]");
    await app.waitFor("text:Aresta Light · L 1.00");
    await app.press("role:button[Undo]");
    await app.waitFor("text:Nosferatu Light · L 0.88");
    expect(app.texts().includes("Defaults restored")).toBe(false);
  });

  describe("Undo on the host", () => {
    const [nosferatu, tokyo] = ["nosferatu-light", "tokyo-light"].map((id) => ({ ...FIXTURE_THEMES[0], id, name: id, light: true }));
    const snapOf = (own: Settings) => ({ ...HOST, settings: own, themes: [...FIXTURE_THEMES.filter((t) => t.id !== nosferatu.id), nosferatu, tokyo], current: nosferatu, currentName: nosferatu.id });
    const hostOf = (own: Settings) => {
      const host = backendOn({ [SETTINGS_FILE]: serialize(own), [THEME_NAME]: `${nosferatu.id}\n`, [`${THEMES}/${nosferatu.id}/colors.toml`]: "", [`${THEMES}/${tokyo.id}/colors.toml`]: "" });
      host.b.confirm(own);
      return { ...host, applied: () => host.commands().filter((line) => line.startsWith("omarchy-theme-set")).map((line) => line.split(" ")[1]), read: () => ({ ...DEFAULTS, ...readSettings(host.saved()) }) };
    };
    const restoreOn = (b: Backend, before: Settings, snap: HostSnapshot) => {
      const { next, retheme } = restorePlan(before, "appearance", { snap, live: nosferatu, wallpaper: "" });
      const plan = undoPlan(before, next, "appearance", nosferatu, b.preferences())!;
      return { next, retheme, plan, work: persistChanges(b, before, next) };
    };

    test("a live theme that was never saved comes back without becoming the preference", async () => {
      for (const light_theme of ["aresta-light", tokyo.id, ""]) {
        for (const appearance_auto of light_theme ? [false, true] : [false]) {
          const own: Settings = { ...DEFAULTS, light_theme, appearance_auto, panels_opacity: 20 };
          const snap = snapOf(own);
          const shown = bootState(snap, DEFAULTS).settings;
          expect(shown.light_theme).toBe(nosferatu.id);
          const { b, a, applied, read, said, reverts } = hostOf(own);
          const { next, plan, work } = restoreOn(b, shown, snap);
          expect([plan.values.light_theme, plan.saves.light_theme, plan.theme]).toEqual([nosferatu.id, light_theme, nosferatu.id]);
          await work;
          await b.idle();
          expect([read().light_theme, read().panels_opacity, read().appearance_auto]).toEqual(["aresta-light", 70, false]);
          expect(a.files.get(THEME_NAME)).toBe("aresta-light\n");
          await persistUndo(b, next, plan);
          await b.idle();
          expect([read().light_theme, read().panels_opacity, read().appearance_auto]).toEqual([light_theme || (appearance_auto ? "aresta-light" : ""), 20, appearance_auto]);
          expect(applied()).toEqual(["aresta-light", nosferatu.id]);
          expect([said.filter((message) => message.failed), reverts]).toEqual([[], []]);
        }
      }
    });

    test("a saved theme and a different live theme both come back", async () => {
      const own: Settings = { ...DEFAULTS, light_theme: tokyo.id, panels_opacity: 20 };
      for (const waits of [true, false]) {
        const { b, a, applied, read } = hostOf(own);
        const { next, plan, work } = restoreOn(b, own, snapOf(own));
        if (waits) await work;
        await persistUndo(b, next, plan);
        await Promise.all([work, b.idle()]);
        expect([read().light_theme, read().panels_opacity]).toEqual([tokyo.id, 20]);
        expect(a.files.get(THEME_NAME)).toBe(`${nosferatu.id}\n`);
        expect(applied().includes(tokyo.id)).toBe(false);
      }
    });

    test("a theme picked right after Undo wins", async () => {
      const own: Settings = { ...DEFAULTS, light_theme: tokyo.id };
      const { b, a, read } = hostOf(own);
      const { next, plan, work } = restoreOn(b, own, snapOf(own));
      await work;
      const undone = persistUndo(b, next, plan);
      await Promise.all([undone, b.change({ ...own, light_theme: "aresta-light" }, "light_theme")]);
      await b.idle();
      expect([read().light_theme, a.files.get(THEME_NAME)]).toEqual(["aresta-light", "aresta-light\n"]);
    });

    test("restoring only the live theme can be undone", async () => {
      const own: Settings = { ...DEFAULTS };
      const { b, a, read } = hostOf(own);
      const { next, retheme, plan } = restoreOn(b, own, snapOf(own));
      expect([retheme, plan]).toEqual(["light_theme", { values: {}, saves: { light_theme: "aresta-light" }, theme: nosferatu.id }]);
      await b.change(next, retheme!);
      await persistUndo(b, next, plan);
      expect([read().light_theme, a.files.get(THEME_NAME)]).toEqual(["aresta-light", `${nosferatu.id}\n`]);
    });

    test("preferences include saves that have not reached the file", async () => {
      const { b, a, read } = hostOf(DEFAULTS);
      const write = a.fs.write;
      const during: unknown[] = [];
      a.fs.write = async (path, data) => {
        during.push(b.preferences().light_theme);
        return write(path, data);
      };
      const saving = b.save({ light_theme: tokyo.id });
      expect(b.preferences().light_theme).toBe(tokyo.id);
      await saving;
      expect(during).toEqual([tokyo.id]);
      expect([b.preferences().light_theme, read().light_theme]).toEqual([tokyo.id, tokyo.id]);
    });

    test("a repeated Restore Defaults keeps the first values", () => {
      const own: Settings = { ...DEFAULTS, light_theme: tokyo.id, panels_opacity: 20 };
      const first = undoPlan(own, DEFAULTS, "appearance", nosferatu, own)!;
      expect(undoPlan(DEFAULTS, DEFAULTS, "appearance", nosferatu, DEFAULTS, first)).toEqual(first);
      expect(undoPlan(DEFAULTS, DEFAULTS, "appearance", FIXTURE_THEMES.find((t) => t.id === "aresta-light")!, DEFAULTS, first)).toBe(first);
      expect(undoPlan(DEFAULTS, DEFAULTS, "dock", nosferatu, DEFAULTS)).toBe(null);
    });
  });

  describe("Undo with settings.toml", () => {
    const own: Settings = { ...DEFAULTS, appearance_auto: true, appearance_auto_schedule: "custom", appearance_auto_light: "08:30", panels_opacity: 20 };
    const home = "/aresta-test";
    const file = `${home}/.config/aresta/settings.toml`;
    const disk = (a: MemoryActions) => readSettings(String(a.files.get(file)));
    const openSaved = async (settings: Settings) => {
      const a = memoryActions(home, { [file]: serialize(settings) });
      const app = await open("./App.tsx", {
        width: 1280,
        height: 860,
        platform: "linux",
        modules: {
          os: { homedir: home },
          "fs/promises": {
            readFile: (path: string) => a.fs.text(path),
            readdir: (path: string) => a.fs.list(path),
            writeFile: (path: string, data: string) => a.fs.write(path, data),
            rename: (from: string, to: string) => a.fs.rename(from, to),
            mkdir: async () => undefined,
            unlink: (path: string) => a.fs.remove(path),
          },
        },
      });
      return { app, a };
    };

    test("a saved time comes back when an unfinished one was on screen", async () => {
      const { app, a } = await openSaved(own);
      const time = () => app.value("label:Light at");
      await app.waitFor("label:Light at");
      await app.waitUntil(() => time() === "08:30");
      await app.clear("label:Light at");
      await app.type("label:Light at", "08:");
      await app.waitUntil(() => time() === "08:");
      expect(disk(a).appearance_auto_light).toBe("08:30");
      await app.press("role:button[Restore Defaults]");
      await app.waitFor("text:Defaults restored");
      await app.waitUntil(() => disk(a).appearance_auto_light === "07:00");
      await app.press("role:button[Undo]");
      await app.waitUntil(() => disk(a).appearance_auto_light === "08:30");
      expect(time()).toBe("08:");
      expect(app.texts().includes("Defaults restored")).toBe(false);
    });

    test("only an unfinished time falls back to the saved one", () => {
      const live = FIXTURE_THEMES.find((t) => t.id === DEFAULTS.light_theme)!;
      const saves = (light: string, dark: string, saved: Settings) => undoPlan({ ...DEFAULTS, appearance_auto_light: light, appearance_auto_dark: dark }, DEFAULTS, "appearance", live, { ...DEFAULTS, ...saved })?.saves;
      expect(saves("06:15", "2", { appearance_auto_light: "08:30", appearance_auto_dark: "21:00" })).toEqual({ appearance_auto_light: "06:15", appearance_auto_dark: "21:00" });
      expect(saves("08:", "19:00", {})).toEqual({});
    });

    test("a restore that could not be saved brings the values back and drops Undo", async () => {
      const { app, a } = await openSaved({ ...DEFAULTS, shadow_enabled: false });
      const switched = (value: string) => app.waitUntil(() => node(app, "switch", "Show window shadows")?.checked === value);
      await app.press("text:Windows");
      await app.waitFor("text:Corners");
      await switched("false");
      let refused = 0;
      a.fs.rename = async () => {
        refused++;
        throw new Error("disk full");
      };
      await app.press("role:button[Restore Defaults]");
      await app.waitUntil(() => refused === 1);
      await switched("false");
      await app.waitUntil(() => !app.shows("text:Defaults restored"));
      expect(app.shows("role:button[Undo]")).toBe(false);
      expect(disk(a).shadow_enabled).toBe(false);
    });

    test("Undo keeps the settings that a failed save did not revert", () => {
      const plan = { values: { panels_opacity: 20, light_theme: "tokyo-light" }, saves: { panels_opacity: 20, light_theme: "aresta-light" }, theme: "tokyo-light" };
      const rest = dropReverted(plan, { light_theme: "aresta-light" });
      expect(rest).toEqual({ values: { panels_opacity: 20 }, saves: { panels_opacity: 20 }, theme: null });
      expect(dropReverted(plan, { appearance_mode: "light" })).toEqual(plan);
      expect(dropReverted(rest, { panels_opacity: 20 })).toBe(null);
      expect(dropReverted(null, { panels_opacity: 20 })).toBe(null);
    });
  });

  test("Restore Defaults twice with a held shortcut keeps Undo for the first click", async () => {
    const app = await open("App.tsx", { ...DESKTOP, platform: "linux" });
    const record = async (label: string, keys: string) => {
      await app.press(`label:Edit ${label}`);
      await app.waitFor(`label:${label} shortcut`);
      for (let tries = 0; tries < 20 && !app.shows(`label:Edit ${label}`); tries++) {
        await wait(50);
        await app.keyboard.press(keys);
      }
      await app.waitFor(`label:Edit ${label}`);
    };
    await app.press("text:Shortcuts");
    await app.waitFor("label:Edit Quit app");
    await record("Quit app", "ctrl+alt+x");
    await app.press("text:App Switcher");
    await app.waitFor("label:Edit Switch apps");
    await record("Switch apps", "cmd+q");
    await app.press("text:Shortcuts");
    await app.waitFor("label:Edit Quit app");
    await app.press("role:switch[Use Cycle windows]");
    await app.waitUntil(() => node(app, "switch", "Use Cycle windows")?.checked === "false");
    for (let click = 0; click < 2; click++) {
      await app.press("role:button[Restore Defaults]");
      await app.waitUntil(() => node(app, "switch", "Use Cycle windows")?.checked === "true");
      await app.waitFor("text:Defaults restored");
      expect(app.texts().some((text) => text.includes("already in use"))).toBe(true);
      expect(app.enabled("role:button[Restore Defaults]")).toBe(true);
    }
    await app.press("role:button[Undo]");
    await app.waitUntil(() => node(app, "switch", "Use Cycle windows")?.checked === "false");
    expect(app.texts().includes("Defaults restored")).toBe(false);
  });

  test("switching authorization dismisses Undo", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.press("text:Authorization");
    await app.waitFor("text:Command details");
    await app.press("role:switch[Show the original system message]");
    await app.waitUntil(() => app.enabled("role:button[Restore Defaults]"));
    await app.press("role:button[Restore Defaults]");
    await app.waitFor("text:Defaults restored");
    await app.press("role:switch[Use the Aresta authorization dialog]");
    await app.waitUntil(() => node(app, "switch", "Use the Aresta authorization dialog")?.checked === "false");
    expect(app.texts().includes("Defaults restored")).toBe(false);
  });

  test("the Desktops note describes the preview only while it shows desktops", async () => {
    const plain = "Desktops are the Hyprland workspaces of this monitor.";
    const full = `${plain} In the preview: desktop 2 is current, 1 and 4 have windows, 3 and 5 are empty.`;
    const app = await open("App.tsx", DESKTOP);
    await app.press("text:Menu Bar");
    await app.waitFor("text:Desktops");
    const shows = (text: string) => app.waitUntil(() => app.texts().includes(text));
    await shows(plain);
    expect(app.texts().includes(full)).toBe(false);
    await app.press("role:switch[Show desktops in the menu bar]");
    await shows(full);
    expect(app.texts().includes(plain)).toBe(false);
    await app.press("role:switch[Show desktops in the menu bar]");
    await shows(plain);
    expect(app.texts().includes(full)).toBe(false);
  });

  test("an auto-hidden Dock leaves a handle and a caption in the preview", async () => {
    const [w, h] = [680, 150];
    const handles = (s: Settings, motion: object) => {
      const found: number[][] = [];
      const colors: string[] = [];
      const cx = new Proxy({} as Record<string, unknown>, {
        get: (target, key: string) => (key === "roundRect" ? (x: number, y: number, width: number, height: number) => (y > h - 12 && height < 8 && width > 100 ? found.push([x, y, width, height]) : undefined) : key in target ? target[key] : () => undefined),
        set: (target, key: string, value) => {
          if (key === "strokeStyle" && found.length) colors.push(value);
          target[key] = value;
          return true;
        },
      });
      drawDock(cx as never, previewProps({ s, motion }), w, h);
      for (const [x, y, width, height] of found) expect([x >= 1, x + width <= w - 1, y + height <= h - 1]).toEqual([true, true, true]);
      return { count: found.length, color: colors[0] };
    };
    const auto = { ...DEFAULTS, dock_autohide: true };
    const at = (hidden: number) => ({ dockHidden: () => hidden });
    expect(handles(auto, at(1)).count).toBe(2);
    expect(handles(auto, at(0)).count).toBe(0);
    expect(handles(DEFAULTS, at(1)).count).toBe(0);
    expect(handles({ ...auto, plugin_dock: false }, at(1)).count).toBe(0);
    expect(handles(auto, at(0.5)).color === handles(auto, at(1)).color).toBe(false);
    const motion = createPreviewMotion(() => auto);
    motion.moveDock(true, false);
    const hover = dockHover(previewProps({ s: auto, motion }));
    hover.onMouseEnter();
    for (let i = 0; i < 400 && motion.dockHidden() > 0; i++) await wait(5);
    expect(handles(auto, motion).count).toBe(0);
    hover.onMouseLeave();
    for (let i = 0; i < 400 && motion.dockHidden() < 1; i++) await wait(5);
    expect(handles(auto, motion).count).toBe(2);

    const caption = "Hover the preview to show the hidden Dock";
    expect([dockCaption(auto), dockCaption(DEFAULTS), dockCaption({ ...auto, plugin_dock: false })]).toEqual([caption, "", "Omarchy's dock"]);
    const app = await open("App.tsx", DESKTOP);
    await app.press("text:Dock");
    await app.waitFor("label:Dock preview");
    expect(app.texts().includes(caption)).toBe(false);
    await app.press("role:switch[Automatically hide and show the Dock]");
    await app.waitFor(`text:${caption}`);
    await app.press("role:switch[Use the Aresta Dock]");
    await app.waitFor("text:Omarchy's dock");
    expect(app.texts().includes(caption)).toBe(false);
  });

  test("the theme rows count installed themes in the right number", async () => {
    const [light, dark] = [FIXTURE_THEMES.find((t) => t.light)!, FIXTURE_THEMES.find((t) => !t.light)!];
    expect([themeCount([light], false), themeCount([light, light], false), themeCount([light], true), themeCount([light, dark], true)]).toEqual(["1 light theme installed", "2 light themes installed", "0 dark themes installed", "1 dark theme installed"]);
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor(`text:${themeCount(FIXTURE_THEMES, false)}`);
    await app.waitFor(`text:${themeCount(FIXTURE_THEMES, true)}`);
  });

  test("every sidebar icon has its own colour and a readable white glyph", () => {
    const order = SECTIONS.map((section) => SECTION_ICONS[section.id as keyof typeof SECTION_ICONS].color);
    expect(new Set(order).size).toBe(order.length);
    const channels = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
    order.forEach((color, i) => {
      expect([color, contrast(color, "#ffffff") >= 3]).toEqual([color, true]);
      if (i === 0) return;
      const previous = channels(order[i - 1]);
      expect([order[i - 1], color, Math.hypot(...channels(color).map((value, at) => value - previous[at])) >= 80]).toEqual([order[i - 1], color, true]);
    });
  });

  test("values and units read the same in every control", async () => {
    expect([rangeText(29, "px"), rangeText(24, "px"), rangeText(180, "ms"), rangeText(50, "%"), rangeText(3.1, undefined, 0.1), rangeText(4)]).toEqual(["29 px", "24 px", "180 ms", "50%", "3.1", "4"]);
    const app = await open("App.tsx", DESKTOP);
    const pages: [string, string, string[]][] = [
      ["Menu Bar", "text:Desktops", ["29 px", "28 px", "50%", "120%"]],
      ["Windows", "text:Corners", ["24 px", "1 px"]],
      ["Quake Console", "text:Default app", ["24 px", "180 ms", "60%"]],
    ];
    for (const [page, ready, values] of pages) {
      await app.press(`text:${page}`);
      await app.waitFor(ready);
      const texts = app.texts();
      expect([page, ...values.filter((value) => !texts.includes(value))]).toEqual([page]);
      expect([page, ...texts.filter((text) => /\d(px|ms)\b|\d %/.test(text))]).toEqual([page]);
    }
  });
});

describe("Restore Omarchy defaults and bar-off handling", () => {
  test("switching the menu bar clears bar-off so the chosen bar stays visible", async () => {
    expect(manifest.capabilities.process.execute.includes("omarchy-toggle-bar")).toBe(true);
    const flag = `${HOME}/.local/state/omarchy/toggles/bar-off`;
    const { a, b, commands } = backendOn({ [flag]: "", ...manifestOf(BAR) });
    await b.change({ ...DEFAULTS, plugin_bar: false }, "plugin_bar");
    await b.idle();
    expect(a.files.has(flag)).toBe(false);
    expect(commands()).toEqual(["omarchy-toggle-bar off", "omarchy-plugin-enable omarchy.bar", "hyprctl reload"]);

    a.files.set(flag, "");
    a.log.length = 0;
    await b.change({ ...DEFAULTS, plugin_bar: true }, "plugin_bar");
    await b.idle();
    expect(a.files.has(flag)).toBe(false);
    expect(commands()).toEqual(["omarchy-toggle-bar off", `omarchy-plugin-enable ${BAR}`, "hyprctl reload"]);
  });

  test("a layout backup failure leaves the desktop and the settings file alone", async () => {
    const original = serialize({ ...DEFAULTS, dock_size: 46 });
    const { a, b, commands, saved, said } = backendOn({ [SETTINGS_FILE]: original });
    a.replies["aresta-shell-defaults"] = { code: 1, stderr: "backup failed" };
    expect(await b.restoreOmarchyDefaults(() => DEFAULTS)).toBe(undefined);
    expect(saved()).toBe(original);
    expect(commands()).toEqual(["aresta-shell-defaults backup aresta-settings-20261222-140000.toml"]);
    expect(said[0].failed).toBe(true);
  });

  test("Restore Omarchy defaults backs up, disables all Aresta features and plugins, and Undo brings them back", async () => {
    const switcher = `${BAR}.switcher`;
    const polkit = `${BAR}.polkit`;
    const backupDir = `${HOME}/.local/state/aresta/polkit/backup-1`;
    const flag = `${HOME}/.local/state/omarchy/toggles/bar-off`;
    const custom: Settings = { ...DEFAULTS, dock_size: 46, bar_height: 34, appearance_auto: true, quake_enabled: true, dark_theme: "nosferatu", bar_desktops: true, shortcut_quit: "SUPER + X", search_position: ["DP-1:1,2"] };
    const tree: Record<string, string> = {
      [SETTINGS_FILE]: serialize(custom),
      [THEME_NAME]: "nosferatu",
      ["/usr/share/omarchy/themes/tokyo-night/backgrounds/0-liftoff.webp"]: "demo",
      [`${HOME}/Pictures/current.webp`]: "old",
      [SHELL_FILE]: JSON.stringify({ bar: { id: BAR }, plugins: [DOCK, MENU, switcher, ANIMATIONS], disabledPlugins: [] }),
      [flag]: "",
      ...manifestOf(BAR),
      ...manifestOf(DOCK),
      ...manifestOf(MENU),
      ...manifestOf(switcher),
      ...manifestOf(ANIMATIONS),
      [`${backupDir}/aresta-polkit`]: "#!/bin/sh\n",
      [`${backupDir}/plugin/manifest.json`]: "{}",
    };
    const { a, b, commands, saved, said } = backendOn(tree, (host) => {
      host.links.set(`${HOME}/.local/state/omarchy/current/background`, `${HOME}/Pictures/current.webp`);
      host.links.set(`${HOME}/.local/state/aresta/polkit/current`, backupDir);
      host.links.set(`${PLUGINS}/${polkit}`, `${backupDir}/plugin`);
      host.replies["omarchy-plugin-list --json"] = () => {
        const enabled = (id: string) => {
          if (id === polkit) return !a.log.includes("aresta-polkit disable") || a.log.lastIndexOf("aresta-polkit enable") > a.log.lastIndexOf("aresta-polkit disable");
          return true;
        };
        return {
          stdout: JSON.stringify([
            { id: BAR, enabled: true },
            { id: DOCK, enabled: true },
            { id: MENU, enabled: true },
            { id: switcher, enabled: true },
            { id: ANIMATIONS, enabled: true },
            { id: polkit, enabled: enabled(polkit), clonedFrom: "omarchy.polkit" },
            { id: "omarchy.polkit", enabled: !enabled(polkit) },
          ]),
        };
      };
    });

    const result = await b.restoreOmarchyDefaults(() => custom);
    expect(result).toBeTruthy();
    expect(a.files.has(flag)).toBe(false);

    const written = readSettings(saved());
    for (const key of Object.keys(OMARCHY_SAVED_OFF)) expect([key, written[key]]).toEqual([key, false]);
    expect(written).toEqual(readSettings(serialize({ ...DEFAULTS, ...OMARCHY_SAVED_OFF })));
    expect(a.files.get(THEME_NAME)).toBe("tokyo-night");
    expect(result!.settings.dark_theme).toBe("tokyo-night");
    expect(written.dark_theme).toBe("aresta-dark");

    const backupFile = `${HOME}/.config/aresta/backups/aresta-settings-20261222-140000.toml`;
    const backup = parseBackup(String(a.files.get(backupFile)));
    expect("errors" in backup ? backup.errors : [backup.settings.dock_size, backup.settings.windows_enabled, backup.settings.appearance_auto]).toEqual([46, true, true]);

    expect(commands().filter((cmd) => !cmd.startsWith("omarchy-plugin-list"))).toEqual([
      "aresta-shell-defaults backup aresta-settings-20261222-140000.toml",
      "omarchy-toggle-bar off",
      "omarchy-plugin-enable omarchy.bar",
      `omarchy-plugin-disable ${DOCK}`,
      `omarchy-plugin-disable ${MENU}`,
      `omarchy-plugin-disable ${switcher}`,
      `omarchy-plugin-disable ${ANIMATIONS}`,
      "aresta-shell-defaults reset aresta-settings-20261222-140000.toml",
      "aresta-polkit disable",
      "hyprctl reload",
      "aresta-shell-defaults theme tokyo-night",
      "omarchy-theme-bg-set /usr/share/omarchy/themes/tokyo-night/backgrounds/0-liftoff.webp",
    ]);
    expect(said[said.length - 1].text).toBe("Omarchy defaults restored");
    expect(result!.undo.authorization).toBe(true);

    a.links.delete(`${HOME}/.local/state/omarchy/current/background`);
    a.log.length = 0;
    a.replies["omarchy-plugin-list --json"] = () => ({
      stdout: JSON.stringify([
        { id: BAR, enabled: false },
        { id: DOCK, enabled: false },
        { id: MENU, enabled: false },
        { id: switcher, enabled: false },
        { id: ANIMATIONS, enabled: false },
        { id: polkit, enabled: false, clonedFrom: "omarchy.polkit" },
        { id: "omarchy.polkit", enabled: true },
      ]),
    });

    const undone = await b.undoOmarchyDefaults(result!.undo, () => result!.settings);
    expect(undone).toBeTruthy();
    const restored = readSettings(saved());
    expect([restored.windows_enabled, restored.traffic_lights_enabled, restored.panels_blur, restored.appearance_auto, restored.dock_size]).toEqual([true, true, true, true, 46]);
    expect(commands().filter((cmd) => !cmd.startsWith("omarchy-plugin-list"))).toEqual([
      `omarchy-plugin-enable ${BAR}`,
      `omarchy-plugin-enable ${DOCK}`,
      `omarchy-plugin-enable ${MENU}`,
      `omarchy-plugin-enable ${switcher}`,
      `omarchy-plugin-enable ${ANIMATIONS}`,
      "aresta-shell-defaults undo aresta-settings-20261222-140000.toml",
      "omarchy-toggle-bar on",
      "aresta-polkit enable",
      "hyprctl reload",
      "aresta-shell-defaults theme nosferatu",
      `omarchy-theme-bg-set ${HOME}/Pictures/current.webp`,
    ]);
    expect(said[said.length - 1].text).toBe("Previous Aresta settings restored");
  });

  test("Doctor exposes Restore Omarchy defaults, finds it in search, and supports Undo", async () => {
    expect(searchHits("Restore Omarchy defaults", () => true).some((hit) => hit.section === "doctor")).toBe(true);
    expect(atOmarchyDefaults(DEFAULTS, FIXTURE_SNAPSHOT, "on")).toBe(false);
    expect(atOmarchyDefaults({ ...DEFAULTS, ...OMARCHY_SAVED_OFF, ...OMARCHY_PLUGIN_OFF, dark_theme: "tokyo-night", authorization_enabled: false }, FIXTURE_SNAPSHOT, "off")).toBe(true);

    const app = await open("App.tsx", DESKTOP);
    await app.press("text:Doctor");
    await app.waitFor("role:button[Restore Omarchy defaults]");
    expect(app.enabled("role:button[Restore Omarchy defaults]")).toBe(true);
    expect(app.shows("label:Undo Restore Omarchy defaults")).toBe(false);

    await app.press("role:button[Restore Omarchy defaults]");
    await app.waitFor("label:Undo Restore Omarchy defaults");
    expect(app.enabled("role:button[Restore Omarchy defaults]")).toBe(false);

    await app.press("text:Menu Bar");
    await app.press("role:switch[Use the Aresta menu bar]");
    await app.press("text:Doctor");
    await app.waitFor("label:Undo Restore Omarchy defaults");
    await app.press("label:Undo Restore Omarchy defaults");
    await app.waitFor("text:Previous Aresta settings restored");
    expect(app.enabled("role:button[Restore Omarchy defaults]")).toBe(true);
    expect(app.shows("label:Undo Restore Omarchy defaults")).toBe(false);
  });
});
