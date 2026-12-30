export type Value = string | number | boolean | string[];
export type Settings = Record<string, Value>;

export interface OmarchyTheme {
  id: string;
  name: string;
  background: string;
  foreground: string;
  accent: string;
  ansi: string[];
  light: boolean;
  folder?: string;
  selection?: string;
  darker_background?: string;
  dark_background?: string;
  lighter_background?: string;
  muted?: string;
  dark_foreground?: string;
  bright_foreground?: string;
  brown?: string;
}

export interface Option {
  value: string;
  label: string;
}

export type Requires = string | { plugin?: string; flag?: string; authorization?: boolean };

export interface Row {
  type: string;
  label: string;
  accessibilityLabel?: string;
  searchLabel?: string;
  searchTerms?: string[];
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
  unless?: [string, string];
}

export interface Dependency {
  plugin: string;
  message: string;
  actionLabel: string;
  targetSection: string;
}

export interface Group {
  title?: string;
  requires?: Requires;
  dependency?: Dependency;
  searchTerms?: string[];
  note?: string | ((s: Settings) => string);
  inline?: boolean;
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
  toggle?: string;
  command?: string;
  affects?: { option: string; label: string; value: string }[];
}

const NEUTRAL_ANSI = Array.from({ length: 7 }, () => "#8e8e93");

export const fullAnsi = (t: OmarchyTheme) => [...t.ansi, ...NEUTRAL_ANSI].slice(0, 7);

export const themeCount = (themes: OmarchyTheme[], dark: boolean) => {
  const n = themes.filter((t) => t.light !== dark).length;
  return `${n} ${dark ? "dark" : "light"} ${n === 1 ? "theme" : "themes"} installed`;
};

export const unavailableTheme = (id: string, dark: boolean): OmarchyTheme => ({ id, name: "Theme unavailable", ...(dark ? { background: "#242424", foreground: "#d6d6d6" } : { background: "#fafafa", foreground: "#333333" }), accent: "#76767b", light: !dark, ansi: NEUTRAL_ANSI });

export const FIXTURE_THEMES: OmarchyTheme[] = [
  { id: "aresta-light", name: "Aresta Light", background: "#ffffff", foreground: "#272727", accent: "#007aff", light: true, ansi: ["#ff383c", "#ff8d28", "#ffcc00", "#34c759", "#00c3d0", "#0088ff", "#cb30e0"], selection: "#b3d7ff", muted: "#bdbdbd", dark_background: "#f4f5f5", darker_background: "#e5e5e5", lighter_background: "#ececec", dark_foreground: "#808080", bright_foreground: "#000000" },
  { id: "nosferatu-light", name: "Nosferatu Light", background: "#f4f1ea", foreground: "#2a2d31", accent: "#9a8058", light: true, ansi: ["#c4473a", "#c8661a", "#a67a10", "#5f7a45", "#4f7f88", "#4f6b82", "#9a5a73"], selection: "#dcd6ca", muted: "#b8b1a3", dark_background: "#ebe7de", darker_background: "#e3ded3", lighter_background: "#fbf9f4", dark_foreground: "#6b7077", bright_foreground: "#1f2326" },
  { id: "aresta-dark", name: "Aresta Dark", background: "#1e1e1e", foreground: "#dddddd", accent: "#0a84ff", light: false, ansi: ["#ff4245", "#ff9230", "#ffd600", "#30d158", "#00d2e0", "#0091ff", "#db34f2"], selection: "#3f638b", muted: "#575757", dark_background: "#292929", darker_background: "#343434", lighter_background: "#323232", dark_foreground: "#9a9a9a", bright_foreground: "#ffffff" },
  { id: "nosferatu", name: "Nosferatu", background: "#17191b", foreground: "#d2d0cb", accent: "#ee9440", light: false, ansi: ["#ff7d6c", "#ee9440", "#f2c861", "#9baf84", "#a6bac0", "#8ca3b5", "#c28fa3"], selection: "#2e3236", muted: "#9ea4ac", dark_background: "#191c1e", darker_background: "#111314", lighter_background: "#1f2326", dark_foreground: "#9ea4ac", bright_foreground: "#f7f4ed" },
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
  wallpaper_keep: true,
  wallpaper_current: "1-aurora",
  plugin_bar: true,
  plugin_dock: true,
  plugin_search: true,
  bar_desktops: false,
  bar_desktops_position: "menus",
  bar_desktops_style: "numbers",
  bar_desktops_occupied_only: false,
  bar_opacity: 50,
  bar_height: 29,
  status_icon_scale: 120,
  status_item_space: 28,
  clock_format: "ddd d MMM  HH:mm",
  dock_size: 58,
  dock_magnification: true,
  dock_autohide: false,
  dock_indicators: true,
  dock_recents: true,
  search_size: 100,
  search_selection: "gray",
  search_filters: false,
  search_menu_on_open: true,
  search_shortcuts: false,
  search_movable: true,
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
  window_rounding: 24,
  window_rounding_power: 3.1,
  border_enabled: true,
  border_size: 1,
  border_light_opacity: 5,
  border_dark_opacity: 15,
  shadow_enabled: true,
  shadow_range: 45,
  shadow_offset: 18,
  shadow_active_opacity: 20,
  shadow_inactive_opacity: 13,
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
  switcher_enabled: true,
  shortcut_switcher_next: "SUPER + code:23",
  shortcut_switcher_previous: "SUPER + SHIFT + code:23",
  quake_expand: true,
  quake_app: "",
  quake_position: "center",
  quake_center: 50,
  quake_width: 60,
  quake_height: 60,
  quake_radius: 24,
  quake_style: "dynamic",
  quake_duration: 180,
  quake_match_window: true,
  quake_enabled: false,
  shortcut_quake_toggle: "SUPER + ALT + code:49",
  shortcut_quake_move: "SUPER + SHIFT + code:49",
  transitions_enabled: true,
  transitions_style: "crossfade",
  authorization_enabled: true,
  search_position: [],
  search_height: [],
  wallpaper_folders: [],
  authorization_original: false,
  authorization_ai: true,
  authorization_summary: false,
  quit_enabled: true,
  shortcut_quit: "SUPER + Q",
  cycle_enabled: true,
  shortcut_cycle: "SUPER + code:49",
};

