import { Clipboard, Picker } from "nsh";
import { pickSavePath } from "nsh/desktop";
import { isLinuxRuntime } from "@momoi-labs/kiso-nsh";

export interface CommandResult {
  code: number;
  stdout: string;
  stderr: string;
  missing?: boolean;
}

export interface HostFiles {
  text(path: string): Promise<string>;
  bytes(path: string): Promise<Uint8Array>;
  list(path: string): Promise<string[]>;
  kind(path: string): Promise<"file" | "folder" | "missing" | "hidden">;
  link(path: string): Promise<string | null>;
  write(path: string, data: string | Uint8Array): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  makeFolder(path: string): Promise<void>;
  remove(path: string): Promise<void>;
}

export interface HostActions {
  live: boolean;
  home: string;
  configHome: string;
  stateHome: string;
  omarchyPath: string;
  session: string | null;
  fs: HostFiles;
  run(command: string, args: string[]): Promise<CommandResult>;
  copy(text: string): void;
  openFile(kind: "image" | "settings"): Promise<{ name: string; data: Uint8Array } | null>;
  savePath(name: string): Promise<string | null>;
  choosePath(kind: "file" | "folder"): Promise<string | null>;
  now(): Date;
}

const IMAGE_TYPES = ["jpg", "jpeg", "png", "gif", "bmp", "webp"];
const codeOf = (error: unknown) => (error as { code?: string } | null)?.code ?? "";

export const xdgRoot = (value: string | undefined, fallback: string) => (value?.startsWith("/") ? value.replace(/(.)\/+$/, "$1") : fallback);

export const omarchyRoot = (value: string | undefined) => value || "/usr/share/omarchy";

const sessionFolder = (env: Record<string, string | undefined>) => (env.XDG_RUNTIME_DIR && env.HYPRLAND_INSTANCE_SIGNATURE ? `${env.XDG_RUNTIME_DIR}/hypr/${env.HYPRLAND_INSTANCE_SIGNATURE}` : null);

export const sandboxed = (error: unknown) => codeOf(error) === "ERR_ACCESS_DENIED";

export function deniedRoot({ home, configHome, stateHome }: Pick<HostActions, "home" | "configHome" | "stateHome">, path: string): string | null {
  const custom = [
    ["XDG_CONFIG_HOME", configHome, `${home}/.config`],
    ["XDG_STATE_HOME", stateHome, `${home}/.local/state`],
  ].find(([, root, usual]) => root !== usual && path.startsWith(`${root}/`));
  return custom ? `${custom[0]} points to ${custom[1]}, which Aresta Settings cannot access. Set it to a folder in Documents or Downloads, or unset it.` : null;
}

export function failedRun(command: string, error: unknown): CommandResult {
  const code = codeOf(error);
  if (code === "ENOENT") return { code: 127, stdout: "", stderr: `${command} is not installed`, missing: true };
  return { code: code === "ETIMEDOUT" ? 124 : 126, stdout: "", stderr: `${command}: ${(error as Error | null)?.message ?? String(error)}` };
}

const missing = (path: string) => Object.assign(new Error(`${path} was not found`), { code: "ENOENT" });

export interface MemoryActions extends HostActions {
  files: Map<string, string | Uint8Array>;
  links: Map<string, string>;
  log: string[];
  copied: string[];
  replies: Record<string, Partial<CommandResult> | (() => Partial<CommandResult> | Promise<Partial<CommandResult>>)>;
  chosen: { image?: { name: string; data: Uint8Array }; settings?: string; save?: string; file?: string; folder?: string };
}

