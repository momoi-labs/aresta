import type { HostActions } from "./actions";
import { BAR_PLUGIN, DOCK_PLUGIN, pluginEnabled, SEARCH_PLUGIN, type HostSnapshot } from "./host";

export const PLUGIN_KEYS: Record<string, string> = { plugin_bar: BAR_PLUGIN, plugin_dock: DOCK_PLUGIN, plugin_search: SEARCH_PLUGIN };

export interface Provider {
  id?: unknown;
  enabled?: unknown;
  clonedFrom?: unknown;
}

export async function readProviders(a: Pick<HostActions, "run">): Promise<Provider[] | null> {
  const { code, stdout } = await a.run("omarchy-plugin-list", ["--json"]);
  try {
    const parsed: unknown = code === 0 ? JSON.parse(stdout) : null;
    return Array.isArray(parsed) ? parsed.filter((entry) => entry && typeof entry === "object") : null;
  } catch {
    return null;
  }
}

type PluginHost = Pick<HostActions, "home" | "fs" | "run">;

async function present({ home, fs }: PluginHost, ids: string[]): Promise<string[]> {
  const kinds = await Promise.all(ids.map((id) => fs.kind(`${home}/.config/omarchy/plugins/${id}/manifest.json`)));
  return ids.filter((_, i) => kinds[i] === "file");
}

const listed = (providers: Provider[], id: string) => providers.some((entry) => entry.id === id && entry.enabled === true);

export async function installedPlugins(a: PluginHost, ids: string[]): Promise<Map<string, boolean>> {
  const [found, providers, text] = await Promise.all([present(a, ids), readProviders(a), a.fs.text(`${a.home}/.config/omarchy/shell.json`).catch(() => null)]);
  return new Map(found.map((id) => [id, providers ? listed(providers, id) : pluginEnabled(text, id)]));
}

export async function withPlugins(snap: HostSnapshot, a: PluginHost): Promise<HostSnapshot> {
  if (snap.source !== "host") return snap;
  const [installed, providers] = await Promise.all([present(a, Object.values(PLUGIN_KEYS)), readProviders(a)]);
  const states = providers ? Object.fromEntries(Object.entries(PLUGIN_KEYS).map(([key, id]) => [key, listed(providers, id)])) : {};
  return { ...snap, installed, settings: { ...snap.settings, ...states } };
}

export const pluginMissing = (snap: HostSnapshot, key: string | undefined) => !!key && key in PLUGIN_KEYS && snap.installed !== undefined && !snap.installed.includes(PLUGIN_KEYS[key]);