export const PAGES: Record<string, string[]> = {
  appearance: ["appearance_auto", "appearance_auto_schedule", "appearance_auto_light", "appearance_auto_dark", "light_theme", "dark_theme", "panels_translucent", "panels_blur", "panels_opacity", "panels_align_right"],
  wallpaper: ["wallpaper_keep", "wallpaper_folders", "wallpaper_current"],
  menubar: ["plugin_bar", "bar_desktops", "bar_desktops_position", "bar_desktops_style", "bar_desktops_occupied_only", "bar_opacity", "bar_height", "status_icon_scale", "status_item_space", "clock_format"],
  dock: ["plugin_dock", "dock_size", "dock_magnification", "dock_autohide", "dock_indicators", "dock_recents"],
  search: ["plugin_search", "search_size", "search_selection", "search_filters", "search_menu_on_open", "search_shortcuts", "search_movable", "search_position", "search_height"],
  titlebars: ["traffic_lights_enabled", "title_bars_always", "traffic_lights_position", "traffic_lights_grey_inactive", "traffic_light_icons_on_hover", "title_align", "title_bar_content", "title_bar_tile_button", "traffic_light_size"],
  windows: ["windows_enabled", "corners_enabled", "window_rounding", "window_rounding_power", "border_enabled", "border_size", "border_light_opacity", "border_dark_opacity", "shadow_enabled", "shadow_range", "shadow_offset", "shadow_active_opacity", "shadow_inactive_opacity"],
  controlcenter: ["control_center_enabled", "control_center_halo", "cc_wifi", "cc_bluetooth", "cc_focus", "cc_display", "cc_sound", "cc_media", "cc_bar_network", "cc_bar_bluetooth", "cc_bar_audio", "cc_bar_monitor", "cc_bar_power"],
  switcher: ["switcher_enabled", "shortcut_switcher_next", "shortcut_switcher_previous"],
  quake: ["quake_expand", "quake_app", "quake_position", "quake_center", "quake_width", "quake_height", "quake_radius", "quake_style", "quake_duration", "quake_match_window", "quake_enabled", "shortcut_quake_toggle", "shortcut_quake_move"],
  animations: ["transitions_enabled", "transitions_style"],
  authorization: ["authorization_original", "authorization_summary", "authorization_ai"],
  keyboard: ["quit_enabled", "shortcut_quit", "cycle_enabled", "shortcut_cycle"],
};

export function restorePage(settings: Settings, page: string): Settings {
  return restoreDefaults(settings, page).settings;
}

const NEEDS_MENU_BAR: Dependency = { plugin: "plugin_bar", message: "Needs the Aresta menu bar.", actionLabel: "Go to Menu Bar", targetSection: "menubar" };

const titleAlignOptions: Option[] = [{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }];
const titleContentOptions: Option[] = [{ value: "title", label: "Title" }, { value: "icon", label: "App icon" }, { value: "both", label: "Both" }];
const buttonPositionOptions: Option[] = [{ value: "left", label: "Left" }, { value: "right", label: "Right" }];
const desktopPositions: Option[] = [{ value: "menus", label: "After the menus" }, { value: "center", label: "Center" }, { value: "status", label: "Before the status icons" }];
const desktopStyles: Option[] = [{ value: "numbers", label: "Numbers" }, { value: "dots", label: "Dots" }];
const selectionColors: Option[] = [{ value: "gray", label: "Gray" }, { value: "accent", label: "Theme accent" }];
export const transitionStyles: Option[] = [{ value: "crossfade", label: "Crossfade" }, { value: "wipe", label: "Omarchy wipe" }, { value: "katana", label: "Katana" }];

