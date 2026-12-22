import { isLinuxRuntime } from "@momoi-labs/kiso-nsh";
import { FIXTURE_CHECKS, FIXTURE_THEMES, parseSettings, themeFromColors, themeName, type DoctorCheck, type OmarchyTheme, type Settings } from "./data";

export interface HostSnapshot {
  source: "host" | "fixtures";
  themes: OmarchyTheme[];
  current: OmarchyTheme | null;
  currentName: string | null;
  settings: Settings;
  checks: DoctorCheck[];
}

export const FIXTURE_SNAPSHOT: HostSnapshot = {
  source: "fixtures",
  themes: FIXTURE_THEMES,
  current: null,
  currentName: null,
  settings: {},
  checks: FIXTURE_CHECKS,
};

async function readText(fs: typeof import("fs/promises"), path: string): Promise<string | null> {
  try {
    return await fs.readFile(path, "utf8");
  } catch {
    return null;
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
    for (const dir of [`${home}/.config/omarchy/themes`, `${home}/.local/share/omarchy/themes`, "/usr/share/omarchy/themes"]) {
      let names: string[] = [];
      try {
        names = await fs.readdir(dir);
      } catch {
        continue;
      }
      for (const name of names) {
        if (seen.has(name)) continue;
        const colors = await readText(fs, `${dir}/${name}/colors.toml`);
        if (!colors) continue;
        const light = (await readText(fs, `${dir}/${name}/light.mode`)) !== null ? true : undefined;
        const theme = themeFromColors(name, colors, light);
        if (theme) {
          seen.add(name);
          themes.push(theme);
        }
      }
    }
    const currentText =
      (await readText(fs, `${home}/.local/state/omarchy/current/theme/colors.toml`)) ??
      (await readText(fs, `${home}/.config/omarchy/current/theme/colors.toml`));
    const currentName = (await readText(fs, `${home}/.local/state/omarchy/current/theme.name`))?.trim() || null;
    const current = currentText ? themeFromColors(currentName ? themeSlug(currentName) : "current", currentText) : null;
    const settingsText = await readText(fs, `${home}/.config/aresta/settings.toml`);
    const shellJson = await readText(fs, `${home}/.config/omarchy/shell.json`);
    const checks: DoctorCheck[] = [
      { id: "settings", category: "Aresta", label: "Settings file", detail: settingsText ? "~/.config/aresta/settings.toml" : "Missing, using defaults", level: settingsText ? "ok" : "warn" },
      { id: "shell", category: "Shell", label: "Omarchy shell config", detail: shellJson ? "~/.config/omarchy/shell.json" : "Missing shell.json", level: shellJson ? "ok" : "warn" },
      { id: "themes", category: "Themes", label: "Installed themes", detail: `${themes.length} theme(s) found`, level: themes.length ? "ok" : "err" },
      { id: "current", category: "Themes", label: "Current Omarchy theme", detail: currentText ? "colors.toml found" : "No current theme link", level: currentText ? "ok" : "warn" },
    ];
    if (!themes.length) return FIXTURE_SNAPSHOT;
    return { source: "host", themes, current, currentName, settings: settingsText ? parseSettings(settingsText) : {}, checks };
  } catch {
    return FIXTURE_SNAPSHOT;
  }
}

export function themeSlug(name: string): string {
  return name.trim().toLowerCase().replace(/ /g, "-");
}

export function bootState(snap: HostSnapshot, defaults: Settings): { themes: OmarchyTheme[]; settings: Settings } {
  const settings: Settings = { ...defaults, ...snap.settings };
  const live = snap.current;
  if (!live) return { themes: snap.themes, settings };
  const id = snap.currentName ? themeSlug(snap.currentName) : live.id;
  const installed = snap.themes.find((t) => t.id === id);
  const theme: OmarchyTheme = installed ?? { ...live, id, name: snap.currentName ? themeName(id) : "Current Theme" };
  const themes = installed ? snap.themes : [...snap.themes, theme];
  settings.appearance_mode = theme.light ? "light" : "dark";
  settings[theme.light ? "light_theme" : "dark_theme"] = id;
  return { themes, settings };
}
