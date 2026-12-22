export type Value = string | number | boolean;
export type Settings = Record<string, Value>;

export interface OmarchyTheme {
  id: string;
  name: string;
  background: string;
  foreground: string;
  accent: string;
  ansi: string[];
  light: boolean;
}

export interface Option {
  value: string;
  label: string;
}

export type Requires = string | { plugin?: string; flag?: string; authorization?: boolean };

export interface Row {
  type: string;
  label: string;
  hint?: string;
  key?: string;
  requires?: Requires;
  options?: Option[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  keys?: string[];
  plugin?: string;
  button?: string;
}

export interface Group {
  title?: string;
  requires?: Requires;
  warning?: string;
  note?: string;
  rows: Row[];
}

export interface Section {
  id: string;
  name: string;
  block: number;
  groups: Group[];
  terms?: string[];
}

export interface DoctorCheck {
  id: string;
  category: string;
  label: string;
  detail: string;
  level: "ok" | "warn" | "err";
}

export const FIXTURE_THEMES: OmarchyTheme[] = [
  { id: "aresta-light", name: "Aresta Light", background: "#ffffff", foreground: "#272727", accent: "#007aff", light: true, ansi: ["#d70015", "#c93400", "#a05a00", "#248a3d", "#0071a4", "#0040dd", "#ad3bb5"] },
  { id: "nosferatu-light", name: "Nosferatu Light", background: "#f4f1ea", foreground: "#2a2d31", accent: "#9a8058", light: true, ansi: ["#c2413a", "#c9661a", "#a07a12", "#5b7a3a", "#3f8a92", "#476d8f", "#9c4f74"] },
  { id: "aresta-dark", name: "Aresta Dark", background: "#1e1e1e", foreground: "#dddddd", accent: "#0a84ff", light: false, ansi: ["#ff453a", "#ff9f0a", "#ffd60a", "#32d74b", "#64d2ff", "#0a84ff", "#bf5af2"] },
  { id: "nosferatu", name: "Nosferatu", background: "#17191b", foreground: "#d2d0cb", accent: "#ee9440", light: false, ansi: ["#e0605a", "#ee9440", "#d8b45a", "#8fb36a", "#6ab0b6", "#7a9ccc", "#c08ab0"] },
];

export const DEFAULTS: Settings = {
  appearance_mode: "light",
  appearance_auto: false,
  appearance_auto_schedule: "solar",
  appearance_auto_light: "07:00",
  appearance_auto_dark: "19:00",
  light_theme: "aresta-light",
  dark_theme: "aresta-dark",
  panels_translucent: true,
  panels_blur: true,
  panels_opacity: 70,
  panels_align_right: true,
  wallpaper_keep: false,
  plugin_bar: true,
  plugin_dock: true,
  plugin_search: true,
  bar_desktops: true,
  bar_desktops_position: "left",
  bar_desktops_style: "numbers",
  bar_desktops_occupied_only: false,
  bar_opacity: 100,
  bar_height: 28,
  status_icon_scale: 100,
  status_item_space: 32,
  clock_format: "ddd d MMM  HH:mm",
  dock_size: 48,
  dock_magnification: true,
  dock_autohide: false,
  dock_indicators: true,
  dock_recents: true,
  search_size: 100,
  search_selection: "accent",
  search_filters: true,
  search_menu_on_open: true,
  search_shortcuts: true,
  search_movable: false,
  traffic_lights_enabled: true,
  title_bars_always: false,
  traffic_lights_position: "left",
  traffic_lights_grey_inactive: true,
  traffic_light_icons_on_hover: true,
  title_bar_content: "title",
  title_align: "center",
  title_bar_tile_button: false,
  traffic_light_size: 14,
  windows_enabled: true,
  corners_enabled: true,
  window_rounding: 12,
  window_rounding_power: 4,
  border_enabled: true,
  border_size: 1,
  border_light_opacity: 8,
  border_dark_opacity: 15,
  shadow_enabled: true,
  shadow_range: 30,
  shadow_offset: 10,
  shadow_active_opacity: 25,
  shadow_inactive_opacity: 12,
  control_center_enabled: true,
  control_center_halo: true,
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
  switcher_enabled: true,
  shortcut_switcher_next: "Super+Tab",
  shortcut_switcher_previous: "Super+Shift+Tab",
  quake_expand: true,
  quake_app: "Terminal",
  quake_position: "center",
  quake_width: 70,
  quake_height: 60,
  quake_radius: 16,
  quake_style: "dynamic",
  quake_duration: 280,
  quake_match_window: true,
  quake_enabled: false,
  shortcut_quake_toggle: "Super+Alt+`",
  shortcut_quake_move: "Super+Shift+`",
  transitions_enabled: true,
  transitions_style: "crossfade",
  authorization_enabled: true,
  authorization_original: false,
  authorization_ai: false,
  authorization_summary: false,
  quit_enabled: true,
  shortcut_quit: "Super+Q",
  cycle_enabled: true,
  shortcut_cycle: "Super+`",
};

const positions: Option[] = [{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }];

export const SECTIONS: Section[] = [
  { id: "appearance", name: "Appearance", block: 1, groups: [
    { title: "Appearance", note: "Each list shows only themes of its mode. \"Aresta Light\" and \"Aresta Dark\" are the defaults.", rows: [
      { type: "appearance_preview", label: "Appearance preview" },
      { type: "appearance", label: "Appearance", hint: "Auto follows sunrise and sunset, or your own times" },
      { type: "schedule", key: "appearance_auto_schedule", label: "Schedule", options: [{ value: "solar", label: "Sunset to Sunrise" }, { value: "custom", label: "Custom" }] },
      { type: "time", key: "appearance_auto_light", label: "Light at" },
      { type: "time", key: "appearance_auto_dark", label: "Dark at" },
      { type: "theme", key: "light_theme", label: "Light theme" },
      { type: "theme", key: "dark_theme", label: "Dark theme" },
    ] },
    { title: "Panels", rows: [
      { type: "toggle", key: "panels_translucent", label: "Translucent panels", hint: "Translucent background for Control Center, Aresta Search and the app switcher" },
      { type: "toggle", key: "panels_blur", requires: "panels_translucent", label: "Blur behind panels", hint: "Frosted glass behind Menu Bar, Dock, Aresta Search, Control Center and App Switcher" },
      { type: "slider", key: "panels_opacity", requires: "panels_translucent", label: "Panel background opacity", min: 30, max: 100, step: 5, unit: "%" },
      { type: "toggle", key: "panels_align_right", label: "Align panels to right corner", hint: "Open Control Center and hidden status panels in the top-right corner" },
    ] },
  ] },
  { id: "wallpaper", name: "Wallpaper", block: 1, groups: [
    { rows: [
      { type: "info", label: "Current wallpaper", hint: "From the active Omarchy theme" },
      { type: "toggle", key: "wallpaper_keep", label: "Keep this wallpaper when the theme changes", hint: "Off: your light and dark themes show the matching wallpaper. Other themes show their own." },
    ] },
    { title: "Sources", rows: [{ type: "button", label: "Add Photo", hint: "Add Folder", button: "Add Photo" }] },
  ] },
  { id: "menubar", name: "Menu Bar", block: 1, groups: [
    { rows: [{ type: "toggle", key: "plugin_bar", label: "Use the Aresta menu bar", hint: "Off brings back the Omarchy bar" }] },
    { title: "Desktops", requires: { plugin: "plugin_bar" }, note: "Desktops are the Hyprland workspaces of this monitor. In the preview: desktop 2 is current, 1 and 4 have windows, 3 and 5 are empty.", rows: [
      { type: "toggle", key: "bar_desktops", label: "Show desktops in the menu bar", hint: "Click a desktop to go there. Scroll over the row to move to the next one." },
      { type: "segment", key: "bar_desktops_position", label: "Position", options: positions },
      { type: "segment", key: "bar_desktops_style", label: "Style", options: [{ value: "numbers", label: "Numbers" }, { value: "dots", label: "Dots" }] },
      { type: "toggle", key: "bar_desktops_occupied_only", label: "Only desktops with windows", hint: "The current desktop always shows" },
    ] },
    { requires: { plugin: "plugin_bar" }, rows: [{ type: "slider", key: "bar_opacity", label: "Menu bar background opacity", hint: "Uses your theme background color", min: 0, max: 100, step: 5, unit: "%" }] },
    { title: "Size", requires: { plugin: "plugin_bar" }, rows: [
      { type: "stepper", key: "bar_height", label: "Menu bar height", min: 20, max: 48, unit: "px" },
      { type: "slider", key: "status_icon_scale", label: "Status icon size", min: 100, max: 150, step: 5, unit: "%" },
      { type: "stepper", key: "status_item_space", label: "Space per status item", min: 20, max: 60, unit: "px" },
    ] },
    { title: "Clock", requires: { plugin: "plugin_bar" }, rows: [{ type: "text", key: "clock_format", label: "Clock format", hint: "Qt date format, like ddd d MMM  HH:mm" }] },
  ] },
  { id: "dock", name: "Dock", block: 1, groups: [
    { note: "Drag a pinned app to reorder it. Right-click an app to keep it in the Dock or remove it. Minimized windows show next to the Trash.", rows: [
      { type: "toggle", key: "plugin_dock", label: "Use the Aresta Dock", hint: "Off brings back the Omarchy dock" },
      { type: "slider", requires: { plugin: "plugin_dock" }, key: "dock_size", label: "Size", min: 32, max: 80, step: 2, unit: "px" },
      { type: "toggle", requires: { plugin: "plugin_dock" }, key: "dock_magnification", label: "Magnification", hint: "Icons grow under the pointer" },
      { type: "toggle", requires: { plugin: "plugin_dock" }, key: "dock_autohide", label: "Automatically hide and show the Dock", hint: "Move the pointer to the bottom edge to show it" },
      { type: "toggle", requires: { plugin: "plugin_dock" }, key: "dock_indicators", label: "Show indicators for open applications" },
      { type: "toggle", requires: { plugin: "plugin_dock" }, key: "dock_recents", label: "Show recent apps in Dock", hint: "The last 3 apps that are not pinned" },
    ] },
  ] },
  { id: "search", name: "Search", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "plugin_search", label: "Use Aresta Search" },
      { type: "slider", requires: { plugin: "plugin_search" }, key: "search_size", label: "Size", min: 80, max: 150, step: 10, unit: "%" },
      { type: "segment", requires: { plugin: "plugin_search" }, key: "search_selection", label: "Selection color", options: [{ value: "accent", label: "Accent" }, { value: "neutral", label: "Neutral" }] },
      { type: "toggle", requires: { plugin: "plugin_search" }, key: "search_filters", label: "Show filters", hint: "Buttons under the search field. Ctrl+1 to Ctrl+9 work either way." },
      { type: "toggle", requires: { plugin: "plugin_search" }, key: "search_menu_on_open", label: "Show menu on open", hint: "Off opens only the search field until you type" },
      { type: "toggle", requires: { plugin: "plugin_search" }, key: "search_shortcuts", label: "Show shortcuts", hint: "Keyboard hints at the bottom of the card" },
      { type: "toggle", requires: { plugin: "plugin_search" }, key: "search_movable", label: "Movable", hint: "Drag the card to move it, or its top or bottom edge to change its height. It opens that way next time." },
      { type: "button", requires: { plugin: "plugin_search" }, label: "Position", hint: "Saved for each display", button: "Reset position" },
    ] },
  ] },
  { id: "titlebars", name: "Title Bars", block: 1, groups: [
    { rows: [{ type: "toggle", key: "traffic_lights_enabled", label: "Use the Aresta title bars" }] },
    { title: "Windows", rows: [
      { type: "toggle", key: "title_bars_always", requires: "traffic_lights_enabled", label: "Always show title bars", hint: "Show on tiled windows too, not only on floating workspaces" },
      { type: "segment", key: "traffic_lights_position", requires: "traffic_lights_enabled", label: "Button position", options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }] },
      { type: "toggle", key: "traffic_lights_grey_inactive", requires: "traffic_lights_enabled", label: "Grey traffic lights on unfocused windows" },
      { type: "toggle", key: "traffic_light_icons_on_hover", requires: "traffic_lights_enabled", label: "Show icons in traffic lights on hover" },
      { type: "segment", key: "title_bar_content", requires: "traffic_lights_enabled", label: "Title bar shows", options: [{ value: "title", label: "Title" }, { value: "app", label: "App name" }, { value: "none", label: "Nothing" }] },
      { type: "select", key: "title_align", requires: "traffic_lights_enabled", label: "Window title alignment", options: positions },
      { type: "toggle", key: "title_bar_tile_button", requires: "traffic_lights_enabled", label: "Show the tile button", hint: "A grey button after the traffic lights that tiles the window" },
      { type: "stepper", key: "traffic_light_size", requires: "traffic_lights_enabled", label: "Traffic light size", min: 8, max: 24, unit: "px" },
    ] },
  ] },
  { id: "windows", name: "Windows", block: 1, groups: [
    { rows: [{ type: "toggle", key: "windows_enabled", label: "Use the Aresta window style", hint: "Off brings back Omarchy's windows" }] },
    { title: "Window Corners", requires: "windows_enabled", rows: [
      { type: "toggle", key: "corners_enabled", label: "Rounded corners", hint: "Off brings back Omarchy's square corners" },
      { type: "slider", key: "window_rounding", requires: "corners_enabled", label: "Window corner radius", min: 0, max: 24, step: 1, unit: "px" },
      { type: "slider", key: "window_rounding_power", requires: "corners_enabled", label: "Window corner shape", hint: "2 is a circle arc, 4 is a squircle", min: 2, max: 5, step: 0.1 },
    ] },
    { title: "Window Border", requires: "windows_enabled", rows: [
      { type: "toggle", key: "border_enabled", label: "Thin neutral border", hint: "Off brings back Omarchy's colored border" },
      { type: "stepper", key: "border_size", requires: "border_enabled", label: "Window border width", min: 0, max: 8, unit: "px" },
      { type: "slider", key: "border_light_opacity", requires: "border_enabled", label: "Border opacity, light themes", min: 0, max: 100, step: 1, unit: "%" },
      { type: "slider", key: "border_dark_opacity", requires: "border_enabled", label: "Border opacity, dark themes", min: 0, max: 100, step: 1, unit: "%" },
    ] },
    { title: "Window Shadow", requires: "windows_enabled", rows: [
      { type: "toggle", key: "shadow_enabled", label: "Show window shadows" },
      { type: "slider", key: "shadow_range", requires: "shadow_enabled", label: "Shadow size", min: 0, max: 60, step: 1, unit: "px" },
      { type: "stepper", key: "shadow_offset", requires: "shadow_enabled", label: "Shadow vertical offset", min: 0, max: 40, unit: "px" },
      { type: "slider", key: "shadow_active_opacity", requires: "shadow_enabled", label: "Shadow strength, focused window", min: 0, max: 100, step: 1, unit: "%" },
      { type: "slider", key: "shadow_inactive_opacity", requires: "shadow_enabled", label: "Shadow strength, unfocused window", min: 0, max: 100, step: 1, unit: "%" },
    ] },
  ] },
  { id: "controlcenter", name: "Control Center", block: 1, groups: [
    { requires: { plugin: "plugin_bar" }, warning: "Control Center needs the Aresta menu bar. Turn on \"Use the Aresta menu bar\" in Menu Bar.", rows: [{ type: "toggle", key: "control_center_enabled", label: "Use Control Center" }] },
    { title: "Panel", requires: { plugin: "plugin_bar" }, rows: [
      { type: "toggle", key: "control_center_halo", requires: "control_center_enabled", label: "Show panel frame", hint: "Subtle backdrop frame around the floating controls" },
      { type: "toggle", key: "cc_wifi", requires: "control_center_enabled", label: "Wi-Fi" },
      { type: "toggle", key: "cc_bluetooth", requires: "control_center_enabled", label: "Bluetooth" },
      { type: "toggle", key: "cc_focus", requires: "control_center_enabled", label: "Focus" },
      { type: "toggle", key: "cc_display", requires: "control_center_enabled", label: "Display" },
      { type: "toggle", key: "cc_sound", requires: "control_center_enabled", label: "Sound" },
      { type: "toggle", key: "cc_media", requires: "control_center_enabled", label: "Now Playing" },
    ] },
    { title: "Also show in the menu bar", requires: { plugin: "plugin_bar" }, rows: [
      { type: "toggle", key: "cc_bar_network", requires: "control_center_enabled", label: "Wi-Fi in the menu bar" },
      { type: "toggle", key: "cc_bar_bluetooth", requires: "control_center_enabled", label: "Bluetooth in the menu bar" },
      { type: "toggle", key: "cc_bar_audio", requires: "control_center_enabled", label: "Sound in the menu bar" },
      { type: "toggle", key: "cc_bar_monitor", requires: "control_center_enabled", label: "System monitor in the menu bar" },
      { type: "toggle", key: "cc_bar_power", requires: "control_center_enabled", label: "Battery in the menu bar" },
    ] },
  ] },
  { id: "switcher", name: "App Switcher", block: 1, groups: [
    { rows: [{ type: "toggle", key: "switcher_enabled", label: "Use the Aresta app switcher", hint: "Off brings back Omarchy's Super+Tab and Super+Shift+Tab, which go to the next and previous workspace" }] },
    { title: "Shortcuts", rows: [
      { type: "shortcut", key: "shortcut_switcher_next", requires: "switcher_enabled", label: "Switch apps", hint: "Hold the first modifier to keep the switcher open" },
      { type: "shortcut", key: "shortcut_switcher_previous", requires: "switcher_enabled", label: "Switch apps backwards" },
    ] },
  ] },
  { id: "quake", name: "Quake Console", block: 1, groups: [
    { requires: { plugin: "plugin_bar" }, warning: "Turn on the Aresta menu bar to expand the console from it.", rows: [
      { type: "toggle", key: "quake_expand", label: "Use the Aresta Quake console", hint: "Off restores Omarchy's layout and slide. Cycle windows keeps its shortcut." },
      { type: "text", key: "quake_app", requires: "quake_expand", label: "Default app", hint: "Opens when the Aresta Quake console starts empty. Supports desktop shortcuts (.desktop) or any executable file." },
      { type: "segment", key: "quake_position", requires: "quake_expand", label: "Console position", options: [{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }, { value: "free", label: "Free" }] },
      { type: "slider", key: "quake_width", requires: "quake_expand", label: "Width", min: 34, max: 96, step: 1, unit: "%" },
      { type: "slider", key: "quake_height", requires: "quake_expand", label: "Height", min: 26, max: 94, step: 1, unit: "%" },
      { type: "slider", key: "quake_radius", requires: "quake_expand", label: "Corner radius", min: 0, max: 36, step: 1, unit: "px" },
      { type: "select", key: "quake_style", requires: "quake_expand", label: "Animation", options: [{ value: "slide", label: "Slide" }, { value: "fade", label: "Fade" }, { value: "curtain", label: "Curtain" }, { value: "dynamic", label: "Dynamic" }, { value: "none", label: "None" }] },
      { type: "slider", key: "quake_duration", requires: "quake_expand", label: "Duration", min: 160, max: 600, step: 20, unit: "ms" },
      { type: "toggle", key: "quake_match_window", requires: "quake_expand", label: "Match the bar to the window", hint: "Paints the menu bar with the console window's color." },
    ] },
    { title: "Shortcuts", requires: { plugin: "plugin_bar", flag: "quake_expand" }, rows: [
      { type: "toggle", key: "quake_enabled", label: "Use custom shortcuts", hint: "Off uses Super+` to toggle and Super+Shift+` to move when available. If Super+` is taken, Quake tries Super+Alt+`." },
      { type: "shortcut", key: "shortcut_quake_toggle", requires: "quake_enabled", label: "Toggle Quake console" },
      { type: "shortcut", key: "shortcut_quake_move", requires: "quake_enabled", label: "Move window to Quake console" },
    ] },
  ] },
  { id: "animations", name: "Animations", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "transitions_enabled", label: "Use Aresta transitions", hint: "Plays the style below when the theme, the wallpaper or a window setting changes. Off brings back Omarchy's default transitions." },
      { type: "select", key: "transitions_style", requires: "transitions_enabled", label: "Style", options: [{ value: "crossfade", label: "Crossfade" }, { value: "wipe", label: "Wipe" }, { value: "ripple", label: "Ripple" }, { value: "pixelate", label: "Pixelate" }] },
    ] },
  ] },
  { id: "authorization", name: "Authorization", block: 2, groups: [
    { rows: [{ type: "toggle", key: "authorization_enabled", label: "Use Aresta for authorization", hint: "Off brings back the Omarchy authorization dialog" }] },
    { title: "Command details", requires: { authorization: true }, note: "Private or shortened requests are never sent to AI.", rows: [
      { type: "toggle", key: "authorization_original", label: "Show the original system message", hint: "Use Omarchy's heading instead of naming the target account." },
      { type: "toggle", key: "authorization_ai", label: "Offer AI explanations", hint: "Use Omarchy's default agent to explain commands. Ctrl+E toggles the explanation." },
      { type: "toggle", key: "authorization_summary", requires: "authorization_ai", label: "Explain commands automatically", hint: "Run the AI explanation as soon as the dialog opens." },
    ] },
  ] },
  { id: "keyboard", name: "Shortcuts", block: 2, groups: [
    { title: "Keyboard Shortcuts", rows: [
      { type: "toggle", key: "quit_enabled", label: "Use Quit app", hint: "Off brings back Omarchy's Super+Q, which closes only the window" },
      { type: "shortcut", key: "shortcut_quit", requires: "quit_enabled", label: "Quit app", hint: "Closes every window of the app, on all workspaces" },
      { type: "toggle", key: "cycle_enabled", label: "Use Cycle windows", hint: "Off frees the shortcut. Set the Quake keys in Quake Console." },
      { type: "shortcut", key: "shortcut_cycle", requires: "cycle_enabled", label: "Cycle windows of the same app", hint: "Skips minimized windows" },
    ] },
    { title: "Windows", note: "Omarchy owns these two. Change them in the Omarchy keybindings.", rows: [
      { type: "omarchy", label: "Close window", keys: ["Super", "W"] },
      { type: "omarchy", label: "Minimize to the Dock", keys: ["Super", "M"] },
    ] },
  ] },
  { id: "doctor", name: "Doctor", block: 3, groups: [], terms: ["Export settings", "Import settings", "Backup & Restore", "First Aid"] },
];