export const SECTIONS: Section[] = [
  { id: "appearance", name: "Appearance", block: 1, groups: [
    { rows: [
      { type: "appearance_preview", label: "Appearance preview" },
      { type: "appearance", label: "Mode", hint: "Auto follows sunrise and sunset, or your own times" },
      { type: "schedule", key: "appearance_auto_schedule", label: "Schedule", options: [{ value: "solar", label: "Sunset to Sunrise" }, { value: "custom", label: "Custom" }] },
      { type: "time", key: "appearance_auto_light", label: "Light at" },
      { type: "time", key: "appearance_auto_dark", label: "Dark at" },
    ] },
    { title: "Themes", note: "Each list shows only themes of its mode. \"Aresta Light\" and \"Aresta Dark\" are the defaults.", rows: [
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
      { type: "wallpaper", label: "Current wallpaper", hint: "From the active Omarchy theme" },
      { type: "toggle", key: "wallpaper_keep", label: "Keep this wallpaper when the theme changes", hint: "Off: your light and dark themes show the matching wallpaper. Other themes show their own." },
    ] },
    { rows: [{ type: "wallpaper_gallery", label: "Wallpapers from the theme" }] },
    { searchTerms: ["sources"], inline: true, rows: [
      { type: "button", label: "Add Folder", button: "Add Folder…", hint: "Shows the pictures of a folder next to the theme's wallpapers" },
      { type: "button", label: "Add Photo", button: "Add Photo…", hint: "Copies a picture into the theme's backgrounds folder" },
    ] },
  ] },
  { id: "menubar", name: "Menu Bar", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "plugin_bar", label: "Use the Aresta menu bar", hint: "Off brings back Omarchy's bar." },
      { type: "bar", label: "Menu bar preview" },
    ] },
    { title: "Desktops", requires: { plugin: "plugin_bar" }, note: (s) => `Desktops are the Hyprland workspaces of this monitor.${s.bar_desktops === true ? " In the preview: desktop 2 is current, 1 and 4 have windows, 3 and 5 are empty." : ""}`, rows: [
      { type: "toggle", key: "bar_desktops", label: "Show desktops in the menu bar", hint: "Click a desktop to go there. Scroll over the row to move to the next one." },
      { type: "segment", key: "bar_desktops_position", label: "Position", options: desktopPositions },
      { type: "segment", key: "bar_desktops_style", label: "Style", options: desktopStyles },
      { type: "toggle", key: "bar_desktops_occupied_only", label: "Only desktops with windows", hint: "The current desktop always shows" },
    ] },
    { title: "Size and background", requires: { plugin: "plugin_bar" }, rows: [
      { type: "slider", key: "bar_opacity", label: "Menu bar background opacity", hint: "Uses your theme background color", min: 0, max: 100, step: 5, unit: "%" },
      { type: "stepper", key: "bar_height", label: "Menu bar height", min: 20, max: 48, unit: "px" },
      { type: "slider", key: "status_icon_scale", label: "Status icon size", min: 100, max: 150, step: 5, unit: "%" },
      { type: "stepper", key: "status_item_space", label: "Space per status item", min: 20, max: 60, unit: "px" },
    ] },
    { title: "Clock", requires: { plugin: "plugin_bar" }, rows: [{ type: "text", key: "clock_format", label: "Clock format", hint: "Qt date format, like ddd d MMM  HH:mm" }] },
  ] },
  { id: "dock", name: "Dock", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "plugin_dock", label: "Use the Aresta Dock", hint: "Off brings back Omarchy's dock." },
      { type: "dock", label: "Dock preview" },
    ] },
    { title: "Icons", requires: { plugin: "plugin_dock" }, rows: [
      { type: "slider", key: "dock_size", label: "Size", min: 32, max: 80, step: 2, unit: "px" },
      { type: "toggle", key: "dock_magnification", label: "Magnification", hint: "Icons grow under the pointer" },
    ] },
    { title: "Behavior", requires: { plugin: "plugin_dock" }, note: "Drag a pinned app to reorder it. Right-click an app to keep it in the Dock or remove it. Minimized windows show next to the Trash.", rows: [
      { type: "toggle", key: "dock_autohide", label: "Automatically hide and show the Dock", hint: "Move the pointer to the bottom edge to show it" },
      { type: "toggle", key: "dock_indicators", label: "Show indicators for open applications" },
      { type: "toggle", key: "dock_recents", label: "Show recent apps in Dock", hint: "The last 3 apps that are not pinned" },
    ] },
  ] },
  { id: "search", name: "Search", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "plugin_search", label: "Use the Aresta Search", hint: "Off brings back Omarchy's menu." },
      { type: "search", label: "Search preview" },
    ] },
    { title: "Look", requires: { plugin: "plugin_search" }, rows: [
      { type: "slider", key: "search_size", label: "Size", min: 80, max: 150, step: 10, unit: "%" },
      { type: "segment", key: "search_selection", label: "Selection color", options: selectionColors },
      { type: "toggle", key: "search_filters", label: "Show filters", hint: "Buttons under the search field. Ctrl+1 to Ctrl+9 work either way." },
      { type: "toggle", key: "search_shortcuts", label: "Show shortcuts", hint: "Keyboard hints at the bottom of the card" },
    ] },
    { title: "Behavior", requires: { plugin: "plugin_search" }, rows: [
      { type: "toggle", key: "search_menu_on_open", label: "Show menu on open", hint: "Off opens only the search field until you type" },
      { type: "toggle", key: "search_movable", label: "Movable", hint: "Drag the card to move it, or its top or bottom edge to change its height. It opens that way next time." },
      { type: "button", label: "Position", hint: "Saved for each display", button: "Reset position" },
    ] },
  ] },
  { id: "titlebars", name: "Title Bars", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "traffic_lights_enabled", label: "Use the Aresta title bars", hint: "Off brings back Omarchy's title bars." },
      { type: "titlebars", label: "Title bar preview" },
    ] },
    { title: "Buttons", requires: "traffic_lights_enabled", searchTerms: ["windows"], rows: [
      { type: "segment", key: "traffic_lights_position", label: "Button position", options: buttonPositionOptions },
      { type: "stepper", key: "traffic_light_size", label: "Traffic light size", min: 8, max: 24, unit: "px" },
      { type: "toggle", key: "traffic_lights_grey_inactive", label: "Grey traffic lights on unfocused windows" },
      { type: "toggle", key: "traffic_light_icons_on_hover", label: "Show icons in traffic lights on hover" },
      { type: "toggle", key: "title_bar_tile_button", label: "Show the tile button", hint: "A grey button after the traffic lights that tiles the window" },
    ] },
    { title: "Title", requires: "traffic_lights_enabled", searchTerms: ["windows"], rows: [
      { type: "segment", key: "title_bar_content", label: "Title bar shows", options: titleContentOptions },
      { type: "select", key: "title_align", label: "Title alignment", searchTerms: ["window title alignment"], options: titleAlignOptions },
    ] },
    { title: "Behavior", requires: "traffic_lights_enabled", searchTerms: ["windows"], rows: [
      { type: "toggle", key: "title_bars_always", label: "Always show title bars", hint: "Show on tiled windows too, not only on floating workspaces" },
    ] },
  ] },
  { id: "windows", name: "Windows", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "windows_enabled", label: "Use the Aresta window style", hint: "Off brings back Omarchy's window style." },
      { type: "windows", label: "Window preview" },
    ] },
    { title: "Corners", requires: "windows_enabled", rows: [
      { type: "toggle", key: "corners_enabled", label: "Rounded corners", hint: "Off brings back Omarchy's square corners" },
      { type: "slider", key: "window_rounding", requires: "corners_enabled", label: "Corner radius", searchTerms: ["window corner radius"], min: 0, max: 24, step: 1, unit: "px" },
      { type: "slider", key: "window_rounding_power", requires: "corners_enabled", label: "Corner shape", searchTerms: ["window corner shape"], hint: "2 is a circle arc, 4 is a squircle", min: 2, max: 5, step: 0.1 },
    ] },
    { title: "Border", requires: "windows_enabled", rows: [
      { type: "toggle", key: "border_enabled", label: "Thin neutral border", hint: "Off brings back Omarchy's colored border" },
      { type: "stepper", key: "border_size", requires: "border_enabled", label: "Border width", searchTerms: ["window border width"], min: 0, max: 8, unit: "px" },
      { type: "slider", key: "border_light_opacity", requires: "border_enabled", label: "Border opacity, light themes", min: 0, max: 100, step: 1, unit: "%" },
      { type: "slider", key: "border_dark_opacity", requires: "border_enabled", label: "Border opacity, dark themes", min: 0, max: 100, step: 1, unit: "%" },
    ] },
    { title: "Shadow", requires: "windows_enabled", rows: [
      { type: "toggle", key: "shadow_enabled", label: "Show window shadows" },
      { type: "slider", key: "shadow_range", requires: "shadow_enabled", label: "Shadow size", min: 0, max: 60, step: 1, unit: "px" },
      { type: "stepper", key: "shadow_offset", requires: "shadow_enabled", label: "Shadow vertical offset", min: 0, max: 40, unit: "px" },
      { type: "slider", key: "shadow_active_opacity", requires: "shadow_enabled", label: "Shadow strength, focused window", min: 0, max: 100, step: 1, unit: "%" },
      { type: "slider", key: "shadow_inactive_opacity", requires: "shadow_enabled", label: "Shadow strength, unfocused window", min: 0, max: 100, step: 1, unit: "%" },
    ] },
  ] },
  { id: "controlcenter", name: "Control Center", block: 1, groups: [
    { dependency: NEEDS_MENU_BAR, rows: [
      { type: "toggle", key: "control_center_enabled", label: "Use the Aresta Control Center", hint: "Off shows Omarchy's individual bar icons." },
      { type: "cc", label: "Control Center preview" },
    ] },
    { title: "Controls", requires: { plugin: "plugin_bar", flag: "control_center_enabled" }, searchTerms: ["panel"], rows: [
      { type: "toggle", key: "control_center_halo", label: "Show panel frame", hint: "Subtle backdrop frame around the floating controls" },
      { type: "toggle", key: "cc_wifi", label: "Wi-Fi" },
      { type: "toggle", key: "cc_bluetooth", label: "Bluetooth" },
      { type: "toggle", key: "cc_focus", label: "Focus" },
      { type: "toggle", key: "cc_display", label: "Display" },
      { type: "toggle", key: "cc_sound", label: "Sound" },
      { type: "toggle", key: "cc_media", label: "Now Playing" },
    ] },
    { title: "Also show in the menu bar", requires: { plugin: "plugin_bar", flag: "control_center_enabled" }, rows: [
      { type: "toggle", key: "cc_bar_network", label: "Wi-Fi", accessibilityLabel: "Wi-Fi in the menu bar", searchLabel: "Wi-Fi in the menu bar" },
      { type: "toggle", key: "cc_bar_bluetooth", label: "Bluetooth", accessibilityLabel: "Bluetooth in the menu bar", searchLabel: "Bluetooth in the menu bar" },
      { type: "toggle", key: "cc_bar_audio", label: "Sound", accessibilityLabel: "Sound in the menu bar", searchLabel: "Sound in the menu bar" },
      { type: "toggle", key: "cc_bar_monitor", label: "System monitor", accessibilityLabel: "System monitor in the menu bar", searchLabel: "System monitor in the menu bar" },
      { type: "toggle", key: "cc_bar_power", label: "Battery", accessibilityLabel: "Battery in the menu bar", searchLabel: "Battery in the menu bar" },
    ] },
  ] },
  { id: "switcher", name: "App Switcher", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "switcher_enabled", label: "Use the Aresta app switcher", hint: "Off brings back Omarchy's workspace shortcuts." },
      { type: "switcher", label: "App switcher preview" },
    ] },
    { title: "Keybindings", requires: "switcher_enabled", searchTerms: ["shortcuts"], rows: [
      { type: "shortcut", key: "shortcut_switcher_next", label: "Switch apps", hint: "Hold the first modifier to keep the switcher open" },
      { type: "shortcut", key: "shortcut_switcher_previous", label: "Switch apps backwards" },
    ] },
  ] },
  { id: "quake", name: "Quake Console", block: 1, groups: [
    { dependency: NEEDS_MENU_BAR, rows: [
      { type: "toggle", key: "quake_expand", label: "Use the Aresta Quake console", hint: "Off brings back Omarchy's layout and slide." },
      { type: "quake_preview", key: "quake_center", label: "Quake preview" },
    ] },
    { title: "Layout", requires: { plugin: "plugin_bar", flag: "quake_expand" }, rows: [
      { type: "app", key: "quake_app", label: "Default app", hint: "Opens when the Aresta Quake console starts empty. Supports desktop shortcuts (.desktop) or any executable file." },
      { type: "segment", key: "quake_position", label: "Console position", options: [{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }, { value: "free", label: "Free" }] },
      { type: "slider", key: "quake_width", label: "Width", min: 34, max: 96, step: 1, unit: "%" },
      { type: "slider", key: "quake_height", label: "Height", min: 26, max: 94, step: 1, unit: "%" },
      { type: "slider", key: "quake_radius", label: "Corner radius", min: 0, max: 36, step: 1, unit: "px" },
      { type: "toggle", key: "quake_match_window", label: "Match the bar to the window", hint: "Paints the menu bar with the console window's color." },
    ] },
    { title: "Motion", requires: { plugin: "plugin_bar", flag: "quake_expand" }, rows: [
      { type: "segment", key: "quake_style", label: "Style", searchTerms: ["animation"], options: [{ value: "slide", label: "Slide" }, { value: "fade", label: "Fade" }, { value: "curtain", label: "Curtain" }, { value: "dynamic", label: "Dynamic" }, { value: "none", label: "None" }] },
      { type: "slider", key: "quake_duration", unless: ["quake_style", "none"], label: "Duration", min: 160, max: 600, step: 20, unit: "ms" },
    ] },
    { title: "Keybindings", requires: { plugin: "plugin_bar", flag: "quake_expand" }, searchTerms: ["shortcuts"], rows: [
      { type: "toggle", key: "quake_enabled", label: "Use custom shortcuts", hint: "Off uses Super+` to toggle and Super+Shift+` to move when available. If Super+` is taken, Quake tries Super+Alt+`." },
      { type: "shortcut", key: "shortcut_quake_toggle", requires: "quake_enabled", label: "Toggle Quake console" },
      { type: "shortcut", key: "shortcut_quake_move", requires: "quake_enabled", label: "Move window to Quake console" },
    ] },
  ] },
  { id: "animations", name: "Animations", block: 1, groups: [
    { rows: [
      { type: "toggle", key: "transitions_enabled", label: "Use the Aresta transitions", hint: "Off brings back Omarchy's transitions." },
      { type: "animation_preview", label: "Transition preview" },
    ] },
    { requires: "transitions_enabled", rows: [
      { type: "segment", key: "transitions_style", label: "Style", hint: "Plays when the theme, wallpaper or window settings change.", options: transitionStyles },
    ] },
  ] },
  { id: "authorization", name: "Authorization", block: 2, groups: [
    { rows: [
      { type: "toggle", key: "authorization_enabled", label: "Use the Aresta authorization dialog", searchTerms: ["Use Aresta for authorization"], hint: "Off brings back Omarchy's dialog." },
      { type: "authorization_preview", label: "Authorization preview" },
    ] },
    { title: "Command details", requires: { authorization: true }, note: "Private or shortened requests are never sent to AI.", rows: [
      { type: "toggle", key: "authorization_original", label: "Show the original system message", hint: "Use Omarchy's heading instead of naming the target account." },
      { type: "toggle", key: "authorization_ai", label: "Offer AI explanations", hint: "Use Omarchy's default agent to explain commands. Ctrl+E toggles the explanation." },
      { type: "toggle", key: "authorization_summary", requires: "authorization_ai", label: "Explain commands automatically", hint: "Run the AI explanation as soon as the dialog opens." },
    ] },
  ] },
  { id: "keyboard", name: "Shortcuts", block: 2, groups: [
    { title: "Apps", searchTerms: ["keyboard shortcuts"], rows: [
      { type: "toggle", key: "quit_enabled", label: "Use Quit app", hint: "Off brings back Omarchy's Super+Q, which closes only the window" },
      { type: "shortcut", key: "shortcut_quit", requires: "quit_enabled", label: "Quit app", hint: "Closes every window of the app, on all workspaces" },
      { type: "toggle", key: "cycle_enabled", label: "Use Cycle windows", hint: "Off frees the shortcut. Set the Quake keys in Quake Console." },
      { type: "shortcut", key: "shortcut_cycle", requires: "cycle_enabled", label: "Cycle windows of the same app", hint: "Skips minimized windows" },
    ] },
    { title: "Managed by Omarchy", searchTerms: ["windows"], note: "Omarchy owns these two. Change them in the Omarchy keybindings.", rows: [
      { type: "omarchy", label: "Close window", keys: ["Super", "W"] },
      { type: "omarchy", label: "Minimize to the Dock", keys: ["Super", "M"] },
    ] },
  ] },
  { id: "doctor", name: "Doctor", block: 3, groups: [], terms: ["Export settings", "Import settings", "Backup & Restore", "Restore Omarchy defaults", "Omarchy defaults"] },
];

