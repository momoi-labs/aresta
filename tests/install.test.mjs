import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const sourceRepo = fileURLToPath(new URL("..", import.meta.url))
const packageVersion = JSON.parse(readFileSync(join(sourceRepo, "package.json"), "utf8")).version

const settingsId = "dev.momoi-labs.aresta.settings"
const settingsDesktop = `.local/share/applications/${settingsId}.desktop`
const settingsDir = ".local/lib/aresta/settings"

const pluginMap = [
  ["dev.momoi-labs.aresta", "bar", ""],
  ["dev.momoi-labs.aresta.menu", "menu", "menu"],
  ["dev.momoi-labs.aresta.switcher", "switcher", "switcher"],
  ["dev.momoi-labs.aresta.animations", "animations", "animations"],
  ["dev.momoi-labs.aresta.control-center", "control-center", "control-center"],
  ["dev.momoi-labs.aresta.dock", "dock", "dock"],
]

const systemTools = [
  "bash",
  "basename",
  "cat",
  "chmod",
  "cmp",
  "cp",
  "dirname",
  "env",
  "find",
  "git",
  "grep",
  "gzip",
  "install",
  "jq",
  "ln",
  "mkdir",
  "mktemp",
  "mv",
  "python3",
  "readlink",
  "rm",
  "rmdir",
  "sed",
  "sha256sum",
  "stat",
  "tar",
  "tr",
  "uname",
]

function writeExecutable(path, content) {
  writeFileSync(path, content)
  chmodSync(path, 0o755)
}

function resolveTool(name) {
  const result = spawnSync("bash", ["-c", `command -v ${name}`], { encoding: "utf8" })
  if (result.status !== 0) throw new Error(`missing system tool: ${name}`)
  return result.stdout.trim()
}

function createFixture({
  withMise = true,
  withQsb = true,
  withGum = false,
  miseInstallFails = false,
  nshFails = false,
  withRelease = false,
  arch = null,
} = {}) {
  const root = mkdtempSync(join(tmpdir(), "aresta-install-"))
  const repo = join(root, "repo")
  const home = join(root, "home")
  const backup = join(root, "backup")
  const tmp = join(root, "tmp")
  const bin = join(root, "bin")
  const sysbin = join(root, "sysbin")
  const log = join(root, "calls.log")
  const enabledFile = join(root, "enabled-plugins")

  mkdirSync(repo, { recursive: true })
  mkdirSync(join(home, ".config/hypr"), { recursive: true })
  mkdirSync(join(home, ".config/omarchy"), { recursive: true })
  mkdirSync(backup, { recursive: true })
  mkdirSync(tmp, { recursive: true })
  mkdirSync(bin, { recursive: true })
  mkdirSync(sysbin, { recursive: true })
  writeFileSync(enabledFile, "")

  for (const rel of [
    ".gitignore",
    "install.sh",
    "uninstall.sh",
    "package.json",
    "mise.toml",
    "scripts/build-shaders.sh",
    "LICENSE",
    "scripts/aresta-polkit",
    "scripts/aresta-auto",
    "scripts/aresta-settings",
    "scripts/aresta-shell-defaults",
    "scripts/aresta-update",
    "scripts/package-settings.sh",
    "scripts/check-settings.sh",
    "scripts/settings-files.sh",
    "app-nsh/nsh.json",
    "hypr/aresta.lua",
    "hypr/windows/.gitignore",
    "hypr/windows/shaders/shadow.glsl",
    "hooks/aresta-wallpaper",
    "hooks/aresta-post-update",
    "hooks/aresta-post-boot",
    "assets/brand/icon.svg",
    "themes",
    "plugins",
  ]) {
    cpSync(join(sourceRepo, rel), join(repo, rel), { recursive: true })
  }

  const initialHypr = 'require("default.hypr.omarchy")\nrequire("default.hypr.toggles")\n'
  const initialShell = JSON.stringify({ version: 1, bar: { id: "omarchy.bar" } }, null, 2) + "\n"
  writeFileSync(join(home, ".config/hypr/hyprland.lua"), initialHypr)
  writeFileSync(join(home, ".config/omarchy/shell.json"), initialShell)

  for (const tool of systemTools) {
    symlinkSync(resolveTool(tool), join(sysbin, tool))
  }

  if (withQsb) {
    writeExecutable(
      join(bin, "qsb"),
      `#!/bin/bash
echo "qsb $*" >>"${log}"
out=""
while (( $# > 0 )); do
  if [[ $1 == -o ]]; then
    out="$2"
    shift 2
  else
    shift
  fi
done
[[ -n $out ]] && printf 'qsb' >"$out"
`,
    )
  }

  writeExecutable(
    join(bin, "make"),
    `#!/bin/bash
echo "make $*" >>"${log}"
echo "make-verbose-marker"
target_dir="${repo}/hypr/windows"
while (( $# > 0 )); do
  if [[ $1 == -C ]]; then
    target_dir="$2"
    shift 2
  else
    shift
  fi
done
printf 'so' >"$target_dir/aresta-windows.so"
`,
  )

  function writePackage(dir, runner) {
    mkdirSync(join(dir, "nsh/assets/assets/icons"), { recursive: true })
    writeExecutable(join(dir, "ArestaSettings"), runner)
    writeFileSync(join(dir, "nsh/bundle.nshc"), "bytecode")
    writeFileSync(join(dir, "nsh/assets/assets/icons/appearance.svg"), "<svg/>")
    writeFileSync(join(dir, "nsh/capabilities.json"), "{}")
    writeFileSync(join(dir, "nsh/app.json"), JSON.stringify({ name: "Aresta Settings", id: settingsId, version: packageVersion }))
    writeFileSync(join(dir, `${settingsId}.desktop`), `Name=Aresta Settings\nStartupWMClass=${settingsId}\n`)
    writeFileSync(join(dir, `${settingsId}.metainfo.xml`), "<component/>")
    writeFileSync(join(dir, `${settingsId}.png`), "icon")
  }

  if (withMise) {
    const tools = join(root, "mise-tools")
    mkdirSync(tools, { recursive: true })
    writePackage(join(root, "source"), '#!/bin/bash\necho "source $*"\n')
    writeExecutable(join(tools, "nsh"), `#!/bin/bash
echo "nsh $*" >>"${log}"
if [[ ${nshFails} == true ]]; then
  echo "nsh-failure-marker" >&2
  exit 1
fi
[[ "$*" == "package --target linux app-nsh --icon assets/brand/icon.svg --out "* ]] || exit 1
echo nsh-verbose-marker
mkdir -p "$8"
cp -r "${root}/source" "$8/Aresta Settings"
`)

    writeExecutable(join(bin, "mise"), `#!/bin/bash
echo "mise $*" >>"${log}"
[[ -f mise.toml ]] || exit 1
[[ $1 == trust && $2 == "$PWD/mise.toml" ]] && exit 0
[[ $* == install ]] && exit ${miseInstallFails ? 1 : 0}
[[ $1 == exec && $2 == -- ]] || exit 1
shift 2
export PATH="${root}/mise-tools:$PATH"
exec "$@"
`)
  }

  writeExecutable(join(bin, "ldd"), `#!/bin/bash
echo "ldd $*" >>"${log}"
if [[ ${!!withRelease.lddMissing} == true && $1 != */source/* ]]; then
  echo "libgtk-4.so.1 => not found"
else
  echo "libgtk-4.so.1 => /usr/lib/libgtk-4.so.1"
fi
`)

  if (withGum) {
    writeExecutable(
      join(bin, "gum"),
      `#!/bin/bash
echo "gum $*" >>"${log}"
exit 99
`,
    )
  }

  writeExecutable(
    join(bin, "sleep"),
    `#!/bin/bash
exit 0
`,
  )

  writeExecutable(
    join(bin, "hyprctl"),
    `#!/bin/bash
echo "hyprctl $*" >>"${log}"
if [[ "$*" == "-j layers" ]]; then echo '{"display":{"levels":{}}}'; fi
if [[ "$*" == "version -j" ]]; then
  printf '{"commit":"%s"}\\n' "\${ARESTA_TEST_RUNNING_HYPRLAND:-1111111111111111111111111111111111111111}"
fi
if [[ "$*" == "plugin list" && \${ARESTA_TEST_WINDOWS_LOADED:-0} == 1 ]]; then
  echo "Plugin aresta-windows by Aresta:"
fi
if [[ \${1:-} == plugin && \${2:-} == load ]]; then
  echo ok
fi
`,
  )

  writeExecutable(
    join(bin, "omarchy-shell"),
    `#!/bin/bash
echo "omarchy-shell $*" >>"${log}"
[[ ! -e $HOME/shell-down ]] || exit 1
case "$*" in
  "lock status") echo '{"locked":false,"pending":false,"secure":false,"requested":false,"sessionLocked":false}' ;;
  "shell ping") echo ok ;;
  "omarchy.polkit arestaStatus") echo ready ;;
  "shell listPlugins")
    jq '([.plugins[]?.id] | index("dev.momoi-labs.aresta.polkit") != null) as $a |
      [{id:"omarchy.polkit",enabled:($a|not)},{id:"dev.momoi-labs.aresta.polkit",clonedFrom:"omarchy.polkit",enabled:$a}]' "$HOME/.config/omarchy/shell.json" ;;
esac
`,
  )

  writeExecutable(join(bin, "omarchy-hyprland-session-locked"), "#!/bin/bash\nexit 1\n")
  writeExecutable(join(bin, "qs"), "#!/bin/bash\necho 'omarchy polkit agent registered'\n")
  writeExecutable(join(bin, "omarchy-plugin-validate"), "#!/bin/bash\nexit 0\n")

  writeExecutable(
    join(bin, "omarchy-plugin-list"),
    `#!/bin/bash
while IFS= read -r id; do
  [[ -n $id ]] && printf '%s enabled third-party service test\\n' "$id"
done <"${enabledFile}"
`,
  )

  writeExecutable(
    join(bin, "omarchy-plugin-enable"),
    `#!/bin/bash
echo "omarchy-plugin-enable $*" >>"${log}"
grep -qxF "$1" "${enabledFile}" || echo "$1" >>"${enabledFile}"
`,
  )

  writeExecutable(
    join(bin, "omarchy-plugin-disable"),
    `#!/bin/bash
echo "omarchy-plugin-disable $*" >>"${log}"
grep -vxF "$1" "${enabledFile}" >"${enabledFile}.tmp" || true
mv "${enabledFile}.tmp" "${enabledFile}"
`,
  )

  writeExecutable(
    join(bin, "omarchy-bar"),
    `#!/bin/bash
echo "omarchy-bar $*" >>"${log}"
cfg="${home}/.config/omarchy/shell.json"
if [[ \${1:-} == use ]]; then
  jq --arg id "$2" '.bar.id = $id' "$cfg" >"$cfg.tmp" && mv "$cfg.tmp" "$cfg"
elif [[ \${1:-} == reset ]]; then
  jq '.bar.id = "omarchy.bar"' "$cfg" >"$cfg.tmp" && mv "$cfg.tmp" "$cfg"
fi
`,
  )

  writeExecutable(
    join(bin, "omarchy-restart-shell"),
    `#!/bin/bash
echo "omarchy-restart-shell $*" >>"${log}"
rm -f "$HOME/shell-down"
`,
  )

  writeExecutable(
    join(bin, "systemctl"),
    `#!/bin/bash
echo "systemctl $*" >>"${log}"
`,
  )

  writeExecutable(
    join(bin, "gtk-update-icon-cache"),
    `#!/bin/bash
echo "gtk-update-icon-cache $*" >>"${log}"
`,
  )

  if (arch) {
    writeExecutable(
      join(bin, "uname"),
      `#!/bin/bash
if [[ \${1:-} == -m ]]; then
  echo "${arch}"
  exit 0
fi
exec "${resolveTool("uname")}" "$@"
`,
    )
  }

  let releaseBinary = null
  if (withRelease) {
    const releaseOpts = typeof withRelease === "object" ? withRelease : {}
    const releaseDir = join(root, "release")
    const stageDir = join(root, "stage")
    const pkg = `aresta-settings-v${packageVersion}-linux-x86_64`
    const archive = `${pkg}.tar.gz`
    const pkgDir = join(stageDir, pkg)
    mkdirSync(releaseDir, { recursive: true })
    mkdirSync(pkgDir, { recursive: true })
    releaseBinary = releaseOpts.binaryContent ?? "#!/bin/bash\necho prebuilt-aresta-settings\n"
    if (releaseOpts.legacy) {
      writeExecutable(join(pkgDir, "aresta-settings"), releaseBinary)
    } else {
      writePackage(pkgDir, releaseBinary)
      for (const file of ["aresta-settings", "aresta-auto", "aresta-shell-defaults"]) cpSync(join(repo, "scripts", file), join(pkgDir, file))
      if (releaseOpts.noBundle) rmSync(join(pkgDir, "nsh/bundle.nshc"))
      if (releaseOpts.symlink) {
        rmSync(join(pkgDir, "aresta-auto"))
        symlinkSync(join(repo, "scripts/aresta-auto"), join(pkgDir, "aresta-auto"))
      }
      if (releaseOpts.nonExecutable) chmodSync(join(pkgDir, "ArestaSettings"), 0o644)
    }
    writeFileSync(join(pkgDir, "LICENSE"), "MIT\n")
    const tarRun = spawnSync("tar", ["-C", stageDir, "-czf", join(releaseDir, archive), pkg], { encoding: "utf8" })
    if (tarRun.status !== 0) throw new Error(`tar failed: ${tarRun.stderr}`)
    const archiveHash = releaseOpts.badChecksum
      ? "0".repeat(64)
      : createHash("sha256").update(readFileSync(join(releaseDir, archive))).digest("hex")
    writeFileSync(join(releaseDir, "SHA256SUMS"), `${archiveHash}  ${archive}\n`)
    const expectedBase = `https://github.com/momoi-labs/aresta/releases/download/v${packageVersion}/`

    writeExecutable(
      join(bin, "curl"),
      `#!/bin/bash
echo "curl $*" >>"${log}"
out=""
url=""
while (( $# > 0 )); do
  case "$1" in
    -o)
      out="$2"
      shift 2
      ;;
    --proto | --connect-timeout | --max-time)
      shift 2
      ;;
    -*)
      shift
      ;;
    *)
      url="$1"
      shift
      ;;
  esac
done
prefix="${expectedBase}"
if [[ $url != "$prefix"* ]]; then
  echo "unexpected url: $url" >&2
  exit 22
fi
asset="\${url#"$prefix"}"
src="${releaseDir}/$asset"
if [[ ! -f $src ]]; then
  echo "missing asset: $asset" >&2
  exit 22
fi
cp "$src" "$out"
`,
    )

  }

  const hyprHeader = join(root, "hyprland-version.h")
  writeFileSync(hyprHeader, '#define GIT_COMMIT_HASH "1111111111111111111111111111111111111111"\n')

  const env = {
    HOME: home,
    PATH: `${bin}:${sysbin}`,
    ARESTA_BACKUP_DIR: backup,
    ARESTA_HYPRLAND_VERSION_HEADER: hyprHeader,
    TMPDIR: tmp,
    TERM: "dumb",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
  }

  const calls = () =>
    existsSync(log)
      ? readFileSync(log, "utf8")
          .split("\n")
          .map(line => line.trim())
          .filter(Boolean)
      : []
  const clearCalls = () => writeFileSync(log, "")
  const cleanup = () => rmSync(root, { recursive: true, force: true })

  return {
    root,
    repo: realpathSync(repo),
    home,
    backup,
    hyprHeader,
    tmp,
    bin,
    env,
    enabledFile,
    initialHypr,
    initialShell,
    releaseBinary,
    calls,
    clearCalls,
    cleanup,
  }
}

