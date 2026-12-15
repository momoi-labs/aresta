import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import vm from "node:vm"

const quake = {}
vm.runInNewContext(readFileSync(new URL("../plugins/bar/Quake.js", import.meta.url), "utf8"), quake)
const arestaLua = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const LUA_HARNESS = `
local calls = {}
local function stub()
  return setmetatable({}, {
    __index = function(self, key)
      local value = stub()
      rawset(self, key, value)
      return value
    end,
    __call = function() return stub() end,
  })
end
hl = stub()
o = stub()
hl.get_loaded_plugins = function() return {} end
hl.exec_cmd = function(cmd, rules)
  calls[#calls + 1] = cmd .. "\t" .. (type(rules) == "table" and tostring(rules.workspace or "") or "")
end
dofile(arg[1])
local q = package.loaded["aresta.quake"]
for i = 2, #arg do
  local step = arg[i]
  if step:sub(1, 8) == "setting:" then
    local file = assert(io.open(os.getenv("HOME") .. "/.config/aresta/settings.toml", "w"))
    file:write(step:sub(9))
    file:close()
    q.refresh()
  elseif step == "seed" then
    hl.exec_cmd("omarchy-agent --pick", { workspace = "special:qconsole silent" })
  elseif step == "other" then
    hl.exec_cmd("omarchy-agent --pick", { workspace = "1" })
    hl.exec_cmd("omarchy-agent --agent claude", { workspace = "special:qconsole silent" })
    hl.exec_cmd("omarchy-agent-launcher", { workspace = "special:qconsole silent" })
    hl.exec_cmd("foot", { workspace = "special:qconsole silent" })
  end
end
for _, entry in ipairs(calls) do
  io.write(entry, "\\0")
end
`

function runQuakeApp(home, settings, steps, extraEnv = {}) {
  mkdirSync(join(home, ".config/aresta"), { recursive: true })
  writeFileSync(join(home, ".config/aresta/settings.toml"), settings)
  mkdirSync(join(home, ".config/omarchy"), { recursive: true })
  writeFileSync(join(home, ".config/omarchy/shell.json"), JSON.stringify({ bar: { id: "dev.momoi-labs.aresta" } }))
  const result = spawnSync("lua", ["-", arestaLua, ...steps], {
    input: LUA_HARNESS,
    env: { ...process.env, HOME: home, XDG_DATA_HOME: join(home, ".local/share"), ...extraEnv },
    encoding: "utf8",
  })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.split("\0").filter(Boolean).map(entry => {
    const tab = entry.lastIndexOf("\t")
    return { cmd: entry.slice(0, tab), workspace: entry.slice(tab + 1) }
  })
}

test("the console retracts completely and expands below its configured center", () => {
  for (const [width, height] of [[70, 11], [28, 5]]) {
    const closed = quake.frame(0, 700, 400, 300, width, height)
    assert.equal(closed.height, 0)
    assert.equal(closed.barFill, 0)
    assert.equal(quake.frame(0.24, 700, 400, 300, width, height).barFill, 1)
    const moving = quake.frame(0.4, 700, 400, 300, width, height)
    assert.equal(moving.x + moving.width / 2, 700)
    const open = quake.frame(1, 700, 400, 300, width, height)
    assert.equal(open.barFill, 1)
    assert.deepEqual([open.x, open.width, open.height], [500, 400, 300])
  }
})

test("each style closes fully, keeps the bar filled while visible and settles on the panel", () => {
  for (const style of ["slide", "fade", "curtain", "dynamic"]) {
    const closed = quake.motion(style, 0, 700, 400, 300, 70, 11)
    assert.equal(closed.barFill, 0, style)
    assert.ok(closed.height === 0 || closed.opacity === 0 || closed.y <= -closed.height, style)
    const open = quake.motion(style, 1, 700, 400, 300, 70, 11)
    assert.deepEqual([open.x, open.y, open.width, open.height, open.opacity, open.barFill], [500, 0, 400, 300, 1, 1], style)
    assert.equal(quake.motion(style, 0.01, 700, 400, 300, 70, 11).barFill > 0, true, style)
  }
  assert.equal(quake.motion("slide", 0.5, 700, 400, 300, 70, 11).height, 300)
  assert.equal(quake.motion("fade", 0.5, 700, 400, 300, 70, 11).y, 0)
  assert.equal(quake.motion("curtain", 0.5, 700, 400, 300, 70, 11).stretch, false)
  assert.deepEqual(quake.motion("other", 0.5, 700, 400, 300, 70, 11).width, quake.frame(0.5, 700, 400, 300, 70, 11).width)
})

