import { isLinuxRuntime } from "@momoi-labs/kiso-nsh";
import { deniedRoot, omarchyRoot, sandboxed, xdgRoot } from "./actions";
import { DEFAULTS, FIXTURE_APPS, FIXTURE_CHECKS, FIXTURE_THEMES, unavailableTheme, currentDesktops, parseDesktopEntry, savedApp, shortPath, sortApps, themeFromColors, themeName, validTime, visibleInDesktop, type AppSummary, type DesktopApp, type DoctorCheck, type OmarchyTheme, type Settings } from "./data";
import { readSettings, SAVED_KEYS } from "./toml";

export interface HostSnapshot {
  source: "host" | "fixtures";
  themes: OmarchyTheme[];
  current: OmarchyTheme | null;
  currentName: string | null;
  settings: Settings;
  checks: DoctorCheck[];
  user: string;
  battery: boolean;
  installed?: string[];
  problem?: string;
  warning?: string;
}

export const FIXTURE_SNAPSHOT: HostSnapshot = {
  source: "fixtures",
  themes: FIXTURE_THEMES,
  current: null,
  currentName: null,
  settings: {},
  checks: FIXTURE_CHECKS,
  user: "seba",
  battery: true,
};

export function accountName(environment: string | undefined, home: string): string {
  return environment?.trim() || home.split("/").filter(Boolean).pop() || "user";
}

export const BAR_PLUGIN = "dev.momoi-labs.aresta";
export const SEARCH_PLUGIN = "dev.momoi-labs.aresta.menu";
export const DOCK_PLUGIN = "dev.momoi-labs.aresta.dock";
export const POLKIT_PLUGIN = "dev.momoi-labs.aresta.polkit";

type Files = Pick<typeof import("fs/promises"), "readdir" | "readFile" | "readlink" | "stat">;

export function pluginEnabled(shellJson: string | null, id: string): boolean {
  try {
    const data = JSON.parse(shellJson ?? "") as Record<string, unknown>;
    const present = new Set<string>();
    collectIds(data.bar, present);
    collectIds(data.plugins, present);
    const barOnly = id !== BAR_PLUGIN || (data.bar as { id?: unknown } | undefined)?.id === id;
    return barOnly && present.has(id) && !(Array.isArray(data.disabledPlugins) && data.disabledPlugins.includes(id));
  } catch {
    return false;
  }
}

const errorCode = (error: unknown) => (error as { code?: string } | null)?.code;

async function followed<T>(fs: Files, path: string, read: (path: string) => Promise<T>, hops = 8): Promise<T> {
  try {
    return await read(path);
  } catch (error) {
    const link = errorCode(error) === "EACCES" && hops > 0 ? await fs.readlink(path).catch(() => null) : null;
    if (!link) throw error;
    const parts: string[] = [];
    for (const part of (link.startsWith("/") ? link : `${path.slice(0, path.lastIndexOf("/"))}/${link}`).split("/")) {
      if (part === "..") parts.pop();
      else if (part && part !== ".") parts.push(part);
    }
    return followed(fs, `/${parts.join("/")}`, read, hops - 1).catch((next) => {
      throw errorCode(next) === "ERR_ACCESS_DENIED" ? error : next;
    });
  }
}