export const FIXTURE_CHECKS: DoctorCheck[] = [
  { id: "hypr-source", category: "Hyprland", label: "Aresta config is sourced", detail: "hyprland.conf includes aresta.conf", level: "ok" },
  { id: "plugins", category: "Hyprland", label: "Plugins loaded", detail: "hyprbars and window rules are active", level: "ok" },
  { id: "theme-links", category: "Themes", label: "Aresta themes installed", detail: "Aresta Light and Aresta Dark are linked", level: "ok" },
  { id: "shell", category: "Shell", label: "Shell config is current", detail: "shell.json has an older key layout", level: "warn" },
  { id: "polkit", category: "Authorization", label: "Polkit agent running", detail: "No Aresta polkit agent answered", level: "err" },
  { id: "corners", category: "Hyprland", label: 'Omarchy "Sharp corners" is on', detail: "It overrides 3 Aresta settings.", level: "warn", toggle: "corners-sharp" },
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

export const safeThemeName = (name: string) => !/[/\\\0]/.test(name) && !["", ".", ".."].includes(name.trim());

export function themeFromColors(id: string, text: string, light?: boolean): OmarchyTheme | null {
  const c = parseColors(text);
  if (!c.background || !c.foreground) return null;
  const named = ANSI_NAMES.map((n) => c[n]).filter((v): v is string => !!v);
  const ansi = named.length ? named : [1, 2, 3, 4, 5, 6, 7].map((i) => c[`color${i}`]).filter((v): v is string => !!v);
  return {
    id,
    name: themeName(id),
    background: c.background,
    foreground: c.foreground,
    accent: c.accent ?? c.blue ?? "#0a84ff",
    ansi,
    light: parseMode(text) ?? light ?? luminance(c.background) > 0.5,
    ...Object.fromEntries(PALETTE_TOKENS.filter((k) => c[k]).map((k) => [k, c[k]])),
  };
}

const PALETTE_TOKENS = ["selection", "darker_background", "dark_background", "lighter_background", "muted", "dark_foreground", "bright_foreground", "brown"] as const;

export function uiSwatches(t: OmarchyTheme): [string, string][] {
  return [
    ["Accent", t.accent],
    ["Selection", t.selection ?? `${t.accent}55`],
    ["Background", t.background],
    ["Darker Background", t.darker_background ?? `${t.foreground}14`],
    ["Foreground", t.foreground],
    ["Muted", t.muted ?? `${t.foreground}88`],
  ];
}

const MODIFIERS: Record<string, string> = { SUPER: "Super", SHIFT: "Shift", ALT: "Alt", CTRL: "Ctrl", CONTROL: "Ctrl" };
const MODIFIER_KEYCODES = [37, 50, 62, 64, 105, 108, 133, 134];

export function keycodeLabel(code: number): string {
  const pick = (row: string, first: number) => row.charAt(code - first);
  if (code === 9) return "Esc";
  if (code >= 10 && code <= 21) return pick("1234567890-=", 10);
  if (code === 22) return "Backspace";
  if (code === 23) return "Tab";
  if (code >= 24 && code <= 35) return pick("QWERTYUIOP[]", 24);
  if (code === 36) return "Return";
  if (code >= 38 && code <= 49) return pick("ASDFGHJKL;'`", 38);
  if (code === 51) return "\\";
  if (code >= 52 && code <= 61) return pick("ZXCVBNM,./", 52);
  if (code === 65) return "Space";
  if (code >= 67 && code <= 76) return `F${code - 66}`;
  const named: Record<number, string> = { 95: "F11", 96: "F12", 110: "Home", 111: "Up", 112: "Page Up", 113: "Left", 114: "Right", 115: "End", 116: "Down", 117: "Page Down", 118: "Insert", 119: "Delete" };
  return named[code] ?? `Key ${code}`;
}

export function formatShortcutKeys(raw: string): string[] {
  return raw
    .split("+")
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      const code = /^code:(\d+)$/i.exec(t);
      return MODIFIERS[t.toUpperCase()] ?? (code ? keycodeLabel(Number(code[1])) : t);
    });
}