test("compositor options set the dim strength and turn off the special motion", () => {
  const values = quake.options('{"option": "decoration:dim_special", "float": 0.350000, "set": true }\n\n\n{"option": "animations:enabled", "bool": false, "set": true }\n')
  assert.equal(values["decoration:dim_special"], 0.35)
  assert.equal(values["animations:enabled"], false)
  const data = [[{ name: "global", enabled: true, speed: 4, bezier: "default", overridden: true }], []]
  assert.equal(quake.specialMotion(data, true).in.duration, 400)
  assert.equal(quake.specialMotion(data, false).in.duration, 0)
  assert.deepEqual(Object.keys(quake.options("error: no such option\n")), [])
  assert.equal(quake.specialMotion(data, undefined).in.duration, 400)
  const off = quake.options('{"option": "animations:enabled", "int": 0, "set": true }\n')
  assert.equal(quake.specialMotion(data, off["animations:enabled"]).in.duration, 0)
  const on = quake.options('{"option": "animations:enabled", "int": 1, "set": true }\n')
  assert.equal(quake.specialMotion(data, on["animations:enabled"]).in.duration, 400)
})

test("automatic size uses the available height and keeps a two to one console", () => {
  const box = quake.panel(2000, 1100, "center", 0, 50, 70)
  assert.equal(box.left, 450)
  assert.equal(box.right, 450)
  assert.equal(box.bottom, 550)
})

test("free corners move both axes and leave the opposite side fixed", () => {
  const start = quake.panel(2000, 1100, "free", 50, 50, 60)
  for (const side of ["top-left", "bottom-left", "top-right", "bottom-right"]) {
    const left = side.endsWith("left")
    const result = quake.resize(start, "free", side, left ? -5 : 5, 10)
    const box = quake.panel(2000, 1100, "free", result.w, result.h, result.x)
    assert.equal(box.left, start.left - (left ? 100 : 0))
    assert.equal(box.right, start.right - (left ? 0 : 100))
    assert.equal(box.bottom, start.bottom - 110)
  }
})

test("side and base gestures only change their own dimension", () => {
  const start = quake.panel(1000, 600, "free", 50, 50, 65)
  const right = quake.resize(start, "free", "right", 70, 10)
  assert.equal(right.h, 50)
  assert.equal(right.x + right.w / 2, 98)
  assert.equal(right.x - right.w / 2, 40)
  for (const side of ["top", "bottom"]) {
    const base = quake.resize(start, "free", side, 30, 100)
    assert.equal(base.w, 50)
    assert.equal(base.h, 94)
    assert.equal(base.x, 65)
  }
})

test("left, center and right keep their anchors across resizes and display changes", () => {
  for (const position of ["left", "center", "right"]) {
    const start = quake.panel(1900, 1000, position, 60, 50, 14)
    const resized = quake.resize(start, position, "left", -8, 0)
    const box = quake.panel(1000, 800, position, resized.w, resized.h, resized.x)
    if (position === "center") assert.equal(box.left, box.right)
    else assert.equal(box[position], 20)
    assert.equal(box.w, position === "center" ? 76 : 68)
  }
})

test("the expansion and contraction share a clamped two-stage timeline", () => {
  assert.equal(quake.ramp(0.24, 0.24, 1), 0)
  assert.ok(quake.ramp(0.24, 0, 0.63) > 0)
  assert.equal(quake.ramp(0.63, 0, 0.63), 1)
  assert.ok(quake.ramp(0.63, 0.24, 1) < 1)
  assert.equal(quake.ramp(1, 0.24, 1), 1)
})

