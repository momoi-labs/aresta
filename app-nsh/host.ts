import { isLinuxRuntime } from "@momoi-labs/kiso-nsh";
import { FIXTURE_APPS, FIXTURE_CHECKS, FIXTURE_THEMES, parseDesktopEntry, parseSettings, shortPath, sortApps, themeFromColors, themeName, type DesktopApp, type DoctorCheck, type OmarchyTheme, type Settings } from "./data";

export interface HostSnapshot {
  source: "host" | "fixtures";
  themes: OmarchyTheme[];
  current: OmarchyTheme | null;
  currentName: string | null;
  settings: Settings;
  checks: DoctorCheck[];
  blocked: string[];
  user: string;
}

export const FIXTURE_SNAPSHOT: HostSnapshot = {
  source: "fixtures",
  themes: FIXTURE_THEMES,
  current: null,
  currentName: null,
  settings: {},
  checks: FIXTURE_CHECKS,
  blocked: [],
  user: "seba",
};

export function accountName(environment: string | undefined, home: string): string {
  return environment?.trim() || home.split("/").filter(Boolean).pop() || "user";
}

export const BAR_PLUGIN = "dev.momoi-labs.aresta";
export const SEARCH_PLUGIN = "dev.momoi-labs.aresta.menu";
export const DOCK_PLUGIN = "dev.momoi-labs.aresta.dock";
export const POLKIT_PLUGIN = "dev.momoi-labs.aresta.polkit";

async function readText(fs: typeof import("fs/promises"), path: string): Promise<string | null> {
  try {
    return await fs.readFile(path, "utf8");
  } catch {
    return null;
  }
}

function collectIds(value: unknown, out: Set<string>) {
  if (typeof value === "string") out.add(value);
  else if (Array.isArray(value)) for (const v of value) collectIds(v, out);
  else if (value && typeof value === "object") {
    const id = (value as { id?: unknown }).id;
    if (typeof id === "string") out.add(id);
    for (const [k, v] of Object.entries(value)) if (k !== "id" && (typeof v === "object" || k === "layout" || k === "plugins")) collectIds(v, out);
  }
}

export function pluginState(shellJson: string | null): Settings | null {
  if (!shellJson) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(shellJson);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const data = parsed as Record<string, unknown>;
  const disabled = new Set(Array.isArray(data.disabledPlugins) ? data.disabledPlugins.filter((v): v is string => typeof v === "string") : []);
  const present = new Set<string>();
  collectIds(data.bar, present);
  collectIds(data.plugins, present);
  const bar = data.bar && typeof data.bar === "object" ? (data.bar as { id?: unknown }) : undefined;
  const on = (id: string) => present.has(id) && !disabled.has(id);
  return {
    plugin_bar: bar?.id === BAR_PLUGIN && !disabled.has(BAR_PLUGIN),
    plugin_search: on(SEARCH_PLUGIN),
    plugin_dock: on(DOCK_PLUGIN),
    authorization_enabled: on(POLKIT_PLUGIN) && disabled.has("omarchy.polkit"),
  };
}

async function desktopFiles(fs: typeof import("fs/promises"), dir: string, prefix = "", depth = 0): Promise<{ id: string; path: string }[]> {
  if (depth > 2) return [];
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) return desktopFiles(fs, path, `${prefix}${entry.name}-`, depth + 1);
      return /\.desktop$/i.test(entry.name) ? [{ id: `${prefix}${entry.name}`, path }] : [];
    }),
  );
  return nested.flat();
}

export async function readDesktopApps(fs: typeof import("fs/promises"), home: string): Promise<DesktopApp[]> {
  const apps = new Map<string, DesktopApp | null>();
  for (const dir of [`${home}/.local/share/applications`, "/usr/local/share/applications", "/usr/share/applications"]) {
    const files = (await desktopFiles(fs, dir)).filter(({ id }) => !apps.has(id));
    const names = await Promise.all(files.map(async ({ path }) => parseDesktopEntry((await readText(fs, path)) ?? "")));
    files.forEach(({ id, path }, i) => apps.set(id, names[i] ? { id, name: names[i], path, shortPath: shortPath(path, home) } : null));
  }
  return sortApps([...apps.values()].filter((app) => app !== null));
}

export async function loadDesktopApps(): Promise<DesktopApp[]> {
  if (!isLinuxRuntime()) return FIXTURE_APPS;
  try {
    return await readDesktopApps(await import("fs/promises"), (await import("os")).homedir());
  } catch {
    return [];
  }
}

