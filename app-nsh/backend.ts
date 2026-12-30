import { deniedRoot, sandboxed, type HostActions } from "./actions";
import { readAuthorization, realPath, switchAuthorization } from "./authorization";
import { DEFAULTS, safeThemeName, validTime, type Settings } from "./data";
import { TOGGLES } from "./doctor";
import { BAR_PLUGIN, pluginEnabled, themeSlug } from "./host";
import { installedPlugins, PLUGIN_KEYS } from "./plugins";
import { OMARCHY_SAVED_OFF, OMARCHY_THEME } from "./restore";
import { HYPRLAND_KEYS, parseBackup, readSettings, renderBackup, SAVED_KEYS, serialize, TRANSFER_PLUGINS, withAutoThemes, type Backup } from "./toml";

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

export interface OmarchyRestoreUndo {
  settings: Settings;
  plugins: [string, boolean][];
  authorization: boolean;
  backup: string;
  theme: string;
  wallpaper: string | null;
  hidden: boolean;
}

export interface BackendEvents {
  say: (message: Message) => void;
  rescan: () => void;
  revert?: (values: Settings) => void;
}

const FLAG_PLUGINS: Record<string, string> = { control_center_enabled: `${BAR_PLUGIN}.control-center`, switcher_enabled: `${BAR_PLUGIN}.switcher`, transitions_enabled: `${BAR_PLUGIN}.animations` };
const QUAKE_REFRESH = 'local q = package.loaded["aresta.quake"]; if q and q.refresh then q.refresh() else hl.reload_config() end';
const IMAGE = /\.(jpe?g|png|gif|bmp|webp)$/i;
const SAVE_GAP = 120;
const RELOAD_GAP = 250;
const CLOSE_LIMIT = 10000;
const AUTO_LIMIT = 30000;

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
  const active = new Set<Promise<unknown>>();
  let asking = 0;
  let closing = false;
  let generation = 0;
  const busy = () => active.size > 0 || asking > 0;
  const watch = () => {
    const seen = generation;
    return () => !busy() && seen === generation;
  };

  const hold = <T,>(work: Promise<T>): Promise<T> => {
    generation++;
    const held: Promise<T> = work.finally(() => active.delete(held));
    active.add(held);
    return held;
  };

  const track = <T,>(work: Promise<T>): Promise<T | undefined> =>
    hold(
      work.catch((error) => {
        fail(reason(error));
        return undefined;
      }),
    );

  const ask = async <T, R>(question: Promise<T | null>, work: (answer: T) => Promise<R>): Promise<R | null | undefined> => {
    asking++;
    generation++;
    try {
      const answer = await question;
      if (answer === null || closing) return null;
      return await track(work(answer));
    } catch (error) {
      fail(reason(error));
      return undefined;
    } finally {
      asking--;
    }
  };

  const failedAt = (action: string, path: string, error: unknown) => {
    const denied = deniedRoot(a, path);
    return new Error(denied && (sandboxed(error) || reason(error) === denied) ? denied : `Could not ${action} ${short(path)}: ${reason(error)}`);
  };

  const run = async (command: string, ...args: string[]) => {
    const { code, stderr } = await a.run(command, args);
    if (code !== 0) throw new Error(`${[command, ...args].join(" ")}: ${stderr.trim() || `exit status ${code}`}`);
  };

  const shell = () => fs.text(`${omarchy}/shell.json`).catch(() => null);
  let confirmed: Settings = { ...DEFAULTS };
  let writes = 0;
  const wrote = (settings: Settings) => {
    writes++;
    confirmed = settings;
  };
  const saved = async (): Promise<Settings> => {
    const before = writes;
    const settings = { ...DEFAULTS };
    if ((await fs.kind(settingsPath)) !== "missing") {
      const text = await fs.text(settingsPath).catch((error) => {
        throw sandboxed(error) ? failedAt("read", settingsPath, error) : error;
      });
      Object.assign(settings, readSettings(text));
    }
    if (before === writes) confirmed = { ...settings };
    return settings;
  };
  const known = () => saved().catch(() => confirmed);

  let batch: { changes: Settings; requests: number[]; edits: Settings | null } | null = null;
  let flushing: Settings = {};
  const preferences = (): Settings => ({ ...confirmed, ...flushing, ...batch?.changes });
  let importing: { edits: Settings; since: number } | null = null;
  let settled = 0;
  const settledAt: Record<string, number> = {};
  const settleKeys = (keys: string[]) => {
    settled++;
    for (const key of keys) settledAt[key] = settled;
  };
  let request = 0;
  const wanted = new Set<number>();
  const claim = () => {
    wanted.add(++request);
    return request;
  };
  const release = (mine: number) => void wanted.delete(mine);
  const accept = (mine: number) => {
    for (const other of [...wanted]) if (other < mine) wanted.delete(other);
  };
  const replaced = (mine: number) => [...wanted].some((other) => other > mine);
  let lastSave = 0;
  let saving: Promise<boolean> = Promise.resolve(true);
  let reloadAt = 0;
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

  let smooth = false;
  const reload = async (freeze: boolean) => {
    const mine = ++reloadAt;
    smooth ||= freeze;
    await gap(RELOAD_GAP);
    if (mine !== reloadAt) return;
    const wanted = smooth;
    smooth = false;
    if (wanted) await smoothly("freeze");
    await run("hyprctl", "reload");
    events.rescan();
  };

  let submap: Promise<unknown> = Promise.resolve();
  let held = false;
  const record = (on: boolean) => {
    held = on;
    return (submap = track(submap.then(() => run("hyprctl", "dispatch", `hl.dsp.submap("${on ? "aresta-record" : "reset"}")`))));
  };

  const flush = async (mine: NonNullable<typeof batch>) => {
    const { changes } = mine;
    const wait = lastSave + SAVE_GAP - Date.now();
    if (wait > 0) await gap(wait);
    if (batch === mine) batch = null;
    flushing = changes;
    try {
      const next = withAutoThemes({ ...(await saved()), ...changes });
      await writeAtomic(a, settingsPath, serialize(next));
      wrote(next);
      if (mine.edits) Object.assign(mine.edits, changes);
    } catch (error) {
      mine.requests.forEach(release);
      const kept = await known();
      events.revert?.(Object.fromEntries(Object.keys(changes).filter((key) => !(key in (batch?.changes ?? {}))).map((key) => [key, kept[key]])));
      throw failedAt("save", settingsPath, error);
    } finally {
      flushing = {};
      settleKeys(Object.keys(changes));
    }
    lastSave = Date.now();
    const keys = Object.keys(changes);
    const quake = keys.filter((key) => /^(shortcut_)?quake_/.test(key) && HYPRLAND_KEYS.includes(key));
    if (quake.length) await track(run("hyprctl", "eval", QUAKE_REFRESH));
    const reloads = keys.filter((key) => HYPRLAND_KEYS.includes(key) && !quake.includes(key));
    if (reloads.length) void track(reload(reloads.some((key) => typeof changes[key] !== "number")));
    return true;
  };

  const save = (changes: Settings, mine = 0): Promise<boolean> => {
    const kept: Settings = {};
    for (const key of Object.keys(changes)) if (SAVED_KEYS.includes(key)) kept[key] = typeof changes[key] === "number" ? Math.round(Number(changes[key]) * 10) / 10 : changes[key];
    if (batch) {
      Object.assign(batch.changes, kept);
      batch.requests.push(mine);
      return saving;
    }
    if (!Object.keys(kept).length) return Promise.resolve(true);
    const next = (batch = { changes: kept, requests: [mine], edits: importing?.edits ?? null });
    saving = hold(track(saving.then(() => flush(next))).then((done) => done === true));
    return saving;
  };

  const afterSaves = async <T,>(work: () => Promise<T>): Promise<T> => {
    for (let last: typeof saving | null = null; last !== saving; ) await (last = saving);
    return work();
  };
  const savesDone = () => afterSaves(async () => undefined);

  const covered = (layers: string) => {
    const monitors = `\n${layers}`.split("\nMonitor ").slice(1);
    return monitors.length > 0 && monitors.every((block) => block.includes(", a: 1, namespace: aresta-transition,"));
  };

  const smoothly = async (name: string): Promise<boolean> => {
    if ((await known()).transitions_enabled !== true || !pluginEnabled(await shell(), FLAG_PLUGINS.transitions_enabled)) return false;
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
    if (safeThemeName(slug)) for (const root of [`${omarchy}/themes`, `${a.omarchyPath}/themes`]) if ((await fs.kind(`${root}/${slug}`)) === "folder") return `${root}/${slug}`;
    return null;
  };

  const stagedFolder = `${state}/current/theme/backgrounds`;

  const currentWallpaper = async (): Promise<string | null> => {
    const path = await realPath(fs, `${state}/current/background`);
    if ((await fs.kind(path)) === "missing") return null;
    const staged = [stagedFolder, await realPath(fs, stagedFolder)].find((each) => path.startsWith(`${each}/`));
    const folder = staged ? await themeFolder(await currentTheme()) : null;
    return staged && folder ? `${folder}/backgrounds/${path.slice(staged.length + 1)}` : path;
  };

  const children = async (folder: string, kind: "file" | "folder") => {
    const names = (await fs.list(folder).catch(() => [])).sort();
    const kinds = await Promise.all(names.map((name) => fs.kind(`${folder}/${name}`)));
    return names.filter((_, i) => kinds[i] === kind);
  };
  const pictures = async (folder: string) => (await children(folder, "file")).filter((name) => IMAGE.test(name)).map((name) => `${folder}/${name}`);
  const themePictures = async (slug: string) => {
    const folder = await themeFolder(slug);
    return [...(folder ? await pictures(`${folder}/backgrounds`) : []), ...(await pictures(`${omarchy}/backgrounds/${slug}`))];
  };

  const prepareWallpaper = async (slug: string) => {
    const settings = await known();
    const previous = await currentTheme();
    const source = await currentWallpaper();
    if (!source) return;
    let path: string | undefined;
    if (settings.wallpaper_keep === true) {
      path = previous.startsWith("aresta-") && slug.startsWith("aresta-") ? await realPath(fs, `${state}/current/background`) : source;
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

  let holds = 0;
  let themes: Promise<unknown> = Promise.resolve();

  const inTurn = <T,>(work: () => Promise<T>): Promise<T> => {
    const turn = themes.then(work);
    themes = turn.catch(() => undefined);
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

  const inTurnAfterSaves = <T,>(work: () => Promise<T>) => inTurn(() => afterSaves(work));

  const autoDone = async () => {
    for (const limit = Date.now() + AUTO_LIMIT; Date.now() < limit; await pause(50)) if ((await a.run("systemctl", ["--user", "is-active", "aresta-auto.service"])).stdout.trim() !== "activating") return;
  };

  const applyTheme = (choose: () => string, mine: number): Promise<boolean> =>
    inTurnAfterSaves(async () => {
      accept(mine);
      const slug = choose();
      if (!safeThemeName(slug)) throw new Error(`"${slug}" is not a theme name`);
      await autoDone();
      return afterSaves(async () => {
        if (replaced(mine) || (await currentTheme()) === slug) return true;
        try {
          await frozen(async () => {
            await prepareWallpaper(slug).catch(() => undefined);
            await run("omarchy-theme-set", slug);
            if ((await currentTheme()) !== slug) await afterSaves(async () => (replaced(mine) ? undefined : run("omarchy-theme-set", slug)));
          });
        } finally {
          events.rescan();
        }
        return true;
      });
    });

  const modeKey = (settings: Settings) => (settings.appearance_mode === "dark" ? "dark_theme" : "light_theme");
  const modeSlug = (settings: Settings) => String(settings[modeKey(settings)]);

  const runAuto = (mine: number): Promise<boolean> =>
    inTurnAfterSaves(async () => {
      accept(mine);
      if (replaced(mine) || (await saved()).appearance_auto !== true) return true;
      if ((await a.run("aresta-settings", ["--auto", "--force"])).code !== 0) await run("systemctl", "--user", "start", "aresta-auto.service");
      events.rescan();
      return true;
    });

  const applyMode = async (next: Settings, before: Settings) => {
    const mine = claim();
    const since = importing?.since ?? settled;
    const key = modeKey(next);
    const auto = next.appearance_auto === true;
    const switched = auto !== (before.appearance_auto === true);
    const kept = !switched || (await save({ appearance_auto: auto }, mine));
    if (kept && auto && !switched) return accept(mine);
    const target = () => String(((settledAt[key] ?? 0) > since ? confirmed : next)[key]);
    const done = kept && (await track(auto ? runAuto(mine) : applyTheme(target, mine)));
    if (!done && !replaced(mine)) events.revert?.({ appearance_mode: before.appearance_mode });
  };

  const restoreTheme = async (preferred: Settings, slug: string) => {
    const mine = claim();
    if (await save(preferred, mine)) await track(applyTheme(() => slug, mine));
  };

  let plugins: Promise<unknown> = Promise.resolve();
  const inOrder = <T,>(work: () => Promise<T>): Promise<T | undefined> => {
    const turn = track(plugins.then(work)).then((done) => (events.rescan(), done));
    plugins = turn;
    return turn;
  };
  let picks = 0;
  const pickedAt: Record<string, number> = {};

  const barFlag = `${state}/toggles/bar-off`;
  const showBar = async () => {
    if ((await fs.kind(barFlag)) !== "file") return;
    await run("omarchy-toggle-bar", "off");
    if ((await fs.kind(barFlag)) === "file") throw new Error("Omarchy did not show the bar.");
  };

  const switchPlugin = async (id: string, on: boolean) => {
    if (id !== BAR_PLUGIN) return run(on ? "omarchy-plugin-enable" : "omarchy-plugin-disable", id);
    await showBar();
    await run("omarchy-plugin-enable", on ? BAR_PLUGIN : "omarchy.bar");
  };
  const choosePlugin = (id: string, on: boolean) =>
    inOrder(async () => {
      await switchPlugin(id, on);
      if (id === BAR_PLUGIN) void track(reload(false));
    });

  const images = async (title: string, detail: string, folder: string): Promise<WallpaperSource> => {
    return { title, detail, items: (await pictures(folder)).map((id) => ({ id, title: imageTitle(id) })) };
  };

  const gallery = async (themeTitle: string): Promise<Gallery> => {
    const slug = await currentTheme();
    const root = `${omarchy}/backgrounds`;
    const folder = await themeFolder(slug);
    const others = (await children(root, "folder")).filter((name) => name !== slug);
    const chosen = (await known()).wallpaper_folders as string[];
    const sources = await Promise.all([
      ...(folder ? [images(themeTitle, "from the theme", `${folder}/backgrounds`)] : []),
      images(`Yours for ${themeTitle}`, `${short(`${root}/${slug}`)}/`, `${root}/${slug}`),
      ...[...others.map((name) => `${root}/${name}`), ...chosen].map((path) => images("Folder", `${short(path)}/`, path)),
    ]);
    const path = (await currentWallpaper()) ?? "";
    return { sources, current: path && (await fs.kind(path)) !== "missing" ? path : "", place: short(path) };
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
    const done = await track(
      inTurn(async () => {
        if (mine !== picture) return true;
        const target = await stagedPicture(path);
        await frozen(() => run("omarchy-theme-bg-set", target));
        return true;
      }),
    );
    if (!done && mine === picture) events.revert?.({ wallpaper_current: (await currentWallpaper()) ?? "" });
    return done === true;
  };

  const freePath = async (path: (suffix: string) => string) => {
    for (let n = 1; ; n++) {
      const candidate = path(n === 1 ? "" : `-${n}`);
      const kind = await fs.kind(candidate);
      if (kind === "missing") return candidate;
      if (kind === "hidden") throw new Error(deniedRoot(a, candidate) ?? `Could not read ${short(candidate)}`);
    }
  };

  const write = async (path: string, settings: Settings, states?: [string, boolean][]) => {
    try {
      await writeAtomic(a, path, renderBackup(settings, states ?? [...(await installedPlugins(a, TRANSFER_PLUGINS))]));
    } catch (error) {
      throw failedAt("write", path, error);
    }
  };

  const importText = async (name: string, text: string, shown: () => Settings): Promise<Settings | null> => {
    const backup = parseBackup(text);
    if ("errors" in backup) {
      fail(`${name} was not imported`, backup.errors.map(({ line, message }) => `Line ${line}: ${message}`));
      return null;
    }
    const mine = claim();
    const pickedBefore = picks;
    const edits: Settings = {};
    importing = { edits, since: settled };
    batch = null;
    const turn = saving.then(async () => {
      const current = await saved();
      const copy = await freePath((suffix) => `${a.configHome}/aresta/backups/aresta-settings-${stamp(a.now())}${suffix}.toml`);
      await write(copy, current);
      const next: Settings = { ...backup.settings, quake_app: current.quake_app };
      await writeAtomic(a, settingsPath, serialize(next)).catch((error) => {
        throw failedAt("save", settingsPath, error);
      });
      wrote(next);
      settleKeys(Object.keys(next));
      return { current, copy, next };
    });
    saving = turn.then(
      () => true,
      () => (release(mine), false),
    );
    try {
      return await applyImport(backup, await turn, shown, edits, mine, pickedBefore);
    } finally {
      importing = null;
    }
  };

  const applyImport = async (backup: Backup, { current, copy, next }: { current: Settings; copy: string; next: Settings }, shown: () => Settings, edits: Settings, mine: number, pickedBefore: number): Promise<Settings> => {
    const details = [`Previous settings saved to ${short(copy)}`];
    const app = String(backup.settings.quake_app);
    if (app && app !== current.quake_app) details.push(`Quake default app kept unchanged (re-select in Quake Console): ${app}`);
    for (const folder of next.wallpaper_folders as string[]) if ((await fs.kind(folder.replace(/^~(?=\/)/, home))) === "missing") details.push(`Wallpaper folder not found: ${folder}`);
    const failures: string[] = [];
    const attempt = (label: string, work: Promise<unknown>) => work.catch((error) => void failures.push(`${label}: ${reason(error)}`));
    let changed = 0;
    await inOrder(async () => {
      const now = await installedPlugins(a, TRANSFER_PLUGINS);
      for (const [id, on] of backup.plugins) {
        if (!now.has(id) || now.get(id) === on || (pickedAt[id] ?? 0) > pickedBefore) continue;
        try {
          await switchPlugin(id, on);
          changed++;
        } catch (error) {
          failures.push(`Plugin did not change: ${reason(error)}`);
        }
      }
    });
    await attempt("Hyprland did not reload", run("hyprctl", "reload"));
    await savesDone();
    const restored = () => ({ ...shown(), ...next, ...edits });
    if (restored().appearance_auto === true) await attempt("Automatic theme did not change", runAuto(mine));
    else if (modeSlug(restored())) await attempt("Theme did not change", applyTheme(() => modeSlug(restored()), mine));
    else accept(mine);
    await savesDone();
    if (failures.length) fail("Settings were saved, but some changes were not applied", [...failures, ...details]);
    else say(changed ? `Settings and ${changed} ${changed === 1 ? "plugin" : "plugins"} restored` : "Settings restored", details, short(copy));
    return restored();
  };

  let transfers: Promise<unknown> = Promise.resolve();
  let transferring = 0;
  const transfer = <T,>(work: () => Promise<T>): Promise<T> => {
    transferring++;
    const turn = transfers.then(work).finally(() => transferring--);
    transfers = turn.catch(() => undefined);
    return turn;
  };

  const captureDesktop = async (): Promise<OmarchyRestoreUndo> => {
    const settings = await saved();
    const plugins = [...(await installedPlugins(a, TRANSFER_PLUGINS))];
    const { state: auth } = await readAuthorization(a);
    const theme = await currentTheme();
    const wallpaper = await currentWallpaper();
    const hidden = (await fs.kind(barFlag)) === "file";
    const backup = await freePath((suffix) => `${a.configHome}/aresta/backups/aresta-settings-${stamp(a.now())}${suffix}.toml`);
    await write(backup, settings, plugins);
    await run("aresta-shell-defaults", "backup", fileName(backup));
    return { settings, plugins, authorization: auth === "on" || auth === "retry", backup, theme, wallpaper, hidden };
  };

  const desktopTheme = (mine: number, slug: string, wallpaper: string | null) =>
    inTurnAfterSaves(async () => {
      accept(mine);
      if (!safeThemeName(slug)) return;
      await autoDone();
      if (replaced(mine)) return;
      if ((await currentTheme()) !== slug) await run("aresta-shell-defaults", "theme", slug);
      if (a.live && (await currentTheme()) !== slug) throw new Error(`Could not activate ${slug}.`);
      if (wallpaper && !replaced(mine) && (await currentWallpaper()) !== wallpaper) await run("omarchy-theme-bg-set", await stagedPicture(wallpaper));
    });

  const restoreDesktop = (shown: () => Settings, previous?: OmarchyRestoreUndo) => {
    if (transferring) {
      fail("Wait for the current settings operation to finish, then try again.");
      return Promise.resolve(null);
    }
    return track(
      transfer(async () => {
        const mine = claim();
        const pickedBefore = picks;
        const edits: Settings = {};
        importing = { edits, since: settled };
        batch = null;
        const turn = saving.then(async () => {
          await plugins;
          const undo = previous ?? (await captureDesktop());
          const next = previous ? previous.settings : { ...DEFAULTS, ...OMARCHY_SAVED_OFF };
          await writeAtomic(a, settingsPath, serialize(next)).catch((error) => {
            throw failedAt("save", settingsPath, error);
          });
          wrote(next);
          settleKeys(SAVED_KEYS);
          return { next, undo };
        });
        saving = turn.then(
          () => true,
          () => (release(mine), false),
        );
        try {
          const { next, undo } = await turn;
          const details = previous ? [] : [`Previous settings saved to ${short(undo.backup)}`];
          const failures: string[] = [];
          const attempt = async (label: string, work: Promise<unknown>) => {
            try {
              await work;
              return true;
            } catch (error) {
              failures.push(`${label}: ${reason(error)}`);
              return false;
            }
          };
          const desired = new Map(undo.plugins);
          const pluginStates: Settings = {};
          await inOrder(async () => {
            await attempt("Bar visibility did not change", showBar());
            const now = await installedPlugins(a, TRANSFER_PLUGINS);
            for (const id of TRANSFER_PLUGINS) {
              const on = !!previous && desired.get(id) === true;
              if (!now.has(id) || !desired.has(id) || (pickedAt[id] ?? 0) > pickedBefore) continue;
              if (now.get(id) !== on && (await attempt("Plugin did not change", switchPlugin(id, on)))) now.set(id, on);
            }
            for (const [key, id] of Object.entries(PLUGIN_KEYS)) if (now.has(id)) pluginStates[key] = now.get(id) === true;
            if (picks === pickedBefore) {
              await attempt("Bar and dock layout did not change", run("aresta-shell-defaults", previous ? "undo" : "reset", fileName(undo.backup)));
              if (previous?.hidden) await attempt("Bar visibility did not change", run("omarchy-toggle-bar", "on"));
            }
          });
          const auth = previous ? (await readAuthorization(a)).state : undo.authorization ? "on" : "off";
          const enable = !!previous && undo.authorization;
          if (enable && auth === "retry") failures.push("Authorization did not change: retry the pending switch on the Authorization page");
          else if (enable !== (auth === "on" || auth === "retry")) await attempt("Authorization did not change", switchAuthorization(a, enable));
          await attempt("Hyprland did not reload", run("hyprctl", "reload"));
          const wallpaper = previous ? previous.wallpaper : (await pictures(`${a.omarchyPath}/themes/${OMARCHY_THEME}/backgrounds`))[0] ?? null;
          await attempt("Theme or wallpaper did not change", desktopTheme(mine, previous ? previous.theme : OMARCHY_THEME, wallpaper));
          await savesDone();
          const savedValues = Object.fromEntries(SAVED_KEYS.map((key) => [key, next[key]]));
          const settings: Settings = { ...shown(), ...savedValues, ...pluginStates, ...edits };
          if (!previous && !replaced(mine) && (!a.live || (await currentTheme()) === OMARCHY_THEME)) {
            settings.appearance_mode = "dark";
            settings.dark_theme = OMARCHY_THEME;
          }
          if (failures.length) fail("Settings were saved, but some changes were not applied", [...failures, ...details]);
          else if (previous) say("Previous Aresta settings restored");
          else say("Omarchy defaults restored", details, short(undo.backup));
          return { settings, undo };
        } finally {
          importing = null;
        }
      }),
    );
  };

  const togglePath = (toggle: string) => `${toggles}/${toggle}.lua`;

  const turnOff = async (toggle: string): Promise<RevertedToggle[]> => {
    const affected: string[] = [];
    const unreachable = (await fs.kind(toggles)) === "hidden" && deniedRoot(a, togglePath(toggle));
    if (unreachable) throw new Error(unreachable);
    for (const name of toggle.startsWith("corners-") ? ["corners-sharp", "corners-rounded"] : [toggle]) if ((await fs.kind(togglePath(name))) === "file") affected.push(name);
    if (!affected.length) throw new Error(`Toggle file not found: ${short(togglePath(toggle))}`);
    const folder = await freePath((suffix) => `${a.stateHome}/aresta/backups/toggles/${stamp(a.now())}${suffix}`);
    try {
      await fs.makeFolder(folder);
      for (const name of affected) await fs.write(`${folder}/${name}.lua`, await fs.bytes(togglePath(name)));
    } catch (error) {
      throw sandboxed(error) ? failedAt("write", folder, error) : error;
    }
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

  const change = async (settings: Settings, key: string): Promise<unknown> => {
    const value = settings[key];
    if (/^appearance_auto_(light|dark)$/.test(key) && !validTime(String(value))) return;
    if (key === "wallpaper_current") return setWallpaper(String(value));
    const problem = key === "quake_app" ? appPathProblem(String(value)) : null;
    if (problem) {
      fail(problem);
      return events.revert?.({ quake_app: (await known()).quake_app });
    }
    const plugin = PLUGIN_KEYS[key] ?? FLAG_PLUGINS[key];
    if (plugin) pickedAt[plugin] = ++picks;
    if (PLUGIN_KEYS[key]) return choosePlugin(plugin, value === true);
    const auto = /^appearance_auto_/.test(key) && settings.appearance_auto === true;
    const theme = key === modeKey(settings);
    const mine = auto || theme ? claim() : 0;
    if (!(await save({ [key]: value }, mine))) return;
    if (FLAG_PLUGINS[key]) return choosePlugin(plugin, value === true);
    if (auto || theme) await track(auto ? runAuto(mine) : applyTheme(() => String(value), mine));
  };

  const settle = async () => {
    closing = true;
    if (held) void record(false);
    for (const end of [...waits]) end();
    while (active.size) await Promise.allSettled([...active]);
  };

  return {
    settle: () => Promise.race([settle(), pause(CLOSE_LIMIT)]),
    authorization: () => readAuthorization(a).then(({ state }) => state),
    switchAuthorization: (on: boolean) => track(switchAuthorization(a, on).then(() => true)).finally(events.rescan),
    busy,
    requests: () => wanted.size,
    watch,
    confirm: (settings: Settings) => void (confirmed = { ...DEFAULTS, ...settings }),
    idle: async () => {
      while (busy()) await pause(5);
    },
    save,
    record,
    gallery,
    preferences,
    applyMode: (next: Settings, before: Settings) => hold(applyMode(next, before)),
    restoreTheme: (preferred: Settings, slug: string) => hold(restoreTheme(preferred, slug)),
    change: (settings: Settings, key: string) => hold(change(settings, key)),
    addPhoto: () =>
      ask(a.openFile("image"), async (photo) => {
        if (!IMAGE.test(photo.name)) throw new Error(`${photo.name} is not a picture`);
        const target = `${omarchy}/backgrounds/${await currentTheme()}/${fileName(photo.name)}`;
        await writeAtomic(a, target, photo.data);
        return target;
      }),
    addFolder: () =>
      ask(a.choosePath("folder"), async (folder) => {
        const folders = (await saved()).wallpaper_folders as string[];
        if (folders.includes(folder) || !(await save({ wallpaper_folders: [...folders, folder] }))) return null;
        if ((await fs.kind(folder)) === "hidden") fail(`Aresta Settings cannot read ${short(folder)}. Use a folder in your home folder.`);
        return [...folders, folder];
      }),
    chooseApp: () =>
      ask(a.choosePath("file"), async (path) => {
        const problem = appPathProblem(path);
        if (problem) throw new Error(problem);
        return path;
      }),
    exportSettings: () =>
      ask(a.savePath("aresta-settings.toml"), (path) =>
        transfer(async () => {
          await savesDone();
          await write(path, await saved());
          say(`Exported to ${short(path)}`);
        }),
      ),
    importSettings: (shown: () => Settings) =>
      ask(a.openFile("settings"), async (file) => {
        if (transferring) throw new Error(`${file.name} was not imported. Wait for the current import or export to finish, then try again.`);
        return transfer(() => importText(file.name, new TextDecoder().decode(file.data), shown));
      }),
    restoreOmarchyDefaults: (shown: () => Settings) => restoreDesktop(shown),
    undoOmarchyDefaults: async (undo: OmarchyRestoreUndo, shown: () => Settings) => (await restoreDesktop(shown, undo))?.settings,
    turnOff: (toggle: string) => track(turnOff(toggle)).finally(events.rescan),
    undoTurnOff: (entry: RevertedToggle) => track(undoTurnOff(entry)).finally(events.rescan),
    previewQuake: () => track(run("omarchy-shell", "aresta.quake", "preview")),
    autoStatus: () => fs.text(`${home}/.local/state/aresta/auto-status`).catch(() => ""),
  };
}

export type Backend = ReturnType<typeof createBackend>;
