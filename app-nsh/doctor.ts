import type { DoctorCheck, Settings, Value } from "./data";
import type { HostActions } from "./actions";
import { validateText } from "./toml";

type Kind = "int" | "float" | "bool" | "vec2" | "color" | "text";
type Actual = string | number | boolean;

export interface CheckItem {
  option: string;
  label: string;
  page: string;
  kind: Kind;
  expected: Actual;
  actual: Actual;
  source?: { toggle?: string; location?: string };
}

export interface Issue {
  level: "err" | "warn";
  title: string;
  subtitle: string;
  toggle?: string;
  command?: string;
  affects: CheckItem[];
}

export interface Passed {
  label: string;
  detail: string;
}

export interface Scan {
  items: CheckItem[];
  issues: Issue[];
  passed: Passed[];
  blurred: boolean;
  dark: boolean;
  version: string;
}

export const NO_SCAN: Scan = { items: [], issues: [], passed: [], blurred: false, dark: false, version: "unknown" };

const CORNERS = ["corners_enabled", "window_rounding", "window_rounding_power"];
const BORDERS = ["border_enabled", "border_size", "border_light_opacity", "border_dark_opacity"];
const SHADOWS = ["shadow_enabled", "shadow_range", "shadow_offset", "shadow_active_opacity", "shadow_inactive_opacity"];
const TRANSITIONS = ["transitions_enabled", "transitions_style"];

interface OmarchyToggle {
  label: string;
  rows: string[];
  values: Record<string, Actual>;
  off: [string, ...string[]];
  undo: [string, ...string[]];
}

export const TOGGLES: Record<string, OmarchyToggle> = {
  "corners-rounded": { label: "Rounded corners", rows: CORNERS, values: { "decoration:rounding": 6, "decoration:rounding_power": 3 }, off: ["omarchy-hyprland-corners", "theme"], undo: ["omarchy-hyprland-corners", "rounded"] },
  "corners-sharp": { label: "Sharp corners", rows: CORNERS, values: { "decoration:rounding": 0 }, off: ["omarchy-hyprland-corners", "theme"], undo: ["omarchy-hyprland-corners", "sharp"] },
  "no-animations": { label: "No animations", rows: ["panels_blur", ...SHADOWS, ...TRANSITIONS], values: { "animations:enabled": false, "decoration:shadow:enabled": false, "decoration:blur:enabled": false }, off: ["omarchy-toggle-animations", "on"], undo: ["omarchy-toggle-animations", "off"] },
  "window-no-gaps": { label: "No gaps", rows: [...CORNERS, ...BORDERS], values: { "general:border_size": 0, "decoration:rounding": 0 }, off: ["omarchy-hyprland-toggle", "window-no-gaps", "off"], undo: ["omarchy-hyprland-toggle", "window-no-gaps", "on"] },
};

const OPTION_ROWS: Record<string, string[]> = {
  "decoration:rounding": CORNERS,
  "decoration:rounding_power": ["window_rounding", "window_rounding_power"],
  "general:border_size": ["border_size"],
  "decoration:shadow:enabled": SHADOWS,
  "decoration:shadow:range": ["shadow_range"],
  "decoration:shadow:render_power": ["shadow_enabled"],
  "decoration:shadow:offset": ["shadow_offset"],
  "decoration:shadow:color": ["shadow_active_opacity"],
  "decoration:shadow:color_inactive": ["shadow_inactive_opacity"],
  "decoration:blur:enabled": ["panels_blur"],
  "animations:enabled": TRANSITIONS,
  "plugin:hyprbars:bar_buttons_alignment": ["traffic_lights_position"],
  "plugin:hyprbars:bar_text_align": ["title_align"],
  "plugin:hyprbars:bar_title_enabled": ["title_bar_content"],
  "plugin:hyprbars:bar_app_icon": ["title_bar_content"],
  "plugin:hyprbars:button_rounding": ["traffic_light_size"],
  "plugin:hyprbars:icon_on_hover": ["traffic_light_icons_on_hover"],
  "plugin:hyprbars:inactive_button_color": ["traffic_lights_grey_inactive"],
  "plugin:hyprbars:workspace_tag": ["title_bars_always"],
};