export async function loadHostSnapshot(): Promise<HostSnapshot> {
  if (!isLinuxRuntime()) return FIXTURE_SNAPSHOT;
  try {
    const fs = await import("fs/promises");
    const os = await import("os");
    const home = os.homedir();
    const themes: OmarchyTheme[] = [];
    const seen = new Set<string>();
    const blocked: string[] = [];
    for (const dir of [`${home}/.config/omarchy/themes`, `${home}/.local/share/aresta/themes`, `${home}/.local/share/omarchy/themes`, "/usr/share/omarchy/themes"]) {
      let names: string[] = [];
      try {
        names = await fs.readdir(dir);
      } catch {
        continue;
      }
      for (const name of names) {
        if (seen.has(name)) continue;
        const colors = await readText(fs, `${dir}/${name}/colors.toml`);
        const theme = colors ? themeFromColors(name, colors, (await readText(fs, `${dir}/${name}/light.mode`)) !== null ? true : undefined) : null;
        if (theme) {
          seen.add(name);
          themes.push(theme);
          const i = blocked.indexOf(name);
          if (i >= 0) blocked.splice(i, 1);
        } else if (!blocked.includes(name)) blocked.push(name);
      }
    }
    const currentText =
      (await readText(fs, `${home}/.local/state/omarchy/current/theme/colors.toml`)) ??
      (await readText(fs, `${home}/.config/omarchy/current/theme/colors.toml`));
    const currentName = (await readText(fs, `${home}/.local/state/omarchy/current/theme.name`))?.trim() || null;
    const current = currentText ? themeFromColors(currentName ? themeSlug(currentName) : "current", currentText) : null;
    const settingsText = await readText(fs, `${home}/.config/aresta/settings.toml`);
    const shellJson = await readText(fs, `${home}/.config/omarchy/shell.json`);
    const user = accountName(process.env.USER, home);
    if (!themes.length && !current && !settingsText && !shellJson) return { ...FIXTURE_SNAPSHOT, user };
    const plugins = pluginState(shellJson);
    const stillBlocked = blocked.filter((n) => !seen.has(n) && (!current || themeSlug(currentName ?? "") !== n));
    const checks: DoctorCheck[] = [
      { id: "settings", category: "Aresta", label: "Settings file", detail: settingsText ? "~/.config/aresta/settings.toml" : "Missing, using defaults", level: settingsText ? "ok" : "warn" },
      { id: "shell", category: "Shell", label: "Omarchy shell config", detail: shellJson ? (plugins ? "~/.config/omarchy/shell.json" : "shell.json could not be parsed") : "Missing shell.json", level: plugins ? "ok" : "warn" },
      plugins
        ? { id: "plugins", category: "Shell", label: "Aresta plugins", detail: `Menu bar ${plugins.plugin_bar ? "on" : "off"}, Search ${plugins.plugin_search ? "on" : "off"}, Dock ${plugins.plugin_dock ? "on" : "off"}, Authorization ${plugins.authorization_enabled ? "on" : "off"}`, level: "ok" }
        : { id: "plugins", category: "Shell", label: "Aresta plugins", detail: "Unknown: shell.json is not readable, showing defaults", level: "warn" },
      { id: "themes", category: "Themes", label: "Installed themes", detail: `${themes.length} theme(s) found`, level: themes.length ? "ok" : "err" },
      { id: "current", category: "Themes", label: "Current Omarchy theme", detail: currentText ? `${currentName ?? "Current"}: colors.toml found` : "No current theme link", level: currentText ? "ok" : "warn" },
    ];
    if (stillBlocked.length)
      checks.push({ id: "blocked-themes", category: "Themes", label: "Inaccessible custom themes", detail: `${stillBlocked.join(", ")}: symlinked outside the allowed folders or missing colors.toml`, level: "warn" });
    return { source: "host", themes, current, currentName, settings: { ...(settingsText ? parseSettings(settingsText) : {}), ...(plugins ?? {}) }, checks, blocked: stillBlocked, user };
  } catch {
    return FIXTURE_SNAPSHOT;
  }
}

export function themeSlug(name: string): string {
  return name.trim().toLowerCase().replace(/ /g, "-");
}

export function liveThemes(snap: HostSnapshot): { themes: OmarchyTheme[]; id: string | null; light: boolean } {
  const live = snap.current;
  if (!live) return { themes: snap.themes, id: null, light: true };
  const id = snap.currentName ? themeSlug(snap.currentName) : live.id;
  const installed = snap.themes.find((t) => t.id === id);
  const theme: OmarchyTheme = { ...live, id, name: installed?.name ?? (snap.currentName ? themeName(id) : "Current Theme") };
  const themes = installed ? snap.themes.map((t) => (t.id === id ? theme : t)) : [...snap.themes, theme];
  return { themes, id, light: theme.light };
}

export function bootState(snap: HostSnapshot, defaults: Settings): { themes: OmarchyTheme[]; settings: Settings } {
  const settings: Settings = { ...defaults, ...snap.settings };
  const live = liveThemes(snap);
  if (live.id) {
    settings.appearance_mode = live.light ? "light" : "dark";
    settings[live.light ? "light_theme" : "dark_theme"] = live.id;
  }
  return { themes: live.themes, settings };
}

export function refreshHostSnapshot(prevSnap: HostSnapshot, prevSettings: Settings, nextSnap: HostSnapshot): { snapshot: HostSnapshot; settings: Settings } {
  const live = liveThemes(nextSnap);
  const settings: Settings = { ...prevSettings };
  const prevLive = liveThemes(prevSnap);
  if (live.id && (live.id !== prevLive.id || live.light !== prevLive.light)) {
    settings.appearance_mode = live.light ? "light" : "dark";
    settings[live.light ? "light_theme" : "dark_theme"] = live.id;
  }
  return { snapshot: { ...nextSnap, themes: live.themes }, settings };
}
