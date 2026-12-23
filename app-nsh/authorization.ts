import type { HostActions, HostFiles } from "./actions";
import { BAR_PLUGIN, POLKIT_PLUGIN } from "./host";

const STOCK = "omarchy.polkit";

export type AuthorizationState = "on" | "off" | "retry" | "external" | "conflict" | "missing" | "unknown";

export interface Authorization {
  state: AuthorizationState;
  helper: string | null;
}

export interface Provider {
  id?: unknown;
  enabled?: unknown;
  clonedFrom?: unknown;
}

export const AUTHORIZATION_HINTS: Partial<Record<AuthorizationState, string>> = {
  retry: "The last switch was interrupted. Retry when the session is unlocked.",
  external: "Another installation manages this agent.",
  missing: "Update your Aresta installation to enable authorization.",
  conflict: "An earlier installation needs attention. Check the saved Polkit backup.",
  unknown: "Could not identify a single Polkit agent. Check the Omarchy shell.",
};

async function realPath(fs: HostFiles, path: string): Promise<string> {
  const done: string[] = [];
  const todo = path.split("/");
  for (let hops = 40; todo.length; ) {
    const part = todo.shift();
    if (!part || part === ".") continue;
    if (part === "..") {
      done.pop();
      continue;
    }
    const link = hops > 0 ? await fs.link(`/${[...done, part].join("/")}`) : null;
    if (!link) {
      done.push(part);
      continue;
    }
    hops--;
    if (link.startsWith("/")) done.length = 0;
    todo.unshift(...link.split("/"));
  }
  return `/${done.join("/")}`;
}

const plainFile = async (fs: HostFiles, path: string) => (await fs.link(path)) === null && (await fs.kind(path)) === "file";

async function recovery({ fs, home }: HostActions, link: string): Promise<string | null> {
  const folder = `${home}/.local/state/aresta/polkit`;
  const current = `${folder}/current`;
  if (!(await fs.link(current)) || !(await fs.link(link))) return null;
  const backup = await realPath(fs, current);
  if (backup.slice(0, backup.lastIndexOf("/")) !== (await realPath(fs, folder)) || (await realPath(fs, link)) !== `${backup}/plugin`) return null;
  const helper = `${backup}/aresta-polkit`;
  return (await plainFile(fs, helper)) ? helper : null;
}

async function installer({ fs, home }: HostActions): Promise<string | null> {
  const bar = `${home}/.config/omarchy/plugins/${BAR_PLUGIN}`;
  if (!(await fs.link(bar))) return null;
  const path = await realPath(fs, bar);
  if (!path.endsWith("/plugins/bar")) return null;
  const helper = `${path.slice(0, -"/plugins/bar".length)}/scripts/aresta-polkit`;
  return (await plainFile(fs, helper)) ? helper : null;
}

export async function authorizationStatus(a: HostActions, providers: Provider[]): Promise<Authorization> {
  const link = `${a.home}/.config/omarchy/plugins/${POLKIT_PLUGIN}`;
  const current = `${a.home}/.local/state/aresta/polkit/current`;
  const managed = await recovery(a, link);
  if (managed && (await a.fs.kind(`${current}/pending`)) === "file") return { state: "retry", helper: managed };
  const active = providers.filter((entry) => entry.enabled === true && (entry.id === STOCK || entry.clonedFrom === STOCK));
  const id = active[0]?.id;
  if (active.length !== 1 || typeof id !== "string") return { state: "unknown", helper: null };
  if (managed) return id === POLKIT_PLUGIN ? { state: "on", helper: managed } : id === STOCK ? { state: "off", helper: managed } : { state: "conflict", helper: null };
  if (id === POLKIT_PLUGIN) return { state: "external", helper: null };
  if ((await a.fs.link(link)) || (await a.fs.link(current)) || (await a.fs.kind(link)) !== "missing" || (await a.fs.kind(current)) !== "missing") return { state: "conflict", helper: null };
  const helper = await installer(a);
  return helper ? { state: "off", helper } : { state: "missing", helper: null };
}

export async function readAuthorization(a: HostActions): Promise<Authorization> {
  const { code, stdout } = await a.run("omarchy-plugin-list", ["--json"]);
  let providers: Provider[] = [];
  try {
    const parsed: unknown = code === 0 ? JSON.parse(stdout) : [];
    if (Array.isArray(parsed)) providers = parsed.filter((entry) => entry && typeof entry === "object");
  } catch {
    providers = [];
  }
  return authorizationStatus(a, providers);
}

export async function switchAuthorization(a: HostActions, on: boolean): Promise<void> {
  const { state, helper } = await readAuthorization(a);
  if (!helper || !(on ? state === "off" : state === "on" || state === "retry")) throw new Error("The authorization provider changed. Check its status and try again.");
  const { code, stderr, missing } = await a.run("aresta-polkit", [state === "retry" ? "retry" : on ? "enable" : "disable"]);
  if (missing) throw new Error("aresta-polkit was not found in PATH. Re-run ./install.sh to expose it.");
  if (code !== 0) throw new Error(stderr.trim() || `aresta-polkit: exit status ${code}`);
}
