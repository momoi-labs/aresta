import type { HostActions } from "./actions";
import { readAuthorization, switchAuthorization } from "./authorization";
import { DEFAULTS, validTime, type Settings } from "./data";
import { TOGGLES } from "./doctor";
import { BAR_PLUGIN, DOCK_PLUGIN, pluginEnabled, SEARCH_PLUGIN, themeSlug } from "./host";
import { HYPRLAND_KEYS, parseBackup, readSettings, renderBackup, SAVED_KEYS, serialize, TRANSFER_PLUGINS } from "./toml";

export interface Message {
  text: string;
  details?: string[];
  failed?: boolean;
  backup?: string;
}

export interface WallpaperItem {
  id: string;
  title: string;
}

export interface WallpaperSource {
  title: string;
  detail: string;
  items: WallpaperItem[];
}

export interface Gallery {
  sources: WallpaperSource[];
  current: string;
  place?: string;
}

export interface RevertedToggle {
  toggle: string;
  backup: string;
  shown: string;
}

export interface BackendEvents {
  say: (message: Message) => void;
  rescan: () => void;
  revert?: (values: Settings) => void;
}

const PLUGIN_KEYS: Record<string, string> = { plugin_bar: BAR_PLUGIN, plugin_dock: DOCK_PLUGIN, plugin_search: SEARCH_PLUGIN };
const FLAG_PLUGINS: Record<string, string> = { switcher_enabled: `${BAR_PLUGIN}.switcher`, transitions_enabled: `${BAR_PLUGIN}.animations` };
const QUAKE_REFRESH = 'local q = package.loaded["aresta.quake"]; if q and q.refresh then q.refresh() else hl.reload_config() end';
const IMAGE = /\.(jpe?g|png|gif|bmp|webp)$/i;
const SAVE_GAP = 120;
const RELOAD_GAP = 250;
const CLOSE_LIMIT = 10000;

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const reason = (error: unknown) => (error as Error | null)?.message ?? String(error);
const fileName = (path: string) => path.split("/").pop() ?? path;
const parent = (path: string) => path.slice(0, path.lastIndexOf("/"));

