import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const repo = fileURLToPath(new URL("..", import.meta.url))
const pluginsDir = join(repo, "plugins")

const expectedPlugins = {
  bar: "dev.momoi-labs.aresta",
  dock: "dev.momoi-labs.aresta.dock",
  menu: "dev.momoi-labs.aresta.menu",
  polkit: "dev.momoi-labs.aresta.polkit",
  switcher: "dev.momoi-labs.aresta.switcher",
  "control-center": "dev.momoi-labs.aresta.control-center",
  animations: "dev.momoi-labs.aresta.animations",
}

const kindEntryPoints = {
  bar: "bar",
  "bar-widget": "barWidget",
  menu: "menu",
  overlay: "overlay",
  panel: "panel",
  service: "service",
}

function findSymlinks(dir) {
  const found = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const stat = lstatSync(full)
    if (stat.isSymbolicLink()) {
      found.push(full)
    } else if (stat.isDirectory()) {
      found.push(...findSymlinks(full))
    }
  }
  return found
}

function findValidator() {
  const fromPath = spawnSync("bash", ["-c", "command -v omarchy-plugin-validate"], { encoding: "utf8" })
  if (fromPath.status === 0 && fromPath.stdout.trim()) return fromPath.stdout.trim()
  const systemPath = "/usr/share/omarchy/bin/omarchy-plugin-validate"
  return existsSync(systemPath) ? systemPath : ""
}

test("root manifest.json is removed and all 7 plugins live under plugins/", () => {
  assert.equal(existsSync(join(repo, "manifest.json")), false)
  assert.deepEqual(readdirSync(pluginsDir).sort(), Object.keys(expectedPlugins).sort())
})

test("all 7 plugin manifests are valid, contain no symlinks, and pass omarchy-plugin-validate", () => {
  const validator = findValidator()
  for (const [folder, expectedId] of Object.entries(expectedPlugins)) {
    const dir = join(pluginsDir, folder)
    const manifestPath = join(dir, "manifest.json")
    assert.equal(existsSync(manifestPath), true, `${folder}: missing manifest.json`)
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"))
    assert.equal(manifest.schemaVersion, 1, folder)
    assert.equal(manifest.id, expectedId, folder)
    assert.ok(Array.isArray(manifest.kinds) && manifest.kinds.length > 0, folder)
    assert.equal(typeof manifest.entryPoints, "object", folder)
    for (const [key, relPath] of Object.entries(manifest.entryPoints)) {
      assert.ok(typeof relPath === "string" && relPath.length > 0, `${folder}.${key}`)
      assert.equal(relPath.startsWith("/"), false, `${folder}.${key}`)
      assert.equal(relPath.includes(".."), false, `${folder}.${key}`)
      assert.equal(existsSync(join(dir, relPath)), true, `${folder}.${key}: ${relPath}`)
    }
    for (const kind of manifest.kinds) {
      const epKey = kindEntryPoints[kind]
      if (epKey) {
        assert.ok(Object.hasOwn(manifest.entryPoints, epKey), `${folder}: missing entryPoints.${epKey}`)
      }
    }
    assert.deepEqual(findSymlinks(dir), [], `${folder}: symlinks are not allowed`)
    if (validator) {
      const run = spawnSync(validator, [dir], { encoding: "utf8" })
      assert.equal(run.status, 0, `${folder}: ${run.stderr}`)
    }
  }
})
