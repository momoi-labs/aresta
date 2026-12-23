import { DEFAULTS, keycodeLabel, safeThemeName, shortcutConflict, validTime, type Settings, type Value } from "./data";

export interface LineError {
  line: number;
  message: string;
}

export interface Backup {
  settings: Settings;
  plugins: [string, boolean][];
}

export const HYPRLAND_KEYS = "windows_enabled corners_enabled border_enabled traffic_lights_enabled switcher_enabled quit_enabled cycle_enabled quake_enabled quake_expand quake_app panels_translucent panels_blur window_rounding window_rounding_power border_size border_light_opacity border_dark_opacity shadow_enabled shadow_range shadow_offset shadow_active_opacity shadow_inactive_opacity traffic_light_size traffic_lights_position traffic_lights_grey_inactive traffic_light_icons_on_hover title_align title_bar_content title_bar_tile_button title_bars_always shortcut_quit shortcut_cycle shortcut_switcher_next shortcut_switcher_previous shortcut_quake_toggle shortcut_quake_move".split(" ");

export const SAVED_KEYS = [
  ...HYPRLAND_KEYS,
  ..."bar_height bar_opacity clock_format status_icon_scale status_item_space bar_desktops bar_desktops_position bar_desktops_style bar_desktops_occupied_only search_size search_selection search_filters search_menu_on_open search_shortcuts search_movable search_position search_height dock_autohide dock_recents dock_indicators dock_magnification dock_size light_theme dark_theme appearance_auto appearance_auto_schedule appearance_auto_light appearance_auto_dark panels_opacity panels_align_right authorization_original authorization_summary authorization_ai quake_position quake_center quake_width quake_height quake_radius quake_style quake_duration quake_match_window transitions_enabled transitions_style wallpaper_keep wallpaper_folders control_center_enabled control_center_halo cc_wifi cc_bluetooth cc_focus cc_display cc_sound cc_media cc_bar_network cc_bar_bluetooth cc_bar_audio cc_bar_monitor cc_bar_power".split(" "),
];

export const TRANSFER_PLUGINS = ["", ".dock", ".menu", ".switcher", ".control-center", ".animations"].map((end) => `dev.momoi-labs.aresta${end}`);

const CHOICES: Record<string, string[]> = {
  traffic_lights_position: ["left", "right"],
  title_align: ["left", "center", "right"],
  title_bar_content: ["title", "icon", "both"],
  bar_desktops_position: ["menus", "center", "status"],
  bar_desktops_style: ["numbers", "dots"],
  search_selection: ["gray", "accent"],
  appearance_auto_schedule: ["solar", "custom"],
  quake_position: ["left", "center", "right", "free"],
  quake_style: ["slide", "fade", "curtain", "dynamic", "none"],
  transitions_style: ["crossfade", "wipe", "katana"],
};

const RANGES: Record<string, [number, number]> = {
  window_rounding: [0, 24],
  window_rounding_power: [2, 5],
  border_size: [0, 8],
  border_light_opacity: [0, 100],
  border_dark_opacity: [0, 100],
  shadow_range: [0, 60],
  shadow_offset: [0, 40],
  shadow_active_opacity: [0, 100],
  shadow_inactive_opacity: [0, 100],
  traffic_light_size: [8, 24],
  bar_height: [20, 48],
  bar_opacity: [0, 100],
  status_icon_scale: [100, 150],
  status_item_space: [20, 60],
  search_size: [80, 150],
  dock_size: [32, 80],
  panels_opacity: [30, 100],
  quake_center: [0, 100],
  quake_width: [34, 96],
  quake_height: [26, 94],
  quake_radius: [0, 36],
  quake_duration: [160, 600],
};

const quoted = (text: string) => `"${text.replaceAll('"', "")}"`;

function written(value: Value): string {
  if (Array.isArray(value)) return `[${value.map(quoted).join(", ")}]`;
  return typeof value === "string" ? quoted(value) : String(value);
}