const CHORD_MODIFIERS = ["SUPER", "CTRL", "ALT", "SHIFT"];
const KEY_ALIASES: Record<string, string> = { ENTER: "Return", ESCAPE: "Esc", PAGEUP: "Page Up", PAGEDOWN: "Page Down", PGUP: "Page Up", PGDN: "Page Down", DEL: "Delete", INS: "Insert" };
export const OMARCHY_LOCKED: { label: string; chord: string }[] = [
  { label: "Close window", chord: "SUPER + W" },
  { label: "Minimize to the Dock", chord: "SUPER + M" },
];

function keycodeFor(key: string): number | null {
  const code = /^CODE:(\d+)$/i.exec(key);
  if (code) return Number(code[1]);
  const label = KEY_ALIASES[key.toUpperCase()] ?? key;
  for (let c = 9; c <= 119; c++) if (keycodeLabel(c).toUpperCase() === label.toUpperCase()) return c;
  return null;
}

export function normalizeChord(raw: string): { chord: string } | { error: string } {
  const parts = raw.split("+").map((t) => t.trim().toUpperCase()).filter(Boolean);
  if (!parts.length) return { error: "Type a shortcut, like Super+X" };
  const mods = new Set<string>();
  const keys: string[] = [];
  for (const part of parts) {
    const mod = part === "CONTROL" ? "CTRL" : part === "META" ? "SUPER" : part;
    if (CHORD_MODIFIERS.includes(mod)) mods.add(mod);
    else keys.push(part);
  }
  if (keys.length === 0) return { error: "Add a key after the modifiers, like Super+X" };
  if (keys.length > 1) return { error: "Use one key with the modifiers" };
  const code = keycodeFor(keys[0]);
  if (code === null) return { error: `"${keys[0]}" is not a key Aresta can bind` };
  if (code <= 8 || MODIFIER_KEYCODES.includes(code)) return { error: "A modifier key cannot be the main key" };
  if (![...mods].some((m) => m !== "SHIFT")) return { error: "Add Super, Ctrl or Alt to the key" };
  return { chord: [...CHORD_MODIFIERS.filter((m) => mods.has(m)), `code:${code}`].join(" + ") };
}