async function readText(fs: Files, path: string): Promise<string | null> {
  try {
    return await followed(fs, path, (at) => fs.readFile(at, "utf8"));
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

async function desktopFiles(fs: Files, dir: string, prefix = "", depth = 0): Promise<{ id: string; path: string }[]> {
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

export interface AppHost {
  fs: Files;
  home: string;
  dirs: string[];
  path: string | undefined;
  desktops: string[];
}

export function applicationDirs(home: string, dataHome: string | undefined, dataDirs: string | undefined): string[] {
  const roots = [
    dataHome?.startsWith("/") ? dataHome : `${home}/.local/share`,
    ...(dataDirs || "/usr/local/share:/usr/share").split(":").filter((dir) => dir.startsWith("/")),
    `${home}/.local/share/flatpak/exports/share`,
    "/var/lib/flatpak/exports/share",
  ];
  return [...new Set(roots.map((dir) => `${dir.replace(/\/+$/, "")}/applications`))];
}

type FileState = "executable" | "file" | "missing" | "linked" | "denied";

async function fileState(fs: Files, path: string): Promise<FileState> {
  if (!path.startsWith("/")) return "missing";
  try {
    const info = await followed(fs, path, (at) => fs.stat(at));
    return !info.isFile() ? "missing" : info.mode & 0o111 ? "executable" : "file";
  } catch (error) {
    const code = errorCode(error);
    return code === "ERR_ACCESS_DENIED" ? "denied" : code === "EACCES" ? "linked" : "missing";
  }
}

export async function executableExists(program: string, path: string | undefined, fs: Files): Promise<boolean> {
  if (!program) return true;
  if (program.includes("/")) return !["file", "missing"].includes(await fileState(fs, program));
  const dirs = (path ?? "").split(":").filter((dir) => dir.startsWith("/"));
  const states = await Promise.all(dirs.map((dir) => fileState(fs, `${dir}/${program}`)));
  return states.some((state) => state === "executable" || state === "linked") || (states.length > 0 && states.every((state) => state === "denied"));
}

export async function readDesktopApps({ fs, home, dirs, path: searchPath, desktops }: AppHost): Promise<DesktopApp[]> {
  const apps = new Map<string, DesktopApp | null>();
  for (const dir of dirs) {
    const files = (await desktopFiles(fs, dir)).filter(({ id }) => !apps.has(id));
    const found = await Promise.all(
      files.map(async ({ id, path }) => {
        const text = await readText(fs, path);
        if (text === null) return undefined;
        const entry = parseDesktopEntry(text);
        const listed = entry.type === "Application" && entry.name && entry.exec && !entry.hidden && !entry.noDisplay && visibleInDesktop(entry, desktops);
        return listed && (await executableExists(entry.tryExec, searchPath, fs)) ? { id, name: entry.name, path, shortPath: shortPath(path, home) } : null;
      }),
    );
    files.forEach(({ id }, i) => {
      const app = found[i];
      if (app !== undefined) apps.set(id, app);
    });
  }
  return sortApps([...apps.values()].filter((app) => app !== null));
}

async function findDesktop(fs: Files, id: string, dirs: string[]): Promise<{ path: string; state: FileState }> {
  let state: FileState = "missing";
  for (const dir of dirs) {
    for (const name of new Set([id, id.replaceAll("-", "/")])) {
      const path = `${dir}/${name}`;
      const found = await fileState(fs, path);
      if (found === "denied") state = found;
      else if (found !== "missing") return { path, state: found };
    }
  }
  return { path: id, state };
}

export async function describeApp(spec: string, { fs, home, dirs, path: searchPath }: AppHost): Promise<AppSummary> {
  const value = spec.trim();
  if (!value) return savedApp("");
  const summary = (label: string, detail: string, missing = true): AppSummary => ({ label, detail, isDefault: false, missing });
  if (/["\n\r]/.test(value)) return summary(value, "Invalid path · double quotes and newlines are not supported");
  const desktop = /\.desktop$/i.test(value);
  const anchored = /^(\/|~\/)/.test(value);
  if (!desktop && !anchored) return summary(value, "Choose an executable file path or a .desktop shortcut");
  const expanded = value.startsWith("~/") ? `${home}/${value.slice(2)}` : value;
  const { path, state } = desktop && !value.includes("/") ? await findDesktop(fs, value, dirs) : { path: expanded, state: await fileState(fs, expanded) };
  const file = path.split("/").filter(Boolean).pop() ?? path;
  const label = desktop ? file.replace(/(.)\.[^.]*$/, "$1") : file;
  const shown = shortPath(path, home);
  if (state === "denied" || state === "linked") return summary(label, `Outside the folders Aresta Settings can check · ${shown}`, false);
  if (state === "missing") return summary(label, `Not found · ${shown}`);
  if (!desktop) return state === "executable" ? summary(label, shown, false) : summary(label, `Not executable · ${shown}`);
  const text = await readText(fs, path);
  if (text === null) return summary(label, `Not found · ${shown}`);
  const entry = parseDesktopEntry(text);
  const name = entry.name || label;
  if (entry.hidden) return summary(name, `Hidden desktop shortcut · ${shown}`);
  if (entry.type !== "Application") return summary(name, `Not an Application shortcut · ${shown}`);
  if (!entry.exec) return summary(name, `Desktop shortcut has no Exec command · ${shown}`);
  if (!(await executableExists(entry.tryExec, searchPath, fs))) return summary(name, `App binary not found (${entry.tryExec}) · ${shown}`);
  return summary(name, shown, false);
}

const FIXTURE_FILES: Record<string, { mode: number; text: string }> = {
  "/usr/bin/foot": { mode: 0o755, text: "" },
  "/home/seba/bin/my-term": { mode: 0o755, text: "" },
  "/home/seba/notes.txt": { mode: 0o644, text: "" },
  ...Object.fromEntries(FIXTURE_APPS.map((app) => [app.path, { mode: 0o644, text: `[Desktop Entry]\nType=Application\nName=${app.name}\nExec=${app.id}\n` }])),
};

const fixtureFile = async (path: string) => {
  if (!FIXTURE_FILES[path]) throw Object.assign(new Error(path), { code: "ENOENT" });
  return FIXTURE_FILES[path];
};

const FIXTURE_HOST: AppHost = {
  fs: {
    readdir: async () => [],
    readlink: async (path: string) => path,
    readFile: async (path: string) => (await fixtureFile(path)).text,
    stat: async (path: string) => ({ mode: (await fixtureFile(path)).mode, isFile: () => true }),
  } as never,
  home: "/home/seba",
  dirs: ["/usr/share/applications"],
  path: "/usr/bin",
  desktops: ["Hyprland"],
};

async function appHost(): Promise<AppHost> {
  if (!isLinuxRuntime()) return FIXTURE_HOST;
  const home = (await import("os")).homedir();
  const { PATH, XDG_CURRENT_DESKTOP, XDG_DATA_DIRS, XDG_DATA_HOME } = process.env;
  return { fs: await import("fs/promises"), home, dirs: applicationDirs(home, XDG_DATA_HOME, XDG_DATA_DIRS), path: PATH, desktops: currentDesktops(XDG_CURRENT_DESKTOP) };
}

export const loadAppSummary = async (value: string): Promise<AppSummary> => describeApp(value, await appHost());

export async function loadDesktopApps(): Promise<DesktopApp[]> {
  if (!isLinuxRuntime()) return FIXTURE_APPS;
  try {
    return await readDesktopApps(await appHost());
  } catch {
    return [];
  }
}

async function hasBattery(fs: Files): Promise<boolean> {
  const root = "/sys/class/power_supply";
  const supplies = await fs.readdir(root).catch(() => []);
  const found = await Promise.all(
    supplies.map(async (name) => {
      const [type, scope] = await Promise.all([readText(fs, `${root}/${name}/type`), readText(fs, `${root}/${name}/scope`)]);
      return type?.trim() === "Battery" && scope?.trim() !== "Device";
    }),
  );
  return found.includes(true);
}

export const emptySnapshot = (problem?: string): HostSnapshot => ({ source: "host", themes: [], current: null, currentName: null, settings: {}, checks: [], user: "user", battery: false, ...(problem ? { problem } : {}) });

export async function loadHostSnapshot(): Promise<HostSnapshot> {
  if (!isLinuxRuntime()) return FIXTURE_SNAPSHOT;
  try {
    return await readHostSnapshot(await import("fs/promises"), (await import("os")).homedir(), process.env);
  } catch (error) {
    return emptySnapshot(`Could not read this computer's settings: ${(error as Error).message}`);
  }
}

const DEFAULT_THEMES = ["aresta-light", "aresta-dark"];

async function installedThemes(fs: Files, home: string, omarchyPath: string): Promise<OmarchyTheme[]> {
  const themes = new Map<string, OmarchyTheme | null>();
  const system = `${omarchyPath}/themes`;
  for (const root of [`${home}/.config/omarchy/themes`, system]) {
    for (const name of await fs.readdir(root).catch(() => [] as string[])) {
      const folder = `${root}/${name}`;
      if (themes.has(name) || !(await fs.stat(folder).then((info) => info.isDirectory()).catch(() => false))) continue;
      if (root === system && (await readText(fs, `${folder}/hardware`)) !== null) continue;
      const colors = await readText(fs, `${folder}/colors.toml`);
      const theme = colors ? themeFromColors(name, colors) : null;
      themes.set(name, theme && { ...theme, folder: shortPath(folder, home) });
    }
  }
  const order = (theme: OmarchyTheme) => Number(!DEFAULT_THEMES.includes(theme.id));
  return [...themes.values()].filter((theme): theme is OmarchyTheme => theme !== null).sort((x, y) => order(x) - order(y) || (x.id < y.id ? -1 : 1));
}

export async function readHostSnapshot(fs: Files, home: string, env: Record<string, string | undefined>): Promise<HostSnapshot> {
  const themes = await installedThemes(fs, home, omarchyRoot(env.OMARCHY_PATH));
  const currentText =
    (await readText(fs, `${home}/.local/state/omarchy/current/theme/colors.toml`)) ??
    (await readText(fs, `${home}/.config/omarchy/current/theme/colors.toml`));
  const currentName = (await readText(fs, `${home}/.local/state/omarchy/current/theme.name`))?.trim() || null;
  const current = currentText ? themeFromColors(currentName ? themeSlug(currentName) : "current", currentText) : null;
  const roots = { home, configHome: xdgRoot(env.XDG_CONFIG_HOME, `${home}/.config`), stateHome: xdgRoot(env.XDG_STATE_HOME, `${home}/.local/state`) };
  const settingsPath = `${roots.configHome}/aresta/settings.toml`;
  const togglesPath = `${roots.stateHome}/omarchy/toggles/hypr`;
  let problem: string | undefined;
  const settingsText = await followed(fs, settingsPath, (at) => fs.readFile(at, "utf8")).catch((error) => {
    if (errorCode(error) !== "ENOENT") problem = (sandboxed(error) && deniedRoot(roots, settingsPath)) || `Could not read ${shortPath(settingsPath, home)}: ${(error as Error).message}`;
    return null;
  });
  const warning = await fs.readdir(togglesPath).then(() => null, (error) => (sandboxed(error) ? deniedRoot(roots, togglesPath) : null));
  const shellJson = await readText(fs, `${home}/.config/omarchy/shell.json`);
  const user = accountName(env.USER, home);
  const battery = await hasBattery(fs);
  const plugins = pluginState(shellJson);
  return { source: "host", themes, current, currentName, settings: { ...(settingsText ? readSettings(settingsText) : {}), ...(plugins ?? {}) }, checks: [], user, battery, ...(problem ? { problem } : {}), ...(warning ? { warning } : {}) };
}

export function themeFor(snap: HostSnapshot, id: string, dark: boolean): OmarchyTheme {
  const found = snap.themes.find((t) => t.id === id);
  if (found) return found;
  return snap.source === "host" ? unavailableTheme(id, dark) : (FIXTURE_THEMES.find((t) => t.id === id) ?? FIXTURE_THEMES[0]);
}

export function themeSlug(name: string): string {
  return name.trim().toLowerCase().replace(/ /g, "-");
}

export function liveThemes(snap: HostSnapshot): { themes: OmarchyTheme[]; id: string | null; light: boolean } {
  const live = snap.current;
  if (!live) return { themes: snap.themes, id: null, light: true };
  const id = snap.currentName ? themeSlug(snap.currentName) : live.id;
  const installed = snap.themes.find((t) => t.id === id);
  const theme: OmarchyTheme = { ...live, id, ...(installed?.folder ? { folder: installed.folder } : {}), name: installed?.name ?? (snap.currentName ? themeName(id) : "Current Theme") };
  const themes = installed ? snap.themes.map((t) => (t.id === id ? theme : t)) : [...snap.themes, theme];
  return { themes, id, light: theme.light };
}

export function activeTheme(snap: HostSnapshot, settings: Settings): OmarchyTheme {
  const { themes, id: staged } = liveThemes(snap);
  const id = staged ?? (snap.currentName ? themeSlug(snap.currentName) : null);
  const live = snap.source === "host" && id !== null ? themes.find((theme) => theme.id === id) : undefined;
  const dark = settings.appearance_mode === "dark";
  return live ?? themeFor(snap, String(settings[dark ? "dark_theme" : "light_theme"] ?? ""), dark);
}

export function bootState(snap: HostSnapshot, defaults: Settings): { themes: OmarchyTheme[]; settings: Settings } {
  const settings: Settings = { ...defaults, ...(snap.source === "host" ? { wallpaper_current: "" } : {}), ...snap.settings };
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
  const active = live.light ? "light_theme" : "dark_theme";
  const switched = live.id !== null && (live.id !== prevLive.id || live.light !== prevLive.light);
  if (switched) {
    settings.appearance_mode = live.light ? "light" : "dark";
    settings[active] = String(live.id);
  }
  for (const key of ["plugin_bar", "plugin_search", "plugin_dock"]) if (key in nextSnap.settings) settings[key] = nextSnap.settings[key];
  if (!nextSnap.problem) {
    for (const key of SAVED_KEYS) {
      const [before, after] = [prevSnap.settings[key], nextSnap.settings[key]].map((value) => JSON.stringify(value));
      const drafting = /^appearance_auto_(light|dark)$/.test(key) && !validTime(String(settings[key]));
      if (before !== after ? !switched || key !== active : after !== undefined && !/_theme$/.test(key) && !drafting) settings[key] = nextSnap.settings[key] ?? DEFAULTS[key];
    }
  }
  return { snapshot: { ...nextSnap, themes: live.themes }, settings };
}