test("install.sh --help prints options and exits 0 without hyprland.lua", () => {
  const result = spawnSync("bash", [join(sourceRepo, "install.sh"), "--help"], {
    env: { HOME: "/nonexistent-home", PATH: process.env.PATH },
    encoding: "utf8",
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /--without-settings/)
  assert.match(result.stdout, /--build-from-source/)
  assert.match(result.stdout, /-y, --yes/)
  assert.match(result.stdout, /--help/)
})

test("install.sh rejects unknown options", () => {
  const result = spawnSync("bash", [join(sourceRepo, "install.sh"), "--bogus"], {
    env: { HOME: "/nonexistent-home", PATH: process.env.PATH },
    encoding: "utf8",
  })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /unknown option: --bogus/)
})

test("install can restart an idle shell before it needs plugin IPC", () => {
  const fx = createFixture()
  try {
    writeFileSync(join(fx.home, "shell-down"), "")
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    const calls = fx.calls()
    const restart = calls.findIndex(line => line.startsWith("omarchy-restart-shell"))
    assert.ok(restart >= 0 && restart < calls.indexOf("omarchy-shell shell rescanPlugins"))
    assert.ok(calls.includes("omarchy-shell omarchy.polkit arestaStatus"))
  } finally {
    fx.cleanup()
  }
})

test("fresh install links six plugins, activates Aresta authorization and installs Settings", () => {
  const fx = createFixture()
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    for (const [id, folder] of pluginMap) {
      const link = join(fx.home, ".config/omarchy/plugins", id)
      assert.equal(lstatSync(link).isSymbolicLink(), true, id)
      assert.equal(realpathSync(link), join(fx.repo, "plugins", folder), id)
    }

    assert.equal(realpathSync(join(fx.home, ".config/hypr/aresta.lua")), join(fx.repo, "hypr/aresta.lua"))
    assert.equal(
      readFileSync(join(fx.home, ".config/hypr/hyprland.lua"), "utf8"),
      'require("default.hypr.omarchy")\nrequire("hypr.aresta")\nrequire("default.hypr.toggles")\n',
    )
    const shell = JSON.parse(readFileSync(join(fx.home, ".config/omarchy/shell.json"), "utf8"))
    assert.equal(shell.bar.id, "dev.momoi-labs.aresta")
    assert.ok(shell.plugins.some(p => p.id === "dev.momoi-labs.aresta.polkit"))
    assert.ok(shell.disabledPlugins.includes("omarchy.polkit"))
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), true)
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-update")), true)
    assert.equal(existsSync(join(fx.home, settingsDesktop)), true)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), true)
    assert.equal(existsSync(join(fx.home, ".local/lib/aresta/aresta-windows.so")), true)
    assert.equal(
      readFileSync(join(fx.home, ".local/lib/aresta/aresta-windows.hyprland"), "utf8").trim(),
      "1111111111111111111111111111111111111111",
    )
    assert.equal(
      realpathSync(join(fx.home, ".config/omarchy/hooks/post-update.d/aresta-update")),
      join(fx.repo, "hooks/aresta-post-update"),
    )
    assert.equal(
      realpathSync(join(fx.home, ".config/omarchy/hooks/post-boot.d/aresta-windows")),
      join(fx.repo, "hooks/aresta-post-boot"),
    )

    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("nsh package --target linux")))
    assert.ok(log.includes("omarchy-shell shell rescanPlugins"))
    assert.ok(log.includes("omarchy-plugin-enable dev.momoi-labs.aresta.menu"))
    assert.ok(log.includes("omarchy-plugin-enable dev.momoi-labs.aresta.switcher"))
    assert.ok(log.includes("omarchy-plugin-enable dev.momoi-labs.aresta.animations"))
    assert.ok(log.includes("omarchy-plugin-enable dev.momoi-labs.aresta.control-center"))
    assert.ok(log.includes("omarchy-plugin-enable dev.momoi-labs.aresta.dock"))
    assert.ok(log.includes("systemctl --user enable --now aresta-auto.timer"))
    assert.ok(log.includes("omarchy-restart-shell"))
  } finally {
    fx.cleanup()
  }
})

test("fresh install with --without-settings skips the Settings download and build", () => {
  const fx = createFixture({ withRelease: true, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    for (const [id, folder] of pluginMap) {
      const link = join(fx.home, ".config/omarchy/plugins", id)
      assert.equal(realpathSync(link), join(fx.repo, "plugins", folder), id)
    }

    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.equal(existsSync(join(fx.home, settingsDesktop)), false)
    assert.equal(existsSync(join(fx.home, settingsDir)), false)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), false)

    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("curl ")), false)
    assert.equal(log.some(line => line.startsWith("mise ")), false)
    assert.equal(log.some(line => line.startsWith("nsh ")), false)
    assert.equal(log.some(line => line.startsWith("systemctl ")), false)
    assert.ok(log.includes("omarchy-restart-shell"))
    assert.match(run.stdout, /--without-settings/)
    assert.match(run.stdout, /settings\.toml/)
  } finally {
    fx.cleanup()
  }
})

for (const piped of [false, true]) {
  test(`${piped ? "piped" : "direct"} install requires mise before any changes, even without Settings`, t => {
    const fx = createFixture({ withMise: false })
    t.after(fx.cleanup)
    const { remoteDir } = createBareRemote(fx)
    const target = join(fx.root, "data", "aresta")
    const script = join(fx.repo, "install.sh")
    const run = (...args) => spawnSync("bash", [...(piped ? ["-s", "--"] : [script]), ...args], {
      input: piped ? readFileSync(script) : undefined,
      env: { ...fx.env, ARESTA_DIR: target, ARESTA_REPO_URL: remoteDir },
      encoding: "utf8",
    })

    const help = run("--help")
    assert.equal(help.status, 0, help.stderr)
    assert.match(help.stdout, /require mise/)
    assert.match(help.stdout, /latest published\s+GitHub Release/)
    assert.match(help.stdout, /mise installs the nsh version in mise\.toml/)
    assert.match(run("--bogus").stderr, /unknown option: --bogus/)
    for (const args of [[], ["--without-settings"]]) {
      const result = run(...args)
      assert.equal(result.status, 1)
      assert.match(result.stderr, /mise is required to install Aresta/)
      assert.match(result.stderr, /https:\/\/mise\.jdx\.dev/)
    }
    assert.equal(existsSync(dirname(target)), false)
    assert.equal(existsSync(join(fx.home, ".local")), false)
    assert.equal(readFileSync(join(fx.home, ".config/hypr/hyprland.lua"), "utf8"), fx.initialHypr)
    assert.equal(readFileSync(join(fx.home, ".config/omarchy/shell.json"), "utf8"), fx.initialShell)
    assert.deepEqual(readdirSync(fx.backup), [])
    assert.deepEqual(fx.calls(), [])
  })
}

