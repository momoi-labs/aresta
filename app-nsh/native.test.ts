import { describe, expect, test } from "nsh/test";
import { liveActions } from "./actions";
import { createBackend, type Message } from "./backend";
import { DEFAULTS, type Settings } from "./data";
import { readHostSnapshot } from "./host";
import { readSettings } from "./toml";

const unsupported = (name: string, root: string) => `${name} points to ${root}, which Aresta Settings cannot access. Set it to a folder in Documents or Downloads, or unset it.`;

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

  test("custom XDG folders outside the grant say so and put the value back", async () => {
    const fs = await import("fs/promises");
    const home = (await import("os")).homedir();
    for (const root of ["/srv/aresta-native", `${home}/.aresta-native`]) {
      const env = { XDG_CONFIG_HOME: `${root}/config`, XDG_STATE_HOME: `${root}/state` };
      const said: Message[] = [];
      const reverts: Settings[] = [];
      const b = createBackend({ ...(await liveActions(env)), run: async () => ({ code: 0, stdout: "", stderr: "" }) }, { say: (message) => said.push(message), rescan: () => undefined, revert: (values) => reverts.push(values) });
      await b.change({ ...DEFAULTS, dock_size: 47 }, "dock_size");
      await b.turnOff("corners-sharp");
      expect(said.map((message) => message.text)).toEqual([unsupported("XDG_CONFIG_HOME", `${root}/config`), unsupported("XDG_STATE_HOME", `${root}/state`)]);
      expect(reverts).toEqual([{ dock_size: DEFAULTS.dock_size }]);
      const snap = await readHostSnapshot(fs, home, env);
      expect([snap.problem, snap.warning]).toEqual([unsupported("XDG_CONFIG_HOME", `${root}/config`), unsupported("XDG_STATE_HOME", `${root}/state`)]);
    }
  });
});