export function memoryActions(home = "/home/seba", tree: Record<string, string> = {}, env: Record<string, string | undefined> = {}): MemoryActions {
  const files = new Map<string, string | Uint8Array>(Object.entries(tree));
  const links = new Map<string, string>();
  const log: string[] = [];
  const copied: string[] = [];
  const replies: MemoryActions["replies"] = {};
  const chosen: MemoryActions["chosen"] = {};
  const at = (path: string): string => {
    for (const [from, to] of links) if (path === from || path.startsWith(`${from}/`)) return at(to + path.slice(from.length));
    return path;
  };
  const read = async (path: string) => {
    const data = files.get(at(path));
    if (data === undefined) throw missing(path);
    return data;
  };
  return {
    live: false,
    home,
    configHome: xdgRoot(env.XDG_CONFIG_HOME, `${home}/.config`),
    stateHome: xdgRoot(env.XDG_STATE_HOME, `${home}/.local/state`),
    omarchyPath: omarchyRoot(env.OMARCHY_PATH),
    session: sessionFolder(env),
    files,
    links,
    log,
    copied,
    replies,
    chosen,
    fs: {
      text: async (path) => {
        const data = await read(path);
        return typeof data === "string" ? data : new TextDecoder().decode(data);
      },
      bytes: async (path) => {
        const data = await read(path);
        return typeof data === "string" ? new TextEncoder().encode(data) : data;
      },
      list: async (path) => {
        const root = `${at(path)}/`;
        const names = [...files.keys(), ...links.keys()].filter((name) => name.startsWith(root)).map((name) => name.slice(root.length).split("/")[0]);
        if (!names.length) throw missing(path);
        return [...new Set(names)];
      },
      kind: async (path) => {
        const real = at(path);
        return files.has(real) ? "file" : [...files.keys()].some((name) => name.startsWith(`${real}/`)) ? "folder" : "missing";
      },
      link: async (path) => links.get(path) ?? null,
      write: async (path, data) => {
        log.push(`write ${path}`);
        files.set(at(path), data);
      },
      rename: async (from, to) => {
        const data = await read(from);
        log.push(`rename ${from} ${to}`);
        files.delete(from);
        files.set(at(to), data);
      },
      makeFolder: async () => undefined,
      remove: async (path) => {
        log.push(`remove ${path}`);
        files.delete(path);
      },
    },
    run: async (command, args) => {
      const line = [command, ...args].join(" ");
      log.push(line);
      const reply = replies[line] ?? replies[command];
      return { code: 0, stdout: "", stderr: "", ...(typeof reply === "function" ? await reply() : reply) };
    },
    copy: (text) => void copied.push(text),
    openFile: async (kind) => (kind === "image" ? (chosen.image ?? null) : chosen.settings === undefined ? null : { name: "settings.toml", data: new TextEncoder().encode(chosen.settings) }),
    savePath: async (name) => chosen.save ?? `${home}/${name}`,
    choosePath: async (kind) => chosen[kind] ?? null,
    now: () => new Date("2026-12-22T14:00:00"),
  };
}

export async function liveActions(env: Record<string, string | undefined> = process.env): Promise<HostActions> {
  const fs = await import("fs/promises");
  const home = (await import("os")).homedir();
  const run = async (command: string, args: string[]): Promise<CommandResult> => {
    try {
      const { code, stdout, stderr } = await process.run(command, args, { timeoutMs: 120000 });
      return { code: code ?? 1, stdout, stderr };
    } catch (error) {
      return failedRun(command, error);
    }
  };
  const dialog = async (args: string[]) => {
    const { code, stdout, stderr } = await run("zenity", ["--file-selection", ...args]);
    if (code >= 124) throw new Error(`No file dialog is available: ${stderr}`);
    return code === 0 ? stdout.replace(/\n$/, "") || null : null;
  };
  const bytes = async (path: string) => new Uint8Array(await fs.readFile(path));
  return {
    live: true,
    home,
    configHome: xdgRoot(env.XDG_CONFIG_HOME, `${home}/.config`),
    stateHome: xdgRoot(env.XDG_STATE_HOME, `${home}/.local/state`),
    omarchyPath: omarchyRoot(env.OMARCHY_PATH),
    session: sessionFolder(env),
    fs: {
      text: (path) => fs.readFile(path, "utf8"),
      bytes,
      list: (path) => fs.readdir(path),
      kind: async (path) => {
        try {
          const info = await fs.stat(path);
          return info.isDirectory() ? "folder" : info.isFile() ? "file" : "missing";
        } catch (error) {
          return ["EACCES", "ERR_ACCESS_DENIED"].includes(codeOf(error)) ? "hidden" : "missing";
        }
      },
      link: (path) => fs.readlink(path).catch(() => null),
      write: (path, data) => fs.writeFile(path, data),
      rename: (from, to) => fs.rename(from, to),
      makeFolder: async (path) => void (await fs.mkdir(path, { recursive: true })),
      remove: (path) => fs.unlink(path),
    },
    run,
    copy: (text) => void Clipboard.writeText(text),
    openFile: async (kind) => {
      const extensions = kind === "image" ? IMAGE_TYPES : ["toml"];
      const name = kind === "image" ? "Pictures" : "TOML settings";
      try {
        const [picked] = (await Picker.pickFiles({ multiple: false, filters: [{ name, extensions }] })) ?? [];
        return picked?.file ? { name: picked.name, data: new Uint8Array(await picked.file.arrayBuffer()) } : null;
      } catch {
        const path = await dialog([`--file-filter=${name} | ${extensions.map((end) => `*.${end}`).join(" ")}`]);
        return path ? { name: path.split("/").pop() ?? path, data: await bytes(path) } : null;
      }
    },
    savePath: async (name) => {
      try {
        return await pickSavePath({ fileName: name, title: "Export Settings", directory: `${home}/Documents`, filters: [{ name: "TOML settings", extensions: ["toml"] }] });
      } catch {
        return dialog(["--save", `--filename=${home}/Documents/${name}`]);
      }
    },
    choosePath: (kind) => dialog(kind === "folder" ? ["--directory"] : []),
    now: () => new Date(),
  };
}

const FIXTURE_FILES = { "/home/seba/.local/state/omarchy/toggles/hypr/corners-sharp.lua": "-- sharp\n" };

export const hostActions = async (): Promise<HostActions> => (isLinuxRuntime() ? liveActions() : memoryActions("/home/seba", FIXTURE_FILES));
