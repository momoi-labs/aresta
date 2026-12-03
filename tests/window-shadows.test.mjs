import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const HARNESS = `
local shadow, hidden = {}, {}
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
hl.get_loaded_plugins = function()
  return os.getenv("ARESTA_TEST_PLUGIN") and { { name = "aresta-windows" } } or {}
end
hl.config = function(values)
  for key, value in pairs(values.decoration and values.decoration.shadow or {}) do
    shadow[key] = value
  end
end
hl.window_rule = function(rule)
  if rule.no_shadow ~= nil then
    hidden[#hidden + 1] = rule.match.class .. "=" .. tostring(rule.no_shadow)
  end
end
dofile(arg[1])
print(tostring(shadow.enabled))
print(tostring(shadow.range))
print(tostring(shadow.offset))
print(tostring(shadow.color))
print(tostring(shadow.color_inactive))
print(table.concat(hidden, ","))
`

function load(settings, plugin = false) {
  const home = mkdtempSync(join(tmpdir(), "aresta-shadow-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), `traffic_lights_enabled = false\n${settings}`)
    const result = spawnSync("lua", ["-", config], { input: HARNESS, env: { ...process.env, HOME: home, ...(plugin ? { ARESTA_TEST_PLUGIN: "1" } : {}) }, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    const [enabled, range, offset, color, inactive, hidden] = result.stdout.split("\n")
    return { enabled, range, offset, color, inactive, hidden }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test("shadows off keeps Hyprland shadows on and hides them on every window", () => {
  assert.deepEqual(load("shadow_enabled = false\n"), {
    enabled: "true",
    range: "nil",
    offset: "nil",
    color: "nil",
    inactive: "nil",
    hidden: ".*=true",
  })
})

test("without the window plugin the defaults give the even stock shadow", () => {
  assert.deepEqual(load(""), {
    enabled: "true",
    range: "45",
    offset: "0 0",
    color: "rgba(00000033)",
    inactive: "rgba(00000021)",
    hidden: "",
  })
})

test("without the window plugin a saved offset stays out of the stock shadow", () => {
  const shadow = load("shadow_range = 30\nshadow_offset = 6\n")
  assert.equal(shadow.range, "30")
  assert.equal(shadow.offset, "0 0")
})

test("with the window plugin the defaults give the blurred shadow, moved down", () => {
  assert.deepEqual(load("", true), {
    enabled: "true",
    range: "60",
    offset: "0 18",
    color: "rgba(00000033)",
    inactive: "rgba(00000021)",
    hidden: "",
  })
})

test("with the window plugin the shadow controls drive the blurred shadow", () => {
  const shadow = load("shadow_range = 30\nshadow_offset = 6\n", true)
  assert.equal(shadow.range, "40")
  assert.equal(shadow.offset, "0 6")
})

test("the tiled shadow clip uniforms in the shader match what the plugin sets", () => {
  const shader = readFileSync(new URL("../hypr/windows/shaders/shadow.glsl", import.meta.url), "utf8")
  const plugin = readFileSync(new URL("../hypr/windows/main.cpp", import.meta.url), "utf8")
  const clips = Number(plugin.match(/MAX_TILED_CLIPS = (\d+);/)[1])
  assert.match(shader, /uniform int\s+arestaClipCount;/)
  assert.match(shader, new RegExp(`uniform vec4 arestaClipBoxes\\[${clips}\\];`))
  assert.match(shader, new RegExp(`uniform vec2 arestaClipRadii\\[${clips}\\];`))
  for (const name of ["arestaClipCount", "arestaClipBoxes", "arestaClipRadii"])
    assert.ok(plugin.includes(`glGetUniformLocation(prog, "${name}")`), name)
})
