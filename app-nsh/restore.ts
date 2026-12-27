import { DEFAULTS, PAGES, restoreDefaults, type OmarchyTheme, type Settings } from "./data";
import type { HostSnapshot } from "./host";
import { PLUGIN_KEYS, pluginMissing } from "./plugins";
import { sameValue } from "./refresh";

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
  theme: { key: "light_theme" | "dark_theme"; id: string } | null;
}

export function undoPlan(before: Settings, next: Settings, page: string, live: OmarchyTheme): UndoPlan {
  const values: Settings = Object.fromEntries(Object.keys(next).filter((key) => !sameValue(before[key], next[key])).map((key) => [key, before[key]]));
  const key = live.light ? "light_theme" : "dark_theme";
  return { values, theme: page === "appearance" && before[key] !== live.id ? { key, id: live.id } : null };
}

export function themeUndo(settings: Settings, theme: NonNullable<UndoPlan["theme"]>): [Settings, Settings] {
  const look: Settings = { ...settings, appearance_auto: false };
  return [{ ...look, appearance_mode: theme.key === "dark_theme" ? "dark" : "light", [theme.key]: theme.id }, look];
}
