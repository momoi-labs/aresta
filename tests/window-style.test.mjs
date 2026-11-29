import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const config = fileURLToPath(new URL("../hypr/aresta.lua", import.meta.url))

const HARNESS = `
local set, rules, calls = {}, {}, {}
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
hl.plugin.aresta_windows = {
  blurred_shadow = function() calls[#calls + 1] = "blurred" end,
  stock_shadow = function() calls[#calls + 1] = "stock" end,
}
local function collect(prefix, values)
  for key, value in pairs(values) do
    if type(value) == "table" then
      collect(prefix .. key .. ".", value)
    else
      set[#set + 1] = prefix .. key
    end
  end
end
hl.config = function(values)
  collect("", { general = values.general or {}, decoration = values.decoration or {} })
end
hl.window_rule = function(rule)
  if rule.no_shadow ~= nil then
    rules[#rules + 1] = rule.match.class
  end
end
dofile(arg[1])
table.sort(set)
print(table.concat(set, ","))
print(table.concat(rules, ","))
print(table.concat(calls, ","))
`

function load(settings) {
  const home = mkdtempSync(join(tmpdir(), "aresta-style-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    mkdirSync(join(home, ".local/lib/aresta"), { recursive: true })
    writeFileSync(join(home, ".local/lib/aresta/aresta-windows.so"), "")
    writeFileSync(join(home, ".config/aresta/settings.toml"), `traffic_lights_enabled = false\n${settings}`)
    const result = spawnSync("lua", ["-", config], { input: HARNESS, env: { ...process.env, HOME: home }, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    const [set, rules, calls] = result.stdout.split("\n")
    return { set, rules, calls }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test("the window style is on when the key is missing", () => {
  const style = load("")
  assert.match(style.set, /decoration\.rounding,/)
  assert.match(style.set, /general\.border_size/)
  assert.match(style.set, /decoration\.shadow\.range/)
  assert.equal(style.calls, "blurred")
})

test("the window style off leaves Omarchy's corners, border and shadow alone", () => {
  for (const settings of ["windows_enabled = false\n", "windows_enabled = false\nshadow_enabled = false\n"]) {
    const style = load(settings)
    assert.equal(style.set, "")
    assert.equal(style.rules, "")
    assert.equal(style.calls, "stock")
  }
})

test("the shadow switch off still hides the shadow when the window style is on", () => {
  const style = load("shadow_enabled = false\n")
  assert.equal(style.set.includes("decoration.shadow.enabled"), true)
  assert.equal(style.rules, ".*")
  assert.equal(style.calls, "blurred")
})
