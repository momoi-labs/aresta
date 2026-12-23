import { describe, expect, test } from "nsh/test";
import { liveActions } from "./actions";
import { createBackend, type Gallery, type Message } from "./backend";
import { DEFAULTS, FIXTURE_THEMES, type Settings } from "./data";
import { NO_SCAN } from "./doctor";
import { emptySnapshot, readHostSnapshot } from "./host";
import { createRefresh } from "./refresh";
import { readSettings } from "./toml";

const unsupported = (name: string, root: string) => `${name} points to ${root}, which Aresta Settings cannot access. Set it to a folder in Documents or Downloads, or unset it.`;

const LINK = ".config/omarchy/backgrounds/nosferatu/sample.png";
const linked = await import("fs/promises").then(async (fs) => fs.readlink(`${(await import("os")).homedir()}/${LINK}`)).catch(() => null);

const clear = async (path: string): Promise<void> => {
  const fs = await import("fs/promises");
  if (!(await fs.stat(path)).isDirectory()) return fs.unlink(path);
  for (const name of await fs.readdir(path)) await clear(`${path}/${name}`);
  await fs.rmdir(path);
};

describe("aresta-settings on the native filesystem", () => {
  test("custom XDG folders inside the grant save, reload and come back", async () => {
    const fs = await import("fs/promises");
    const home = (await import("os")).homedir();
    const root = `${home}/Documents/aresta-native-${Date.now()}`;
    const env = { XDG_CONFIG_HOME: `${root}/config`, XDG_STATE_HOME: `${root}/state` };
    try {
      const said: Message[] = [];
      const b = createBackend({ ...(await liveActions(env)), run: async () => ({ code: 0, stdout: "", stderr: "" }) }, { say: (message) => said.push(message), rescan: () => undefined });
      expect(await b.save({ dock_size: 47 })).toBe(true);
      expect(await b.save({ title_align: "left" })).toBe(true);
      const text = await fs.readFile(`${root}/config/aresta/settings.toml`, "utf8");
      expect([readSettings(text).dock_size, readSettings(text).title_align]).toEqual([47, "left"]);
      const snap = await readHostSnapshot(fs, home, env);
      expect([snap.settings.dock_size, snap.problem, snap.warning]).toEqual([47, undefined, undefined]);
      await fs.mkdir(`${root}/state/omarchy/toggles/hypr`, { recursive: true });
      await fs.writeFile(`${root}/state/omarchy/toggles/hypr/corners-sharp.lua`, "-- sharp");
      const [entry] = (await b.turnOff("corners-sharp")) ?? [];
      expect(await fs.readFile(entry.backup, "utf8")).toBe("-- sharp");
      expect(entry.backup.startsWith(`${root}/state/aresta/backups/toggles/`)).toBe(true);
      expect(said).toEqual([]);
    } finally {
      await clear(root);
    }
  });

  test("custom XDG folders outside the write grant say so and put the value back", async () => {
    const fs = await import("fs/promises");
    const home = (await import("os")).homedir();
    for (const { root, readable } of [
      { root: "/srv/aresta-native", readable: false },
      { root: `${home}/.aresta-native`, readable: true },
    ]) {
      const env = { XDG_CONFIG_HOME: `${root}/config`, XDG_STATE_HOME: `${root}/state` };
      const said: Message[] = [];
      const reverts: Settings[] = [];
      const b = createBackend({ ...(await liveActions(env)), run: async () => ({ code: 0, stdout: "", stderr: "" }) }, { say: (message) => said.push(message), rescan: () => undefined, revert: (values) => reverts.push(values) });
      await b.change({ ...DEFAULTS, dock_size: 47 }, "dock_size");
      await b.turnOff("corners-sharp");
      const toggle = readable ? "Toggle file not found: ~/.aresta-native/state/omarchy/toggles/hypr/corners-sharp.lua" : unsupported("XDG_STATE_HOME", `${root}/state`);
      expect(said.map((message) => message.text)).toEqual([unsupported("XDG_CONFIG_HOME", `${root}/config`), toggle]);
      expect(reverts).toEqual([{ dock_size: DEFAULTS.dock_size }]);
      const snap = await readHostSnapshot(fs, home, env);
      expect([snap.problem, snap.warning]).toEqual(readable ? [undefined, undefined] : [unsupported("XDG_CONFIG_HOME", `${root}/config`), unsupported("XDG_STATE_HOME", `${root}/state`)]);
    }
  });

  (linked ? test : test.skip)("a wallpaper linked from another folder in home is listed and read", async () => {
    const home = (await import("os")).homedir();
    const link = `${home}/${LINK}`;
    expect(linked).toBe(`${home}/dotfiles-test/wallpapers/sample.png`);
    const actions = { ...(await liveActions({})), run: async () => ({ code: 0, stdout: "", stderr: "" }) };
    const b = createBackend(actions, { say: () => undefined, rescan: () => undefined });
    const { sources } = await b.gallery("Aresta Light");
    expect(sources.flatMap((source) => source.items.map((item) => item.id))).toEqual([link]);
    expect(await actions.fs.kind(link)).toBe("file");
    expect([...(await actions.fs.bytes(link)).slice(1, 4)]).toEqual([80, 78, 71]);
  });

  test("a refresh with XDG_CONFIG_HOME outside the grant still scans the host", async () => {
    const fs = await import("fs/promises");
    const home = (await import("os")).homedir();
    const env = { XDG_CONFIG_HOME: "/srv/aresta-native/config" };
    const commands: string[] = [];
    const actions = {
      ...(await liveActions(env)),
      run: async (command: string, args: string[]) => {
        commands.push([command, ...args].join(" "));
        return { code: 0, stdout: "", stderr: "" };
      },
    };
    const cell = <T,>(value: T) => Object.assign(() => value, { set: (next: T) => void (value = next) });
    const b = createBackend(actions, { say: () => undefined, rescan: () => undefined });
    b.confirm({ wallpaper_folders: [`${home}/Pictures/mine`] });
    const snapshot = cell(emptySnapshot());
    const gallery = cell<Gallery>({ sources: [], current: "" });
    const scan = cell(NO_SCAN);
    let scanned = 0;
    const { rescan } = createRefresh({
      actions: Promise.resolve(actions),
      backend: Promise.resolve(b),
      load: () => readHostSnapshot(fs, home, env),
      theme: () => FIXTURE_THEMES[0],
      snapshot,
      settings: cell<Settings>(DEFAULTS),
      gallery,
      scan,
      autoStatus: cell(""),
      loaded: () => undefined,
      scanned: () => scanned++,
    });
    await rescan();
    expect(snapshot().problem).toBe(unsupported("XDG_CONFIG_HOME", "/srv/aresta-native/config"));
    expect(gallery().sources.some((source) => source.detail.includes("Pictures/mine"))).toBe(true);
    expect([scanned, scan() === NO_SCAN]).toEqual([1, false]);
    expect(commands.some((line) => line.startsWith("hyprctl"))).toBe(true);
  });
});
