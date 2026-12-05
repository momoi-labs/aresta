import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const HARNESS = `
local TITLEBARS = "/usr/lib/omarchy-hyprland-titlebars/titlebars.so"
local has_app_icon = arg[2] == "icon"
local buttons, bars = {}, {}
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
hl.get_config = function(key)
  if key == "plugin.hyprbars.bar_app_icon" then
    if has_app_icon then return false end
    return nil
  end
  return nil
end
hl.config = function(values)
  local hyprbars = values and values.plugin and values.plugin.hyprbars
  if hyprbars then
    bars[#bars + 1] = hyprbars
  end
end
hl.plugin.load = function(path)
  if path == TITLEBARS then
    hl.plugin.hyprbars = rawget(hl.plugin, "hyprbars") or {
      add_button = function(button)
        buttons[#buttons + 1] = button
      end,
    }
  end
end
local open = io.open
io.open = function(path, ...)
  if path == TITLEBARS then
    return { close = function() end }
  end
  return open(path, ...)
end

dofile(arg[1])

hl.plugin.load(TITLEBARS)
hl.config({
  plugin = {
    hyprbars = {
      workspace_tag = "omarchy-titlebar",
      bar_title_enabled = not has_app_icon,
      bar_app_icon = has_app_icon or nil,
    },
  },
})
for _, button in ipairs({
  { icon = "×", shape = "close" },
  { icon = "◫", shape = "tile" },
  { icon = "□", shape = "maximize" },
  { icon = "−", shape = "minimize" },
}) do
  hl.plugin.hyprbars.add_button({
    bg_color = "rgba(00000000)",
    fg_color = "rgb(ffffff)",
    size = 20,
    icon = button.icon,
    shape = button.shape,
  })
end

local function show(value)
  if value == nil then return "nil" end
  return tostring(value)
end
for _, button in ipairs(buttons) do
  print("button " .. button.icon .. " " .. show(button.shape) .. " " .. button.size .. " " .. button.bg_color .. " " .. button.fg_color)
end
for _, values in ipairs(bars) do
  print("bars " .. show(values.workspace_tag) .. " " .. show(values.bar_title_enabled) .. " " .. show(values.bar_app_icon))
end
`

function load(settings, { appIcon = true } = {}) {
  const home = mkdtempSync(join(tmpdir(), "aresta-titlebars-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), settings)
    const result = spawnSync("lua", ["-", config, appIcon ? "icon" : "plain"], {
      input: HARNESS,
      env: { ...process.env, HOME: home },
      encoding: "utf8",
    })
    assert.equal(result.status, 0, result.stderr)
    const lines = result.stdout.trim().split("\n")
    return {
      buttons: lines.filter(line => line.startsWith("button ")).map(line => line.slice(7)),
      bars: lines.filter(line => line.startsWith("bars ")).map(line => line.slice(5)),
    }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

const LIGHTS = [
  "× close 14 rgb(ff5f57) rgba(00000099)",
  "− minimize 14 rgb(febc2e) rgba(00000099)",
  "□ maximize 14 rgb(28c840) rgba(00000099)",
]
const TILE = "◫ tile 14 rgb(8e8e93) rgba(00000099)"

test("the tile button is dropped by default, leaving the three traffic lights in order", () => {
  assert.deepEqual(load("").buttons, LIGHTS)
})

test("the tile button setting adds it after the traffic lights at their size", () => {
  assert.deepEqual(load("title_bar_tile_button = true\n").buttons, [...LIGHTS, TILE])
})

test("the tile button follows the traffic light size", () => {
  const { buttons } = load("title_bar_tile_button = true\ntraffic_light_size = 18\n")
  assert.equal(buttons.length, 4)
  assert.ok(buttons.every(button => button.split(" ")[2] === "18"), buttons.join("\n"))
})

test("always on title bars add the traffic lights once, with shapes, and the tile button when on", () => {
  assert.deepEqual(load("title_bars_always = true\n").buttons, LIGHTS)
  assert.deepEqual(load("title_bars_always = true\ntitle_bar_tile_button = true\n").buttons, [...LIGHTS, TILE])
})

test("the title bar content sets the title and the app icon", () => {
  for (const [content, expected] of [
    ["", "true false"],
    ['title_bar_content = "title"\n', "true false"],
    ['title_bar_content = "icon"\n', "false true"],
    ['title_bar_content = "both"\n', "true true"],
  ]) {
    const { bars } = load(content)
    assert.deepEqual(bars, [`omarchy-titlebar ${expected}`], content)
    const always = load(`title_bars_always = true\n${content}`).bars
    assert.deepEqual(always, [` ${expected}`, ` ${expected}`], content)
  }
})

test("a titlebars plugin without the app icon option always shows the title", () => {
  for (const content of ["title", "icon", "both"]) {
    const settings = `title_bar_content = "${content}"\n`
    assert.deepEqual(load(settings, { appIcon: false }).bars, ["omarchy-titlebar true nil"], content)
    assert.deepEqual(load(`title_bars_always = true\n${settings}`, { appIcon: false }).bars, [" true nil", " true nil"], content)
  }
})

test("title bars off leave Omarchy's buttons and config alone", () => {
  const { buttons, bars } = load("traffic_lights_enabled = false\ntitle_bar_tile_button = true\ntitle_bars_always = true\n")
  assert.deepEqual(buttons, [
    "× close 20 rgba(00000000) rgb(ffffff)",
    "◫ tile 20 rgba(00000000) rgb(ffffff)",
    "□ maximize 20 rgba(00000000) rgb(ffffff)",
    "− minimize 20 rgba(00000000) rgb(ffffff)",
  ])
  assert.deepEqual(bars, ["omarchy-titlebar false true"])
})