export const appPathProblem = (spec: string) => (/["\n\r]/.test(spec) ? "App paths cannot contain double quotes or newlines" : null);

export const imageTitle = (path: string) =>
  fileName(path)
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/(^|\s)\w/g, (c) => c.toUpperCase());

export function chooseMode(settings: Settings, mode: string): Settings | null {
  const current = settings.appearance_auto === true ? "auto" : settings.appearance_mode;
  if (mode === current) return null;
  return { ...settings, appearance_auto: mode === "auto", ...(mode === "auto" ? {} : { appearance_mode: mode }) };
}

export function stamp(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`;
}

export async function writeAtomic(a: HostActions, path: string, data: string | Uint8Array): Promise<void> {
  await a.fs.makeFolder(parent(path));
  const staged = `${path}.tmp`;
  await a.fs.write(staged, data);
  await a.fs.rename(staged, path);
}

export function createBackend(a: HostActions, events: BackendEvents) {
  const { fs, home } = a;
  const settingsPath = `${a.configHome}/aresta/settings.toml`;
  const toggles = `${a.stateHome}/omarchy/toggles/hypr`;
  const state = `${home}/.local/state/omarchy`;
  const omarchy = `${home}/.config/omarchy`;
  const short = (path: string) => path.replace(`${home}/`, "~/");
  const say = (text: string, details?: string[], backup?: string) => events.say({ text, details, ...(backup ? { backup } : {}) });
  const fail = (text: string, details?: string[]) => events.say({ text, details, failed: true });
  let busy = 0;

  const track = async <T>(work: Promise<T>): Promise<T | undefined> => {
    busy++;
    try {
      return await work;
    } catch (error) {
      fail(reason(error));
      return undefined;
    } finally {
      busy--;
    }
  };

  const run = async (command: string, ...args: string[]) => {
    const { code, stderr } = await a.run(command, args);
    if (code !== 0) throw new Error(`${[command, ...args].join(" ")}: ${stderr.trim() || `exit status ${code}`}`);
  };

  const shell = () => fs.text(`${omarchy}/shell.json`).catch(() => null);
  const saved = async (): Promise<Settings> => {
    if ((await fs.kind(settingsPath)) === "missing") return { ...DEFAULTS };
    return { ...DEFAULTS, ...readSettings(await fs.text(settingsPath)) };
  };

  let dirty: Settings = {};
  let queued = false;
  let lastSave = 0;
  let saving: Promise<boolean> = Promise.resolve(true);
  let reloading: Promise<unknown> = Promise.resolve();
  let reloadAt = 0;
  let closing = false;
  const waits = new Set<() => void>();
  const gap = (ms: number) =>
    closing
      ? Promise.resolve()
      : new Promise<void>((done) => {
          const end = () => {
            clearTimeout(timer);
            waits.delete(end);
            done();
          };
          const timer = setTimeout(end, ms);
          waits.add(end);
        });

  const reload = async () => {
    const mine = ++reloadAt;
    await gap(RELOAD_GAP);
    if (mine !== reloadAt) return;
    await smoothly("freeze");
    await run("hyprctl", "reload");
    events.rescan();
  };

  let submap: Promise<unknown> = Promise.resolve();
  let held = false;
  const record = (on: boolean) => {
    held = on;
    return (submap = submap.then(() => track(run("hyprctl", "dispatch", `hl.dsp.submap("${on ? "aresta-record" : "reset"}")`))));
  };

  const flush = async () => {
    const wait = lastSave + SAVE_GAP - Date.now();
    if (wait > 0) await gap(wait);
    queued = false;
    const changes = dirty;
    dirty = {};
    try {
      await writeAtomic(a, settingsPath, serialize({ ...(await saved()), ...changes }));
    } catch (error) {
      const kept = await saved().catch(() => null);
      if (kept) events.revert?.(Object.fromEntries(Object.keys(changes).filter((key) => !(key in dirty)).map((key) => [key, kept[key]])));
      throw new Error(`Could not save ${short(settingsPath)}: ${reason(error)}`);
    }
    lastSave = Date.now();
    const keys = Object.keys(changes);
    const quake = keys.filter((key) => /^(shortcut_)?quake_/.test(key) && HYPRLAND_KEYS.includes(key));
    if (quake.length) await track(run("hyprctl", "eval", QUAKE_REFRESH));
    if (keys.some((key) => HYPRLAND_KEYS.includes(key) && !quake.includes(key))) reloading = Promise.all([reloading, track(reload())]);
    return true;
  };

  const save = (changes: Settings): Promise<boolean> => {
    for (const key of Object.keys(changes)) if (SAVED_KEYS.includes(key)) dirty[key] = typeof changes[key] === "number" ? Math.round(Number(changes[key]) * 10) / 10 : changes[key];
    if (!Object.keys(dirty).length) return Promise.resolve(true);
    if (queued) return saving;
    queued = true;
    saving = saving.then(() => track(flush())).then((done) => done === true);
    return saving;
  };

  const covered = (layers: string) => {
    const monitors = `\n${layers}`.split("\nMonitor ").slice(1);
    return monitors.length > 0 && monitors.every((block) => block.includes(", a: 1, namespace: aresta-transition,"));
  };

  const smoothly = async (name: string): Promise<boolean> => {
    if ((await saved()).transitions_enabled !== true || !pluginEnabled(await shell(), FLAG_PLUGINS.transitions_enabled)) return false;
    if ((await a.run("hyprctl", ["dispatch", `hl.dsp.global("aresta:${name}")`])).code !== 0) return false;
    for (const limit = Date.now() + 200; Date.now() < limit; ) {
      if (covered((await a.run("hyprctl", ["layers"])).stdout)) {
        await pause(34);
        break;
      }
      await pause(10);
    }
    return true;
  };

  const currentTheme = async () => themeSlug(await fs.text(`${state}/current/theme.name`).catch(() => ""));
  const themeFolder = async (slug: string) => {
    for (const root of [`${omarchy}/themes`, "/usr/share/omarchy/themes"]) if (slug && (await fs.kind(`${root}/${slug}`)) !== "missing") return `${root}/${slug}`;
    return null;
  };

  const resolved = async (path: string, hops = 8): Promise<string> => {
    const link = hops > 0 ? await fs.link(path) : null;
    if (!link) return path;
    return resolved(link.startsWith("/") ? link : `${parent(path)}/${link}`, hops - 1);
  };

  const stagedFolder = `${state}/current/theme/backgrounds`;

  const currentWallpaper = async (): Promise<string | null> => {
    const link = `${state}/current/background`;
    const path = await resolved(link);
    if (path === link && (await fs.kind(path)) !== "file") return null;
    const folder = path.startsWith(`${stagedFolder}/`) ? await themeFolder(await currentTheme()) : null;
    return folder ? `${folder}/backgrounds/${path.slice(stagedFolder.length + 1)}` : path;
  };

  const pictures = async (folder: string) => (await fs.list(folder).catch(() => [])).filter((name) => IMAGE.test(name)).sort().map((name) => `${folder}/${name}`);
  const themePictures = async (slug: string) => {
    const folder = await themeFolder(slug);
    return [...(folder ? await pictures(`${folder}/backgrounds`) : []), ...(await pictures(`${omarchy}/backgrounds/${slug}`))];
  };

  const prepareWallpaper = async (slug: string) => {
    const settings = await saved();
    const previous = await currentTheme();
    const source = await currentWallpaper();
    if (!source) return;
    let path: string | undefined;
    if (settings.wallpaper_keep === true) {
      path = previous.startsWith("aresta-") && slug.startsWith("aresta-") ? await resolved(`${state}/current/background`) : source;
    } else {
      const pair = [settings.light_theme, settings.dark_theme];
      if (previous === slug || !pair.includes(previous) || !pair.includes(slug)) return;
      const [before, after] = await Promise.all([themePictures(previous), themePictures(slug)]);
      path = after.find((picture) => fileName(picture) === fileName(source)) ?? after[before.indexOf(source)];
      if (path?.startsWith(`${await themeFolder(slug)}/`) && !(await fs.link(path))) path = `${stagedFolder}/${fileName(path)}`;
    }
    if (!path) return;
    await fs.makeFolder(`${state}/theme-backgrounds`);
    await fs.write(`${state}/theme-backgrounds/${slug}`, `${path}\n`);
  };

  let request = 0;
  let holds = 0;
  let themes: Promise<unknown> = Promise.resolve();

  const inTurn = <T,>(work: () => Promise<T>): Promise<T | undefined> => {
    const turn = themes.then(() => track(work()));
    themes = turn;
    return turn;
  };

  const frozen = async (work: () => Promise<void>) => {
    const hold = (await smoothly("freeze-theme")) ? `nsh-${Date.now()}-${++holds}` : null;
    if (hold) await a.run("omarchy-shell", ["aresta.animations", "own", hold]);
    try {
      await work();
    } finally {
      if (hold) await a.run("omarchy-shell", ["aresta.animations", "thaw", hold]);
    }
  };

  const applyTheme = (slug: string, mine = ++request): Promise<boolean | undefined> =>
    inTurn(async () => {
      await saving;
      if (mine !== request || (await currentTheme()) === slug) return true;
      await frozen(async () => {
        await prepareWallpaper(slug).catch(() => undefined);
        await run("omarchy-theme-set", slug);
      });
      events.rescan();
      return true;
    });

  const modeSlug = (settings: Settings) => String(settings.appearance_mode === "dark" ? settings.dark_theme : settings.light_theme);

  const runAuto = (mine = ++request): Promise<boolean | undefined> =>
    inTurn(async () => {
      await saving;
      if (mine !== request || (await saved()).appearance_auto !== true) return true;
      if ((await a.run("aresta-settings", ["--auto", "--force"])).code !== 0) await run("systemctl", "--user", "start", "aresta-auto.service");
      events.rescan();
      return true;
    });

  const applyMode = async (next: Settings, before: Settings) => {
    const mine = ++request;
    const auto = next.appearance_auto === true;
    const switched = auto !== (before.appearance_auto === true);
    const kept = !switched || (await save({ appearance_auto: auto }));
    if (kept && auto && !switched) return;
    const done = kept && (auto ? await runAuto(mine) : await applyTheme(modeSlug(next), mine));
    if (!done && mine === request) events.revert?.({ appearance_mode: before.appearance_mode });
  };

  let plugins: Promise<unknown> = Promise.resolve();
  const inOrder = (work: () => Promise<unknown>) => (plugins = plugins.then(() => track(work())).then(events.rescan));

  const switchPlugin = (id: string, on: boolean) => (on ? run("omarchy-plugin-enable", id) : id === BAR_PLUGIN ? run("omarchy-plugin-enable", "omarchy.bar") : run("omarchy-plugin-disable", id));

  const images = async (title: string, detail: string, folder: string): Promise<WallpaperSource> => {
    return { title, detail, items: (await pictures(folder)).map((id) => ({ id, title: imageTitle(id) })) };
  };

  const gallery = async (themeTitle: string): Promise<Gallery> => {
    const slug = await currentTheme();
    const root = `${omarchy}/backgrounds`;
    const folder = await themeFolder(slug);
    const others = (await fs.list(root).catch(() => [])).filter((name) => name !== slug && !IMAGE.test(name)).sort();
    const chosen = (await saved()).wallpaper_folders as string[];
    const sources = await Promise.all([
      ...(folder ? [images(themeTitle, "from the theme", `${folder}/backgrounds`)] : []),
      images(`Yours for ${themeTitle}`, `${short(`${root}/${slug}`)}/`, `${root}/${slug}`),
      ...[...others.map((name) => `${root}/${name}`), ...chosen].map((path) => images("Folder", `${short(path)}/`, path)),
    ]);
    const current = (await currentWallpaper()) ?? "";
    return { sources, current, place: short(current) };
  };

  const stagedPicture = async (path: string) => {
    const folder = await themeFolder(await currentTheme());
    if (!folder || !path.startsWith(`${folder}/backgrounds/`)) return path;
    const staged = `${stagedFolder}/${path.slice(folder.length + 13)}`;
    const [x, y] = await Promise.all([path, staged].map((each) => fs.bytes(each).catch(() => null)));
    return x && y && x.length === y.length && x.every((byte, i) => byte === y[i]) ? staged : path;
  };

  let picture = 0;
  const setWallpaper = async (path: string): Promise<boolean> => {
    const mine = ++picture;
    const done = await inTurn(async () => {
      if (mine !== picture) return true;
      const target = await stagedPicture(path);
      await frozen(() => run("omarchy-theme-bg-set", target));
      return true;
    });
    if (!done && mine === picture) events.revert?.({ wallpaper_current: (await currentWallpaper()) ?? "" });
    return done === true;
  };

  const freePath = async (path: (suffix: string) => string) => {
    for (let n = 1; ; n++) {
      const candidate = path(n === 1 ? "" : `-${n}`);
      if ((await fs.kind(candidate)) === "missing") return candidate;
    }
  };

  const installedPlugins = async (): Promise<[string, boolean][]> => {
    const text = await shell();
    const found = await Promise.all(TRANSFER_PLUGINS.map(async (id): Promise<[string, boolean][]> => ((await fs.kind(`${omarchy}/plugins/${id}`)) === "missing" ? [] : [[id, pluginEnabled(text, id)]])));
    return found.flat();
  };

  const write = async (path: string, settings: Settings) => {
    try {
      await writeAtomic(a, path, renderBackup(settings, await installedPlugins()));
    } catch (error) {
      throw new Error(`Could not write ${short(path)}: ${reason(error)}`);
    }
  };

  const importText = async (name: string, text: string, shown: Settings): Promise<Settings | null> => {
    const backup = parseBackup(text);
    if ("errors" in backup) {
      fail(`${name} was not imported`, backup.errors.map(({ line, message }) => `Line ${line}: ${message}`));
      return null;
    }
    await saving;
    const current = await saved();
    const copy = await freePath((suffix) => `${a.configHome}/aresta/backups/aresta-settings-${stamp(a.now())}${suffix}.toml`);
    await write(copy, current);
    const details = [`Previous settings saved to ${short(copy)}`];
    const app = String(backup.settings.quake_app);
    if (app && app !== current.quake_app) details.push(`Quake default app kept unchanged (re-select in Quake Console): ${app}`);
    const next: Settings = { ...backup.settings, quake_app: current.quake_app };
    await writeAtomic(a, settingsPath, serialize(next));
    for (const folder of next.wallpaper_folders as string[]) if ((await fs.kind(folder.replace(/^~(?=\/)/, home))) === "missing") details.push(`Wallpaper folder not found: ${folder}`);
    const now = new Map(await installedPlugins());
    let changed = 0;
    for (const [id, on] of backup.plugins) {
      if (!now.has(id) || now.get(id) === on) continue;
      try {
        await switchPlugin(id, on);
        changed++;
      } catch (error) {
        details.push(`Plugin did not change: ${reason(error)}`);
      }
    }
    await a.run("hyprctl", ["reload"]);
    const restored = { ...shown, ...next };
    if (next.appearance_auto === true) await runAuto();
    else if (modeSlug(restored)) await applyTheme(modeSlug(restored));
    say(changed ? `Settings and ${changed} ${changed === 1 ? "plugin" : "plugins"} restored` : "Settings restored", details, short(copy));
    return restored;
  };

  const togglePath = (toggle: string) => `${toggles}/${toggle}.lua`;

  const turnOff = async (toggle: string): Promise<RevertedToggle[]> => {
    const affected: string[] = [];
    for (const name of toggle.startsWith("corners-") ? ["corners-sharp", "corners-rounded"] : [toggle]) if ((await fs.kind(togglePath(name))) === "file") affected.push(name);
    if (!affected.length) throw new Error(`Toggle file not found: ${short(togglePath(toggle))}`);
    const folder = await freePath((suffix) => `${a.stateHome}/aresta/backups/toggles/${stamp(a.now())}${suffix}`);
    await fs.makeFolder(folder);
    for (const name of affected) await fs.write(`${folder}/${name}.lua`, await fs.bytes(togglePath(name)));
    const [command, ...args] = TOGGLES[toggle].off;
    const { code, stderr, missing } = await a.run(command, args);
    if (code !== 0 && !missing) throw new Error(stderr.trim() || `${command}: exit status ${code}`);
    let removed = false;
    for (const name of affected) {
      if ((await fs.kind(togglePath(name))) === "missing") continue;
      await fs.remove(togglePath(name));
      removed = true;
    }
    if (missing || removed) await run("hyprctl", "reload");
    return affected.map((name) => ({ toggle: name, backup: `${folder}/${name}.lua`, shown: short(`${folder}/${name}.lua`) }));
  };

  const undoTurnOff = async ({ toggle, backup }: RevertedToggle): Promise<boolean> => {
    const before = await fs.bytes(backup);
    const [command, ...args] = TOGGLES[toggle].undo;
    const { code } = await a.run(command, args);
    const after = await fs.bytes(togglePath(toggle)).catch(() => null);
    if (code !== 0 || after?.length !== before.length || !before.every((byte, i) => byte === after[i])) {
      await fs.makeFolder(parent(togglePath(toggle)));
      await fs.write(togglePath(toggle), before);
      await run("hyprctl", "reload");
    }
    return true;
  };

  const settle = async () => {
    closing = true;
    if (held) void record(false);
    for (const end of [...waits]) end();
    for (let done: Promise<unknown>[] = []; ; ) {
      const now = [saving, reloading, submap, themes, plugins];
      if (now.every((work, i) => work === done[i])) return;
      done = now;
      await Promise.all(now);
    }
  };

  return {
    settle: () => Promise.race([settle(), pause(CLOSE_LIMIT)]),
    authorization: () => readAuthorization(a).then(({ state }) => state),
    switchAuthorization: (on: boolean) => track(switchAuthorization(a, on).then(() => true)).finally(events.rescan),
    busy: () => busy > 0 || queued,
    idle: async () => {
      while (busy > 0 || queued) await pause(5);
    },
    save,
    record,
    gallery,
    applyMode,
    change: async (settings: Settings, key: string) => {
      const value = settings[key];
      if (/^appearance_auto_(light|dark)$/.test(key) && !validTime(String(value))) return;
      if (key === "wallpaper_current") return setWallpaper(String(value));
      const problem = key === "quake_app" ? appPathProblem(String(value)) : null;
      if (problem) {
        fail(problem);
        return events.revert?.({ quake_app: (await saved()).quake_app });
      }
      if (PLUGIN_KEYS[key]) return inOrder(() => switchPlugin(PLUGIN_KEYS[key], value === true));
      if (!(await save({ [key]: value }))) return;
      if (FLAG_PLUGINS[key]) return inOrder(() => switchPlugin(FLAG_PLUGINS[key], value === true));
      if (/^appearance_auto_/.test(key) && settings.appearance_auto === true) return runAuto();
      if (key === (settings.appearance_mode === "dark" ? "dark_theme" : "light_theme")) return applyTheme(String(value));
    },
    addPhoto: () =>
      track(
        (async () => {
          const photo = await a.openFile("image");
          if (!photo) return null;
          if (!IMAGE.test(photo.name)) throw new Error(`${photo.name} is not a picture`);
          const target = `${omarchy}/backgrounds/${await currentTheme()}/${fileName(photo.name)}`;
          await writeAtomic(a, target, photo.data);
          return target;
        })(),
      ),
    addFolder: () =>
      track(
        (async () => {
          const folder = await a.choosePath("folder");
          const folders = (await saved()).wallpaper_folders as string[];
          if (!folder || folders.includes(folder)) return null;
          if (!(await save({ wallpaper_folders: [...folders, folder] }))) return null;
          if ((await fs.kind(folder)) === "hidden") fail(`Aresta Settings cannot read ${short(folder)}. Use a folder in Pictures, Downloads or Documents.`);
          return [...folders, folder];
        })(),
      ),
    chooseApp: () =>
      track(
        (async () => {
          const path = await a.choosePath("file");
          const problem = appPathProblem(path ?? "");
          if (problem) throw new Error(problem);
          return path;
        })(),
      ),
    exportSettings: () =>
      track(
        (async () => {
          const path = await a.savePath("aresta-settings.toml");
          if (!path) return;
          await saving;
          await write(path, await saved());
          say(`Exported to ${short(path)}`);
        })(),
      ),
    importSettings: (shown: () => Settings) =>
      track(
        (async () => {
          const file = await a.openFile("settings");
          return file ? importText(file.name, new TextDecoder().decode(file.data), shown()) : null;
        })(),
      ),
    turnOff: (toggle: string) => track(turnOff(toggle)).finally(events.rescan),
    undoTurnOff: (entry: RevertedToggle) => track(undoTurnOff(entry)).finally(events.rescan),
    previewQuake: () => track(run("omarchy-shell", "aresta.quake", "preview")),
    autoStatus: () => fs.text(`${home}/.local/state/aresta/auto-status`).catch(() => ""),
  };
}

export type Backend = ReturnType<typeof createBackend>;