test("upgrade from old-layout symlinks re-links all 6 plugins into plugins/ and rescans", () => {
  const fx = createFixture()
  try {
    const pluginsRoot = join(fx.home, ".config/omarchy/plugins")
    mkdirSync(pluginsRoot, { recursive: true })
    for (const [id, , legacyRel] of pluginMap) {
      const target = legacyRel ? join(fx.repo, legacyRel) : fx.repo
      symlinkSync(target, join(pluginsRoot, id))
    }

    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    for (const [id, folder] of pluginMap) {
      const link = join(pluginsRoot, id)
      assert.equal(lstatSync(link).isSymbolicLink(), true, id)
      assert.equal(realpathSync(link), join(fx.repo, "plugins", folder), id)
    }
    assert.equal(existsSync(join(fx.repo, "bar")), false)
    assert.ok(fx.calls().includes("omarchy-shell shell rescanPlugins"))
  } finally {
    fx.cleanup()
  }
})

test("foreign symlink outside repo is refused before mutating anything", () => {
  const fx = createFixture()
  try {
    const foreign = join(fx.root, "foreign-plugin")
    mkdirSync(foreign, { recursive: true })
    const pluginsRoot = join(fx.home, ".config/omarchy/plugins")
    mkdirSync(pluginsRoot, { recursive: true })
    const foreignLink = join(pluginsRoot, "dev.momoi-labs.aresta.dock")
    symlinkSync(foreign, foreignLink)

    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.notEqual(run.status, 0)
    assert.match(run.stderr, /already exists and is not a link/)

    assert.equal(readFileSync(join(fx.home, ".config/hypr/hyprland.lua"), "utf8"), fx.initialHypr)
    assert.equal(readFileSync(join(fx.home, ".config/omarchy/shell.json"), "utf8"), fx.initialShell)
    assert.equal(existsSync(join(fx.home, ".config/hypr/aresta.lua")), false)
    const authorization = join(pluginsRoot, "dev.momoi-labs.aresta.polkit")
    symlinkSync(foreign, authorization)
    const conflict = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.notEqual(conflict.status, 0)
    assert.match(conflict.stderr, /unmanaged authorization plugin/)
    assert.equal(readlinkSync(authorization), foreign)
    assert.equal(existsSync(join(pluginsRoot, "dev.momoi-labs.aresta")), false)
    assert.equal(readlinkSync(foreignLink), foreign)
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.deepEqual(fx.calls(), [])
  } finally {
    fx.cleanup()
  }
})

test("uninstall.sh cleans up cleanly after a full with-settings install", () => {
  const fx = createFixture()
  try {
    const installRun = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(installRun.status, 0, installRun.stderr)
    fx.clearCalls()

    const uninstallRun = spawnSync("bash", [join(fx.repo, "uninstall.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(uninstallRun.status, 0, uninstallRun.stderr)

    for (const [id] of pluginMap) {
      assert.equal(existsSync(join(fx.home, ".config/omarchy/plugins", id)), false, id)
    }
    assert.equal(existsSync(join(fx.home, ".config/hypr/aresta.lua")), false)
    assert.equal(readFileSync(join(fx.home, ".config/hypr/hyprland.lua"), "utf8"), fx.initialHypr)
    assert.equal(JSON.parse(readFileSync(join(fx.home, ".config/omarchy/shell.json"), "utf8")).bar.id, "omarchy.bar")
    assert.equal(existsSync(join(fx.home, ".config/omarchy/themes/aresta-light")), false)
    assert.equal(existsSync(join(fx.home, ".config/omarchy/themes/aresta-dark")), false)
    assert.equal(existsSync(join(fx.home, ".config/omarchy/hooks/theme-set.d/aresta-wallpaper")), false)
    assert.equal(existsSync(join(fx.home, ".config/omarchy/hooks/post-update.d/aresta-update")), false)
    assert.equal(existsSync(join(fx.home, ".config/omarchy/hooks/post-boot.d/aresta-windows")), false)
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-update")), false)
    assert.equal(existsSync(join(fx.home, settingsDesktop)), false)
    assert.equal(existsSync(join(fx.home, settingsDir)), false)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), false)
    assert.equal(existsSync(join(fx.home, ".local/lib/aresta/aresta-windows.so")), false)
    assert.equal(existsSync(join(fx.home, ".local/lib/aresta/aresta-windows.hyprland")), false)

    const log = fx.calls()
    assert.ok(log.includes("omarchy-plugin-disable dev.momoi-labs.aresta.menu"))
    assert.ok(log.includes("omarchy-plugin-disable dev.momoi-labs.aresta.control-center"))
    assert.ok(log.includes("omarchy-plugin-disable dev.momoi-labs.aresta.dock"))
    assert.ok(log.includes("omarchy-plugin-disable dev.momoi-labs.aresta.animations"))
    assert.ok(log.includes("omarchy-plugin-disable dev.momoi-labs.aresta.switcher"))
    assert.ok(log.includes("omarchy-shell shell rescanPlugins"))
    assert.ok(log.includes("systemctl --user disable --now aresta-auto.timer"))
    assert.ok(log.includes("systemctl --user daemon-reload"))
    assert.ok(log.includes("hyprctl reload"))
  } finally {
    fx.cleanup()
  }
})

test("uninstall.sh cleans up cleanly after a without-settings install", () => {
  const fx = createFixture()
  try {
    const installRun = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], { env: fx.env, encoding: "utf8" })
    assert.equal(installRun.status, 0, installRun.stderr)
    fx.clearCalls()

    const uninstallRun = spawnSync("bash", [join(fx.repo, "uninstall.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(uninstallRun.status, 0, uninstallRun.stderr)

    for (const [id] of pluginMap) {
      assert.equal(existsSync(join(fx.home, ".config/omarchy/plugins", id)), false, id)
    }
    assert.equal(existsSync(join(fx.home, ".config/hypr/aresta.lua")), false)
    assert.equal(readFileSync(join(fx.home, ".config/hypr/hyprland.lua"), "utf8"), fx.initialHypr)

    const log = fx.calls()
    assert.ok(log.includes("omarchy-plugin-disable dev.momoi-labs.aresta.switcher"))
    assert.ok(log.includes("omarchy-shell shell rescanPlugins"))
    assert.equal(log.some(line => line.startsWith("systemctl ")), false)
    assert.ok(log.includes("hyprctl reload"))
  } finally {
    fx.cleanup()
  }
})

test("uninstall.sh removes old-layout symlinks and disables switcher", () => {
  const fx = createFixture()
  try {
    const pluginsRoot = join(fx.home, ".config/omarchy/plugins")
    mkdirSync(pluginsRoot, { recursive: true })
    for (const [id, , legacyRel] of pluginMap) {
      const target = legacyRel ? join(fx.repo, legacyRel) : fx.repo
      symlinkSync(target, join(pluginsRoot, id))
    }
    writeFileSync(fx.enabledFile, "dev.momoi-labs.aresta.switcher\ndev.momoi-labs.aresta.menu\n")

    const uninstallRun = spawnSync("bash", [join(fx.repo, "uninstall.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(uninstallRun.status, 0, uninstallRun.stderr)

    for (const [id] of pluginMap) {
      assert.throws(() => lstatSync(join(pluginsRoot, id)), { code: "ENOENT" }, id)
    }
    const log = fx.calls()
    assert.ok(log.includes("omarchy-plugin-disable dev.momoi-labs.aresta.switcher"))
    assert.ok(log.includes("omarchy-plugin-disable dev.momoi-labs.aresta.menu"))
    assert.ok(log.includes("omarchy-shell shell rescanPlugins"))
  } finally {
    fx.cleanup()
  }
})

test("fresh install uses mise when nsh is missing on PATH", () => {
  const fx = createFixture()
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), true)

    const log = fx.calls()
    const mise = log.filter(line => line.startsWith("mise "))
    assert.deepEqual(mise.slice(0, 2), [`mise trust ${join(fx.repo, "mise.toml")}`, "mise install"])
    assert.ok(mise[2].startsWith("mise exec -- bash scripts/package-settings.sh "))
    assert.ok(log.some(line => line.startsWith("nsh package --target linux")))
    assert.match(run.stdout, /Building  aresta-settings/)
  } finally {
    fx.cleanup()
  }
})

test("failed mise install warns and continues without running the packager", t => {
  const fx = createFixture({ miseInstallFails: true })
  t.after(fx.cleanup)
  const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--build-from-source"], { env: fx.env, encoding: "utf8" })
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.stderr, /aresta-settings failed to build/)
  assert.ok(fx.calls().includes("mise install"))
  assert.equal(fx.calls().some(line => line.startsWith("mise exec ")), false)
  assert.equal(existsSync(join(fx.home, settingsDir)), false)
  assertAllTenLinks(fx.home, fx.repo)
})

test("failed aresta-settings build via mise warns and still installs all plugins", () => {
  const fx = createFixture({ nshFails: true })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    for (const [id, folder] of pluginMap) {
      assert.equal(realpathSync(join(fx.home, ".config/omarchy/plugins", id)), join(fx.repo, "plugins", folder), id)
    }
    assert.match(run.stderr, /Warning  aresta-settings failed to build/)
    assert.match(run.stderr, /nsh-failure-marker/)
    assert.match(run.stderr, /hint:/)
    assert.match(run.stdout, /Finished  in /)
  } finally {
    fx.cleanup()
  }
})

test("install.sh uses precompiled shaders without overwriting tracked qsb files and compiles when missing", () => {
  const fx = createFixture({ withQsb: true })
  try {
    const precompiled = join(fx.repo, "plugins/animations/shaders/katana.frag.qsb")
    const before = readFileSync(precompiled)
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(run.status, 0, run.stderr)
    assert.match(run.stdout, /Shaders  precompiled \(\.frag\.qsb\)/)
    assert.equal(fx.calls().some(line => line.startsWith("qsb ")), false)
    assert.deepEqual(readFileSync(precompiled), before)

    fx.clearCalls()
    rmSync(precompiled)
    const rebuild = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(rebuild.status, 0, rebuild.stderr)
    assert.match(rebuild.stdout, /Shaders  compiled \(\.frag\.qsb\)/)
    assert.ok(fx.calls().some(line => line.startsWith("qsb ")))
    assert.equal(existsSync(precompiled), true)
  } finally {
    fx.cleanup()
  }
})

test("install.sh logs quietly by default and streams build output with --verbose", () => {
  const fx = createFixture()
  try {
    const quiet = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(quiet.status, 0, quiet.stderr)
    assert.doesNotMatch(quiet.stdout, /make-verbose-marker/)
    assert.doesNotMatch(quiet.stdout, /nsh-verbose-marker/)
    const installLog = readFileSync(join(fx.backup, "install.log"), "utf8")
    assert.match(installLog, /make-verbose-marker/)
    assert.match(installLog, /nsh-verbose-marker/)
    assert.match(quiet.stdout, /◆ Aresta — A crafted desktop, with rounded edges\./)
    assert.match(quiet.stdout, /Finished  in \d+\.\ds/)
    assert.match(quiet.stdout, /hint  Super\+Space \(Search\) · Super\+Tab \(Switcher\) · Backups: /)

    const verbose = spawnSync("bash", [join(fx.repo, "install.sh"), "--verbose"], { env: fx.env, encoding: "utf8" })
    assert.equal(verbose.status, 0, verbose.stderr)
    assert.match(verbose.stdout, /make-verbose-marker/)
    assert.match(verbose.stdout, /nsh-verbose-marker/)
  } finally {
    fx.cleanup()
  }
})

