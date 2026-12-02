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
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const sourceRepo = fileURLToPath(new URL("..", import.meta.url))
const packageVersion = JSON.parse(readFileSync(join(sourceRepo, "package.json"), "utf8")).version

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
  "git",
  "grep",
  "gzip",
  "install",
  "jq",
  "ln",
  "mkdir",
  "mktemp",
  "mv",
  "readlink",
  "rm",
  "rmdir",
  "sed",
  "sha256sum",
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
  withCargo = true,
  withMise = false,
  withQsb = true,
  withGum = false,
  cargoFails = false,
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
    "hypr/aresta.lua",
    "hypr/windows/.gitignore",
    "hypr/windows/shaders/shadow.glsl",
    "hooks/aresta-wallpaper",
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

  if (withCargo) {
    writeExecutable(
      join(bin, "cargo"),
      cargoFails
        ? `#!/bin/bash
echo "cargo $*" >>"${log}"
echo "cargo-build-failure-marker" >&2
exit 1
`
        : `#!/bin/bash
echo "cargo $*" >>"${log}"
echo "cargo-verbose-marker"
mkdir -p "${repo}/app/target/release"
printf '#!/bin/bash\\nexit 0\\n' >"${repo}/app/target/release/aresta-settings"
chmod +x "${repo}/app/target/release/aresta-settings"
`,
    )
  }

  if (withMise) {
    writeExecutable(
      join(bin, "mise"),
      `#!/bin/bash
echo "mise $*" >>"${log}"
if [[ \${1:-} == trust ]]; then
  exit 0
fi
if [[ \${1:-} == exec ]]; then
  if [[ ${cargoFails ? "true" : "false"} == true ]]; then
    echo "mise-cargo-failure-marker" >&2
    exit 1
  fi
  echo "mise-verbose-marker"
  mkdir -p "${repo}/app/target/release"
  printf '#!/bin/bash\\nexit 0\\n' >"${repo}/app/target/release/aresta-settings"
  chmod +x "${repo}/app/target/release/aresta-settings"
  exit 0
fi
exit 1
`,
    )
  }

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
if [[ \${1:-} == plugin && \${2:-} == load ]]; then
  echo ok
fi
`,
  )

  writeExecutable(
    join(bin, "omarchy-shell"),
    `#!/bin/bash
echo "omarchy-shell $*" >>"${log}"
`,
  )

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
    writeExecutable(join(pkgDir, "aresta-settings"), releaseBinary)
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

    writeExecutable(
      join(bin, "ldd"),
      `#!/bin/bash
echo "ldd $*" >>"${log}"
if [[ ${releaseOpts.lddMissing ? "true" : "false"} == true ]]; then
  echo "	libQt6Core.so.6 => not found"
  exit 0
