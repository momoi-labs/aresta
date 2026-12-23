import type { HostActions } from "./actions";
import type { Backend, Gallery } from "./backend";
import type { OmarchyTheme, Settings } from "./data";
import { scanHost, type Scan } from "./doctor";
import { refreshHostSnapshot, type HostSnapshot } from "./host";
import { withPlugins } from "./plugins";

interface Cell<T> {
  (): T;
  set(value: T): void;
}

export interface RefreshHost {
  actions: Promise<HostActions>;
  backend: Promise<Backend>;
  load: () => Promise<HostSnapshot>;
  theme: () => OmarchyTheme;
  snapshot: Cell<HostSnapshot>;
  settings: Cell<Settings>;
  gallery: Cell<Gallery>;
  scan: Cell<Scan>;
  autoStatus: Cell<string>;
  loaded: () => void;
  scanned: () => void;
}

export const sameValue = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

const put = <T,>(cell: Cell<T>, next: T) => {
  if (!sameValue(cell(), next)) cell.set(next);
};

export function createRefresh(h: RefreshHost) {
  let scanning = 0;

  const loadGallery = async () => {
    if (h.snapshot().source !== "host") return;
    const b = await h.backend;
    const fresh = b.watch();
    const next = fresh() ? await b.gallery(h.theme().name) : null;
    if (!next || !fresh()) return void rescan();
    if (sameValue(h.gallery(), next)) return;
    h.gallery.set(next);
    h.settings.set({ ...h.settings(), wallpaper_current: next.current });
  };

  const recheck = async () => {
    const b = await h.backend;
    const fresh = b.watch();
    if (!fresh()) return;
    const next = await withPlugins(await h.load(), await h.actions);
    const status = await b.autoStatus();
    if (!fresh()) return void rescan();
    if (!next.problem) b.confirm(next.settings);
    const merged = refreshHostSnapshot(h.snapshot(), h.settings(), next);
    put(h.snapshot, merged.snapshot);
    put(h.settings, merged.settings);
    h.autoStatus.set(status);
    h.loaded();
    await loadGallery();
  };

  const rescan = async (): Promise<void> => {
    const mine = ++scanning;
    await (await h.backend).idle();
    if (mine !== scanning) return;
    await recheck();
    if (mine !== scanning) return;
    if (h.snapshot().source === "host") {
      const found = await scanHost(await h.actions, h.settings(), !h.theme().light);
      if (mine !== scanning) return;
      put(h.scan, found);
    }
    h.scanned();
  };

  return { loadGallery, recheck, rescan };
}