test("install.sh produces ANSI-free output and skips gum when NO_COLOR is set or piped", () => {
  const fx = createFixture({ withGum: true })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], {
      env: { ...fx.env, TERM: "xterm-256color", NO_COLOR: "1" },
      encoding: "utf8",
    })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(/\x1b\[/.test(run.stdout), false)
    assert.equal(/\x1b\[/.test(run.stderr), false)
    assert.equal(fx.calls().some(line => line.startsWith("gum ")), false)
  } finally {
    fx.cleanup()
  }
})

test("fresh install downloads and verifies prebuilt aresta-settings on x86_64 without running nsh", () => {
  const fx = createFixture({ withRelease: true, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(run.stderr, "")

    const installedBin = join(fx.home, settingsDir, "ArestaSettings")
    assert.equal(existsSync(installedBin), true)
    assert.equal(readFileSync(installedBin, "utf8"), fx.releaseBinary)
    assert.equal(existsSync(join(fx.home, settingsDesktop)), true)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), true)

    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("curl ") && line.includes("SHA256SUMS")))
    assert.ok(log.some(line => line.startsWith("curl ") && line.includes(`aresta-settings-v${packageVersion}-linux-x86_64.tar.gz`)))
    assert.ok(log.some(line => line.startsWith("ldd ")))
    assert.equal(log.some(line => line.startsWith("nsh ")), false)
    assert.equal(log.some(line => line.startsWith("mise ")), false)
    assert.match(run.stdout, new RegExp(`Downloading  aresta-settings v${packageVersion.replace(/\./g, "\\.")}`))
    assert.deepEqual(readdirSync(fx.tmp), [])
  } finally {
    fx.cleanup()
  }
})

test("checksum mismatch falls back to a mise build without standalone nsh", () => {
  const fx = createFixture({ withRelease: { badChecksum: true }, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    const installedBin = join(fx.home, settingsDir, "ArestaSettings")
    assert.equal(existsSync(installedBin), true)
    assert.notEqual(readFileSync(installedBin, "utf8"), fx.releaseBinary)

    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("curl ")))
    assert.ok(log.includes("mise install"))
    assert.ok(log.some(line => line.startsWith("nsh package --target linux")))
    assert.match(run.stderr, new RegExp(`Warning  aresta-settings v${packageVersion.replace(/\./g, "\\.")} download failed; falling back to source build`))
    assert.deepEqual(readdirSync(fx.tmp), [])
  } finally {
    fx.cleanup()
  }
})

test("missing shared library from ldd warns and falls back to nsh source build", () => {
  const fx = createFixture({ withRelease: { lddMissing: true }, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    const installedBin = join(fx.home, settingsDir, "ArestaSettings")
    assert.equal(existsSync(installedBin), true)
    assert.notEqual(readFileSync(installedBin, "utf8"), fx.releaseBinary)

    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("ldd ")))
    assert.ok(log.some(line => line.startsWith("nsh package --target linux")))
    assert.match(run.stderr, new RegExp(`Warning  aresta-settings v${packageVersion.replace(/\./g, "\\.")} download failed; falling back to source build`))
    assert.deepEqual(readdirSync(fx.tmp), [])
  } finally {
    fx.cleanup()
  }
})

test("--build-from-source skips download and uses mise even with a standalone nsh", () => {
  const fx = createFixture({ withRelease: true, arch: "x86_64" })
  try {
    writeExecutable(join(fx.bin, "nsh"), "#!/bin/bash\nexit 1\n")
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--build-from-source"], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(run.stderr, "")

    const installedBin = join(fx.home, settingsDir, "ArestaSettings")
    assert.equal(existsSync(installedBin), true)
    assert.notEqual(readFileSync(installedBin, "utf8"), fx.releaseBinary)

    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("curl ")), false)
    assert.ok(log.some(line => line.startsWith("ldd ")))
    assert.ok(log.some(line => line.startsWith("nsh package --target linux")))
  } finally {
    fx.cleanup()
  }
})

test("non-x86_64 architecture skips download and builds from source", () => {
  const fx = createFixture({ withRelease: true, arch: "aarch64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(run.stderr, "")

    const installedBin = join(fx.home, settingsDir, "ArestaSettings")
    assert.equal(existsSync(installedBin), true)
    assert.notEqual(readFileSync(installedBin, "utf8"), fx.releaseBinary)

    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("curl ")), false)
    assert.ok(log.some(line => line.startsWith("ldd ")))
    assert.ok(log.some(line => line.startsWith("nsh package --target linux")))
  } finally {
    fx.cleanup()
  }
})

test("upgrading Settings keeps the legacy dock position and removes duplicate Settings pins", t => {
  const fx = createFixture({ withRelease: true, arch: "x86_64" })
  t.after(fx.cleanup)
  const config = join(fx.home, ".config/omarchy/shell.json")
  const dock = { autohide: true, pinned: [settingsId, "files", "aresta-settings", "terminal", settingsId, "files"] }
  const shell = { ...JSON.parse(fx.initialShell), dock, theme: "dark" }
  writeFileSync(config, JSON.stringify(shell))
  const install = (...args) => {
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--yes", ...args], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    return JSON.parse(readFileSync(config, "utf8"))
  }
  const before = install("--without-settings")
  assert.deepEqual(before.dock, dock)
  const after = install()
  assert.deepEqual(after, { ...before, dock: { ...dock, pinned: ["files", settingsId, "terminal", "files"] } })
})

for (const readOnly of [false, true]) {
  test(`Settings upgrade preserves a symlink to a ${readOnly ? "read-only" : "writable"} shell.json`, t => {
    const fx = createFixture({ withRelease: true, arch: "x86_64" })
    t.after(fx.cleanup)
    const install = (...args) => {
      const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--yes", ...args], { env: fx.env, encoding: "utf8" })
      assert.equal(run.status, 0, run.stderr)
      return run
    }
    install("--without-settings")
    const config = join(fx.home, ".config/omarchy/shell.json")
    const target = join(fx.home, "dotfiles.json")
    const shell = JSON.parse(readFileSync(config, "utf8"))
    assert.equal(shell.bar.id, "dev.momoi-labs.aresta")
    shell.dock = { pinned: ["files", "aresta-settings"] }
    const mode = readOnly ? 0o444 : 0o640
    writeFileSync(target, JSON.stringify(shell))
    chmodSync(target, mode)
    rmSync(config)
    symlinkSync("../../dotfiles.json", config)
    fx.clearCalls()

    const run = install()
    assert.match(run.stdout, /Finished/)
    assert.ok(fx.calls().includes("omarchy-shell omarchy.polkit arestaStatus"))
    assert.equal(readlinkSync(config), "../../dotfiles.json")
    assert.equal(lstatSync(target).mode & 0o777, mode)
    if (readOnly) assert.match(run.stderr, /Warning\s+.*Settings dock pin/)
    else shell.dock.pinned[1] = settingsId
    assert.deepEqual(JSON.parse(readFileSync(target, "utf8")), shell)
  })
}

test("upgrading Qt and development installs replaces the runner, launcher and Auto command", t => {
  const fx = createFixture({ withRelease: true, arch: "x86_64" })
  t.after(fx.cleanup)
  const bin = join(fx.home, ".local/bin/aresta-settings")
  const legacy = join(fx.home, ".local/share/applications/aresta-settings.desktop")
  const dev = join(fx.home, ".local/share/applications/dev.momoilabs.aresta.settings.desktop")
  const desktop = join(fx.home, settingsDesktop)
  const state = join(fx.home, ".local/state/aresta")
  mkdirSync(join(fx.home, ".local/bin"), { recursive: true })
  mkdirSync(join(fx.home, ".local/share/applications"), { recursive: true })
  writeExecutable(bin, "#!/bin/bash\nexit 42\n")
  writeFileSync(legacy, `[Desktop Entry]\nName=Aresta Settings\nExec=${bin}\nStartupWMClass=aresta-settings\n`)
  for (const file of [dev, desktop]) writeFileSync(file, "X-NSH-Development=true\n")
  const execute = (command, ...args) => {
    const result = spawnSync(command, args, { env: fx.env, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  }
  execute("bash", join(fx.repo, "install.sh"), "--yes")
  assert.equal(existsSync(legacy), false)
  assert.equal(existsSync(dev), false)
  const entry = readFileSync(desktop, "utf8").split("\n")
  for (const field of ["Name=Aresta Settings", "Icon=dev.momoi-labs.aresta", `StartupWMClass=${settingsId}`, `Exec=${bin}`]) assert.ok(entry.includes(field))
  assert.ok(!entry.includes("X-NSH-Development=true"))
  assert.equal(execute(bin), "prebuilt-aresta-settings\n")
  assert.equal(readFileSync(join(fx.home, settingsDir, "nsh/bundle.nshc"), "utf8"), "bytecode")
  assert.ok(existsSync(join(fx.home, settingsDir, "nsh/assets/assets/icons/appearance.svg")))
  assert.ok(readFileSync(join(fx.home, ".config/systemd/user/aresta-auto.service"), "utf8").includes(`ExecStart=${bin} --auto`))
  writeFileSync(join(state, "auto-transition"), "123\n")
  execute(bin, "--auto")
  assert.equal(readFileSync(join(state, "auto-status"), "utf8"), "")
  assert.equal(readFileSync(join(state, "auto-transition"), "utf8"), "123\n")
  execute(bin, "--auto", "--force")
  assert.equal(existsSync(join(state, "auto-transition")), false)
  writeFileSync(join(fx.home, settingsDir, "stale"), "")
  writeFileSync(legacy, "Name=Unrelated\nExec=other\n")
  writeFileSync(dev, "Name=Unrelated\n")
  execute("bash", join(fx.repo, "install.sh"), "--build-from-source", "--yes")
  assert.equal(execute(bin, "--example"), "source --example\n")
  assert.equal(existsSync(join(fx.home, settingsDir, "stale")), false)
  execute("bash", join(fx.repo, "uninstall.sh"))
  for (const file of [legacy, dev]) assert.match(readFileSync(file, "utf8"), /Unrelated/)
  for (const file of [bin, desktop, join(fx.home, settingsDir)]) assert.equal(existsSync(file), false)
})

for (const component of ["nsh", "nsh/app.json"]) {
  test(`install and uninstall preserve an unrelated Settings directory with a symlinked ${component}`, t => {
    const fx = createFixture()
    t.after(fx.cleanup)
    const dir = join(fx.home, settingsDir)
    const link = join(dir, component)
    const target = join(fx.root, "source", component)
    mkdirSync(dirname(link), { recursive: true })
    symlinkSync(target, link)
    writeFileSync(join(dir, "unrelated"), "keep")
    const manifest = readFileSync(join(dir, "nsh/app.json"), "utf8")
    for (const script of ["install.sh", "uninstall.sh"]) {
      const run = spawnSync("bash", [join(fx.repo, script)], { env: fx.env, encoding: "utf8" })
      if (script === "install.sh") {
        assert.notEqual(run.status, 0)
        assert.match(run.stderr, /unmanaged settings directory/)
      } else assert.equal(run.status, 0, run.stderr)
      assert.equal(readlinkSync(link), target)
      assert.equal(readFileSync(join(dir, "unrelated"), "utf8"), "keep")
      assert.equal(readFileSync(join(dir, "nsh/app.json"), "utf8"), manifest)
    }
  })
}

test("install and uninstall leave symlinked Settings desktop entries alone", t => {
  const fx = createFixture()
  t.after(fx.cleanup)
  const applications = join(fx.home, ".local/share/applications")
  const target = join(fx.home, "user.desktop")
  const names = ["aresta-settings.desktop", "dev.momoilabs.aresta.settings.desktop", `${settingsId}.desktop`]
  mkdirSync(applications, { recursive: true })
  writeFileSync(target, "Name=Aresta Settings\nExec=aresta-settings\nX-NSH-Development=true\n")
  for (const name of names) symlinkSync(target, join(applications, name))
  const install = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
  assert.notEqual(install.status, 0)
  assert.match(install.stderr, /unmanaged desktop entry/)
  const uninstall = spawnSync("bash", [join(fx.repo, "uninstall.sh")], { env: fx.env, encoding: "utf8" })
  assert.equal(uninstall.status, 0, uninstall.stderr)
  for (const name of names) assert.equal(readlinkSync(join(applications, name)), target)
})

for (const failure of ["launcher", "desktop"]) {
  test(`a failed Settings ${failure} install restores the old package and desktop entries`, t => {
    const fx = createFixture()
    t.after(fx.cleanup)
    const dir = join(fx.home, settingsDir)
    const bin = join(fx.home, ".local/bin/aresta-settings")
    const desktop = join(fx.home, settingsDesktop)
    const legacy = join(fx.home, ".local/share/applications/aresta-settings.desktop")
    const dev = join(fx.home, ".local/share/applications/dev.momoilabs.aresta.settings.desktop")
    cpSync(join(fx.root, "source"), dir, { recursive: true })
    writeFileSync(join(dir, "nsh/bundle.nshc"), "old bundle")
    mkdirSync(join(fx.home, ".local/bin"), { recursive: true })
    mkdirSync(join(fx.home, ".local/share/applications"), { recursive: true })
    writeExecutable(bin, "#!/bin/bash\nexit 42\n")
    writeFileSync(legacy, "Name=Aresta Settings\nExec=aresta-settings\n")
    for (const file of [desktop, dev]) writeFileSync(file, "X-NSH-Development=true\n")
    writeExecutable(join(fx.bin, "install"), `#!/bin/bash
"${resolveTool("install")}" "$@" || exit 1
if [[ \${!#} == "${failure === "launcher" ? bin : desktop}" ]]; then
  echo "injected install failure" >&2
  exit 1
fi
`)
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--yes"], { env: fx.env, encoding: "utf8" })
    assert.notEqual(run.status, 0)
    assert.match(run.stderr, /injected install failure/)
    assert.equal(readFileSync(join(dir, "nsh/bundle.nshc"), "utf8"), "old bundle")
    assert.match(readFileSync(bin, "utf8"), /exit 42/)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), false)
    assert.match(readFileSync(legacy, "utf8"), /Exec=aresta-settings/)
    for (const file of [desktop, dev]) assert.equal(readFileSync(file, "utf8"), "X-NSH-Development=true\n")
  })
}

