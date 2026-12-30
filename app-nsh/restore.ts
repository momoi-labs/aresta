import type { AuthorizationState } from "./authorization";
import type { Backend } from "./backend";
import { DEFAULTS, PAGES, restoreDefaults, validTime, type OmarchyTheme, type Settings } from "./data";
import { themeSlug, type HostSnapshot } from "./host";
import { PLUGIN_KEYS, pluginMissing } from "./plugins";
import { SAVED_KEYS } from "./toml";
import { sameValue } from "./refresh";

export const OMARCHY_THEME = "tokyo-night";

export const OMARCHY_SAVED_OFF: Settings = {
  wallpaper_keep: false,
  appearance_auto: false,
  panels_blur: false,
  traffic_lights_enabled: false,
  windows_enabled: false,
  control_center_enabled: false,
  switcher_enabled: false,
  quake_expand: false,
  quake_enabled: false,
  transitions_enabled: false,
  quit_enabled: false,
  cycle_enabled: false,
};

export const OMARCHY_PLUGIN_OFF: Settings = {
  plugin_bar: false,
  plugin_dock: false,
  plugin_search: false,
};

export function atOmarchyDefaults(settings: Settings, snap: HostSnapshot, authorization: AuthorizationState): boolean {
  const theme = snap.source === "host" ? themeSlug(snap.currentName ?? "") : settings.dark_theme;
  if (theme !== OMARCHY_THEME) return false;
  const defaults: Settings = { ...DEFAULTS, ...OMARCHY_SAVED_OFF, dark_theme: OMARCHY_THEME };
  const savedOff = SAVED_KEYS.every((key) => sameValue(settings[key], defaults[key]));
  const pluginsOff = Object.keys(PLUGIN_KEYS).every((key) => pluginMissing(snap, key) || settings[key] === false);
  const authOff = snap.source === "host" ? authorization !== "on" && authorization !== "retry" : settings.authorization_enabled !== true;
  return savedOff && pluginsOff && authOff;
}

export interface RestoreHost {
  snap: HostSnapshot;
  live: OmarchyTheme;
  wallpaper: string;
}

export function themeOff(live: OmarchyTheme, page: string): "light_theme" | "dark_theme" | null {
  const key = live.light ? "light_theme" : "dark_theme";
  return page !== "appearance" || DEFAULTS[key] === live.id ? null : key;
}

export function atDefaults(settings: Settings, page: string, { snap, live, wallpaper }: RestoreHost): boolean {
  return !themeOff(live, page) && (PAGES[page] ?? []).every((key) => pluginMissing(snap, key) || (key === "wallpaper_current" ? settings[key] === wallpaper : sameValue(settings[key], DEFAULTS[key])));
}

export function restorePlan(settings: Settings, page: string, { snap, live, wallpaper }: RestoreHost): { next: Settings; held: string[]; retheme: string | null } {
  const { settings: restored, held } = restoreDefaults(settings, page);
  const missing = Object.keys(PLUGIN_KEYS).filter((key) => pluginMissing(snap, key));
  const next: Settings = {
    ...restored,
    ...Object.fromEntries(missing.map((key) => [key, settings[key]])),
    ...(page === "wallpaper" ? { wallpaper_current: wallpaper || settings.wallpaper_current } : {}),
  };
  const off = themeOff(live, page);
  return { next, held, retheme: off && sameValue(settings[off], next[off]) ? off : null };
}

export interface UndoPlan {
  values: Settings;
  saves: Settings;
  theme: string | null;
}

const THEME_KEYS = ["light_theme", "dark_theme"];
const TIME_KEYS = ["appearance_auto_light", "appearance_auto_dark"];
const pick = (settings: Settings, keys: string[]): Settings => Object.fromEntries(keys.map((key) => [key, settings[key]]));

export function undoPlan(before: Settings, next: Settings, page: string, live: OmarchyTheme, preferred: Settings, previous: UndoPlan | null = null): UndoPlan | null {
  const changed = Object.keys(next).filter((key) => !sameValue(before[key], next[key]));
  const active = live.light ? "light_theme" : "dark_theme";
  const rethemed = page === "appearance" && next[active] !== live.id;
  if (!changed.length && !rethemed) return previous;
  const themes = THEME_KEYS.filter((key) => changed.includes(key) || (rethemed && key === active));
  const drafts = TIME_KEYS.filter((key) => changed.includes(key) && !validTime(String(before[key])));
  const kept = changed.filter((key) => !drafts.includes(key));
  const times = drafts.filter((key) => !sameValue(preferred[key], next[key]));
  const unsaved = page === "appearance" && (before[active] !== live.id || (rethemed && preferred[active] !== live.id));
  return {
    values: { ...pick(before, changed), ...previous?.values },
    saves: { ...pick(before, kept), ...pick(preferred, [...themes, ...times]), ...previous?.saves },
    theme: previous?.theme ?? (unsaved ? live.id : null),
  };
}

export function dropReverted(plan: UndoPlan | null, reverted: Settings): UndoPlan | null {
  if (!plan) return null;
  const rest = (settings: Settings) => pick(settings, Object.keys(settings).filter((key) => !(key in reverted)));
  const [values, saves] = [rest(plan.values), rest(plan.saves)];
  if (!Object.keys(values).length && !Object.keys(saves).length) return null;
  return { values, saves, theme: THEME_KEYS.some((key) => key in saves) ? plan.theme : null };
}

export function persistChanges(b: Backend, before: Settings, next: Settings): Promise<unknown> {
  const changed = Object.keys(next).filter((key) => !sameValue(before[key], next[key]));
  const mode = changed.filter((key) => key === "appearance_auto" || key === "appearance_mode");
  const work: Promise<unknown>[] = changed.filter((key) => !mode.includes(key)).map((key) => b.change(next, key));
  if (mode.length) work.push(b.applyMode(next, before));
  return Promise.all(work);
}

export function persistUndo(b: Backend, current: Settings, { saves, theme }: UndoPlan): Promise<unknown> {
  if (theme === null) return persistChanges(b, current, { ...current, ...saves });
  const themes = THEME_KEYS.filter((key) => key in saves);
  const work = persistChanges(b, current, { ...current, ...saves, ...pick(current, themes) });
  return Promise.all([work, b.restoreTheme(pick(saves, themes), theme)]);
}