export function serialize(settings: Settings): string {
  return SAVED_KEYS.map((key) => `${key} = ${written(settings[key] ?? DEFAULTS[key])}\n`).join("");
}

export function withAutoThemes(settings: Settings): Settings {
  if (settings.appearance_auto !== true) return settings;
  return { ...settings, light_theme: settings.light_theme || DEFAULTS.light_theme, dark_theme: settings.dark_theme || DEFAULTS.dark_theme };
}

function parseList(key: string, raw: string): string[] {
  if (!raw.startsWith("[")) throw new Error(`expected a list for ${key}, found ${raw}`);
  if (!raw.endsWith("]") || raw.length < 2) throw new Error(`unclosed list for ${key}`);
  const items: string[] = [];
  let rest = raw.slice(1, -1).trim();
  while (rest) {
    if (!rest.startsWith('"')) throw new Error(`expected a quoted string in list for ${key}`);
    const end = rest.indexOf('"', 1);
    if (end < 0) throw new Error(`unclosed string in list for ${key}`);
    items.push(rest.slice(1, end));
    rest = rest.slice(end + 1).trim();
    if (rest && !rest.startsWith(",")) throw new Error(`expected "," in list for ${key}`);
    rest = rest.slice(1).trim();
  }
  return items;
}

function parseValue(key: string, raw: string): Value {
  const like = DEFAULTS[key];
  if (Array.isArray(like)) return parseList(key, raw);
  if (typeof like === "number") {
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(raw)) throw new Error(`expected a number for ${key}, found ${raw}`);
    return Number(raw);
  }
  if (typeof like === "boolean") {
    if (raw !== "true" && raw !== "false") throw new Error(`expected true or false for ${key}, found ${raw}`);
    return raw === "true";
  }
  if (!raw.startsWith('"')) throw new Error(`expected a quoted string for ${key}, found ${raw}`);
  if (raw.length < 2 || !raw.endsWith('"')) throw new Error(`unclosed string for ${key}`);
  if (raw.slice(1, -1).includes('"')) throw new Error(`invalid string for ${key}`);
  return raw.slice(1, -1);
}

function parseLine(line: string): [string, Value] | null {
  const text = line.trim();
  if (!text || text.startsWith("#")) return null;
  const at = text.indexOf("=");
  if (at < 0) throw new Error('expected "key = value"');
  const key = text.slice(0, at).trim();
  const raw = text.slice(at + 1).trim();
  if (!key) throw new Error('missing key before "="');
  if (!/^[A-Za-z0-9_-]+$/.test(key)) throw new Error(`invalid key "${key}"`);
  if (!SAVED_KEYS.includes(key)) throw new Error(`unknown key "${key}"`);
  if (!raw) throw new Error(`missing value for ${key}`);
  return [key, parseValue(key, raw)];
}

function readLines(lines: [number, string][]): { settings: Settings; seen: [number, string, Value][]; errors: LineError[] } {
  const settings: Settings = {};
  const seen: [number, string, Value][] = [];
  const errors: LineError[] = [];
  for (const [line, text] of lines) {
    try {
      const entry = parseLine(text);
      if (!entry) continue;
      settings[entry[0]] = entry[1];
      seen.push([line, ...entry]);
    } catch (error) {
      errors.push({ line, message: (error as Error).message });
    }
  }
  return { settings, seen, errors };
}

const numbered = (text: string) => text.split(/\r?\n/).map((line, i): [number, string] => [i + 1, line]);

export const readSettings = (text: string): Settings => readLines(numbered(text)).settings;
export const validateText = (text: string): LineError[] => readLines(numbered(text)).errors;

export function renderBackup(settings: Settings, plugins: [string, boolean][]): string {
  const states = plugins.length ? `\n[plugins]\n${plugins.map(([id, on]) => `"${id}" = ${on}\n`).join("")}` : "";
  return `format_version = 1\n\n[settings]\n${serialize(settings)}${states}`;
}