for (const failMove of [false, true]) {
  test(`Settings upgrade without mv --exchange ${failMove ? "rolls back a failed move" : "replaces the package"}`, t => {
    const fx = createFixture()
    t.after(fx.cleanup)
    const dir = join(fx.home, settingsDir)
    cpSync(join(fx.root, "source"), dir, { recursive: true })
    writeFileSync(join(dir, "nsh/bundle.nshc"), "old bundle")
    writeExecutable(join(fx.bin, "mv"), `#!/bin/bash
if [[ $2 == --exchange ]]; then
  echo "$3" >"${fx.root}/stage"
  exit 1
fi
if [[ ${failMove} == true && $3 == "${dir}" && $2 == "$(cat "${fx.root}/stage")" ]]; then
  echo "injected move failure" >&2
  exit 1
fi
exec "${resolveTool("mv")}" "$@"
`)
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--yes"], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, failMove ? 1 : 0, run.stderr)
    assert.ok(existsSync(join(fx.root, "stage")))
    if (failMove) assert.match(run.stderr, /injected move failure/)
    assert.equal(readFileSync(join(dir, "nsh/bundle.nshc"), "utf8"), failMove ? "old bundle" : "bytecode")
    assert.deepEqual(readdirSync(join(dir, "..")).filter(name => name.startsWith("settings.")), [])
  })
}

for (const problem of ["legacy", "noBundle", "nonExecutable", "symlink"]) {
  test(`rejects a verified but unusable Settings archive (${problem}) before installing`, t => {
    const fx = createFixture({ withRelease: { [problem]: true }, arch: "x86_64" })
    t.after(fx.cleanup)
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    assert.match(run.stderr, /falling back to source build/)
    assert.ok(fx.calls().some(line => line.startsWith("nsh package --target linux")))
    assert.match(readFileSync(join(fx.home, settingsDir, "ArestaSettings"), "utf8"), /source/)
  })
}

test("failed packaging preserves the existing Settings installation", t => {
  const fx = createFixture({ withRelease: { badChecksum: true }, nshFails: true, arch: "x86_64" })
  t.after(fx.cleanup)
  const bin = join(fx.home, ".local/bin/aresta-settings")
  const legacy = join(fx.home, ".local/share/applications/aresta-settings.desktop")
  mkdirSync(join(fx.home, ".local/bin"), { recursive: true })
  mkdirSync(join(fx.home, ".local/share/applications"), { recursive: true })
  writeExecutable(bin, "#!/bin/bash\nexit 42\n")
  writeFileSync(legacy, `Name=Aresta Settings\nExec=${bin}\n`)
  const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--yes"], { env: fx.env, encoding: "utf8" })
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.stderr, /failed to build/)
  assert.match(readFileSync(bin, "utf8"), /exit 42/)
  assert.ok(existsSync(legacy))
  assert.equal(existsSync(join(fx.home, settingsDir)), false)
  const removed = spawnSync("bash", [join(fx.repo, "uninstall.sh")], { env: fx.env, encoding: "utf8" })
  assert.equal(removed.status, 0, removed.stderr)
  assert.equal(existsSync(legacy), false)
  assert.equal(existsSync(bin), false)
})

function createBareRemote(fx) {
  const remoteDir = join(fx.root, "remote.git")
  const gitEnv = {
    ...fx.env,
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  }
  const runGit = (args, cwd) => {
    const res = spawnSync("git", args, { cwd, env: gitEnv, encoding: "utf8" })
    if (res.status !== 0) {
      throw new Error(`git ${args.join(" ")} failed: ${res.stderr}`)
    }
    return res.stdout.trim()
  }

  runGit(["init", "--bare", "--initial-branch=main", remoteDir], fx.root)
  runGit(["init", "--initial-branch=main"], fx.repo)
  runGit(["add", "."], fx.repo)
  runGit(["commit", "-m", "initial"], fx.repo)
  runGit(["remote", "add", "origin", remoteDir], fx.repo)
  runGit(["push", "-u", "origin", "main"], fx.repo)

  const pushCommit = (relPath, content, message) => {
    writeFileSync(join(fx.repo, relPath), content)
    runGit(["add", relPath], fx.repo)
    runGit(["commit", "-m", message], fx.repo)
    runGit(["push", "origin", "main"], fx.repo)
    return runGit(["rev-parse", "HEAD"], fx.repo)
  }

  const publish = tag => {
    runGit(["tag", tag, "main"], remoteDir)
    writeExecutable(join(fx.bin, "curl"), `#!/bin/bash
echo "curl $*" >>"${fx.root}/calls.log"
printf 'HTTP/2 302\\r\\nlOcAtIoN: https://github.com/momoi-labs/aresta/releases/tag/${tag}\\r\\n\\r\\n'
`)
  }
  publish("v0.7.0")
  return { remoteDir, runGit, pushCommit, publish }
}

test("piped install checks out the published release instead of main or a newer unpublished tag", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit, pushCommit } = createBareRemote(fx)
    const release = runGit(["rev-parse", "v0.7.0"], remoteDir)
    pushCommit("unreleased", "newer than release", "unreleased")
    runGit(["tag", "v0.8.0", "main"], remoteDir)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")

    const run = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
      encoding: "utf8",
    })
    assert.equal(run.status, 0, run.stderr)
    assert.match(run.stdout, /Cloning/)
    assert.equal(existsSync(join(expectedDir, ".git")), true)

    assert.equal(fx.calls()[0], "curl -fsSI --proto =https --connect-timeout 15 https://github.com/momoi-labs/aresta/releases/latest")
    assert.equal(runGit(["rev-parse", "HEAD"], expectedDir), release)
    assert.equal(runGit(["branch", "--show-current"], expectedDir), "")
    assert.equal(runGit(["status", "--porcelain"], expectedDir), "")
    const resolvedDir = realpathSync(expectedDir)
    for (const [id, folder] of pluginMap) {
      const link = join(fx.home, ".config/omarchy/plugins", id)
      assert.equal(lstatSync(link).isSymbolicLink(), true, id)
      assert.equal(realpathSync(link), join(resolvedDir, "plugins", folder), id)
    }

    assert.equal(realpathSync(join(fx.home, ".config/hypr/aresta.lua")), join(resolvedDir, "hypr/aresta.lua"))
    assert.equal(realpathSync(join(fx.home, ".config/omarchy/themes/aresta-light")), join(resolvedDir, "themes/aresta-light"))
    assert.equal(realpathSync(join(fx.home, ".config/omarchy/themes/aresta-dark")), join(resolvedDir, "themes/aresta-dark"))
    assert.equal(realpathSync(join(fx.home, ".config/omarchy/hooks/theme-set.d/aresta-wallpaper")), join(resolvedDir, "hooks/aresta-wallpaper"))
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.equal(fx.calls().some(line => line.startsWith("nsh ")), false)
  } finally {
    fx.cleanup()
  }
})

function runPipedInstall(fx, env) {
  return spawnSync("bash", ["-s", "--", "--without-settings"], {
    input: readFileSync(join(fx.repo, "install.sh")),
    env: { ...fx.env, ...env },
    encoding: "utf8",
  })
}

test("piped install switches main to a release and upgrades a detached release checkout", t => {
  const fx = createFixture()
  t.after(fx.cleanup)
  const { remoteDir, runGit, pushCommit, publish } = createBareRemote(fx)
  const dir = join(fx.root, "aresta")
  const url = "https://example.org/aresta/releases/latest"
  const env = { ARESTA_DIR: dir, ARESTA_REPO_URL: remoteDir, ARESTA_LATEST_RELEASE_URL: url, ARESTA_REF: "" }
  const git = (...args) => runGit(args, dir)
  const checkRelease = tag => {
    const result = runPipedInstall(fx, env)
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /Updating/)
    assert.equal(git("branch", "--show-current"), "")
    assert.equal(git("rev-parse", "HEAD"), runGit(["rev-parse", tag], remoteDir))
    assert.equal(git("status", "--porcelain"), "")
  }

  pushCommit("development", "main only", "development")
  const first = runPipedInstall(fx, { ...env, ARESTA_REF: "main" })
  assert.equal(first.status, 0, first.stderr)
  assert.equal(git("branch", "--show-current"), "main")
  assert.equal(fx.calls().some(line => line.startsWith("curl ")), false)
  checkRelease("v0.7.0")
  assert.ok(fx.calls().includes(`curl -fsSI --proto =https --connect-timeout 15 ${url}`))
  pushCommit("released", "ready", "release")
  publish("v0.8.0")
  pushCommit("unreleased", "main only", "unreleased")
  checkRelease("v0.8.0")

  fx.clearCalls()
  const pinned = runPipedInstall(fx, { ...env, ARESTA_REF: "v0.7.0" })
  assert.equal(pinned.status, 0, pinned.stderr)
  assert.equal(git("rev-parse", "HEAD"), git("rev-parse", "v0.7.0"))
  assert.equal(fx.calls().some(line => line.startsWith("curl ")), false)
})