export const FIXTURE_CHECKS: DoctorCheck[] = [
  { id: "hypr-source", category: "Hyprland", label: "Aresta config is sourced", detail: "hyprland.conf includes aresta.conf", level: "ok" },
  { id: "plugins", category: "Hyprland", label: "Plugins loaded", detail: "hyprbars and window rules are active", level: "ok" },
  { id: "theme-links", category: "Themes", label: "Aresta themes installed", detail: "Aresta Light and Aresta Dark are linked", level: "ok" },
  { id: "shell", category: "Shell", label: "Shell config is current", detail: "shell.json has an older key layout", level: "warn" },
  { id: "polkit", category: "Authorization", label: "Polkit agent running", detail: "No Aresta polkit agent answered", level: "err" },
];

export function parseColors(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*"?(#[0-9a-fA-F]{6,8})"?/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const ANSI_NAMES = ["red", "orange", "yellow", "green", "cyan", "blue", "magenta"];

export function parseMode(text: string): boolean | undefined {
  const m = text.match(/^\s*mode\s*=\s*"?(light|dark)"?/m);
  return m ? m[1] === "light" : undefined;
}

export function themeName(id: string): string {
  return id.split(/[-_ ]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

export function themeFromColors(id: string, text: string, light?: boolean): OmarchyTheme | null {
  const c = parseColors(text);
  if (!c.background || !c.foreground || !c.accent) return null;
  const named = ANSI_NAMES.map((n) => c[n]).filter((v): v is string => !!v);
  const ansi = named.length ? named : [1, 2, 3, 4, 5, 6, 7].map((i) => c[`color${i}`]).filter((v): v is string => !!v);
  return {
    id,
    name: themeName(id),
    background: c.background,
    foreground: c.foreground,
    accent: c.accent,
    ansi,
    light: parseMode(text) ?? light ?? lightness(c.background) > 0.5,
  };
}

const MODIFIERS: Record<string, string> = { SUPER: "Super", SHIFT: "Shift", ALT: "Alt", CTRL: "Ctrl", CONTROL: "Ctrl" };
const KEYCODES: Record<string, string> = { "code:49": "`", "code:23": "Tab" };

export function formatShortcutKeys(raw: string): string[] {
  return raw
    .split("+")
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => MODIFIERS[t.toUpperCase()] ?? KEYCODES[t.toLowerCase()] ?? t);
}

export function parseSettings(text: string): Settings {
  const out: Settings = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*([a-z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (!m) continue;
    const raw = m[2];
    if (raw === "true" || raw === "false") out[m[1]] = raw === "true";
    else if (/^-?\d+(\.\d+)?$/.test(raw)) out[m[1]] = Number(raw);
    else if (/^".*"$/.test(raw)) out[m[1]] = raw.slice(1, -1);
  }
  return out;
}

export function lightness(hex: string): number {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  return Math.round(((Math.max(r, g, b) + Math.min(r, g, b)) / 2) * 100) / 100;
}

export function rowText(row: Row): string {
  return `${row.label} ${row.hint ?? ""}`;
}

export function sectionMatches(section: Section, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const words = [section.name, ...(section.terms ?? [])];
  for (const g of section.groups) {
    if (g.title) words.push(g.title);
    for (const r of g.rows) words.push(rowText(r));
  }
  return words.some((w) => w.toLowerCase().includes(q));
}
