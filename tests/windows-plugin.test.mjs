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
hl.plugin.load = function(path) print(path) end
hl.plugin.aresta_windows = {
  blurred_shadow = function() print("blurred_shadow") end,
  stock_shadow = function() print("stock_shadow") end,
}
dofile(arg[1])
`

function loaded({ plugin, settings = "" }) {
  const home = mkdtempSync(join(tmpdir(), "aresta-windows-"))
  try {
    mkdirSync(join(home, ".config/aresta"), { recursive: true })
    writeFileSync(join(home, ".config/aresta/settings.toml"), settings)
    if (plugin) {
      mkdirSync(join(home, ".local/lib/aresta"), { recursive: true })
      writeFileSync(join(home, ".local/lib/aresta/aresta-windows.so"), "")
    }
    const result = spawnSync("lua", ["-", config], { input: HARNESS, env: { ...process.env, HOME: home }, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.split("\n").filter(Boolean).map((path) => path.replace(home, "~"))
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test("the config loads the window plugin when install.sh built it", () => {
  assert.deepEqual(loaded({ plugin: true }), ["~/.local/lib/aresta/aresta-windows.so", "blurred_shadow"])
})

test("the config loads the window plugin when Aresta's traffic lights are off", () => {
  assert.deepEqual(loaded({ plugin: true, settings: "traffic_lights_enabled = false\n" }), ["~/.local/lib/aresta/aresta-windows.so", "blurred_shadow"])
})

test("Aresta windows off puts the plugin back on the stock shadow", () => {
  assert.deepEqual(loaded({ plugin: true, settings: "windows_enabled = false\n" }), ["~/.local/lib/aresta/aresta-windows.so", "stock_shadow"])
})

test("the config loads no window plugin when the build failed", () => {
  assert.deepEqual(loaded({ plugin: false }), [])
})