export function canonicalChord(raw: string): string | null {
  const n = normalizeChord(raw);
  return "chord" in n ? n.chord : null;
}

export function shortcutConflict(settings: Settings, key: string, chord: string): string | null {
  const target = canonicalChord(chord);
  if (!target) return null;
  for (const locked of OMARCHY_LOCKED) if (canonicalChord(locked.chord) === target) return `${locked.label} (Omarchy)`;
  for (const [other, value] of Object.entries(settings)) {
    if (!other.startsWith("shortcut_") || other === key || typeof value !== "string" || !value) continue;
    if (canonicalChord(value) === target) return shortcutLabel(other);
  }
  return null;
}

export function recordShortcut(settings: Settings, key: string, raw: string): { chord: string } | { error: string } {
  if (!raw) return { chord: "" };
  const next = normalizeChord(raw);
  if ("error" in next) return next;
  const taken = shortcutConflict(settings, key, next.chord);
  return taken ? { error: `${formatShortcutKeys(next.chord).join("+")} is already used by ${taken}` } : next;
}

export function restoreDefaults(settings: Settings, page: string): { settings: Settings; held: string[] } {
  const keys = (PAGES[page] ?? []).filter((k) => JSON.stringify(settings[k]) !== JSON.stringify(DEFAULTS[k]));
  const changes = new Set(keys);
  const held: string[] = [];
  const holds = (k: string) => {
    const value = DEFAULTS[k];
    if (!k.startsWith("shortcut_") || typeof value !== "string" || !value) return false;
    const target = canonicalChord(value);
    return Object.entries(settings).some(([other, v]) => other.startsWith("shortcut_") && other !== k && !changes.has(other) && typeof v === "string" && !!v && canonicalChord(v) === target);
  };
  for (let k = [...changes].find(holds); k; k = [...changes].find(holds)) {
    changes.delete(k);
    held.push(String(DEFAULTS[k]));
  }
  return { settings: { ...settings, ...Object.fromEntries([...changes].map((k) => [k, DEFAULTS[k]])) }, held };
}

