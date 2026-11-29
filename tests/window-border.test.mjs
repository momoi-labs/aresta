import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const HARNESS = `
local general = {}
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
  for key, value in pairs(values.general or {}) do
    general[key] = value
  end
end
dofile(arg[1])
print(tostring(general.border_size))
print(tostring(general.col and general.col.active_border))
print(tostring(general.col and general.col.inactive_border))
`

function load(colors, settings = "") {
  const home = mkdtempSync(join(tmpdir(), "aresta-border-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    mkdirSync(join(home, ".local/state/omarchy/current/theme"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), `traffic_lights_enabled = false\n${settings}`)
    if (colors) writeFileSync(join(home, ".local/state/omarchy/current/theme/colors.toml"), colors)
    const result = spawnSync("lua", ["-", config], { input: HARNESS, env: { ...process.env, HOME: home }, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    const [size, active, inactive] = result.stdout.split("\n")
    return { size, active, inactive }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test("a light theme gets a faint black line", () => {
  assert.deepEqual(load('mode = "light"\nbackground = "#f6f6f6"\n'), {
    size: "1",
    active: "rgba(0000000d)",
    inactive: "rgba(0000000d)",
  })
})

test("a dark theme gets a strong black line", () => {
  assert.deepEqual(load('mode = "dark"\nbackground = "#1e1e1e"\n'), {
    size: "1",
    active: "rgba(00000026)",
    inactive: "rgba(00000026)",
  })
})

test("a theme without a mode follows its background", () => {
  assert.equal(load('background = "#fafafa"\n').active, "rgba(0000000d)")
  assert.equal(load('background = "#1a1b26"\n').active, "rgba(00000026)")
  assert.equal(load("").active, "rgba(00000026)")
})

test("the theme reader agrees with the settings app on odd lines", () => {
  assert.equal(load('mode = "light" # note\nbackground = "#1e1e1e"\n').active, "rgba(00000026)")
  assert.equal(load("mode = light\nbackground = #1e1e1e\n").active, "rgba(0000000d)")
  assert.equal(load('background = "#ffffff" # note\n').active, "rgba(00000026)")
})

test("the stored opacity of each appearance sets its line", () => {
  assert.equal(load('mode = "light"\n', "border_light_opacity = 50\nborder_dark_opacity = 100\n").active, "rgba(00000080)")
  assert.equal(load('mode = "dark"\n', "border_light_opacity = 50\nborder_dark_opacity = 100\n").active, "rgba(000000ff)")
})
