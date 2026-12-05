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
print(table.concat(events, "\\n"))
`

function events(settings) {
  const home = mkdtempSync(join(tmpdir(), "aresta-bindings-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), settings)
    const result = spawnSync("lua", ["-", config], { input: HARNESS, env: { ...process.env, HOME: home }, encoding: "utf8" })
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

test("Omarchy's Quake bindings stay when cycle and quake are off", () => {
  const list = events("cycle_enabled = false\nquake_enabled = false\n")
  assert.ok(!list.some((event) => event.startsWith("unbind ") && /code:49|grave/.test(event)))
})