test("piped install rejects missing curl, failed lookups and invalid release redirects before cloning", t => {
  const fx = createFixture()
  t.after(fx.cleanup)
  const { remoteDir } = createBareRemote(fx)
  const curl = join(fx.bin, "curl")
  const dir = join(fx.root, "data", "aresta")
  const checkFailure = () => {
    const result = runPipedInstall(fx, { ARESTA_DIR: dir, ARESTA_REPO_URL: remoteDir })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /ARESTA_REF=main/)
    assert.equal(existsSync(dirname(dir)), false)
    assert.deepEqual(fx.calls(), [])
    return result.stderr
  }
  rmSync(curl)
  assert.match(checkFailure(), /curl is required/)
  writeExecutable(curl, "#!/bin/bash\nexit 22\n")
  checkFailure()
  for (const header of [
    "Content-Length: 0",
    "Location: https://github.com/momoi-labs/aresta/releases",
    "Location: /releases/tag/",
    "Location: /releases/tag/v..1",
    "Location: /releases/tag/v0.7.0/more",
    "Location: https://example.org/?url=/releases/tag/v0.7.0",
  ]) {
    writeExecutable(curl, `#!/bin/bash\necho "${header}"\n`)
    checkFailure()
  }
})

test("piped update refuses missing or moved release tags without switching commits", t => {
  const fx = createFixture()
  t.after(fx.cleanup)
  const { remoteDir, runGit, pushCommit, publish } = createBareRemote(fx)
  const dir = join(fx.root, "aresta")
  const env = { ARESTA_DIR: dir, ARESTA_REPO_URL: remoteDir }
  const first = runPipedInstall(fx, env)
  assert.equal(first.status, 0, first.stderr)
  const before = runGit(["rev-parse", "HEAD"], dir)
  pushCommit("development", "main only", "development")
  publish("v0.8.0")
  runGit(["tag", "-d", "v0.8.0"], remoteDir)
  runGit(["branch", "v0.8.0", "main"], remoteDir)
  const result = runPipedInstall(fx, env)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /release tag v0.8.0 not found/)
  assert.equal(runGit(["rev-parse", "HEAD"], dir), before)

  runGit(["tag", "v0.8.0", "HEAD"], dir)
  publish("v0.8.0")
  const moved = runPipedInstall(fx, env)
  assert.equal(moved.status, 1)
  assert.match(moved.stderr, /failed to fetch updates/)
  assert.equal(runGit(["rev-parse", "refs/tags/v0.8.0"], dir), before)
  assert.equal(runGit(["rev-parse", "HEAD"], dir), before)
})

test("ARESTA_REF=main fast-forwards a checkout with leftover Qt build files", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit, pushCommit } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    const env = {
      ...fx.env,
      ARESTA_REF: "main",
      XDG_DATA_HOME: xdgDataHome,
      ARESTA_REPO_URL: remoteDir,
    }

    const first = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env,
      encoding: "utf8",
    })
    assert.equal(first.status, 0, first.stderr)
    assert.match(first.stdout, /Cloning/)

    mkdirSync(join(expectedDir, "app/target/release"), { recursive: true })
    writeFileSync(join(expectedDir, "app/target/release/aresta-settings"), "old build")
    writeFileSync(join(expectedDir, "app/.qmlls.ini"), "old config")
    assert.equal(runGit(["status", "--porcelain"], expectedDir), "")
    const newHead = pushCommit("BOOTSTRAP_UPDATE_MARKER", "updated\n", "update marker")

    const second = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env,
      encoding: "utf8",
    })
    assert.equal(second.status, 0, second.stderr)
    assert.match(second.stdout, /Updating/)
    assert.equal(runGit(["rev-parse", "HEAD"], expectedDir), newHead)
    assert.equal(readFileSync(join(expectedDir, "BOOTSTRAP_UPDATE_MARKER"), "utf8"), "updated\n")

    const third = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env,
      encoding: "utf8",
    })
    assert.equal(third.status, 0, third.stderr)
    assert.match(third.stdout, /Updating/)
    assert.equal(runGit(["branch", "--show-current"], expectedDir), "main")
    assert.equal(fx.calls().some(line => line.startsWith("curl ")), false)
  } finally {
    fx.cleanup()
  }
})

test("piped install with --help prints usage and exits 0 without cloning", () => {
  const fx = createFixture()
  try {
    const { remoteDir } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")

    const run = spawnSync("bash", ["-s", "--", "--help"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
      encoding: "utf8",
    })
    assert.equal(run.status, 0, run.stderr)
    assert.match(run.stdout, /--without-settings/)
    assert.match(run.stdout, /--help/)
    assert.equal(existsSync(expectedDir), false)
  } finally {
    fx.cleanup()
  }
})

test("piped install refuses cleanly when ARESTA_DIR has uncommitted changes", () => {
  const fx = createFixture()
  try {
    const { remoteDir } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    const env = {
      ...fx.env,
      XDG_DATA_HOME: xdgDataHome,
      ARESTA_REPO_URL: remoteDir,
    }

    const first = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env,
      encoding: "utf8",
    })
    assert.equal(first.status, 0, first.stderr)

    const userEdit = join(expectedDir, "local-edit.txt")
    writeFileSync(userEdit, "keep me\n")

    const second = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env,
      encoding: "utf8",
    })
    assert.notEqual(second.status, 0)
    assert.match(second.stderr, /uncommitted changes/)
    assert.equal(readFileSync(userEdit, "utf8"), "keep me\n")
  } finally {
    fx.cleanup()
  }
})

test("piped install refuses cleanly when ARESTA_DIR is a non-git directory", () => {
  const fx = createFixture()
  try {
    const { remoteDir } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    mkdirSync(expectedDir, { recursive: true })
    const userFile = join(expectedDir, "important.txt")
    writeFileSync(userFile, "do not delete\n")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")

    const run = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
      encoding: "utf8",
    })
    assert.notEqual(run.status, 0)
    assert.match(run.stderr, /not a git repository/)
    assert.equal(readFileSync(userFile, "utf8"), "do not delete\n")
  } finally {
    fx.cleanup()
  }
})

test("direct ./install.sh inside a checkout installs from that repo without cloning to XDG_DATA_HOME/aresta", () => {
  const fx = createFixture()
  try {
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")

    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
      },
      encoding: "utf8",
    })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(existsSync(expectedDir), false)
    assert.doesNotMatch(run.stdout, /Cloning|Updating/)

    for (const [id, folder] of pluginMap) {
      assert.equal(realpathSync(join(fx.home, ".config/omarchy/plugins", id)), join(fx.repo, "plugins", folder), id)
    }
  } finally {
    fx.cleanup()
  }
})

function assertAllTenLinks(home, repoRoot) {
  const resolvedRoot = realpathSync(repoRoot)
  assert.equal(lstatSync(join(home, ".config/hypr/aresta.lua")).isSymbolicLink(), true)
  assert.equal(realpathSync(join(home, ".config/hypr/aresta.lua")), join(resolvedRoot, "hypr/aresta.lua"))
  for (const [id, folder] of pluginMap) {
    const link = join(home, ".config/omarchy/plugins", id)
    assert.equal(lstatSync(link).isSymbolicLink(), true, id)
    assert.equal(realpathSync(link), join(resolvedRoot, "plugins", folder), id)
  }
  assert.equal(lstatSync(join(home, ".config/omarchy/themes/aresta-light")).isSymbolicLink(), true)
  assert.equal(realpathSync(join(home, ".config/omarchy/themes/aresta-light")), join(resolvedRoot, "themes/aresta-light"))
  assert.equal(lstatSync(join(home, ".config/omarchy/themes/aresta-dark")).isSymbolicLink(), true)
  assert.equal(realpathSync(join(home, ".config/omarchy/themes/aresta-dark")), join(resolvedRoot, "themes/aresta-dark"))
  assert.equal(lstatSync(join(home, ".config/omarchy/hooks/theme-set.d/aresta-wallpaper")).isSymbolicLink(), true)
  assert.equal(
    realpathSync(join(home, ".config/omarchy/hooks/theme-set.d/aresta-wallpaper")),
    join(resolvedRoot, "hooks/aresta-wallpaper"),
  )
  assert.equal(lstatSync(join(home, ".config/omarchy/hooks/post-update.d/aresta-update")).isSymbolicLink(), true)
  assert.equal(
    realpathSync(join(home, ".config/omarchy/hooks/post-update.d/aresta-update")),
    join(resolvedRoot, "hooks/aresta-post-update"),
  )
  assert.equal(lstatSync(join(home, ".config/omarchy/hooks/post-boot.d/aresta-windows")).isSymbolicLink(), true)
  assert.equal(
    realpathSync(join(home, ".config/omarchy/hooks/post-boot.d/aresta-windows")),
    join(resolvedRoot, "hooks/aresta-post-boot"),
  )
}

function writeFakeGum(fx, { confirmExitCode, recordFile }) {
  writeExecutable(
    join(fx.bin, "gum"),
    `#!/bin/bash
tty_state="notty"
if [[ -t 0 && -t 1 && -t 2 ]]; then
  tty_state="tty"
fi
printf '%s|%s\\n' "$tty_state" "$*" >>"${recordFile}"
if [[ \${1:-} == confirm ]]; then
  exit ${confirmExitCode}
fi
exit 0
`,
  )
}

function readRecords(recordFile) {
  if (!existsSync(recordFile)) return []
  return readFileSync(recordFile, "utf8")
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean)
}

const scriptBin = resolveTool("script")