function validShortcut(binding: string): boolean {
  if (!binding) return true;
  const modifiers = binding.split("+").map((part) => part.trim());
  const key = modifiers.pop() ?? "";
  const code = /^code:(\d+)$/.exec(key);
  const known = code ? Number(code[1]) >= 9 && Number(code[1]) <= 119 : Array.from({ length: 111 }, (_, i) => keycodeLabel(i + 9).toLowerCase()).includes(key.toLowerCase());
  return known && modifiers.every((part) => ["SUPER", "CTRL", "ALT", "SHIFT"].includes(part)) && modifiers.some((part) => part !== "SHIFT");
}

function rejected(key: string, value: Value): string | null {
  if ((key === "light_theme" || key === "dark_theme") && value !== "" && !safeThemeName(String(value))) return `${key} must be a theme name without slashes, found "${value}"`;
  if (CHOICES[key] && !CHOICES[key].includes(String(value))) return `${key} must be one of ${CHOICES[key].join(", ")}, found "${value}"`;
  const range = RANGES[key];
  if (range && !(key === "quake_width" && value === 0) && (Number(value) < range[0] || Number(value) > range[1])) return `${key} must be between ${range[0]} and ${range[1]}, found ${value}`;
  if (key.startsWith("shortcut_") && !validShortcut(String(value))) return `${key} is not a valid shortcut: "${value}"`;
  if (/^appearance_auto_(light|dark)$/.test(key) && !validTime(String(value))) return `${key} must be a time like 07:00, found "${value}"`;
  return null;
}

export function parseBackup(text: string): Backup | { errors: LineError[] } {
  const errors: LineError[] = [];
  const lines: [number, string][] = [];
  const plugins = new Map<string, boolean>();
  let table = "";
  let versioned = false;
  for (const [line, raw] of numbered(text)) {
    const entry = raw.trim();
    if (!entry || entry.startsWith("#")) continue;
    if (entry.startsWith("[") && !entry.includes("=")) {
      table = entry;
      if (entry !== "[settings]" && entry !== "[plugins]") errors.push({ line, message: `unknown table ${entry}` });
      continue;
    }
    const at = entry.indexOf("=");
    const key = at < 0 ? "" : entry.slice(0, at).trim();
    const value = at < 0 ? "" : entry.slice(at + 1).trim();
    if (!table && key === "format_version") {
      versioned = true;
      if (value !== "1") errors.push({ line, message: `unsupported format_version ${value}, expected 1` });
    } else if (table === "[plugins]") {
      const id = key.replace(/^"(.*)"$/, "$1");
      if (at < 0) errors.push({ line, message: 'expected "plugin = true" or "plugin = false"' });
      else if (!TRANSFER_PLUGINS.includes(id)) errors.push({ line, message: `unknown plugin "${id}"` });
      else if (value !== "true" && value !== "false") errors.push({ line, message: `expected true or false for ${id}, found ${value}` });
      else plugins.set(id, value === "true");
    } else if (!table || table === "[settings]") lines.push([line, raw]);
  }
  if (table && !versioned) errors.push({ line: 1, message: "missing format_version" });
  const read = readLines(lines);
  errors.push(...read.errors);
  const settings: Settings = { ...Object.fromEntries(SAVED_KEYS.map((key) => [key, DEFAULTS[key]])), ...read.settings };
  if (!errors.length) {
    for (const [line, key, value] of read.seen) {
      const problem = rejected(key, value);
      if (problem) errors.push({ line, message: problem });
    }
    for (const [line, key] of read.seen) {
      if (key.startsWith("shortcut_") && settings[key] && shortcutConflict(settings, key, String(settings[key]))) errors.push({ line, message: `${key} uses a shortcut that another setting already uses` });
    }
  }
  return errors.length ? { errors: errors.sort((a, b) => a.line - b.line) } : { settings: withAutoThemes(settings), plugins: [...plugins] };
}
