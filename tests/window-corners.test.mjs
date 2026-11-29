import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const HARNESS = `
local decoration = {}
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
hl.config = function(values)
  for key, value in pairs(values.decoration or {}) do
    decoration[key] = value
  end
end
dofile(arg[1])
print(tostring(decoration.rounding))
print(tostring(decoration.rounding_power))
`

function load(settings = "") {
  const home = mkdtempSync(join(tmpdir(), "aresta-corners-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), `traffic_lights_enabled = false\n${settings}`)
    const result = spawnSync("lua", ["-", config], { input: HARNESS, env: { ...process.env, HOME: home }, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    const [rounding, power] = result.stdout.split("\n")
    return { rounding, power }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test("the default corner asks Hyprland for the nearest rounding to 24 px", () => {
  assert.deepEqual(load(), { rounding: "15", power: "3.1" })
})

test("a circle arc sends the radius unchanged", () => {
  assert.deepEqual(load("window_rounding = 20\nwindow_rounding_power = 2\n"), { rounding: "20", power: "2" })
})

test("a squircle sends half the radius", () => {
  assert.deepEqual(load("window_rounding = 24\nwindow_rounding_power = 4\n"), { rounding: "12", power: "4" })
})

test("a circle arc stops at the largest rounding Hyprland accepts", () => {
  assert.deepEqual(load("window_rounding = 24\nwindow_rounding_power = 2\n"), { rounding: "20", power: "2" })
})
