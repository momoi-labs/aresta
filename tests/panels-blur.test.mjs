import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8")
const menu = read("../plugins/menu/Menu.qml")
const controlCenter = read("../plugins/control-center/ControlCenterView.qml")
const controlCenterWidget = read("../plugins/control-center/ControlCenterWidget.qml")
const panelSettings = read("../plugins/control-center/PanelSettings.js")
const switcher = read("../plugins/switcher/Switcher.qml")
const bar = read("../plugins/bar/Bar.qml")
const dock = read("../plugins/dock/DockWindow.qml")
const settingsApp = read("../app-nsh/data.ts")

const HARNESS = `
local blur, rules = {}, {}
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
o.software_rendering_defaults = function() return os.getenv("SOFTWARE") == "1" end
hl.get_loaded_plugins = function() return {} end
hl.config = function(values)
  for key, value in pairs(values.decoration and values.decoration.blur or {}) do
    blur[#blur + 1] = key .. "=" .. tostring(value)
  end
end
hl.layer_rule = function(rule)
  if rule.blur ~= nil or rule.blur_popups ~= nil then
    rules[#rules + 1] = rule.match.namespace .. " blur=" .. tostring(rule.blur) .. " ignore_alpha=" .. tostring(rule.ignore_alpha) .. " blur_popups=" .. tostring(rule.blur_popups)
  end
end
dofile(arg[1])
table.sort(blur)
print(table.concat(blur, ","))
print(table.concat(rules, ";"))
`

function load(settings, software = false) {
  const home = mkdtempSync(join(tmpdir(), "aresta-blur-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), `traffic_lights_enabled = false\n${settings}`)
    const result = spawnSync("lua", ["-", config], {
      input: HARNESS,
      env: { ...process.env, HOME: home, SOFTWARE: software ? "1" : "0" },
      encoding: "utf8",
    })
    assert.equal(result.status, 0, result.stderr)
    const [blur, rules] = result.stdout.split("\n")
    return { blur, rules }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

const curve = (panelsAlpha, blur) => {
  const t = Math.max(0, Math.min(1, (Math.max(0.3, Math.min(1, panelsAlpha)) - 0.3) / 0.7))
  return blur ? 0.55 + t * 0.2 : 0.84 + t * 0.15
}

test("blur is on by default with the frosted glass config and panel layer rules", () => {
  for (const settings of ["", "panels_translucent = true\npanels_blur = true\n"]) {
    const { blur, rules } = load(settings)
    assert.equal(blur, [
      "brightness=0.9", "contrast=0.9", "enabled=true", "new_optimizations=true", "noise=0.02",
      "passes=3", "popups=true", "popups_ignorealpha=0.45", "size=8", "vibrancy=0.25",
      "vibrancy_darkness=0.2", "xray=false",
    ].join(","))
    assert.equal(rules, [
      "^(aresta-bar|aresta-dock|aresta-dock-apps|omarchy-menu|aresta-switcher)$ blur=true ignore_alpha=0.45 blur_popups=nil",
      "^aresta-bar$ blur=nil ignore_alpha=nil blur_popups=true",
    ].join(";"))
  }
})

test("blur off or opaque panels leave decoration.blur alone and add no blur rules", () => {
  for (const settings of ["panels_blur = false\n", "panels_translucent = false\n", "panels_translucent = false\npanels_blur = false\n"]) {
    assert.deepEqual(load(settings), { blur: "", rules: "" }, settings)
  }
})

test("software rendering skips blur", () => {
  assert.deepEqual(load("", true), { blur: "", rules: "" })
})

test("search and control center glass stays above ignore_alpha with blur on", () => {
  assert.match(menu, /panels_blur: true/)
  assert.match(menu, /panelsBlur: root\.searchSettings\.panels_blur/)
  assert.match(menu, /effectiveAlpha: root\.panelsTranslucent && root\.panelsBlur \? 0\.55 \+ root\.alphaT \* 0\.2 : 0\.84 \+ root\.alphaT \* 0\.15/)
  assert.match(controlCenter, /effectiveAlpha: translucent && blur \? 0\.55 \+ alphaT \* 0\.2 : 0\.84 \+ alphaT \* 0\.15/)
  assert.match(controlCenterWidget, /panelsBlur: panelSettings\.panels_blur/)
  assert.match(controlCenterWidget, /blur: root\.panelsBlur/)
  assert.match(panelSettings, /panels_blur: true/)
  for (let percent = 30; percent <= 100; percent += 5) {
    const on = curve(percent / 100, true)
    const off = curve(percent / 100, false)
    assert.ok(on >= 0.55 && on <= 0.75 && on > 0.45, `${percent}% on`)
    assert.ok(off >= 0.84 && off <= 0.99, `${percent}% off`)
  }
  assert.ok(Math.abs(curve(0.7, true) - 0.6643) < 0.001)
})

test("ignore_alpha clips the search shadow halo and stays under every panel glass", () => {
  const lua = readFileSync(config, "utf8")
  const ignoreAlpha = Number(lua.match(/blur = true, ignore_alpha = ([\d.]+)/)[1])
  assert.equal(ignoreAlpha, 0.45)
  const shadow = menu.match(/cardShadow: root\.lightCard \? Qt\.rgba\(0, 0, 0, ([\d.]+)\) : Qt\.rgba\(0, 0, 0, ([\d.]+)\)/)
  assert.deepEqual([Number(shadow[1]), Number(shadow[2])], [0.2, 0.5])
  assert.match(menu, /RectangularShadow \{[^}]*blur: 32/)
  const dockGlass = dock.match(/glass: dark \? Qt\.rgba\([^)]*, ([\d.]+)\) : Qt\.rgba\([^)]*, ([\d.]+)\)/)
  const barOpacity = Number(bar.match(/bar_opacity: (\d+)/)[1]) / 100
  const glass = [Number(dockGlass[1]), Number(dockGlass[2]), barOpacity, 0.5, curve(0.3, true)]
  for (const alpha of glass) assert.ok(alpha > ignoreAlpha, `${alpha}`)
})

test("the switcher keeps its glass above ignore_alpha while blur is on", () => {
  assert.match(switcher, /panels_blur: true/)
  assert.match(switcher, /panelsAlpha: Math\.max\(panelsTranslucent && panelsBlur \? 0\.5 : 0\.3, Math\.min\(1, panelSettings\.panels_opacity \/ 100\)\)/)
})

test("settings offers blur under translucent panels and previews it", () => {
  const preview = read("../app-nsh/previews.tsx")
  assert.match(settingsApp, /key: "panels_translucent"[^\n]*\n\s*\{ type: "toggle", key: "panels_blur", requires: "panels_translucent", label: "Blur behind panels", hint: "Frosted glass behind Menu Bar, Dock, Aresta Search, Control Center and App Switcher"/)
  assert.match(preview, /glassPanels\(s\) && on\(s, "panels_blur"\)/)
  assert.equal((preview.match(/frosted\(p\.s\)/g) || []).length, 3)
  assert.match(preview, /on\(p\.s, "panels_blur"\) \? Math\.max\(0\.5, panelAlpha\(p\.s\)\) : panelAlpha\(p\.s\)/)
  assert.match(preview, /on\(s, "panels_blur"\) \? 0\.55 \+ t \* 0\.2 : 0\.84 \+ t \* 0\.15/)
  assert.match(preview, /<Frost /)
})