const blackArgb = (percent: number) => Math.floor((Math.max(0, Math.min(100, percent)) * 255) / 100 + 0.5) * 0x1000000;
const opacity = (argb: Actual) => Math.round((Math.floor(Number(argb) / 0x1000000) * 100) / 255);
const sameActual = (kind: Kind, a: Actual, b: Actual) => (kind === "float" ? Math.abs(Number(a) - Number(b)) <= 0.01 : a === b);

function shown(kind: Kind, value: Actual): string {
  if (kind === "float") return String(Math.round(Number(value) * 100) / 100);
  if (kind !== "color" || typeof value !== "number") return String(value);
  const hex = value.toString(16).padStart(8, "0");
  return `rgba(${hex.slice(2)}${hex.slice(0, 2)})`;
}

export function expectedOptions(s: Settings, live: { dark: boolean; blurred: boolean; hyprbars: boolean; appIcon: boolean }): Omit<CheckItem, "actual">[] {
  const out: Omit<CheckItem, "actual">[] = [];
  const add = (option: string, label: string, page: string, kind: Kind, expected: Actual) => out.push({ option, label, page, kind, expected });
  const n = (key: string) => Number(s[key]);
  if (s.windows_enabled && s.corners_enabled) {
    const power = Math.max(1, Math.min(10, n("window_rounding_power")));
    add("decoration:rounding", "Window corner radius", "windows", "int", Math.max(0, Math.min(20, Math.floor((n("window_rounding") * 2) / power + 0.5))));
    add("decoration:rounding_power", "Window corner shape", "windows", "float", power);
  }
  if (s.windows_enabled && s.border_enabled) {
    const color = blackArgb(n(live.dark ? "border_dark_opacity" : "border_light_opacity"));
    add("general:border_size", "Window border width", "windows", "int", Math.floor(n("border_size")));
    add("general:col.active_border", "Active border color", "windows", "color", color);
    add("general:col.inactive_border", "Inactive border color", "windows", "color", color);
  }
  if (s.windows_enabled && s.shadow_enabled) {
    const size = Math.floor(n("shadow_range"));
    add("decoration:shadow:enabled", "Window shadows", "windows", "bool", true);
    add("decoration:shadow:range", "Shadow size", "windows", "int", live.blurred ? Math.floor((size * 4) / 3 + 0.5) : size);
    add("decoration:shadow:render_power", "Shadow falloff", "windows", "int", 2);
    add("decoration:shadow:offset", "Shadow vertical offset", "windows", "vec2", `0 ${live.blurred ? Math.floor(n("shadow_offset")) : 0}`);
    add("decoration:shadow:color", "Active shadow color", "windows", "color", blackArgb(n("shadow_active_opacity")));
    add("decoration:shadow:color_inactive", "Inactive shadow color", "windows", "color", blackArgb(n("shadow_inactive_opacity")));
  }
  if (s.panels_translucent && s.panels_blur) add("decoration:blur:enabled", "Blur behind panels", "appearance", "bool", true);
  if (s.transitions_enabled) add("animations:enabled", "Animations", "animations", "bool", true);
  if (s.traffic_lights_enabled && live.hyprbars) {
    const bars = (option: string, label: string, kind: Kind, expected: Actual) => add(`plugin:hyprbars:${option}`, label, "titlebars", kind, expected);
    bars("bar_buttons_alignment", "Button position", "text", s.traffic_lights_position === "right" ? "right" : "left");
    bars("bar_text_align", "Window title alignment", "text", String(s.title_align));
    bars("bar_title_enabled", "Window title", "bool", !live.appIcon || s.title_bar_content !== "icon");
    if (live.appIcon) bars("bar_app_icon", "App icon", "bool", s.title_bar_content !== "title");
    bars("button_rounding", "Traffic light size", "int", Math.floor(Math.floor(n("traffic_light_size")) / 2));
    bars("icon_on_hover", "Icons on hover", "bool", s.traffic_light_icons_on_hover === true);
    bars("inactive_button_color", "Grey unfocused traffic lights", "color", s.traffic_lights_grey_inactive ? 0x998e8e93 : 0);
    if (s.title_bars_always) bars("workspace_tag", "Always show title bars", "text", "");
  }
  return out;
}