test("quake_app supports desktop shortcuts, Terminal=true, Path=, field codes, and safe executable paths", () => {
  const home = mkdtempSync(join(tmpdir(), "aresta-quake-app-"))
  try {
    const appsDir = join(home, ".local/share/applications")
    const nestedDir = join(appsDir, "kde")
    const scriptsDir = join(home, "My Scripts")
    const workDir = join(home, "my work")
    const shimDir = join(home, "shims")
    mkdirSync(nestedDir, { recursive: true })
    mkdirSync(scriptsDir, { recursive: true })
    mkdirSync(workDir, { recursive: true })
    mkdirSync(shimDir, { recursive: true })

    const recorder = "#!/usr/bin/env python3\nimport json, os, sys\nprint(json.dumps({'argv': sys.argv, 'cwd': os.getcwd(), 'foo': os.environ.get('FOO')}))\n"
    for (const name of ["omarchy-agent", "omarchy-launch-tui", "konsole"]) {
      writeFileSync(join(shimDir, name), recorder, { mode: 0o755 })
    }
    const sampleBin = join(scriptsDir, "sample bin")
    writeFileSync(sampleBin, recorder, { mode: 0o755 })

    const desktopApp = join(appsDir, "sample.desktop")
    writeFileSync(desktopApp, [
      "[Desktop Entry]",
      "Type=Application",
      "Name=Sample App",
      "Icon=sample-icon",
      `Exec=env FOO=1 "${sampleBin}" --title %c --file %k %i --arg "a\\\\b\\"c" --url https://example.com/a%20b --pct 100%% %U %f`,
      "Terminal=false",
      "",
      "[Desktop Action New]",
      "Name=Ignored Action",
      "Exec=should-not-run",
    ].join("\n"))

    const tuiDesktop = join(appsDir, "tui.desktop")
    writeFileSync(tuiDesktop, [
      "[Desktop Entry]",
      "Type=Application",
      "Name=Monitor",
      "Exec=btop --utf-force %f",
      "Terminal=true",
      `Path=${workDir}`,
    ].join("\n"))

    const nestedDesktop = join(nestedDir, "konsole.desktop")
    writeFileSync(nestedDesktop, [
      "[Desktop Entry]",
      "Type=Application",
      "Name=Konsole",
      "Exec=konsole",
    ].join("\n"))

    const hiddenDesktop = join(appsDir, "hidden.desktop")
    writeFileSync(hiddenDesktop, [
      "[Desktop Entry]",
      "Type=Application",
      "Name=Hidden",
      "Exec=konsole",
      "Hidden=true",
    ].join("\n"))

    const badCodeDesktop = join(appsDir, "badcode.desktop")
    writeFileSync(badCodeDesktop, [
      "[Desktop Entry]",
      "Type=Application",
      "Name=Bad",
      "Exec=konsole %z",
    ].join("\n"))

    const fifoDesktop = join(appsDir, "fifo.desktop")
    assert.equal(spawnSync("mkfifo", [fifoDesktop]).status, 0)

    const scriptPath = join(scriptsDir, "quake console.sh")
    writeFileSync(scriptPath, recorder, { mode: 0o755 })
    const nonExecPath = join(scriptsDir, "plain.sh")
    writeFileSync(nonExecPath, recorder, { mode: 0o644 })

    const calls = runQuakeApp(home, 'quake_expand = true\nquake_app = ""\n', [
      "seed",
      `setting:quake_expand = true\nquake_app = "${desktopApp}"\n`,
      "seed",
      "other",
      `setting:quake_expand = true\nquake_app = "tui.desktop"\n`,
      "seed",
      `setting:quake_expand = true\nquake_app = "kde-konsole.desktop"\n`,
      "seed",
      `setting:quake_expand = true\nquake_app = "${hiddenDesktop}"\n`,
      "seed",
      `setting:quake_expand = true\nquake_app = "${badCodeDesktop}"\n`,
      "seed",
      `setting:quake_expand = true\nquake_app = "${fifoDesktop}"\n`,
      "seed",
      `setting:quake_expand = true\nquake_app = "gtk-launch sample.desktop"\n`,
      "seed",
      `setting:quake_expand = true\nquake_app = "omarchy-launch-terminal"\n`,
      "seed",
      `setting:quake_expand = true\nquake_app = "~/My Scripts/quake console.sh"\n`,
      "seed",
      `setting:quake_expand = true\nquake_app = "~/My Scripts/plain.sh"\n`,
      "seed",
      `setting:quake_expand = false\nquake_app = "${desktopApp}"\n`,
      "seed",
    ])

    const runEnv = { ...process.env, HOME: home, XDG_DATA_HOME: join(home, ".local/share"), PATH: `${shimDir}:${process.env.PATH}` }
    const exec = entry => {
      assert.equal(entry.workspace, "special:qconsole silent")
      const out = spawnSync("sh", ["-c", entry.cmd], { env: runEnv, encoding: "utf8", timeout: 5000 })
      assert.equal(out.status, 0, out.stderr)
      return JSON.parse(out.stdout)
    }

    assert.equal(calls[0].cmd, "omarchy-agent --pick")
    assert.deepEqual(exec(calls[1]), {
      argv: [sampleBin, "--title", "Sample App", "--file", desktopApp, "--icon", "sample-icon", "--arg", 'a\\b"c', "--url", "https://example.com/a%20b", "--pct", "100%"],
      cwd: process.cwd(),
      foo: "1",
    })
    assert.deepEqual(calls.slice(2, 6), [
      { cmd: "omarchy-agent --pick", workspace: "1" },
      { cmd: "omarchy-agent --agent claude", workspace: "special:qconsole silent" },
      { cmd: "omarchy-agent-launcher", workspace: "special:qconsole silent" },
      { cmd: "foot", workspace: "special:qconsole silent" },
    ])
    assert.deepEqual(exec(calls[6]), {
      argv: [join(shimDir, "omarchy-launch-tui"), "btop", "--utf-force"],
      cwd: workDir,
      foo: null,
    })
    assert.deepEqual(exec(calls[7]).argv, [join(shimDir, "konsole")])
    assert.deepEqual(exec(calls[8]).argv, [join(shimDir, "omarchy-agent"), "--pick"])
    assert.deepEqual(exec(calls[9]).argv, [join(shimDir, "omarchy-agent"), "--pick"])
    assert.deepEqual(exec(calls[10]).argv, [join(shimDir, "omarchy-agent"), "--pick"])
    assert.deepEqual(exec(calls[11]).argv, [join(shimDir, "omarchy-agent"), "--pick"])
    assert.equal(calls[12].cmd, "omarchy-agent --pick")
    assert.deepEqual(exec(calls[13]).argv, [scriptPath])
    assert.deepEqual(exec(calls[14]).argv, [join(shimDir, "omarchy-agent"), "--pick"])
    assert.equal(calls[15].cmd, "omarchy-agent --pick")
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})