function shellQuote(arg) {
  return `'${String(arg).replace(/'/g, `'\\''`)}'`
}

function runInPty(cmd, args, { env, input = null } = {}) {
  let tmpDir = null
  try {
    const cmdLine = [cmd, ...args].map(shellQuote).join(" ")
    let shellCmd = cmdLine
    if (input !== null) {
      tmpDir = mkdtempSync(join(tmpdir(), "aresta-pty-"))
      const inputFile = join(tmpDir, "input")
      writeFileSync(inputFile, input)
      shellCmd = `cat ${shellQuote(inputFile)} 2>/dev/null | ${cmdLine}`
    }
    const res = spawnSync(scriptBin, ["-qefc", shellCmd, "/dev/null"], {
      env,
      input: "",
      encoding: "utf8",
    })
    if (res.error) throw res.error
    return { status: res.status, output: res.stdout ?? "", stderr: res.stderr ?? "" }
  } finally {
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true })
  }
}

test("piped install with --yes migrates all 10 symlinks from another checkout and preserves config", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit } = createBareRemote(fx)
    const oldCheckout = join(fx.root, "old-checkout")
    runGit(["clone", remoteDir, oldCheckout], fx.root)

    const initial = spawnSync("bash", [join(oldCheckout, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(initial.status, 0, initial.stderr)
    assertAllTenLinks(fx.home, oldCheckout)

    const settingsDir = join(fx.home, ".config/aresta")
    mkdirSync(settingsDir, { recursive: true })
    const settingsFile = join(settingsDir, "settings.toml")
    const settingsContent = "dock_autohide = true\nbar_height = 28\n"
    writeFileSync(settingsFile, settingsContent)
    const hyprBefore = readFileSync(join(fx.home, ".config/hypr/hyprland.lua"), "utf8")

    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    fx.clearCalls()

    const migrate = spawnSync("bash", ["-s", "--", "--yes", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
      encoding: "utf8",
    })
    assert.equal(migrate.status, 0, migrate.stderr)
    assert.match(migrate.stdout, /Cloning/)
    assert.match(migrate.stdout, /Migrating/)
    assertAllTenLinks(fx.home, expectedDir)
    assert.equal(readFileSync(settingsFile, "utf8"), settingsContent)
    assert.equal(readFileSync(join(fx.home, ".config/hypr/hyprland.lua"), "utf8"), hyprBefore)
    assert.ok(fx.calls().includes("omarchy-shell shell rescanPlugins"))
  } finally {
    fx.cleanup()
  }
})

test("piped migration in a PTY prompts once with gum confirm and migrates on Yes", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit } = createBareRemote(fx)
    const oldCheckout = join(fx.root, "old-checkout")
    runGit(["clone", remoteDir, oldCheckout], fx.root)

    const initial = spawnSync("bash", [join(oldCheckout, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(initial.status, 0, initial.stderr)

    const gumLog = join(fx.root, "gum-calls.log")
    writeFakeGum(fx, { confirmExitCode: 0, recordFile: gumLog })

    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")

    const res = runInPty("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
    })
    assert.equal(res.status, 0, res.output + res.stderr)
    assertAllTenLinks(fx.home, expectedDir)

    const records = readRecords(gumLog)
    assert.equal(records.length, 1)
    assert.ok(records[0].startsWith("tty|confirm "))
    assert.ok(records[0].includes(realpathSync(oldCheckout)))
    assert.ok(records[0].includes(expectedDir))
  } finally {
    fx.cleanup()
  }
})

test("piped migration in a PTY exits 0 without cloning or mutating when gum confirm returns No", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit } = createBareRemote(fx)
    const oldCheckout = join(fx.root, "old-checkout")
    runGit(["clone", remoteDir, oldCheckout], fx.root)

    const initial = spawnSync("bash", [join(oldCheckout, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(initial.status, 0, initial.stderr)

    const gumLog = join(fx.root, "gum-calls.log")
    writeFakeGum(fx, { confirmExitCode: 1, recordFile: gumLog })

    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    fx.clearCalls()

    const res = runInPty("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
    })
    assert.equal(res.status, 0, res.output + res.stderr)
    assert.match(res.output, /Skipping\s+update cancelled/)
    assert.equal(existsSync(expectedDir), false)
    assertAllTenLinks(fx.home, oldCheckout)
    assert.deepEqual(fx.calls(), [])

    const records = readRecords(gumLog)
    assert.equal(records.length, 1)
    assert.ok(records[0].startsWith("tty|confirm "))
  } finally {
    fx.cleanup()
  }
})

test("already-installed same checkout in a PTY asks once with gum confirm on Yes and skips the release update on No", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit, pushCommit, publish } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    const env = {
      ...fx.env,
      XDG_DATA_HOME: xdgDataHome,
      ARESTA_REPO_URL: remoteDir,
    }

    const first = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env,
      encoding: "utf8",
    })
    assert.equal(first.status, 0, first.stderr)
    const headBefore = runGit(["rev-parse", "HEAD"], expectedDir)
    const newHead = pushCommit("PTY_UPDATE_MARKER", "v2\n", "v2")

    publish("v0.8.0")

    const gumNoLog = join(fx.root, "gum-no.log")
    writeFakeGum(fx, { confirmExitCode: 1, recordFile: gumNoLog })
    fx.clearCalls()

    const declined = runInPty("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env,
    })
    assert.equal(declined.status, 0, declined.output + declined.stderr)
    assert.match(declined.output, /Skipping\s+update cancelled/)
    assert.equal(runGit(["rev-parse", "HEAD"], expectedDir), headBefore)
    assert.deepEqual(fx.calls(), [])
    const noRecords = readRecords(gumNoLog)
    assert.equal(noRecords.length, 1)
    assert.ok(noRecords[0].startsWith("tty|confirm "))
    assert.ok(noRecords[0].includes("already installed"))

    const gumYesLog = join(fx.root, "gum-yes.log")
    writeFakeGum(fx, { confirmExitCode: 0, recordFile: gumYesLog })
    fx.clearCalls()

    const accepted = runInPty("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env,
    })
    assert.equal(accepted.status, 0, accepted.output + accepted.stderr)
    assert.equal(runGit(["rev-parse", "HEAD"], expectedDir), newHead)
    assert.ok(fx.calls().includes("omarchy-restart-shell"))
    const yesRecords = readRecords(gumYesLog)
    assert.equal(yesRecords.length, 1)
    assert.ok(yesRecords[0].startsWith("tty|confirm "))
  } finally {
    fx.cleanup()
  }
})

test("direct ./install.sh on already-installed same checkout in a PTY prompts with gum confirm", () => {
  const fx = createFixture()
  try {
    const first = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(first.status, 0, first.stderr)

    const gumNoLog = join(fx.root, "gum-direct-no.log")
    writeFakeGum(fx, { confirmExitCode: 1, recordFile: gumNoLog })
    fx.clearCalls()

    const declined = runInPty("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: fx.env,
    })
    assert.equal(declined.status, 0, declined.output + declined.stderr)
    assert.match(declined.output, /Skipping\s+update cancelled/)
    assert.deepEqual(fx.calls(), [])
    assert.equal(readRecords(gumNoLog).length, 1)

    const gumYesLog = join(fx.root, "gum-direct-yes.log")
    writeFakeGum(fx, { confirmExitCode: 0, recordFile: gumYesLog })
    fx.clearCalls()

    const accepted = runInPty("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: fx.env,
    })
    assert.equal(accepted.status, 0, accepted.output + accepted.stderr)
    assert.ok(fx.calls().includes("omarchy-restart-shell"))
    assert.equal(readRecords(gumYesLog).length, 1)
  } finally {
    fx.cleanup()
  }
})

test("non-interactive piped migration without --yes refuses with --yes hint and does not clone", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit } = createBareRemote(fx)
    const oldCheckout = join(fx.root, "old-checkout")
    runGit(["clone", remoteDir, oldCheckout], fx.root)

    const initial = spawnSync("bash", [join(oldCheckout, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(initial.status, 0, initial.stderr)

    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    fx.clearCalls()

    const run = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
      encoding: "utf8",
    })
    assert.notEqual(run.status, 0)
    assert.match(run.stderr, /currently installed from/)
    assert.match(run.stderr, /--yes/)
    assert.equal(existsSync(expectedDir), false)
    assertAllTenLinks(fx.home, oldCheckout)
    assert.deepEqual(fx.calls(), [])
  } finally {
    fx.cleanup()
  }
})

test("broken dangling Aresta symlinks from a deleted checkout migrate cleanly with -y", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit } = createBareRemote(fx)
    const oldCheckout = join(fx.root, "deleted-checkout")
    runGit(["clone", remoteDir, oldCheckout], fx.root)

    const initial = spawnSync("bash", [join(oldCheckout, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(initial.status, 0, initial.stderr)
    rmSync(oldCheckout, { recursive: true, force: true })
    assert.equal(lstatSync(join(fx.home, ".config/hypr/aresta.lua")).isSymbolicLink(), true)
    assert.equal(existsSync(join(fx.home, ".config/hypr/aresta.lua")), false)

    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")

    const migrate = spawnSync("bash", ["-s", "--", "-y", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
      encoding: "utf8",
    })
    assert.equal(migrate.status, 0, migrate.stderr)
    assertAllTenLinks(fx.home, expectedDir)
  } finally {
    fx.cleanup()
  }
})

test("piped install refuses foreign symlink or regular file before cloning ARESTA_DIR even with --yes", () => {
  const fx = createFixture()
  try {
    const { remoteDir } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")

    const foreign = join(fx.root, "foreign-plugin")
    mkdirSync(foreign, { recursive: true })
    const pluginsRoot = join(fx.home, ".config/omarchy/plugins")
    mkdirSync(pluginsRoot, { recursive: true })
    const foreignLink = join(pluginsRoot, "dev.momoi-labs.aresta.dock")
    symlinkSync(foreign, foreignLink)

    const symRun = spawnSync("bash", ["-s", "--", "--yes", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
      encoding: "utf8",
    })
    assert.notEqual(symRun.status, 0)
    assert.match(symRun.stderr, /already exists and is not a link/)
    assert.equal(existsSync(expectedDir), false)
    assert.equal(readlinkSync(foreignLink), foreign)

    rmSync(foreignLink)
    const regularTarget = join(fx.home, ".config/hypr/aresta.lua")
    writeFileSync(regularTarget, "-- custom user file\n")

    const fileRun = spawnSync("bash", ["-s", "--", "--yes", "--without-settings"], {
      input: script,
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_REPO_URL: remoteDir,
      },
      encoding: "utf8",
    })
    assert.notEqual(fileRun.status, 0)
    assert.match(fileRun.stderr, /already exists and is not a link/)
    assert.equal(existsSync(expectedDir), false)
    assert.equal(readFileSync(regularTarget, "utf8"), "-- custom user file\n")
  } finally {
    fx.cleanup()
  }
})

test("install.sh defers aresta-windows.so install until after hyprctl reload when Hyprland ABI is pending restart", () => {
  const fx = createFixture()
  try {
    writeFileSync(fx.hyprHeader, '#define GIT_COMMIT_HASH "2222222222222222222222222222222222222222"\n')
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: { ...fx.env, ARESTA_TEST_RUNNING_HYPRLAND: "1111111111111111111111111111111111111111" },
      encoding: "utf8",
    })
    assert.equal(run.status, 0, run.stderr)
    assert.match(run.stdout, /activates after Hyprland restart/)
    assert.equal(existsSync(join(fx.home, ".local/lib/aresta/aresta-windows.so")), true)
    assert.equal(
      readFileSync(join(fx.home, ".local/lib/aresta/aresta-windows.hyprland"), "utf8").trim(),
      "2222222222222222222222222222222222222222",
    )
    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("hyprctl plugin unload")), false)
    assert.equal(log.some(line => line.startsWith("hyprctl plugin load")), false)
    assert.ok(log.includes("hyprctl reload"))
  } finally {
    fx.cleanup()
  }
})

test("aresta-update is a fast no-op when already on the latest release and aresta-windows.so is current", () => {
  const fx = createFixture()
  try {
    const { remoteDir } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    const install = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: { ...fx.env, XDG_DATA_HOME: xdgDataHome, ARESTA_REPO_URL: remoteDir },
      encoding: "utf8",
    })
    assert.equal(install.status, 0, install.stderr)
    fx.clearCalls()

    const updater = join(fx.home, ".local/bin/aresta-update")
    const update = spawnSync(updater, [], {
      env: { ...fx.env, XDG_DATA_HOME: xdgDataHome, ARESTA_TEST_WINDOWS_LOADED: "1" },
      encoding: "utf8",
    })
    assert.equal(update.status, 0, update.stderr)
    assert.match(update.stdout, /Up to date\s+Aresta v0\.7\.0/)
    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("make ")), false)
    assert.equal(log.includes("omarchy-restart-shell"), false)

    fx.clearCalls()
    const withSettings = spawnSync(updater, ["--with-settings"], {
      env: { ...fx.env, XDG_DATA_HOME: xdgDataHome, ARESTA_TEST_WINDOWS_LOADED: "1" },
      encoding: "utf8",
    })
    assert.equal(withSettings.status, 0, withSettings.stderr)
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), true)
  } finally {
    fx.cleanup()
  }
})

test("aresta-update upgrades checkout to a newer published release and runs install.sh", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit, pushCommit, publish } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    const install = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: { ...fx.env, XDG_DATA_HOME: xdgDataHome, ARESTA_REPO_URL: remoteDir },
      encoding: "utf8",
    })
    assert.equal(install.status, 0, install.stderr)

    const nextCommit = pushCommit("release-marker.txt", "v0.8.0\n", "release v0.8.0")
    publish("v0.8.0")
    fx.clearCalls()

    const updater = join(fx.home, ".local/bin/aresta-update")
    const update = spawnSync(updater, [], {
      env: { ...fx.env, XDG_DATA_HOME: xdgDataHome, ARESTA_TEST_WINDOWS_LOADED: "1" },
      encoding: "utf8",
    })
    assert.equal(update.status, 0, update.stderr)
    assert.match(update.stdout, /Updating\s+Aresta -> v0\.8\.0/)
    assert.equal(runGit(["rev-parse", "HEAD"], expectedDir), nextCommit)
    assert.equal(readFileSync(join(expectedDir, "release-marker.txt"), "utf8"), "v0.8.0\n")
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.ok(fx.calls().includes("omarchy-restart-shell"))
  } finally {
    fx.cleanup()
  }
})

test("aresta-update restores previous checkout when install.sh fails so a retry runs again", () => {
  const fx = createFixture()
  try {
    const { remoteDir, runGit, pushCommit, publish } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    const install = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: { ...fx.env, XDG_DATA_HOME: xdgDataHome, ARESTA_REPO_URL: remoteDir },
      encoding: "utf8",
    })
    assert.equal(install.status, 0, install.stderr)
    const prevCommit = runGit(["rev-parse", "HEAD"], expectedDir)

    pushCommit("install.sh", "#!/bin/bash\nexit 1\n", "broken installer")
    publish("v0.8.0")

    const updater = join(fx.home, ".local/bin/aresta-update")
    const failed = spawnSync(updater, [], {
      env: { ...fx.env, XDG_DATA_HOME: xdgDataHome, ARESTA_TEST_WINDOWS_LOADED: "1" },
      encoding: "utf8",
    })
    assert.notEqual(failed.status, 0)
    assert.equal(runGit(["rev-parse", "HEAD"], expectedDir), prevCommit)
  } finally {
    fx.cleanup()
  }
})

test("aresta-update --windows-only rebuilds aresta-windows.so and defers load when running Hyprland ABI differs", () => {
  const fx = createFixture()
  try {
    const install = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(install.status, 0, install.stderr)
    writeFileSync(fx.hyprHeader, '#define GIT_COMMIT_HASH "3333333333333333333333333333333333333333"\n')
    fx.clearCalls()

    const updater = join(fx.home, ".local/bin/aresta-update")
    const deferred = spawnSync(updater, ["--windows-only"], {
      env: { ...fx.env, ARESTA_TEST_RUNNING_HYPRLAND: "1111111111111111111111111111111111111111" },
      encoding: "utf8",
    })
    assert.equal(deferred.status, 0, deferred.stderr)
    assert.match(deferred.stdout, /activates after Hyprland restart/)
    assert.equal(
      readFileSync(join(fx.home, ".local/lib/aresta/aresta-windows.hyprland"), "utf8").trim(),
      "3333333333333333333333333333333333333333",
    )
    const deferredCalls = fx.calls()
    assert.ok(deferredCalls.some(line => line.startsWith("make ")))
    assert.equal(deferredCalls.some(line => line.startsWith("hyprctl plugin load")), false)

    fx.clearCalls()
    writeFileSync(fx.hyprHeader, '#define GIT_COMMIT_HASH "4444444444444444444444444444444444444444"\n')
    const immediate = spawnSync(updater, ["--windows-only"], {
      env: { ...fx.env, ARESTA_TEST_RUNNING_HYPRLAND: "4444444444444444444444444444444444444444" },
      encoding: "utf8",
    })
    assert.equal(immediate.status, 0, immediate.stderr)
    assert.match(immediate.stdout, /Rebuilt\s+aresta-windows\.so/)
    const immediateCalls = fx.calls()
    assert.ok(immediateCalls.some(line => line.startsWith("make ")))
    assert.ok(immediateCalls.some(line => line.startsWith("hyprctl plugin load")))
    assert.ok(immediateCalls.includes("hyprctl reload"))
  } finally {
    fx.cleanup()
  }
})

test("hooks/aresta-post-update rebuilds aresta-windows.so when offline or dirty and preserves --without-settings on upgrades", () => {
  const fx = createFixture()
  try {
    const { remoteDir, pushCommit, publish } = createBareRemote(fx)
    const xdgDataHome = join(fx.root, "xdg-data")
    const expectedDir = join(xdgDataHome, "aresta")
    const script = readFileSync(join(sourceRepo, "install.sh"), "utf8")
    const install = spawnSync("bash", ["-s", "--", "--without-settings"], {
      input: script,
      env: { ...fx.env, XDG_DATA_HOME: xdgDataHome, ARESTA_REPO_URL: remoteDir },
      encoding: "utf8",
    })
    assert.equal(install.status, 0, install.stderr)

    const hook = join(fx.home, ".config/omarchy/hooks/post-update.d/aresta-update")
    writeExecutable(join(fx.bin, "curl"), "#!/bin/bash\nexit 6\n")
    writeFileSync(fx.hyprHeader, '#define GIT_COMMIT_HASH "5555555555555555555555555555555555555555"\n')
    fx.clearCalls()

    const offline = spawnSync("bash", [hook], {
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_TEST_RUNNING_HYPRLAND: "1111111111111111111111111111111111111111",
      },
      encoding: "utf8",
    })
    assert.equal(offline.status, 0, offline.stderr)
    assert.match(offline.stderr, /could not resolve the latest Aresta release/)
    assert.equal(
      readFileSync(join(fx.home, ".local/lib/aresta/aresta-windows.hyprland"), "utf8").trim(),
      "5555555555555555555555555555555555555555",
    )

    writeFileSync(join(expectedDir, "local-edit.txt"), "dirty\n")
    writeFileSync(fx.hyprHeader, '#define GIT_COMMIT_HASH "6666666666666666666666666666666666666666"\n')
    const dirty = spawnSync("bash", [hook], {
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_TEST_RUNNING_HYPRLAND: "1111111111111111111111111111111111111111",
      },
      encoding: "utf8",
    })
    assert.equal(dirty.status, 0, dirty.stderr)
    assert.match(dirty.stderr, /uncommitted changes/)
    assert.equal(
      readFileSync(join(fx.home, ".local/lib/aresta/aresta-windows.hyprland"), "utf8").trim(),
      "6666666666666666666666666666666666666666",
    )

    rmSync(join(expectedDir, "local-edit.txt"))
    pushCommit("post-update-marker.txt", "v0.8.0\n", "release v0.8.0")
    publish("v0.8.0")
    fx.clearCalls()

    const online = spawnSync("bash", [hook], {
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_TEST_RUNNING_HYPRLAND: "6666666666666666666666666666666666666666",
      },
      encoding: "utf8",
    })
    assert.equal(online.status, 0, online.stderr)
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.equal(existsSync(join(expectedDir, "post-update-marker.txt")), true)

    const branchBefore = spawnSync("git", ["-C", expectedDir, "checkout", "-B", "main"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(branchBefore.status, 0, branchBefore.stderr)
    writeFileSync(fx.hyprHeader, '#define GIT_COMMIT_HASH "8888888888888888888888888888888888888888"\n')
    const mainHook = spawnSync("bash", [hook], {
      env: {
        ...fx.env,
        XDG_DATA_HOME: xdgDataHome,
        ARESTA_TEST_RUNNING_HYPRLAND: "6666666666666666666666666666666666666666",
      },
      encoding: "utf8",
    })
    assert.equal(mainHook.status, 0, mainHook.stderr)
    assert.match(mainHook.stderr, /on branch main; skipping automatic release update/)
    assert.equal(
      spawnSync("git", ["-C", expectedDir, "symbolic-ref", "--short", "HEAD"], { env: fx.env, encoding: "utf8" }).stdout.trim(),
      "main",
    )
    assert.equal(
      readFileSync(join(fx.home, ".local/lib/aresta/aresta-windows.hyprland"), "utf8").trim(),
      "8888888888888888888888888888888888888888",
    )
  } finally {
    fx.cleanup()
  }
})

test("hooks/aresta-post-boot is a fast no-op when healthy and rebuilds+loads aresta-windows.so when stale even with windows_enabled off", () => {
  const fx = createFixture()
  try {
    const install = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], {
      env: fx.env,
      encoding: "utf8",
    })
    assert.equal(install.status, 0, install.stderr)
    mkdirSync(join(fx.home, ".config/aresta"), { recursive: true })
    writeFileSync(join(fx.home, ".config/aresta/settings.toml"), "windows_enabled = false\n")
    const hook = join(fx.home, ".config/omarchy/hooks/post-boot.d/aresta-windows")
    fx.clearCalls()

    const healthy = spawnSync("bash", [hook], {
      env: { ...fx.env, ARESTA_TEST_WINDOWS_LOADED: "1" },
      encoding: "utf8",
    })
    assert.equal(healthy.status, 0, healthy.stderr)
    assert.equal(healthy.stdout, "")
    assert.equal(fx.calls().some(line => line.startsWith("make ")), false)

    writeFileSync(fx.hyprHeader, '#define GIT_COMMIT_HASH "7777777777777777777777777777777777777777"\n')
    fx.clearCalls()

    const stale = spawnSync("bash", [hook], {
      env: {
        ...fx.env,
        ARESTA_TEST_RUNNING_HYPRLAND: "7777777777777777777777777777777777777777",
        ARESTA_TEST_WINDOWS_LOADED: "0",
      },
      encoding: "utf8",
    })
    assert.equal(stale.status, 0, stale.stderr)
    assert.equal(
      readFileSync(join(fx.home, ".local/lib/aresta/aresta-windows.hyprland"), "utf8").trim(),
      "7777777777777777777777777777777777777777",
    )
    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("make ")))
    assert.ok(log.some(line => line.startsWith("hyprctl plugin load")))
    assert.ok(log.includes("hyprctl reload"))
  } finally {
    fx.cleanup()
  }
})