function shortcutLabel(key: string): string {
  for (const section of SECTIONS) for (const g of section.groups) for (const r of g.rows) if (r.key === key) return r.label;
  return key;
}

export function luminance(hex: string): number {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(n.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function validTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function minutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function autoHint(settings: Settings, now: Date): string {
  const custom = settings.appearance_auto_schedule === "custom";
  const light = String(settings.appearance_auto_light);
  const dark = String(settings.appearance_auto_dark);
  if (!custom) return settings.appearance_mode === "dark" ? "Switches to Light at sunrise" : "Switches to Dark at sunset";
  if (!validTime(light) || !validTime(dark)) return "Fix the times below to schedule the switch";
  if (light === dark) return "Light and Dark use the same time, so it never switches";
  const t = now.getHours() * 60 + now.getMinutes();
  const events = [
    { at: minutes(light), name: "Light", time: light },
    { at: minutes(dark), name: "Dark", time: dark },
  ].sort((a, b) => a.at - b.at);
  const next = events.find((e) => e.at > t);
  return next ? `Switches to ${next.name} today at ${next.time}` : `Switches to ${events[0].name} tomorrow at ${events[0].time}`;
}

export function autoStatusHint(text: string, now: Date): string {
  const status = Object.fromEntries(text.split("\n").map((line) => line.trim().split("=")));
  if (status.error === "no-location") return "No location. Auto changes nothing until weather.json or the network gives one.";
  const next = new Date(Number(status.next) * 1000);
  if (!(next.getTime() > now.getTime())) return "Finding the next switch...";
  const dark = status.next_dark === "true";
  const day = next.toDateString() === now.toDateString() ? "today" : next.toLocaleDateString("en-US", { weekday: "short" });
  const time = `${String(next.getHours()).padStart(2, "0")}:${String(next.getMinutes()).padStart(2, "0")}`;
  return `Switches to ${dark ? "Dark" : "Light"} ${day} at ${time}${status.schedule === "custom" ? "" : dark ? ", at sunset" : ", at sunrise"}`;
}

export const FIXTURE_NOW = "2026-12-22T14:00:00";

export const QUAKE_SCREEN = { width: 1920, height: 1080 };

export function screenSize(size: { width: number; height: number } | null | undefined): { width: number; height: number } {
  return size && size.width > 0 && size.height > 0 ? { width: size.width, height: size.height } : QUAKE_SCREEN;
}

const defaultConsoleArea = () => Math.max(1, QUAKE_SCREEN.height - Number(DEFAULTS.bar_height ?? 0));

export function quakeMinWidth(screenWidth = QUAKE_SCREEN.width): number {
  return Math.min(79, Math.max(34, Math.ceil(25600 / screenWidth)));
}

export function quakeWidth(size: number, screenWidth = QUAKE_SCREEN.width, consoleArea = defaultConsoleArea()): number {
  const minWidth = quakeMinWidth(screenWidth);
  const automatic = Math.min(Math.max(75, minWidth), (consoleArea * 100) / screenWidth);
  return Math.max(minWidth, Math.min(96, size > 0 ? size : automatic));
}

export function quakeCenterBounds(size: number, screenWidth = QUAKE_SCREEN.width, consoleArea = defaultConsoleArea()): { min: number; max: number } {
  const w = quakeWidth(size, screenWidth, consoleArea);
  const limit = 2 + w / 2;
  return { min: Math.ceil(limit * 10) / 10, max: Math.floor((100 - limit) * 10) / 10 };
}

export function clampQuakeCenter(settings: Settings, screenWidth = QUAKE_SCREEN.width, consoleArea = defaultConsoleArea()): Settings {
  const b = quakeCenterBounds(Number(settings.quake_width), screenWidth, consoleArea);
  const c = Number(settings.quake_center);
  const next = Math.max(b.min, Math.min(b.max, c));
  return next === c ? settings : { ...settings, quake_center: next };
}

export interface DesktopApp {
  id: string;
  name: string;
  path: string;
  shortPath: string;
}

export interface AppSummary {
  label: string;
  detail: string;
  isDefault: boolean;
  missing: boolean;
}

export interface DesktopEntry {
  type: string;
  name: string;
  exec: string;
  tryExec: string;
  onlyShowIn: string[];
  notShowIn: string[];
  hidden: boolean;
  noDisplay: boolean;
}

export interface PickerItem {
  kind: "default" | "current" | "desktop" | "custom";
  name: string;
  detail: string;
  value: string;
  selected: boolean;
}

export const FIXTURE_APPS: DesktopApp[] = [["Alacritty", "Alacritty.desktop"], ["Foot", "foot.desktop"], ["Ghostty", "com.mitchellh.ghostty.desktop"], ["Neovim", "nvim.desktop"], ["Obsidian", "obsidian.desktop"], ["Zed", "dev.zed.Zed.desktop"]].map(([name, id]) => ({ id, name, path: `/usr/share/applications/${id}`, shortPath: `/usr/share/applications/${id}` }));

export function shortPath(path: string, home: string): string {
  return home && path.startsWith(`${home}/`) ? `~/${path.slice(home.length + 1)}` : path;
}

export function parseDesktopEntry(text: string): DesktopEntry {
  const entry: Record<string, string> = {};
  let section = "";
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("[") && line.endsWith("]")) {
      if (section === "Desktop Entry") break;
      section = line.slice(1, -1);
      continue;
    }
    const at = line.indexOf("=");
    if (section !== "Desktop Entry" || at < 0) continue;
    const key = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim();
    if (key === "Hidden" || key === "NoDisplay") entry[key] = value;
    else entry[key] ||= value;
  }
  const list = (key: string) => (entry[key] ?? "").split(";").map((name) => name.trim()).filter(Boolean);
  const escapes: Record<string, string> = { s: " ", n: "\n", t: "\t", r: "\r", "\\": "\\" };
  const string = (key: string) => (entry[key] ?? "").replace(/\\([sntr\\])/g, (_, escape: string) => escapes[escape]);
  return {
    type: entry.Type ?? "",
    name: string("Name"),
    exec: string("Exec"),
    tryExec: string("TryExec"),
    onlyShowIn: list("OnlyShowIn"),
    notShowIn: list("NotShowIn"),
    hidden: entry.Hidden === "true",
    noDisplay: entry.NoDisplay === "true",
  };
}