export function parseOption(kind: Kind, text: string): Actual | null {
  let value: Record<string, unknown>;
  try {
    value = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  const number = [value.int, value.float].find((v) => typeof v === "number") as number | undefined;
  const words = typeof value.str === "string" ? value.str.trim() : null;
  if (kind === "int") return number === undefined ? null : Math.round(number);
  if (kind === "float") return typeof value.float === "number" ? value.float : (number ?? null);
  if (kind === "bool") return typeof value.bool === "boolean" ? value.bool : number === undefined ? null : number !== 0;
  if (kind === "text") return words === null ? null : words === "[[EMPTY]]" ? "" : words;
  if (kind === "vec2") {
    const pair = Array.isArray(value.vec2) ? value.vec2.map(Number) : words?.split(/\s+/).map(Number);
    return pair?.length === 2 && pair.every(Number.isFinite) ? pair.map(Math.round).join(" ") : null;
  }
  if (typeof value.gradient === "string") {
    const stops = value.gradient.split(/\s+/).filter((part) => part && !part.endsWith("deg"));
    return stops.length === 1 && /^[0-9a-f]{1,8}$/i.test(stops[0]) ? parseInt(stops[0], 16) : value.gradient.trim();
  }
  if (typeof value.int === "number") return value.int >>> 0;
  const rgba = /^rgba?\(([0-9a-f]{6})([0-9a-f]{2})?\)$/i.exec(words ?? "");
  return rgba ? parseInt(`${rgba[2] ?? "ff"}${rgba[1]}`, 16) : words;
}

const withoutComments = (source: string) => source.replace(/--\[\[[\s\S]*?\]\]/g, (block) => block.replace(/[^\n]/g, " ")).replace(/--[^\n]*/g, "");

export function optionLine(source: string, option: string): number | null {
  const plain = (text: string) => text.replace(/[:.]/g, ".");
  const target = plain(option);
  const stack: string[] = [];
  const token = /\n|[{}]|(?:\[\s*["']([^"']+)["']\s*\]|([A-Za-z_][\w.]*))\s*=(?!=)\s*(\{)?/g;
  let line = 1;
  for (const m of withoutComments(source).matchAll(token)) {
    if (m[0] === "{") stack.push("");
    else if (m[0] === "}") stack.pop();
    else if (m[0] !== "\n") {
      const path = plain([...stack, m[1] ?? m[2]].filter(Boolean).join("."));
      if (path === target || path.endsWith(`.${target}`)) return line;
      if (m[3]) stack.push(m[1] ?? m[2]);
    }
    line += m[0].split("\n").length - 1;
  }
  return null;
}

export function loadsAresta(source: string): boolean {
  const text = withoutComments(source);
  return /\brequire\s*\(?\s*["']hypr[./]aresta["']/.test(text) || /\bpcall\s*\(\s*require\s*,\s*["']hypr[./]aresta["']/.test(text) || /\bdofile\b[^\n]*["'](?:[^"'\n]*\/)?aresta\.lua["']/.test(text);
}

async function luaFiles(a: HostActions, folder: string, depth = 0): Promise<string[]> {
  if (depth > 4) return [];
  const names = await a.fs.list(folder).catch(() => []);
  const found = await Promise.all(
    names.sort().map(async (name) => {
      const path = `${folder}/${name}`;
      if (name.endsWith(".lua")) return name === "aresta.lua" ? [] : [path];
      return (await a.fs.kind(path)) === "folder" ? luaFiles(a, path, depth + 1) : [];
    }),
  );
  return found.flat();
}

const present = (kind: string) => kind !== "missing";

async function health(a: HostActions, s: Settings, live: { blurred: boolean; hyprbars: boolean }): Promise<{ issues: Issue[]; passed: Passed[] }> {
  const issues: Issue[] = [];
  const passed: Passed[] = [];
  const { fs, home } = a;
  const warn = (title: string, subtitle: string, command = "./install.sh", level: Issue["level"] = "warn") => issues.push({ level, title, subtitle, command, affects: [] });
  const settingsPath = `${home}/.config/aresta/settings.toml`;
  const edit = "$EDITOR ~/.config/aresta/settings.toml";
  if ((await fs.kind(settingsPath)) === "missing") passed.push({ label: "settings.toml is valid", detail: "~/.config/aresta/settings.toml · defaults" });
  else {
    try {
      const errors = validateText(await fs.text(settingsPath));
      if (!errors.length) passed.push({ label: "settings.toml is valid", detail: "~/.config/aresta/settings.toml" });
      else {
        const extra = errors.length - 1;
        warn(extra ? `settings.toml has ${errors.length} errors` : "settings.toml has an error", `Line ${errors[0].line}: ${errors[0].message}${extra ? ` (+${extra} more ${extra === 1 ? "error" : "errors"})` : ""}. Aresta uses defaults until it is fixed.`, edit, "err");
      }
    } catch (error) {
      warn("settings.toml could not be read", `~/.config/aresta/settings.toml: ${(error as Error).message}. Aresta uses defaults until it is fixed.`, edit, "err");
    }
  }
  if (s.traffic_lights_enabled) {
    const path = "/usr/lib/omarchy-hyprland-titlebars/titlebars.so";
    if (live.hyprbars) passed.push({ label: "hyprbars is loaded", detail: "plugin:hyprbars" });
    else if (present(await fs.kind(path))) warn("hyprbars is not loaded", "Title bars are not loaded. It may need an update or rebuild for the running Hyprland version.", `hyprctl plugin load ${path}`);
    else warn("omarchy-hyprland-titlebars is not installed", `Traffic-light title bars need ${path}.`, "sudo pacman -S omarchy-hyprland-titlebars");
  }
  if (s.windows_enabled) {
    const path = "~/.local/lib/aresta/aresta-windows.so";
    if (live.blurred) passed.push({ label: "aresta-windows is loaded", detail: "plugin:aresta-windows" });
    else if (present(await fs.kind(path.replace("~", home)))) warn("aresta-windows is not loaded", "The square title bar seam and blurred shadow plugin is not loaded. It may need a rebuild for the running Hyprland version.", `hyprctl plugin load ${path}`);
    else warn("aresta-windows is not installed", `${path} is missing. Aresta falls back to round top corners and an even shadow. Re-run ./install.sh from your Aresta checkout.`);
  }
  if ((await a.run("systemctl", ["--user", "is-active", "aresta-auto.timer"])).stdout.trim() === "active") passed.push({ label: "aresta-auto.timer is active", detail: "aresta-auto.timer" });
  else if (s.appearance_auto) warn("aresta-auto.timer is not active", "Automatic light and dark switching will not run.", "systemctl --user enable --now aresta-auto.timer");
  const state = async (path: string) => (present(await fs.kind(path)) ? null : (await fs.link(path)) === null ? "missing" : "broken");
  const lua = await state(`${home}/.config/hypr/aresta.lua`);
  const main = await fs.text(`${home}/.config/hypr/hyprland.lua`).catch(() => null);
  if (lua === "broken") warn("aresta.lua link is broken", "~/.config/hypr/aresta.lua points to a missing file. Re-run ./install.sh from your Aresta checkout.");
  else if (lua) warn("aresta.lua is missing", "~/.config/hypr/aresta.lua was not found. Hyprland rules will not apply. Re-run ./install.sh from your Aresta checkout.");
  else if (main === null) warn("hyprland.lua is missing", "~/.config/hypr/hyprland.lua was not found, so aresta.lua is not loaded. Re-run ./install.sh from your Aresta checkout.");
  else if (loadsAresta(main)) passed.push({ label: "aresta.lua is loaded", detail: "~/.config/hypr/hyprland.lua" });
  else warn("aresta.lua is not loaded", '~/.config/hypr/hyprland.lua does not require hypr.aresta. Place it before require("default.hypr.toggles") so Omarchy toggles keep priority.', "echo 'require(\"hypr.aresta\")' >> ~/.config/hypr/hyprland.lua");
  const broken = async (names: string[]) => (await Promise.all(names.map(async (name) => [name, await state(`${home}/.config/omarchy/${name}`)]))).filter(([, found]) => found);
  const plugins = await broken(["", ".dock", ".menu", ".switcher", ".control-center", ".animations"].map((end) => `plugins/dev.momoi-labs.aresta${end}`));
  if (!plugins.length) passed.push({ label: "Aresta shell plugins linked", detail: "~/.config/omarchy/plugins · 6 linked" });
  else warn(plugins.length === 1 ? "1 Aresta shell plugin link is missing or broken" : `${plugins.length} Aresta shell plugin links are missing or broken`, `Affected in ~/.config/omarchy/plugins: ${plugins.map(([name, found]) => `${name?.replace("plugins/", "")} (${found})`).join(", ")}. Re-run ./install.sh from your Aresta checkout.`);
  const themes = await broken(["themes/aresta-light", "themes/aresta-dark", "hooks/theme-set.d/aresta-wallpaper"]);
  if (!themes.length) passed.push({ label: "Themes and wallpaper hook linked", detail: "~/.config/omarchy/themes, ~/.config/omarchy/hooks/theme-set.d/aresta-wallpaper" });
  else warn(themes.length === 1 ? "Theme or wallpaper hook link is missing or broken" : "Theme and wallpaper hook links are missing or broken", `Affected: ${themes.map(([name, found]) => `~/.config/omarchy/${name} (${found})`).join(", ")}. Re-run ./install.sh from your Aresta checkout.`);
  return { issues, passed };
}

export async function scanHost(a: HostActions, s: Settings, dark: boolean): Promise<Scan> {
  const json = async (args: string[]) => {
    const { code, stdout } = await a.run("hyprctl", args);
    try {
      return code === 0 ? (JSON.parse(stdout) as unknown) : null;
    } catch {
      return null;
    }
  };
  const [plugins, build, toggleFiles] = await Promise.all([json(["plugin", "list", "-j"]), json(["version", "-j"]), a.fs.list(`${a.home}/.local/state/omarchy/toggles/hypr`).catch(() => [])]);
  const loaded = Array.isArray(plugins) ? plugins.map((plugin: { name?: string }) => plugin.name) : [];
  const blurred = loaded.includes("aresta-windows");
  const hyprbars = loaded.includes("hyprbars");
  const { version, tag } = (build ?? {}) as { version?: string; tag?: string };
  const query = async (option: string, kind: Kind) => {
    const { code, stdout } = await a.run("hyprctl", ["getoption", option, "-j"]);
    return code === 0 ? parseOption(kind, stdout) : null;
  };
  const appIcon = hyprbars && (await query("plugin:hyprbars:bar_app_icon", "bool")) !== null;
  const read = await Promise.all(expectedOptions(s, { dark, blurred, hyprbars, appIcon }).map(async (item) => ({ item, actual: await query(item.option, item.kind) })));
  const items: CheckItem[] = read.flatMap(({ item, actual }) => (actual === null ? [] : [{ ...item, actual }]));
  const active = Object.keys(TOGGLES).filter((name) => toggleFiles.includes(`${name}.lua`)).reverse();
  let sources: { path: string; text: string }[] | undefined;
  for (const item of items) {
    if (sameActual(item.kind, item.expected, item.actual)) continue;
    const exact = active.find((name) => item.option in TOGGLES[name].values && sameActual(item.kind, TOGGLES[name].values[item.option], item.actual));
    if (exact) {
      item.source = { toggle: exact };
      continue;
    }
    sources ??= await Promise.all((await luaFiles(a, `${a.home}/.config/hypr`)).map(async (path) => ({ path, text: await a.fs.text(path).catch(() => "") })));
    const place = sources.map(({ path, text }) => ({ path, line: optionLine(text, item.option) })).find(({ line }) => line !== null);
    const loose = active.find((name) => item.option in TOGGLES[name].values);
    item.source = place ? { location: `${place.path.replace(`${a.home}/`, "~/")}:${place.line}` } : loose ? { toggle: loose } : {};
  }
  const { issues: found, passed } = await health(a, s, { blurred, hyprbars });
  const off = items.filter((item) => item.source);
  const byToggle = [...new Set(off.flatMap((item) => item.source?.toggle ?? []))].map((toggle): Issue => {
    const affects = off.filter((item) => item.source?.toggle === toggle);
    return { level: "warn", toggle, title: `Omarchy "${TOGGLES[toggle].label}" is on`, subtitle: affects.length === 1 ? "It overrides 1 Aresta setting." : `It overrides ${affects.length} Aresta settings.`, command: TOGGLES[toggle].off.join(" "), affects };
  });
  const outside = off.filter((item) => !item.source?.toggle).map((item): Issue => ({ level: "warn", title: `${item.label} is set outside Aresta`, subtitle: item.source?.location ? `Set outside Aresta · ${item.source.location}` : "Set outside Aresta", affects: [item] }));
  return {
    items,
    issues: [...found.filter((issue) => issue.level === "err"), ...byToggle, ...outside, ...found.filter((issue) => issue.level !== "err")],
    passed: [...items.filter((item) => !item.source).map((item) => ({ label: item.label, detail: `${item.option} · ${shown(item.kind, item.actual)}` })), ...passed],
    blurred,
    dark,
    version: (version || tag || "unknown").replace(/^v/, ""),
  };
}

export function scanChecks(scan: Scan): DoctorCheck[] {
  return [
    ...scan.issues.map((issue, i): DoctorCheck => ({ id: `issue-${i}`, category: "Aresta", label: issue.title, detail: issue.subtitle, level: issue.level, toggle: issue.toggle, command: issue.command, affects: issue.affects.map((item) => ({ option: item.option, label: item.label, value: `Aresta ${shown(item.kind, item.expected)} · now ${shown(item.kind, item.actual)}` })) })),
    ...scan.passed.map((check, i): DoctorCheck => ({ id: `passed-${i}`, category: "Aresta", ...check, level: "ok" })),
  ];
}

const diverged = (scan: Scan, option: string) => scan.items.find((item) => item.option === option && item.source);

export function rowDisabled(scan: Scan, key: string): boolean {
  return scan.items.some((item) => {
    if (!item.source) return false;
    if (item.source.toggle) return TOGGLES[item.source.toggle].rows.includes(key);
    if (item.option.startsWith("general:col.")) return key === "border_enabled" || key === (scan.dark ? "border_dark_opacity" : "border_light_opacity");
    if (item.option === "general:border_size" && item.actual === 0) return BORDERS.includes(key);
    return (OPTION_ROWS[item.option] ?? []).includes(key);
  });
}

export function effectiveValue(scan: Scan, settings: Settings, key: string): Value | undefined {
  const of = (option: string) => diverged(scan, option)?.actual;
  const alpha = (option: string) => {
    const color = of(option);
    return typeof color === "number" ? opacity(color) : undefined;
  };
  const rounding = of("decoration:rounding");
  switch (key) {
    case "corners_enabled":
      return rounding === undefined ? undefined : Number(rounding) > 0;
    case "window_rounding": {
      const power = of("decoration:rounding_power");
      if (rounding === undefined && power === undefined) return undefined;
      const live = (option: string) => scan.items.find((item) => item.option === option)?.actual;
      const radius = live("decoration:rounding");
      if (typeof radius !== "number") return undefined;
      const shape = live("decoration:rounding_power") ?? Math.min(10, Math.max(1, Number(settings.window_rounding_power)));
      return Math.round(radius * Number(shape) * 5) / 10;
    }
    case "window_rounding_power":
      return of("decoration:rounding_power");
    case "border_enabled":
      return of("general:border_size") === 0 ? false : undefined;
    case "border_size":
      return of("general:border_size");
    case "border_dark_opacity":
    case "border_light_opacity":
      return (key === "border_dark_opacity") === scan.dark ? alpha("general:col.active_border") : undefined;
    case "shadow_enabled":
      return of("decoration:shadow:enabled");
    case "shadow_range": {
      const range = of("decoration:shadow:range");
      return range === undefined ? undefined : scan.blurred ? Math.round((Number(range) * 3) / 4) : range;
    }
    case "shadow_offset": {
      const offset = of("decoration:shadow:offset");
      return offset === undefined ? undefined : Number(String(offset).split(" ")[1]);
    }
    case "shadow_active_opacity":
      return alpha("decoration:shadow:color");
    case "shadow_inactive_opacity":
      return alpha("decoration:shadow:color_inactive");
    case "panels_blur":
      return of("decoration:blur:enabled");
    case "transitions_enabled":
      return of("animations:enabled");
    case "traffic_lights_position":
      return of("plugin:hyprbars:bar_buttons_alignment");
    case "title_align":
      return of("plugin:hyprbars:bar_text_align");
    case "traffic_light_size": {
      const size = of("plugin:hyprbars:button_rounding");
      return size === undefined ? undefined : Number(size) * 2;
    }
    case "traffic_light_icons_on_hover":
      return of("plugin:hyprbars:icon_on_hover");
    case "traffic_lights_grey_inactive": {
      const grey = of("plugin:hyprbars:inactive_button_color");
      return grey === undefined ? undefined : grey !== 0;
    }
    case "title_bars_always": {
      const tag = of("plugin:hyprbars:workspace_tag");
      return tag === undefined ? undefined : tag === "";
    }
    default:
      return undefined;
  }
}

export function pageWarning(scan: Scan, page: string): string {
  const items = scan.items.filter((item) => item.source && item.page === page);
  const toggles = [...new Set(items.flatMap((item) => (item.source?.toggle ? [TOGGLES[item.source.toggle].label] : [])))].join(", ");
  const outside = items.some((item) => !item.source?.toggle);
  if (toggles && outside) return `Some settings on this page are overridden by Omarchy (${toggles}) and outside Aresta.`;
  if (toggles) return `Some settings on this page are overridden by Omarchy: ${toggles}.`;
  return outside ? "Some settings on this page are set outside Aresta." : "";
}

export function doctorReport(scan: Scan, version: string, checked: string, home: string): string {
  const lines = ["Aresta Doctor report", `Aresta Settings ${version} · Hyprland ${scan.version}`, `Checked ${checked}`, ""];
  if (!scan.issues.length) lines.push(scan.items.length ? `Your system is ready. All ${scan.passed.length} checks passed.` : "Could not read Hyprland options.");
  for (const issue of scan.issues) {
    lines.push(`${issue.level === "err" ? "Error" : "Warning"}: ${issue.title}`, `  ${issue.subtitle}`);
    for (const item of issue.affects) lines.push(`  ${item.option.padEnd(28)}Aresta ${shown(item.kind, item.expected)}, effective ${shown(item.kind, item.actual)}`);
    if (issue.command) lines.push(`  Fix: ${issue.command}`);
    lines.push("");
  }
  if (scan.issues.length) lines.push(scan.passed.length === 1 ? "1 other check passed." : `${scan.passed.length} other checks passed.`);
  return `${lines.join("\n")}\n`.replaceAll(`${home}/`, "~/");
}
