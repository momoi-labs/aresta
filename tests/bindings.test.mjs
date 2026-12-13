import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const HARNESS = `
local events = {}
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
hl.unbind = function(key) events[#events + 1] = "unbind " .. key end
o.bind = function(key) events[#events + 1] = "bind " .. key end
dofile(arg[1])
for i = 2, #arg do
  local file = assert(io.open(os.getenv("HOME") .. "/.config/aresta/settings.toml", "w"))
  file:write(arg[i])
  file:close()
  events[#events + 1] = "refresh"
  package.loaded["aresta.quake"].refresh()
end
print(table.concat(events, "\\n"))
`

function events(settings, bar, updates = []) {
  const home = mkdtempSync(join(tmpdir(), "aresta-bindings-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), settings)
    if (bar) {
      mkdirSync(join(home, ".config/omarchy"))
      writeFileSync(join(home, ".config/omarchy/shell.json"), JSON.stringify({ bar: { layout: {}, id: bar } }))
    }
    const result = spawnSync("lua", ["-", config, ...updates], { input: HARNESS, env: { ...process.env, HOME: home }, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim().split("\n")
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

for (const key of ["SUPER + code:49", "SUPER + SHIFT + code:49", "SUPER + grave", "SUPER + SHIFT + grave"]) {
  test(`Omarchy's Quake binding ${key} is unbound before Aresta binds its own`, () => {
    const list = events("cycle_enabled = true\nquake_enabled = true\n")
    const unbind = list.indexOf(`unbind ${key}`)
    assert.notEqual(unbind, -1)
    const bind = list.indexOf(`bind ${key}`)
    if (bind !== -1) assert.ok(unbind < bind)
    assert.ok(list.filter((event) => event === `bind ${key}`).length <= 1)
  })
}

test("the main Quake switch restores Omarchy bindings despite saved custom keys", () => {
  const list = events('cycle_enabled = false\nquake_expand = false\nquake_enabled = true\nshortcut_quake_toggle = "SUPER + J"\n')
  assert.ok(!list.some((event) => event.startsWith("unbind ") && /code:49|grave/.test(event)))
  assert.ok(!list.includes("bind SUPER + J"))
})

test("Cycle windows keeps a working console key when custom Quake keys are inactive", () => {
  for (const off of ["quake_expand", "quake_enabled"]) {
    const list = events(`cycle_enabled = true\n${off} = false\nshortcut_quake_move = "SUPER + J"\n`)
    assert.equal(list.filter(event => event === "bind SUPER + ALT + code:49").length, 1)
    assert.ok(!list.includes("unbind SUPER + SHIFT + code:49"))
    assert.ok(!list.includes("bind SUPER + J"))
  }
})

test("remapping Cycle windows frees Omarchy's console key", () => {
  const list = events('cycle_enabled = true\nshortcut_cycle = "SUPER + J"\nquake_expand = false\n')
  assert.ok(list.includes("bind SUPER + J"))
  assert.ok(!list.some(event => event.includes("code:49")))
})

test("refresh leaves the current bindings alone when only geometry or app changes", () => {
  const settings = 'shortcut_quake_toggle = "SUPER + J"\n'
  const list = events(settings, "dev.momoi-labs.aresta", [
    settings + "quake_width = 70\n",
    settings + 'quake_app = "/usr/share/applications/foot.desktop"\n',
    settings,
  ])
  assert.ok(!list.includes("bind SUPER + J"))
  assert.equal(list.filter(event => event === "bind SUPER + ALT + code:49").length, 1)
  assert.deepEqual(list.slice(list.indexOf("refresh")), ["refresh", "refresh", "refresh"])
})

test("refresh removes both spellings of Omarchy's move binding before taking it over", () => {
  const settings = "quake_expand = true\nquake_enabled = false\ncycle_enabled = true\n"
  const list = events(settings, "dev.momoi-labs.aresta", [settings + 'shortcut_quake_move = "SUPER + K"\n'])
  const refresh = list.slice(list.indexOf("refresh"))
  assert.ok(!list.slice(0, list.indexOf("refresh")).includes("unbind SUPER + SHIFT + grave"))
  assert.deepEqual(refresh, [
    "refresh", "unbind SUPER + ALT + code:49", "bind SUPER + ALT + code:49",
    "unbind SUPER + SHIFT + grave", "unbind SUPER + SHIFT + code:49", "bind SUPER + SHIFT + code:49",
  ])
})

test("enabling expansion live removes both spellings of Omarchy's toggle binding", () => {
  const settings = "cycle_enabled = false\n"
  const list = events(settings + "quake_expand = false\n", "dev.momoi-labs.aresta", [settings + "quake_expand = true\n"])
  assert.deepEqual(list.slice(list.indexOf("refresh")), [
    "refresh", "unbind SUPER + grave", "unbind SUPER + code:49", "bind SUPER + code:49",
    "unbind SUPER + SHIFT + grave", "unbind SUPER + SHIFT + code:49", "bind SUPER + SHIFT + code:49",
  ])
})

test("refresh leaves Omarchy's stock bindings alone while expansion stays off", () => {
  const settings = "quake_expand = false\ncycle_enabled = false\n"
  const list = events(settings, "dev.momoi-labs.aresta", [settings + 'quake_enabled = true\nshortcut_quake_toggle = "SUPER + J"\n'])
  assert.deepEqual(list.slice(list.indexOf("refresh")), ["refresh"])
})

test("enabling custom Quake keys live keeps active shortcuts in the stock slots", () => {
  const settings = 'shortcut_quit = "SUPER + SHIFT + grave"\n'
  const list = events(settings + "quake_expand = false\n", "dev.momoi-labs.aresta", [
    settings + 'quake_enabled = true\nshortcut_quake_toggle = "SUPER + J"\nshortcut_quake_move = "SUPER + K"\n',
  ])
  assert.deepEqual(list.slice(list.indexOf("refresh")), [
    "refresh", "unbind SUPER + ALT + code:49", "bind SUPER + J", "bind SUPER + K",
  ])
})

test("custom Quake bindings require the Aresta bar", () => {
  const settings = 'quake_enabled = true\nshortcut_quake_toggle = "SUPER + J"\n'
  assert.ok(events(settings, "dev.momoi-labs.aresta").includes("bind SUPER + J"))
  assert.ok(!events(settings, "omarchy.bar").includes("bind SUPER + J"))
})

test("toggling Quake live only replaces its own bindings and preserves Cycle windows", () => {
  const custom = 'quake_enabled = true\nshortcut_quake_toggle = "SUPER + J"\nshortcut_quake_move = "SUPER + K"\n'
  const list = events(custom, "dev.momoi-labs.aresta", [custom + "quake_expand = false\n", custom])
  assert.deepEqual(list.slice(list.indexOf("refresh")), [
    "refresh", "unbind SUPER + J", "unbind SUPER + K",
    "bind SUPER + ALT + code:49", "bind SUPER + SHIFT + code:49",
    "refresh", "unbind SUPER + ALT + code:49", "unbind SUPER + SHIFT + code:49",
    "bind SUPER + J", "bind SUPER + K",
  ])
})

test("Quake never removes an active shortcut or shares its fallback key", () => {
  for (const key of ["SUPER + code:49", "SUPER + SHIFT + code:49", "SUPER + ALT + code:49"]) {
    for (const flags of ["quake_enabled = true", "quake_enabled = false", "quake_expand = false"]) {
      const list = events(`${flags}
shortcut_quit = "${key}"
shortcut_cycle = "${key === "SUPER + code:49" ? "SUPER + Q" : "SUPER + code:49"}"
shortcut_quake_toggle = "SUPER + J"
shortcut_quake_move = "SUPER + K"
`)
      assert.equal(list.filter(event => event === `bind ${key}`).length, 1)
      assert.ok(list.lastIndexOf(`unbind ${key}`) < list.indexOf(`bind ${key}`))
    }
  }
})

test("custom Quake shortcuts can be cleared or moved without adding a second toggle", () => {
  for (const key of ["", "SUPER + J", "SUPER + grave"]) {
    const list = events(`cycle_enabled = false\nquake_enabled = true\nshortcut_quake_toggle = "${key}"\n`)
    assert.ok(list.includes("unbind SUPER + code:49"))
    assert.ok(!list.includes("bind SUPER + code:49"))
    if (key) assert.ok(list.includes(`bind ${key}`))
  }
})
