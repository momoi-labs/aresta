import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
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
  "grep",
  "install",
  "jq",
  "ln",
  "mkdir",
  "mv",
  "readlink",
  "rm",
  "rmdir",
  "sed",
  "tr",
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

function createFixture({ withCargo = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), "aresta-install-"))
  const repo = join(root, "repo")
  const home = join(root, "home")
  const backup = join(root, "backup")
  const bin = join(root, "bin")
  const sysbin = join(root, "sysbin")
  const log = join(root, "calls.log")
  const enabledFile = join(root, "enabled-plugins")

  mkdirSync(repo, { recursive: true })
  mkdirSync(join(home, ".config/hypr"), { recursive: true })
  mkdirSync(join(home, ".config/omarchy"), { recursive: true })
  mkdirSync(backup, { recursive: true })
  mkdirSync(bin, { recursive: true })
  mkdirSync(sysbin, { recursive: true })
  writeFileSync(enabledFile, "")

  for (const rel of [
    "install.sh",
    "uninstall.sh",
    "scripts/build-shaders.sh",
    "hypr/aresta.lua",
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

  writeExecutable(
    join(bin, "make"),
    `#!/bin/bash
echo "make $*" >>"${log}"
printf 'so' >"${repo}/hypr/windows/aresta-windows.so"
`,
  )

  if (withCargo) {
    writeExecutable(
      join(bin, "cargo"),
      `#!/bin/bash
echo "cargo $*" >>"${log}"
mkdir -p "${repo}/app/target/release"
printf '#!/bin/bash\\nexit 0\\n' >"${repo}/app/target/release/aresta-settings"
chmod +x "${repo}/app/target/release/aresta-settings"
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

  const env = {
    HOME: home,
    PATH: `${bin}:${sysbin}`,
    ARESTA_BACKUP_DIR: backup,
    TERM: "dumb",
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

  return { root, repo: realpathSync(repo), home, backup, env, enabledFile, initialHypr, initialShell, calls, clearCalls, cleanup }
}

test("install.sh --help prints options and exits 0 without hyprland.lua", () => {
  const result = spawnSync("bash", [join(sourceRepo, "install.sh"), "--help"], {
    env: { HOME: "/nonexistent-home", PATH: process.env.PATH },
    encoding: "utf8",
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /--without-settings/)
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
  const fx = createFixture({ withCargo: true })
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
    assert.equal(log.some(line => line.startsWith("cargo ")), false)
    assert.equal(log.some(line => line.startsWith("systemctl ")), false)
    assert.ok(log.includes("omarchy-restart-shell"))
    assert.match(run.stdout, /--without-settings/)
    assert.match(run.stdout, /settings\.toml/)
  } finally {
    fx.cleanup()
  }
})

test("fresh install without cargo on PATH falls back gracefully and skips aresta-settings", () => {
  const fx = createFixture({ withCargo: false })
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
    assert.match(run.stdout, /cargo not found on PATH/)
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
