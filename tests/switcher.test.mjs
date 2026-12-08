import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const HARNESS = `
local function stub()
  return setmetatable({}, {
    __index = function() return stub() end,
    __call = function() return stub() end,
  })
end

local submap = "reset"
local submap_changes = {}
local events = {}
local binds = { reset = {} }
local hooks = {}
local timers = {}
local keys_down = {}
local key_names = { [133] = "Super_L", [134] = "Super_R", [108] = "Alt_R", [37] = "Control_L" }
local release_callbacks = {}
local bind_invocation_depth = 0
local request_bind_release = false
local pass_pressed = -1

hl = stub()
o = stub()
hl.get_loaded_plugins = function() return {} end
hl.on = function(event, callback) hooks[event] = callback end
hl.is_key_down = function(name) return keys_down[name] == true end
hl.timer = function(callback, options)
  assert(options.timeout == 1 and options.type == "oneshot")
  timers[#timers + 1] = callback
end
hl.define_submap = function(name, define)
  binds[name] = {}
  submap = name
  define()
  submap = "reset"
end
hl.bind = function(key, callback) binds[submap][key] = callback end
o.bind = function(key, _, callback) binds.reset[key] = callback end
hl.dsp = stub()
hl.dsp.submap = function(name)
  return function()
    submap = name
    submap_changes[#submap_changes + 1] = name
  end
end
hl.dsp.global = function(name)
  return function()
    if bind_invocation_depth > 0 and pass_pressed == 1 then
      request_bind_release = true
    end
    events[#events + 1] = name .. (pass_pressed == 0 and ":released" or ":pressed")
  end
end
hl.dispatch = function(dispatcher) dispatcher() end

local function invoke_bind(callback, pressed)
  request_bind_release = false
  bind_invocation_depth = bind_invocation_depth + 1
  pass_pressed = pressed
  callback()
  pass_pressed = -1
  bind_invocation_depth = bind_invocation_depth - 1
end

local function press(key, keycode)
  local callback = assert(binds[submap][key], "No bind for " .. key .. " in " .. submap)
  invoke_bind(callback, 1)
  if request_bind_release then
    release_callbacks[keycode] = callback
  end
end

local function key_event(keycode, value)
  local name = key_names[keycode]
  if name then
    keys_down[name] = value ~= 0
  end
  hooks["input.keyboard.key"](keycode, nil, value)
  if value == 0 and release_callbacks[keycode] then
    local callback = release_callbacks[keycode]
    release_callbacks[keycode] = nil
    invoke_bind(callback, 0)
  end
end

local function flush_timers()
  while #timers > 0 do
    local pending = timers
    timers = {}
    for _, callback in ipairs(pending) do
      callback()
    end
  end
end

local function assert_events(...)
  local expected = { ... }
  for index, name in ipairs(expected) do
    expected[index] = "aresta:" .. name .. ":pressed"
  end
  local actual = table.concat(events, ", ")
  assert(actual == table.concat(expected, ", "), "Unexpected global shortcut events: " .. actual)
end

package.loaded["hypr.titlebars"] = true
dofile(arg[1])
local switcher = package.loaded["aresta.switcher"]
local tab = "SUPER + code:23"

local function assert_closed()
  assert(submap == "reset", "Submap stayed in " .. submap)
  assert(not switcher.open, "Switcher stayed open")
end
`

function run(scenario, settings = "") {
  const home = mkdtempSync(join(tmpdir(), "aresta-switcher-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), settings)
    const result = spawnSync("lua", ["-", config], { input: HARNESS + scenario, env: { ...process.env, HOME: home }, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test("the switcher bind queues its global shortcut without arming a release callback", () => run(`
  key_event(133, 1)
  press(tab, 23)
  assert(not request_bind_release, "Tab press armed a release callback")
  assert_events()
  assert(#timers == 1, "Expected one emit timer")
  flush_timers()
  assert_events("next")
`))

test("releasing Super before Tab commits and leaves the switcher closed", () => run(`
  key_event(133, 1)
  press(tab, 23)
  key_event(133, 0)
  flush_timers()
  assert_closed()
  key_event(23, 0)
  flush_timers()
  assert_closed()
  assert_events("next", "commit")
`))

test("Escape cancels while Super and Tab are still held", () => run(`
  key_event(133, 1)
  press(tab, 23)
  press("code:9", 9)
  key_event(9, 0)
  key_event(23, 0)
  assert_closed()
  assert(#timers == 1, "Expected next and cancel to share one timer")
  key_event(133, 0)
  flush_timers()
  assert_events("next", "cancel")
`))

test("two Tab taps advance twice before one commit and reset", () => run(`
  key_event(133, 1)
  press(tab, 23)
  key_event(23, 0)
  press(tab, 23)
  key_event(23, 0)
  key_event(133, 0)
  flush_timers()
  assert_closed()
  assert(table.concat(submap_changes, ", ") == "aresta-switcher, reset", "Expected one switcher entry and reset")
  assert_events("next", "next", "commit")
`))

test("a late bind invocation after Super is released leaves the switcher closed", () => run(`
  invoke_bind(binds.reset[tab], 0)
  flush_timers()
  assert_closed()
  assert_events()
`))

test("re-pressing Super before the release timer keeps the switcher open", () => run(`
  key_event(133, 1)
  press(tab, 23)
  key_event(133, 0)
  key_event(134, 1)
  flush_timers()
  assert(switcher.open and submap == "aresta-switcher")
  assert_events("next")
  key_event(134, 0)
  flush_timers()
  assert_closed()
  assert_events("next", "commit")
`))

for (const [modifier, keycode] of [["ALT", 108], ["CTRL", 37]]) {
  const shortcut = `${modifier} + code:23`
  test(`${modifier} can hold and commit the switcher`, () => run(`
    key_event(${keycode}, 1)
    press("${shortcut}", 23)
    key_event(23, 0)
    key_event(${keycode}, 0)
    flush_timers()
    assert_closed()
    assert_events("next", "commit")
  `, `shortcut_switcher_next = "${shortcut}"\n`))
}

test("a shortcut without a modifier can open the switcher and commit through its Lua API", () => run(`
  press("code:23", 23)
  flush_timers()
  assert(switcher.open and submap == "aresta-switcher")
  assert_events("next")
  switcher.finish("commit")
  key_event(23, 0)
  flush_timers()
  assert_closed()
  assert_events("next", "commit")
`, 'shortcut_switcher_next = "code:23"\n'))
