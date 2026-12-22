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
  for (const style of ["slide", "fade", "curtain", "dynamic", "none"]) {
    const closed = quake.motion(style, 0, 700, 400, 300, 70, 11)
    assert.equal(closed.barFill, 0, style)
    assert.ok(closed.height === 0 || closed.opacity === 0 || closed.y <= -closed.height, style)
    const open = quake.motion(style, 1, 700, 400, 300, 70, 11)
    assert.deepEqual([open.x, open.y, open.width, open.height, open.opacity, open.barFill], [500, 0, 400, 300, 1, 1], style)
    assert.equal(quake.motion(style, 0.01, 700, 400, 300, 70, 11).barFill > 0, true, style)
  }
  for (const progress of [0.05, 0.5, 0.95]) {
    const slide = quake.motion("slide", progress, 700, 400, 300, 70, 11)
    assert.equal(slide.y, 0)
    assert.ok(slide.shift < 0 && slide.height === Math.max(0, 300 + slide.shift) && slide.height > 0)
  }
  assert.equal(quake.motion("slide", 0.01, 700, 400, 140, 70, 11).height > 0, true)
  assert.equal(quake.radius(24, 0, 10), 10)
  assert.equal(quake.radius(24, 0.5, 10), 17)
  assert.equal(quake.radius(24, 1, 10), 24)
  assert.equal(quake.radius(0, 1, 10), 0)
  assert.equal(quake.radius(4.8, 0, 2), 2)
  assert.equal(quake.radius(4.8, 1, 2), 4.8)
  assert.equal(quake.motion("fade", 0.5, 700, 400, 300, 70, 11).y, 0)
  for (const style of ["curtain", "dynamic"]) assert.equal(quake.motion(style, 0.5, 700, 400, 300, 70, 11).shift, 0)
  const none = quake.motion("none", 0.01, 700, 400, 300, 70, 11)
  assert.deepEqual([none.y, none.height, none.opacity, none.barFill], [0, 300, 1, 1])
  assert.deepEqual(quake.motion("other", 0.5, 700, 400, 300, 70, 11).width, quake.frame(0.5, 700, 400, 300, 70, 11).width)
  const hollow = [0.7, 0.9, 0.95, 1].map(p => quake.motion("dynamic", p, 700, 400, 300, 70, 11))
  assert.equal(hollow[0].hollow, 0)
  assert.ok(hollow[1].content === 1 && hollow[1].hollow > 0 && hollow[1].hollow < hollow[2].hollow && hollow[2].hollow < 1)
  assert.equal(hollow[3].hollow, 1)
  assert.equal(quake.motion("slide", 0.5, 700, 400, 300, 70, 11).hollow, 1)
})