export function currentDesktops(environment: string | undefined): string[] {
  const names = (environment ?? "").split(":").map((name) => name.trim()).filter(Boolean);
  return names.length ? names : ["Hyprland"];
}

export function visibleInDesktop(entry: DesktopEntry, desktops: string[]): boolean {
  const current = desktops.map((name) => name.toLowerCase());
  const names = (list: string[]) => list.some((name) => current.includes(name.toLowerCase()));
  return (!entry.onlyShowIn.length || names(entry.onlyShowIn)) && !names(entry.notShowIn);
}

export function sortApps(apps: DesktopApp[]): DesktopApp[] {
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...apps].sort((a, b) => order(a.name.toLowerCase(), b.name.toLowerCase()) || order(a.id.toLowerCase(), b.id.toLowerCase()));
}

const isApp = (app: DesktopApp, value: string) => app.path === value || app.shortPath === value || app.id === value;

export function appName(value: string, apps: DesktopApp[] = []): string {
  if (!value) return "Omarchy default";
  return apps.find((app) => isApp(app, value))?.name ?? (value.split("/").pop() || value).replace(/\.(desktop|appimage)$/i, "");
}

export function savedApp(value: string, apps: DesktopApp[] = []): AppSummary {
  if (!value.trim()) return { label: "Omarchy default", detail: "Opens Omarchy's default agent when the console starts empty.", isDefault: true, missing: false };
  return { label: appName(value, apps), detail: apps.find((app) => isApp(app, value))?.shortPath ?? value, isDefault: false, missing: false };
}

export function pickerItems(apps: DesktopApp[], value: string, query: string, saved = savedApp(value, apps)): PickerItem[] {
  const raw = query.trim();
  const needle = raw.toLowerCase();
  const matches = (...texts: string[]) => texts.some((text) => text.toLowerCase().includes(needle));
  const items: PickerItem[] = [];
  if (matches("omarchy default agent omarchy-agent")) items.push({ kind: "default", name: "Omarchy default", detail: "omarchy-agent", value: "", selected: value === "" });
  if (value && !apps.some((app) => isApp(app, value)) && matches(saved.label, saved.detail, value)) items.push({ kind: "current", name: saved.label, detail: saved.detail, value, selected: true });
  for (const app of apps) if (matches(app.name, app.id, app.shortPath, app.path)) items.push({ kind: "desktop", name: app.name, detail: app.shortPath, value: app.path, selected: isApp(app, value) });
  const listed = raw === value || apps.some((app) => isApp(app, raw));
  if (/^\/|^~\/|\.desktop$/i.test(raw) && !listed && !raw.includes('"')) items.push({ kind: "custom", name: `Use "${raw}"`, detail: "Executable path or desktop shortcut", value: raw, selected: false });
  return items;
}

export function rowText(row: Row): string {
  return [row.label, row.searchLabel ?? "", row.hint ?? "", ...(row.searchTerms ?? [])].join(" ");
}

export interface SearchHit {
  section: string;
  sectionName: string;
  id: string;
  label: string;
  displayLabel: string;
}

function sectionHits(section: Section, words: string[], shown: (row: Row) => boolean): SearchHit[] {
  const matches = (...parts: string[]) => {
    const text = [...parts, section.name].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  };
  const hit = (id: string, label: string, displayLabel: string): SearchHit => ({ section: section.id, sectionName: section.name, id, label, displayLabel });
  const rows = section.groups.flatMap((g) => g.rows.filter((r) => shown(r) && matches(rowText(r), g.title ?? "", ...(g.searchTerms ?? []))));
  const terms = (section.terms ?? []).filter((term) => matches(term));
  return [...rows.map((r) => hit(r.key ?? r.label, r.label, r.searchLabel ?? r.label)), ...terms.map((term) => hit(term, term, term))];
}

const queryWords = (query: string): string[] => query.trim().toLowerCase().split(/\s+/).filter(Boolean);

export function searchHits(query: string, shown: (row: Row) => boolean): SearchHit[] {
  const words = queryWords(query);
  return words.length ? SECTIONS.flatMap((section) => sectionHits(section, words, shown)) : [];
}

export function sectionMatches(section: Section, query: string, shown: (row: Row) => boolean = () => true): boolean {
  const words = queryWords(query);
  return !words.length || sectionHits(section, words, shown).length > 0;
}
