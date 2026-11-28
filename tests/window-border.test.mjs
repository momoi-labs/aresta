import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const HARNESS = `
local general, glow = {}, {}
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
  for key, value in pairs(values.decoration and values.decoration.glow or {}) do
    glow[key] = value
  end
end
dofile(arg[1])
print(tostring(general.border_size))
print(tostring(general.col and general.col.active_border))
print(tostring(general.col and general.col.inactive_border))
print(tostring(glow.enabled))
print(tostring(glow.range))
print(tostring(glow.color))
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
    const [size, active, inactive, glow, range, color] = result.stdout.split("\n")
    return { size, active, inactive, glow, range, color }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

const LINE_ONLY = { glow: "nil", range: "nil", color: "nil" }
const RIM = { glow: "true", range: "1", color: "rgba(ffffff5c)" }

test("a light theme gets a faint black line and no rim", () => {
  assert.deepEqual(load('mode = "light"\nbackground = "#f6f6f6"\n'), {
    size: "1",
    active: "rgba(00000054)",
    inactive: "rgba(00000054)",
    ...LINE_ONLY,
  })
})

test("a dark theme gets a strong black line and the inner rim", () => {
  assert.deepEqual(load('mode = "dark"\nbackground = "#1e1e1e"\n'), {
    size: "1",
    active: "rgba(000000db)",
    inactive: "rgba(000000db)",
    ...RIM,
  })
})

test("a theme without a mode follows its background", () => {
  assert.equal(load('background = "#fafafa"\n').active, "rgba(00000054)")
  assert.equal(load('background = "#1a1b26"\n').active, "rgba(000000db)")
  assert.equal(load("").active, "rgba(000000db)")
})

test("the theme reader agrees with the settings app on odd lines", () => {
  assert.equal(load('mode = "light" # note\nbackground = "#1e1e1e"\n').active, "rgba(000000db)")
  assert.equal(load("mode = light\nbackground = #1e1e1e\n").active, "rgba(00000054)")
  assert.equal(load('background = "#ffffff" # note\n').active, "rgba(000000db)")
})

test("the rim setting turns the rim off on a dark theme", () => {
  assert.deepEqual(load('mode = "dark"\n', "border_rim_enabled = false\n"), {
    size: "1",
    active: "rgba(000000db)",
    inactive: "rgba(000000db)",
    ...LINE_ONLY,
  })
})

test("the stored opacity of each appearance sets its line", () => {
  assert.equal(load('mode = "light"\n', "border_light_opacity = 50\nborder_dark_opacity = 100\n").active, "rgba(00000080)")
  assert.equal(load('mode = "dark"\n', "border_light_opacity = 50\nborder_dark_opacity = 100\n").active, "rgba(000000ff)")
})