test("the compositor owns the console dim only when its plugin has the dim functions", () => {
  assert.equal(quake.pluginDims("ok\n"), true)
  assert.equal(quake.pluginDims('error: [string "return package.loaded..."]:1: aresta-windows has no quake dim'), false)
  assert.equal(quake.pluginDims(""), false)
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

const DISPATCH_HARNESS = `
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
local log = {}
local special = {}
local monitors = {}
for id = 1, 2 do
  monitors[id] = {
    id = id,
    set_special_workspace = function(self, name)
      if id == 1 or not name then special[id] = name and "special:" .. name or nil end
    end,
  }
end
local closing = arg[2] == "open"
special[1] = closing and "special:qconsole" or arg[2] == "hidden" and "special:other" or nil
hl.get_monitor = function() return nil end
hl.get_monitors = function() return { monitors[2], monitors[1] } end
hl.get_workspace = function() return { visible = closing, monitor = monitors[1] } end
hl.get_active_special_workspace = function(m) return special[m.id] and { name = special[m.id] } end
hl.get_config = function() return 0.6 end
hl.plugin.aresta_windows = {
  quake = function() end,
  quake_instant = function(id, still) log[#log + 1] = "instant " .. tostring(id) .. " " .. tostring(still) end,
  quake_dim = function(id, value, strength) log[#log + 1] = "dim " .. id .. " " .. value .. " " .. strength end,
}
dofile(arg[1])
local q = package.loaded["aresta.quake"]
for i = 4, #arg do
  local shell = assert(io.open(os.getenv("HOME") .. "/.config/omarchy/shell.json", "w"))
  shell:write(arg[i])
  shell:close()
  q.refresh()
end
q.apply(0, 0, 0, 10, not closing, tonumber(arg[3]), true, false)
if not closing then q.dim(tonumber(arg[3]), 0) end
io.write(table.concat(log, "\\n"))
`

function runDispatch(hidden, monitor, bars = []) {
  const home = mkdtempSync(join(tmpdir(), "aresta-quake-dispatch-"))
  try {
    mkdirSync(join(home, ".config/omarchy"), { recursive: true })
    writeFileSync(join(home, ".config/omarchy/shell.json"), JSON.stringify({ bar: { id: "dev.momoi-labs.aresta" } }))
    const updates = bars.map(id => JSON.stringify({ bar: { id } }))
    const result = spawnSync("lua", ["-", arestaLua, hidden, String(monitor), ...updates], {
      input: DISPATCH_HARNESS,
      env: { ...process.env, HOME: home, XDG_DATA_HOME: join(home, ".local/share") },
      encoding: "utf8",
    })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.split("\n")
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test("quake refresh follows bar changes after loading shell.json", () => {
  assert.deepEqual(runDispatch("hidden", 1, ["other"]), ["dim 1 0.6 0.6"])
  assert.deepEqual(runDispatch("hidden", 1, ["other", "dev.momoi-labs.aresta"]), ["instant 1 false", "dim 1 0 0.6"])
})

test("quake opens and dims by numeric ID when get_monitor returns nil", () => {
  assert.deepEqual(runDispatch("hidden", 1), ["instant 1 false", "dim 1 0 0.6"])
})

test("quake instant finish skips a failed open and targets the owner on close", () => {
  assert.deepEqual(runDispatch("hidden", 2), ["dim 2 0 0.6"])
  assert.deepEqual(runDispatch("open", 1), ["instant 1 false"])
})

test("quake command queue coalesces latest intent and preserves priority over refits", () => {
  assert.deepEqual({ ...quake.queueCommand(null, undefined) }, { show: undefined })
  assert.deepEqual({ ...quake.queueCommand({ show: undefined }, false) }, { show: false })
  assert.deepEqual({ ...quake.queueCommand({ show: false }, undefined) }, { show: false })
  assert.deepEqual({ ...quake.queueCommand({ show: false }, true) }, { show: true })
  assert.deepEqual({ ...quake.queueCommand({ show: true }, undefined) }, { show: true })
  assert.deepEqual({ ...quake.queueCommand({ show: true }, false) }, { show: false })
})

test("serialized command finish keeps latest reopen intent across recovery and second close/reopen", () => {
  const closeA = { show: false, handoff: true, closeSeq: 1, afterClose: false, aborted: false, canceled: false }
  let queued = null
  queued = quake.queueCommand(queued, true)
  queued = quake.queueCommand(queued, false)
  queued = quake.queueCommand(queued, true)

  for (const opened of [true, false]) {
    const step = quake.finishCommand(closeA, queued, true, {
      active: true,
      opened,
      goal: true,
      retracting: false,
      closeSeq: 4,
      awaitOpen: false,
      pluginDims: true,
    })
    assert.deepEqual({ ...step }, {
      launch: true,
      afterClose: true,
      stopClose: true,
      reassertDim: true,
    })
  }

  const reopenB = { show: true, handoff: true, closeSeq: 0, afterClose: true, aborted: false, canceled: false }
  const afterReopen = quake.finishCommand(reopenB, null, true, {
    active: true,
    opened: false,
    goal: true,
    retracting: false,
    closeSeq: 4,
    awaitOpen: true,
    pluginDims: true,
  })
  assert.deepEqual({ ...afterReopen }, {
    setSpecialDim: true,
    reassertDim: true,
    refreshMonitors: true,
  })
})

test("serialized command finish preserves queued close and open past timeout UI recovery", () => {
  const hungCloseA = { show: false, handoff: true, closeSeq: 1, afterClose: false, aborted: true, canceled: false }
  let queued = quake.queueCommand(null, true)
  queued = quake.queueCommand(queued, false)

  for (const retracting of [true, false]) {
    const step = quake.finishCommand(hungCloseA, queued, false, {
      active: true,
      opened: true,
      goal: !retracting,
      retracting,
      closeSeq: 2,
      awaitOpen: false,
      pluginDims: true,
    })
    assert.deepEqual({ ...step }, {
      launch: false,
      startClose: true,
    })
  }

  const hungOpenA = { show: true, handoff: true, closeSeq: 0, afterClose: false, aborted: true, canceled: false }
  for (const goal of [true, false]) {
    const step = quake.finishCommand(hungOpenA, { show: true }, false, {
      active: true,
      opened: false,
      goal,
      retracting: false,
      closeSeq: 0,
      awaitOpen: false,
      pluginDims: true,
    })
    assert.deepEqual({ ...step }, {
      launch: true,
      afterClose: false,
      stopClose: true,
      reassertDim: false,
    })
  }

  const slowOpenA = { show: true, handoff: true, closeSeq: 0, afterClose: false, aborted: false, canceled: false }
  assert.deepEqual(
    { ...quake.finishCommand(slowOpenA, { show: true }, true, {
      active: true,
      opened: true,
      goal: true,
      retracting: false,
      closeSeq: 0,
      awaitOpen: false,
      pluginDims: true,
    }) },
    {},
  )
})

test("serialized command finish distinguishes slow open timeout recovery from explicit cancellation", () => {
  const slowOpen = { show: true, handoff: true, closeSeq: 0, afterClose: false, aborted: false, canceled: false }

  assert.deepEqual(
    { ...quake.finishCommand(slowOpen, null, true, {
      active: true,
      opened: false,
      goal: false,
      retracting: false,
      closeSeq: 0,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { setSpecialDim: false, reassertDim: false, refreshMonitors: true },
  )

  assert.deepEqual(
    { ...quake.finishCommand(slowOpen, null, true, {
      active: true,
      opened: true,
      goal: true,
      retracting: false,
      closeSeq: 0,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { setSpecialDim: false, reassertDim: false, refreshMonitors: false },
  )

  const canceledOpen = { show: true, handoff: true, closeSeq: 0, afterClose: false, aborted: false, canceled: true }

  assert.deepEqual(
    { ...quake.finishCommand(canceledOpen, null, true, {
      active: true,
      opened: false,
      goal: false,
      retracting: false,
      closeSeq: 0,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { clearCloseOnOpen: true, launch: false, refreshMonitors: false },
  )

  assert.deepEqual(
    { ...quake.finishCommand(canceledOpen, null, true, {
      active: true,
      opened: false,
      goal: false,
      retracting: false,
      closeSeq: 0,
      awaitOpen: true,
      pluginDims: true,
    }) },
    { clearCloseOnOpen: false, launch: false, refreshMonitors: true },
  )

  assert.deepEqual(
    { ...quake.finishCommand(canceledOpen, { show: false }, true, {
      active: true,
      opened: true,
      goal: false,
      retracting: true,
      closeSeq: 0,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { launch: false, startClose: true },
  )

  assert.deepEqual(
    { ...quake.finishCommand(canceledOpen, null, false, {
      active: true,
      opened: false,
      goal: false,
      retracting: false,
      closeSeq: 0,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { clearCloseOnOpen: true, refreshMonitors: false, shortenOpen: 0 },
  )

  assert.deepEqual(
    { ...quake.finishCommand(canceledOpen, null, false, {
      active: true,
      opened: false,
      goal: false,
      retracting: false,
      closeSeq: 0,
      awaitOpen: true,
      pluginDims: true,
    }) },
    { clearCloseOnOpen: true, refreshMonitors: true, shortenOpen: 100 },
  )
})

test("serialized command finish handles queued close, no-op, failure, late exit, stuck abort, and late cancelled open", () => {
  const closeA = { show: false, handoff: true, closeSeq: 1, afterClose: false, aborted: false, canceled: false }

  assert.deepEqual(
    { ...quake.finishCommand(closeA, { show: false }, true, {
      active: true,
      opened: false,
      goal: false,
      retracting: false,
      closeSeq: 3,
      awaitOpen: false,
      pluginDims: true,
    }) },
    {},
  )

  assert.deepEqual(
    { ...quake.finishCommand(closeA, { show: false }, false, {
      active: true,
      opened: true,
      goal: false,
      retracting: true,
      closeSeq: 3,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { launch: false, startClose: true },
  )

  assert.deepEqual(
    { ...quake.finishCommand(closeA, null, true, {
      active: true,
      opened: true,
      goal: false,
      retracting: true,
      closeSeq: 1,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { refreshMonitors: true, shortenClose: 250 },
  )

  assert.deepEqual(
    { ...quake.finishCommand(closeA, null, false, {
      active: true,
      opened: true,
      goal: false,
      retracting: true,
      closeSeq: 1,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { refreshMonitors: true, shortenClose: 100 },
  )

  assert.deepEqual(
    { ...quake.finishCommand(closeA, null, false, {
      active: true,
      opened: true,
      goal: true,
      retracting: false,
      closeSeq: 2,
      awaitOpen: false,
      pluginDims: true,
    }) },
    {},
  )

  assert.deepEqual(
    { ...quake.finishCommand(closeA, { show: undefined }, true, {
      active: true,
      opened: true,
      goal: false,
      retracting: true,
      closeSeq: 1,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { refreshMonitors: true, shortenClose: 250 },
  )

  assert.deepEqual(
    { ...quake.finishCommand(closeA, { show: undefined }, true, {
      active: false,
      opened: true,
      goal: false,
      retracting: false,
      closeSeq: 2,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { launch: undefined },
  )

  const stuckClose = { show: false, handoff: true, closeSeq: 1, afterClose: false, aborted: true, canceled: false }
  assert.deepEqual(
    { ...quake.finishCommand(stuckClose, { show: true }, false, {
      active: true,
      opened: true,
      goal: true,
      retracting: false,
      closeSeq: 2,
      awaitOpen: false,
      pluginDims: true,
    }) },
    {
      launch: true,
      afterClose: true,
      stopClose: true,
      reassertDim: true,
    },
  )

  const openA = { show: true, handoff: true, closeSeq: 0, afterClose: false, aborted: false, canceled: false }
  assert.deepEqual(
    { ...quake.finishCommand(openA, null, false, {
      active: true,
      opened: false,
      goal: true,
      retracting: false,
      closeSeq: 0,
      awaitOpen: true,
      pluginDims: true,
    }) },
    { clearCloseOnOpen: true, refreshMonitors: true, shortenOpen: 100 },
  )

  assert.deepEqual(
    { ...quake.finishCommand(openA, null, true, {
      active: false,
      opened: false,
      goal: false,
      retracting: false,
      closeSeq: 0,
      awaitOpen: false,
      pluginDims: true,
    }) },
    { setSpecialDim: false, reassertDim: false, refreshMonitors: false },
  )
})

test("QuakeWindow starts command await timers on actual launch and preserves queued intent across UI recovery", () => {
  const qml = readFileSync(new URL("../plugins/bar/QuakeWindow.qml", import.meta.url), "utf8")
  assert.doesNotMatch(qml, /execDetached/)
  assert.doesNotMatch(qml, /reopenGrace/)
  assert.doesNotMatch(qml, /reopenSeq/)
  assert.match(qml, /Quake\.queueCommand/)
  assert.match(qml, /Quake\.finishCommand/)
  assert.match(qml, /id:\s*applierTimeout/)
  assert.match(qml, /function apply\(show\)\s*\{\s*applier\.enqueue\(show\)\s*\}/)
  const restoreOpenBody = qml.match(/function restoreOpen\(\)\s*\{[\s\S]*?\n  \}/)?.[0] ?? ""
  assert.ok(restoreOpenBody.length > 0)
  assert.doesNotMatch(restoreOpenBody, /applier\.queued/)
  const launchBody = qml.match(/function launch\(show, afterClose\)\s*\{[\s\S]*?\n    \}/)?.[0] ?? ""
  assert.ok(launchBody.length > 0)
  assert.match(launchBody, /startAwaitOpen\(1000\)/)
  assert.match(launchBody, /startAwaitClose\(1000\)/)
  assert.match(qml, /applier\.setCanceled\(true\)/)
  assert.match(qml, /applier\.setCanceled\(false\)/)
})

test("QuakeWindow stages animated close with pre-present settled composite, bounded fallback, and cleanup safeguards", () => {
  const qml = readFileSync(new URL("../plugins/bar/QuakeWindow.qml", import.meta.url), "utf8")
  assert.match(qml, /property int closeStage:\s*0/)
  assert.match(qml, /property bool closeInstant:\s*false/)
  assert.match(qml, /readonly property int closeNeed:\s*2/)
  assert.match(qml, /id:\s*closeShot[\s\S]*?captureSource:\s*root\.closeStage > 0 && root\.screen \? root\.screen : null/)
  assert.match(qml, /id:\s*closeTexture[\s\S]*?sourceRect:\s*Qt\.rect\(root\.reserved\[0\] \+ root\.panel\.left,\s*root\.reserved\[1\],\s*root\.wide,\s*root\.tall\)/)
  assert.match(qml, /id:\s*closeCover[\s\S]*?visible:\s*root\.closeStage >= 2 && root\.opened && closeShot\.hasContent/)
  assert.match(qml, /id:\s*content[\s\S]*?visible:\s*!closeCover\.visible && !\(root\.settled && root\.specialDim === 1\)/)
  assert.match(qml, /id:\s*waitForFrame;\s*interval:\s*65;\s*onTriggered:\s*root\.commitCloseStage\(false\)/)
  assert.match(qml, /id:\s*closeStageTimeout;\s*interval:\s*65;\s*onTriggered:\s*root\.commitCloseStage\(false\)/)
  assert.match(qml, /function onAfterAnimating\(\)[\s\S]*?if \(root\.closeStage === 2\) root\.closeSynced = true/)
  assert.match(qml, /else if \(root\.closeStage === 2\)[\s\S]*?\+\+root\.closeSwaps >= root\.closeNeed[\s\S]*?root\.commitCloseStage\(true\)/)
  assert.match(qml, /onClientsChanged:[\s\S]*?clients\.length !== 1\) commitCloseStage\(false\)/)
  const restoreOpenBody = qml.match(/function restoreOpen\(\)\s*\{[\s\S]*?\n  \}/)?.[0] ?? ""
  assert.match(restoreOpenBody, /cancelCloseStage\(\)/)
  const resetBody = qml.match(/function resetInteraction\(\)\s*\{[\s\S]*?\n  \}/)?.[0] ?? ""
  assert.match(resetBody, /cancelCloseStage\(\)/)
  const goalBody = qml.match(/onGoalChanged:\s*\{[\s\S]*?\n  \}/)?.[0] ?? ""
  assert.match(goalBody, /closeStage !== 1 && closeStage !== 2 && !closeInstant/)
  const launchBody = qml.match(/function launch\(show, afterClose\)\s*\{[\s\S]*?\n    \}/)?.[0] ?? ""
  assert.match(launchBody, /var instantClose = show === false && root\.closeInstant/)
  assert.match(launchBody, /var still = root\.style === "none" \|\| instantClose/)
  const dragMoveBody = qml.match(/onPositionChanged:\s*mouse => \{[\s\S]*?\n    \}/)?.[0] ?? ""
  assert.match(dragMoveBody, /root\.beginCloseHandoff\(\)/)
  assert.match(dragMoveBody, /if \(!root\.opened \|\| !root\.duration\) root\.progress = nextProgress/)
})

test("QuakeWindow close handoff falls back to None instant close when capture or swaps miss the 65ms bound", () => {
  const qml = readFileSync(new URL("../plugins/bar/QuakeWindow.qml", import.meta.url), "utf8")
  const extractFn = name => {
    const match = qml.match(new RegExp(`  function ${name}\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n  \\}`))
    assert.ok(match, `missing function ${name}`)
    return match[0]
  }
  const launchMatch = qml.match(/    function launch\(show, afterClose\)\s*\{[\s\S]*?\n    \}/)
  assert.ok(launchMatch, "missing applier.launch")
  const openedMatch = qml.match(/  onOpenedChanged:\s*\{([\s\S]*?)\n  \}/)
  assert.ok(openedMatch, "missing onOpenedChanged")

  function makeHarness(overrides = {}) {
    const log = []
    const timer = name => ({
      running: false,
      interval: 0,
      restart() { this.running = true; log.push(`timer:${name}:restart`) },
      stop() { this.running = false; log.push(`timer:${name}:stop`) },
    })
    const waitForFrame = timer("waitForFrame")
    const closeStageTimeout = timer("closeStageTimeout")
    const awaitOpen = timer("awaitOpen")
    const awaitClose = timer("awaitClose")
    const stageTimeout = timer("stageTimeout")
    const closePreview = timer("closePreview")
    const applierTimeout = timer("applierTimeout")
    const applierKill = timer("applierKill")
    const motion = {
      running: false,
      stop() { this.running = false; log.push("motion:stop") },
      start() { this.running = true; log.push("motion:start") },
    }
    const dimFade = { running: false, stop() { this.running = false } }
    const surface = { Window: { window: { update() { log.push("window:update") } } }, frame: { barFill: 1 } }
    const closeShot = { hasContent: false }
    const snapshot = { hasContent: false }
    const dimmer = { sent: 0.6 }
    const Hyprland = { refreshMonitors() { log.push("refreshMonitors") } }
    const state = {
      style: "slide",
      duration: 320,
      instant: true,
      active: true,
      opened: true,
      goal: false,
      progress: 1,
      retracting: true,
      holdBar: true,
      closeOnOpen: false,
      nativeClose: false,
      previewing: false,
      pluginDims: true,
      dimStrength: 0.6,
      dimWanted: 0.6,
      specialDim: 1,
      closeSeq: 0,
      stage: 0,
      stageSwaps: 0,
      panelReady: false,
      barReady: false,
      closeStage: 0,
      closeSwaps: 0,
      closeSynced: false,
      closeInstant: false,
      closeNeed: 2,
      wantOpenInFlight: false,
      drag: null,
      screen: { width: 2400, height: 1350 },
      clients: [{ wayland: {} }],
      panel: { left: 480, right: 480, bottom: 529 },
      rounding: 24,
      info: { id: 2 },
      ...overrides,
    }
    const applier = {
      active: null,
      queued: null,
      running: false,
      setCanceled(v) { if (this.active) this.active.canceled = v },
      enqueue(show) { this.launch(show, false) },
      exec(command) { log.push(`exec:${command[2]}`) },
    }
    const ctx = vm.createContext({
      ...state,
      log,
      waitForFrame,
      closeStageTimeout,
      awaitOpen,
      awaitClose,
      stageTimeout,
      closePreview,
      applierTimeout,
      applierKill,
      motion,
      dimFade,
      surface,
      closeShot,
      snapshot,
      dimmer,
      applier,
      Hyprland,
      exec(command) { applier.exec(command) },
      dimTo(v) { ctx.dimWanted = v; log.push(`dimTo:${v}`) },
      fadeSpecialDim() { log.push("fadeSpecialDim") },
      startAwaitOpen(ms) { awaitOpen.interval = ms; awaitOpen.restart() },
      startAwaitClose(ms) { awaitClose.interval = ms; awaitClose.restart() },
      apply(show) { applier.enqueue(show) },
      move(show) { log.push(`move:${show}`) },
      sync() { log.push("sync") },
      endDrag(c) { ctx.drag = null; log.push(`endDrag:${c}`) },
    })
    ctx.root = ctx
    const launchBody = launchMatch[0].replace(/^\s*function launch\(show, afterClose\)\s*\{/, "").replace(/\n    \}$/, "")
    const src = [
      extractFn("cancelStage"),
      extractFn("cancelCloseStage"),
      extractFn("beginCloseHandoff"),
      extractFn("advanceCloseStage"),
      extractFn("commitCloseStage"),
      extractFn("restoreOpen"),
      `function triggerOpenedChanged() {\n${openedMatch[1]}\n}`,
      `applier.launch = function(show, afterClose) { with (applier) {\n${launchBody}\n} };`,
    ].join("\n")
    vm.runInContext(src, ctx)
    return ctx
  }

  // 1. Missing capture (65ms waitForFrame timeout) -> instant None close, no dimTo(0) pre-apply, no animated reappearance
  {
    const h = makeHarness()
    h.beginCloseHandoff()
    assert.equal(h.closeStage, 1)
    assert.equal(h.waitForFrame.running, true)
    h.commitCloseStage(false)
    assert.equal(h.closeStage, 0)
    assert.equal(h.closeInstant, true)
    assert.ok(!h.log.includes("dimTo:0"), "must not animate dimTo(0) before instant apply(false)")
    assert.ok(h.log.some(e => e.includes("apply(480,480,529,24,false,2,true,true)")), `expected handoff=true,still=true: ${h.log}`)
    h.opened = false
    h.triggerOpenedChanged()
    assert.equal(h.closeInstant, false)
    assert.equal(h.progress, 0)
    assert.equal(h.retracting, false)
    assert.equal(h.holdBar, true, "bar hold stays armed until rest swaps / 150ms fallback")
    assert.ok(!h.log.includes("move:false"), "must not start animated close reappearance")
    assert.ok(!h.log.includes("motion:start"))
  }

  // 2. Stalled swaps (65ms closeStageTimeout with 0 or 1 swaps despite captures ready) -> instant None close, no reappearance
  for (const swaps of [0, 1]) {
    const h = makeHarness()
    h.beginCloseHandoff()
    h.closeShot.hasContent = true
    h.snapshot.hasContent = true
    h.advanceCloseStage()
    assert.equal(h.closeStage, 2)
    assert.equal(h.closeStageTimeout.running, true)
    h.closeSynced = swaps > 0
    h.closeSwaps = swaps
    h.commitCloseStage(false)
    assert.equal(h.closeStage, 0)
    assert.equal(h.closeInstant, true)
    assert.ok(!h.log.includes("dimTo:0"))
    assert.ok(h.log.some(e => e.includes("apply(480,480,529,24,false,2,true,true)")))
    h.opened = false
    h.triggerOpenedChanged()
    assert.equal(h.closeInstant, false)
    assert.equal(h.progress, 0)
    assert.ok(!h.log.includes("move:false"))
  }

  // 3. Ready cover (both captures + synced + 2 swaps) -> normal animated close preserved
  {
    const h = makeHarness()
    h.beginCloseHandoff()
    h.closeShot.hasContent = true
    h.snapshot.hasContent = true
    h.advanceCloseStage()
    h.closeSynced = true
    h.closeSwaps = 2
    h.commitCloseStage(true)
    assert.equal(h.closeStage, 3)
    assert.equal(h.closeInstant, false)
    assert.ok(h.log.includes("dimTo:0"))
    assert.ok(h.log.some(e => e.includes("apply(480,480,529,24,false,2,false,false)")))
    h.opened = false
    h.triggerOpenedChanged()
    assert.equal(h.closeStage, 0)
    assert.equal(h.progress, 1)
    assert.ok(h.log.includes("move:false"), "normal animated close proceeds via move(false)")
  }

  // 4. Close failure after instant fallback -> restoreOpen clears closeInstant and keeps next close animated
  {
    const h = makeHarness()
    h.beginCloseHandoff()
    h.commitCloseStage(false)
    assert.equal(h.closeInstant, true)
    h.restoreOpen()
    assert.equal(h.closeInstant, false)
    assert.equal(h.closeStage, 0)
    assert.equal(h.retracting, false)
    assert.equal(h.goal, true)
    assert.equal(h.progress, 1)
    assert.equal(h.holdBar, false)
  }

  // 5. Real None style remains untouched (no closeStage, no closeInstant)
  {
    const h = makeHarness({ style: "none", duration: 0 })
    h.beginCloseHandoff()
    assert.equal(h.closeStage, 0)
    assert.equal(h.closeInstant, false)
    assert.ok(h.log.some(e => e.includes("apply(480,480,529,24,false,2,true,true)")))
  }
})

test("QuakeWindow hides shoulders, bar fill, mask hole, and edge handles while console is empty", () => {
  const qml = readFileSync(new URL("../plugins/bar/QuakeWindow.qml", import.meta.url), "utf8")
  const barQml = readFileSync(new URL("../plugins/bar/Bar.qml", import.meta.url), "utf8")

  assert.match(qml, /readonly property bool hasWindow:\s*clients\.length === 1 && !clients\[0\]\.lastIpcObject\?\.floating/)
  assert.match(qml, /readonly property var consoleWindow:\s*hasWindow \? clients\[0\]\.wayland : null/)
  assert.match(qml, /readonly property real barFill:\s*active && hasWindow && !elsewhere \?/)
  assert.match(qml, /id:\s*surface[\s\S]*?visible:\s*root\.hasWindow && height > 0 && opacity > 0/)
  assert.match(qml, /intersection:\s*Intersection\.Subtract[\s\S]*?root\.hasWindow/)
  assert.match(barQml, /event\.name === "openwindow"/)
  assert.match(barQml, /event\.name === "closewindow"/)
  assert.match(barQml, /event\.name === "movewindowv2"/)

  const extractFn = name => {
    const match = qml.match(new RegExp(`  function ${name}\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n  \\}`))
    assert.ok(match, `missing function ${name}`)
    return match[0]
  }
  const consoleChangedMatch = qml.match(/  onConsoleWindowChanged:\s*\{([\s\S]*?)\n  \}/)
  assert.ok(consoleChangedMatch, "missing onConsoleWindowChanged")

  const log = []
  const timer = name => ({
    running: false,
    interval: 0,
    restart() { this.running = true; log.push(`timer:${name}:restart`) },
    stop() { this.running = false; log.push(`timer:${name}:stop`) },
  })
  const ctx = vm.createContext({
    log,
    style: "none",
    duration: 0,
    active: true,
    opened: false,
    settled: true,
    hasWindow: false,
    consoleWindow: null,
    goal: false,
    progress: 0,
    retracting: false,
    holdBar: true,
    closeOnOpen: false,
    nativeClose: false,
    previewing: false,
    sampled: "#d5ebff",
    stage: 0,
    stageSwaps: 0,
    stageNeed: 1,
    closeStage: 0,
    closeSwaps: 0,
    closeSynced: false,
    closeInstant: false,
    panelMapped: true,
    clients: [],
    extent: 1024,
    area: 691,
    panel: { left: 205, right: 205, bottom: 277 },
    center: 512,
    wide: 614,
    tall: 414,
    guard: timer("guard"),
    awaitOpen: timer("awaitOpen"),
    awaitClose: timer("awaitClose"),
    waitForFrame: timer("waitForFrame"),
    closeStageTimeout: timer("closeStageTimeout"),
    stageTimeout: timer("stageTimeout"),
    closePreview: timer("closePreview"),
    motion: { running: false, to: 0, duration: 0, stop() { this.running = false }, start() { this.running = true; log.push("motion:start") } },
    surface: { visible: true, y: 0, height: 414, frame: { barFill: 0 } },
    applier: { active: null, queued: null, setCanceled() {}, enqueue(show) { log.push(`enqueue:${show}`) } },
    screen: { width: 1024, height: 720 },
    apply(show) { log.push(`apply:${show}`) },
    cancelStage() { ctx.stage = 0 },
    beginStage2() { ctx.stage = 2; log.push("beginStage2") },
    beginCloseHandoff() { log.push("beginCloseHandoff") },
    advanceCloseStage() { log.push("advanceCloseStage") },
    restoreOpen() { log.push("restoreOpen") },
    cancelCloseStage() { ctx.closeStage = 0 },
  })
  vm.runInContext([
    extractFn("move"),
    extractFn("edge"),
    `function triggerConsoleWindowChanged() {\n${consoleChangedMatch[1]}\n}`,
  ].join("\n"), ctx)

  // Empty console with style "none" skips staging and calls apply(true) directly
  ctx.move(true)
  assert.equal(ctx.stage, 0)
  assert.deepEqual(log, ["apply:true"])

  // Empty console exposes no resize edges or retract grip
  assert.equal(ctx.edge(205, 100), "")
  assert.equal(ctx.edge(512, 412), "")
  ctx.hasWindow = true
  assert.equal(ctx.edge(205, 100), "left")
  assert.equal(ctx.edge(512, 412), "retract")

  // Emptying or replacing the console window (A -> A+B -> B) clears stale sampled color and holdBar
  const winA = { id: "A" }
  const winB = { id: "B" }
  ctx.consoleWindow = winA
  ctx.sampled = "#d5ebff"
  ctx.holdBar = true
  // Transition A -> empty (or A -> A+B where consoleWindow becomes null)
  ctx.consoleWindow = null
  ctx.triggerConsoleWindowChanged()
  assert.equal(ctx.sampled, "transparent")
  assert.equal(ctx.holdBar, false)
  // Direct replacement A -> B also clears A's color
  ctx.consoleWindow = winA
  ctx.sampled = "#d5ebff"
  ctx.consoleWindow = winB
  ctx.triggerConsoleWindowChanged()
  assert.equal(ctx.sampled, "transparent")
})

test("Quake ignores transparent samples and preserves opaque colors", () => {
  assert.equal(quake.sampledColor([0, 0, 0, 0]), null)
  assert.deepEqual({ ...quake.sampledColor([244, 241, 234, 255]) }, { r: 244 / 255, g: 241 / 255, b: 234 / 255, a: 1 })
})

for (const [kind, raw, premul, expected] of [
  ["Rexy sRGB", [243, 241, 234, 217], [207, 205, 199, 255], [243, 241, 234]],
  ["Ghostty linear", [255, 255, 255, 217], [227, 224, 218, 255], [244, 241, 234]],
  ["straight", [255, 255, 255, 217], [244, 241, 234, 255], [244, 241, 234]],
]) {
  test("Quake recovers an opaque color from a translucent " + kind + " sample", () => {
    const { r, g, b, a } = quake.sampledColor(raw, premul)
    assert.deepEqual([r, g, b].map(channel => Math.round(channel * 255)), expected)
    assert.equal(a, 1)
  })
}

test("QuakeWindow reads the raw corner and the same pixel over black together", () => {
  const qml = readFileSync(new URL("../plugins/bar/QuakeWindow.qml", import.meta.url), "utf8")
  assert.match(qml, /root\.sample\(cornerPixel\)/)
  assert.match(qml, /Item \{\s*id: cornerPixel\s*width: 2\s*height: 1/)
  assert.match(qml, /source\.grabToImage\(result => \{[^}]*\}, Qt\.size\(2, 1\)\)/)
  assert.match(qml, /Image \{\s*id: probe\s*width: 2\s*height: 1/)
  assert.match(qml, /Canvas \{\s*id: reader\s*width: 2\s*height: 1/)
  assert.match(qml, /context\.drawImage\(probe, 0, 0, 2, 1\)/)
  assert.match(qml, /context\.getImageData\(0, 0, 2, 1\)/)
  assert.match(qml, /Quake\.sampledColor\(/)
})

test("QuakeWindow resamples console color promptly across retries and cancels on target change", () => {
  const qml = readFileSync(new URL("../plugins/bar/QuakeWindow.qml", import.meta.url), "utf8")
  const delaysMatch = qml.match(/readonly property var resampleDelays:\s*\[([^\]]+)\]/)
  assert.ok(delaysMatch, "missing resampleDelays")
  const delays = delaysMatch[1].split(",").map(v => Number(v.trim()))
  assert.ok(delays.length >= 2, `expected at least two resample retries, got ${delays}`)
  assert.ok(delays[0] > 0 && delays[0] <= 250, `first retry should be prompt (<= 250ms), got ${delays[0]}`)
  const total = delays.reduce((sum, v) => sum + v, 0)
  assert.ok(total >= 1000, `retries should still cover >= 1000ms total, got ${total}`)

  const targetChangedMatch = qml.match(/  onSampleTargetChanged:\s*\{([\s\S]*?)\n  \}/)
  const sampleWindowMatch = qml.match(/  Timer \{\s*id:\s*sampleWindow[\s\S]*?onTriggered:\s*\{([\s\S]*?)\n    \}/)
  const resampleMatch = qml.match(/  Timer \{\s*id:\s*resample[\s\S]*?onTriggered:\s*\{([\s\S]*?)\n    \}/)
  assert.ok(targetChangedMatch && sampleWindowMatch && resampleMatch, "missing sampling handlers")

  const scheduled = []
  const makeTimer = name => ({
    running: false,
    interval: 0,
    restart() { this.running = true; scheduled.push([name, this.interval]) },
    stop() { this.running = false },
  })
  const sampleWindow = makeTimer("sampleWindow")
  sampleWindow.interval = 150
  const resample = makeTimer("resample")
  resample.interval = delays[0]

  const winA = { id: "A" }
  const winB = { id: "B" }
  const ctx = vm.createContext({
    sampleTarget: null,
    sampleSource: null,
    capture: 0,
    resampleIndex: 0,
    resampleDelays: delays,
    sampleWindow,
    resample,
  })
  ctx.root = ctx
  vm.runInContext([
    `function triggerTargetChanged() {\n${targetChangedMatch[1]}\n}`,
    `function fireSampleWindow() { with (sampleWindow) {\n${sampleWindowMatch[1]}\n} }`,
    `function fireResample() { with (resample) {\n${resampleMatch[1]}\n} }`,
  ].join("\n"), ctx)

  // Arm on target A and walk through the entire retry schedule
  ctx.sampleTarget = winA
  ctx.triggerTargetChanged()
  assert.equal(sampleWindow.running, true)
  assert.equal(resample.running, false)
  const baseCapture = ctx.capture

  sampleWindow.running = false
  ctx.fireSampleWindow()
  assert.equal(ctx.sampleSource, winA)
  assert.equal(resample.running, true)
  assert.equal(resample.interval, delays[0])

  for (let i = 0; i < delays.length; i++) {
    assert.equal(resample.running, true, `retry ${i} should be scheduled`)
    assert.equal(resample.interval, delays[i])
    resample.running = false
    ctx.fireResample()
    assert.equal(ctx.sampleSource, winA)
    assert.equal(ctx.capture, baseCapture + i + 1)
  }
  assert.equal(resample.running, false, "resample must stop after final delay")

  // Target replacement mid-retry cancels pending retries, bumps capture, and restarts cleanly
  ctx.fireSampleWindow()
  assert.equal(resample.running, true)
  const beforeSwitch = ctx.capture
  ctx.sampleTarget = winB
  ctx.triggerTargetChanged()
  assert.equal(ctx.sampleSource, null)
  assert.equal(ctx.capture, beforeSwitch + 1)
  assert.equal(resample.running, false)
  assert.equal(ctx.resampleIndex, 0)
  assert.equal(sampleWindow.running, true)

  // Clearing target stops both timers
  ctx.sampleTarget = null
  ctx.triggerTargetChanged()
  assert.equal(sampleWindow.running, false)
  assert.equal(resample.running, false)
})