fi
echo "	libQt6Core.so.6 => /usr/lib/libQt6Core.so.6 (0x00007f0000000000)"
`,
    )
  }

  const env = {
    HOME: home,
    PATH: `${bin}:${sysbin}`,
    ARESTA_BACKUP_DIR: backup,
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
    tmp,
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

test("fresh full install links all 6 plugins under plugins/ and installs aresta-settings", () => {
  const fx = createFixture({ withCargo: true })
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
    assert.equal(JSON.parse(readFileSync(join(fx.home, ".config/omarchy/shell.json"), "utf8")).bar.id, "dev.momoi-labs.aresta")
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), true)
    assert.equal(existsSync(join(fx.home, ".local/share/applications/aresta-settings.desktop")), true)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), true)
    assert.equal(existsSync(join(fx.home, ".local/lib/aresta/aresta-windows.so")), true)

    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("cargo build --release --locked")))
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

test("fresh install with --without-settings skips aresta-settings even when cargo is present", () => {
  const fx = createFixture({ withCargo: true, withRelease: true, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--without-settings"], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    for (const [id, folder] of pluginMap) {
      const link = join(fx.home, ".config/omarchy/plugins", id)
      assert.equal(realpathSync(link), join(fx.repo, "plugins", folder), id)
    }

    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.equal(existsSync(join(fx.home, ".local/share/applications/aresta-settings.desktop")), false)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), false)

    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("curl ")), false)
    assert.equal(log.some(line => line.startsWith("cargo ")), false)
    assert.equal(log.some(line => line.startsWith("systemctl ")), false)
    assert.ok(log.includes("omarchy-restart-shell"))
    assert.match(run.stdout, /--without-settings/)
    assert.match(run.stdout, /settings\.toml/)
  } finally {
    fx.cleanup()
  }
})

test("fresh install without cargo or mise on PATH falls back gracefully and skips aresta-settings", () => {
  const fx = createFixture({ withCargo: false, withMise: false })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    for (const [id, folder] of pluginMap) {
      const link = join(fx.home, ".config/omarchy/plugins", id)
      assert.equal(realpathSync(link), join(fx.repo, "plugins", folder), id)
    }

    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.equal(existsSync(join(fx.home, ".local/share/applications/aresta-settings.desktop")), false)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), false)

    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("systemctl ")), false)
    assert.ok(log.includes("omarchy-restart-shell"))
    assert.match(run.stdout, /cargo and mise not found on PATH/)
    assert.match(run.stdout, /settings\.toml/)
  } finally {
    fx.cleanup()
  }
})

test("upgrade from old-layout symlinks re-links all 6 plugins into plugins/ and rescans", () => {
  const fx = createFixture({ withCargo: false })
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
  const fx = createFixture({ withCargo: true })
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
    assert.equal(existsSync(join(pluginsRoot, "dev.momoi-labs.aresta")), false)
    assert.equal(readlinkSync(foreignLink), foreign)
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.deepEqual(fx.calls(), [])
  } finally {
    fx.cleanup()
  }
})

test("uninstall.sh cleans up cleanly after a full with-settings install", () => {
  const fx = createFixture({ withCargo: true })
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
    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    assert.equal(existsSync(join(fx.home, ".local/share/applications/aresta-settings.desktop")), false)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), false)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), false)
    assert.equal(existsSync(join(fx.home, ".local/lib/aresta/aresta-windows.so")), false)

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
  const fx = createFixture({ withCargo: false })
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
  const fx = createFixture({ withCargo: false })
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

test("fresh install uses mise when cargo is missing on PATH", () => {
  const fx = createFixture({ withCargo: false, withMise: true })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), true)

    const log = fx.calls()
    assert.ok(log.some(line => line === `mise trust ${join(fx.repo, "mise.toml")}`))
    assert.ok(log.some(line => line.startsWith("mise exec -- cargo build --release --locked --manifest-path ")))
    assert.match(run.stdout, /Building  aresta-settings \(via mise · rust stable\)/)
  } finally {
    fx.cleanup()
  }
})

test("failed aresta-settings build via mise warns and still installs all plugins", () => {
  const fx = createFixture({ withCargo: false, withMise: true, cargoFails: true })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    assert.equal(existsSync(join(fx.home, ".local/bin/aresta-settings")), false)
    for (const [id, folder] of pluginMap) {
      assert.equal(realpathSync(join(fx.home, ".config/omarchy/plugins", id)), join(fx.repo, "plugins", folder), id)
    }
    assert.match(run.stderr, /Warning  aresta-settings failed to build via mise/)
    assert.match(run.stderr, /mise-cargo-failure-marker/)
    assert.match(run.stderr, /hint:/)
    assert.match(run.stdout, /Finished  in /)
  } finally {
    fx.cleanup()
  }
})

test("install.sh uses precompiled shaders without overwriting tracked qsb files and compiles when missing", () => {
  const fx = createFixture({ withCargo: false, withMise: false, withQsb: true })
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
  const fx = createFixture({ withCargo: true })
  try {
    const quiet = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(quiet.status, 0, quiet.stderr)
    assert.doesNotMatch(quiet.stdout, /make-verbose-marker/)
    assert.doesNotMatch(quiet.stdout, /cargo-verbose-marker/)
    const installLog = readFileSync(join(fx.backup, "install.log"), "utf8")
    assert.match(installLog, /make-verbose-marker/)
    assert.match(installLog, /cargo-verbose-marker/)
    assert.match(quiet.stdout, /◆ Aresta — A crafted desktop, with rounded edges\./)
    assert.match(quiet.stdout, /Finished  in \d+\.\ds/)
    assert.match(quiet.stdout, /hint  Super\+Space \(Search\) · Super\+Tab \(Switcher\) · Backups: /)

    const verbose = spawnSync("bash", [join(fx.repo, "install.sh"), "--verbose"], { env: fx.env, encoding: "utf8" })
    assert.equal(verbose.status, 0, verbose.stderr)
    assert.match(verbose.stdout, /make-verbose-marker/)
    assert.match(verbose.stdout, /cargo-verbose-marker/)
  } finally {
    fx.cleanup()
  }
})

test("install.sh produces ANSI-free output and skips gum when NO_COLOR is set or piped", () => {
  const fx = createFixture({ withCargo: true, withGum: true })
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

test("fresh install downloads and verifies prebuilt aresta-settings on x86_64 without running cargo", () => {
  const fx = createFixture({ withCargo: true, withRelease: true, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(run.stderr, "")

    const installedBin = join(fx.home, ".local/bin/aresta-settings")
    assert.equal(existsSync(installedBin), true)
    assert.equal(readFileSync(installedBin, "utf8"), fx.releaseBinary)
    assert.equal(existsSync(join(fx.home, ".local/share/applications/aresta-settings.desktop")), true)
    assert.equal(existsSync(join(fx.home, ".local/share/icons/hicolor/scalable/apps/dev.momoi-labs.aresta.svg")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.service")), true)
    assert.equal(existsSync(join(fx.home, ".config/systemd/user/aresta-auto.timer")), true)

    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("curl ") && line.includes("SHA256SUMS")))
    assert.ok(log.some(line => line.startsWith("curl ") && line.includes(`aresta-settings-v${packageVersion}-linux-x86_64.tar.gz`)))
    assert.ok(log.some(line => line.startsWith("ldd ")))
    assert.equal(log.some(line => line.startsWith("cargo ")), false)
    assert.equal(log.some(line => line.startsWith("mise ")), false)
    assert.match(run.stdout, new RegExp(`Downloading  aresta-settings v${packageVersion.replace(/\./g, "\\.")}`))
    assert.deepEqual(readdirSync(fx.tmp), [])
  } finally {
    fx.cleanup()
  }
})

test("checksum mismatch warns and falls back to cargo source build", () => {
  const fx = createFixture({ withCargo: true, withRelease: { badChecksum: true }, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    const installedBin = join(fx.home, ".local/bin/aresta-settings")
    assert.equal(existsSync(installedBin), true)
    assert.notEqual(readFileSync(installedBin, "utf8"), fx.releaseBinary)

    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("curl ")))
    assert.ok(log.some(line => line.startsWith("cargo build --release --locked")))
    assert.match(run.stderr, new RegExp(`Warning  aresta-settings v${packageVersion.replace(/\./g, "\\.")} download failed; falling back to source build`))
    assert.deepEqual(readdirSync(fx.tmp), [])
  } finally {
    fx.cleanup()
  }
})

test("missing shared library from ldd warns and falls back to cargo source build", () => {
  const fx = createFixture({ withCargo: true, withRelease: { lddMissing: true }, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)

    const installedBin = join(fx.home, ".local/bin/aresta-settings")
    assert.equal(existsSync(installedBin), true)
    assert.notEqual(readFileSync(installedBin, "utf8"), fx.releaseBinary)

    const log = fx.calls()
    assert.ok(log.some(line => line.startsWith("ldd ")))
    assert.ok(log.some(line => line.startsWith("cargo build --release --locked")))
    assert.match(run.stderr, new RegExp(`Warning  aresta-settings v${packageVersion.replace(/\./g, "\\.")} download failed; falling back to source build`))
    assert.deepEqual(readdirSync(fx.tmp), [])
  } finally {
    fx.cleanup()
  }
})

test("--build-from-source skips download and compiles with cargo", () => {
  const fx = createFixture({ withCargo: true, withRelease: true, arch: "x86_64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh"), "--build-from-source"], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(run.stderr, "")

    const installedBin = join(fx.home, ".local/bin/aresta-settings")
    assert.equal(existsSync(installedBin), true)
    assert.notEqual(readFileSync(installedBin, "utf8"), fx.releaseBinary)

    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("curl ")), false)
    assert.equal(log.some(line => line.startsWith("ldd ")), false)
    assert.ok(log.some(line => line.startsWith("cargo build --release --locked")))
  } finally {
    fx.cleanup()
  }
})

test("non-x86_64 architecture skips download and builds from source", () => {
  const fx = createFixture({ withCargo: true, withRelease: true, arch: "aarch64" })
  try {
    const run = spawnSync("bash", [join(fx.repo, "install.sh")], { env: fx.env, encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(run.stderr, "")

    const installedBin = join(fx.home, ".local/bin/aresta-settings")
    assert.equal(existsSync(installedBin), true)
    assert.notEqual(readFileSync(installedBin, "utf8"), fx.releaseBinary)

    const log = fx.calls()
    assert.equal(log.some(line => line.startsWith("curl ")), false)
    assert.equal(log.some(line => line.startsWith("ldd ")), false)
    assert.ok(log.some(line => line.startsWith("cargo build --release --locked")))
  } finally {
    fx.cleanup()
  }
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

  return { remoteDir, runGit, pushCommit }
}

test("piped install clones into XDG_DATA_HOME/aresta, links into it, and forwards flags", () => {
  const fx = createFixture({ withCargo: true })
  try {
    const { remoteDir } = createBareRemote(fx)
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
    assert.equal(fx.calls().some(line => line.startsWith("cargo ")), false)
  } finally {
    fx.cleanup()
  }
})

test("re-running piped install fast-forwards existing checkout and succeeds idempotently", () => {
  const fx = createFixture({ withCargo: false })
  try {
    const { remoteDir, runGit, pushCommit } = createBareRemote(fx)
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
    assert.match(first.stdout, /Cloning/)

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
  } finally {
    fx.cleanup()
  }
})

test("piped install with --help prints usage and exits 0 without cloning", () => {
  const fx = createFixture({ withCargo: false })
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
  const fx = createFixture({ withCargo: false })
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
  const fx = createFixture({ withCargo: false })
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
  const fx = createFixture({ withCargo: false })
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
