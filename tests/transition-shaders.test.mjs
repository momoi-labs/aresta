import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const script = fileURLToPath(new URL("../scripts/build-shaders.sh", import.meta.url))
const shaders = fileURLToPath(new URL("../plugins/animations/shaders", import.meta.url))
const effect = readFileSync(new URL("../plugins/animations/TransitionEffect.qml", import.meta.url), "utf8")
const qsb = spawnSync("bash", ["-c", "command -v qsb || ls /usr/lib/qt6/bin/qsb"], { encoding: "utf8" }).stdout.trim()

function reflection(file) {
  const dump = spawnSync(qsb, ["-d", file], { encoding: "utf8" }).stdout
  const json = dump.slice(dump.indexOf("Reflection info: ") + 17)
  let depth = 0
  for (let i = 0; i < json.length; i++) {
    if (json[i] === "{") depth++
    if (json[i] === "}" && --depth === 0) return JSON.parse(json.slice(0, i + 1))
  }
  throw new Error(`no reflection in ${file}`)
}

test("every transition shader compiles and reads only the effect's properties", () => {
  const out = mkdtempSync(join(tmpdir(), "aresta-shaders-"))
  try {
    const run = spawnSync("bash", [script, out], { encoding: "utf8" })
    assert.equal(run.status, 0, run.stderr)
    const names = readdirSync(shaders).filter(name => name.endsWith(".frag")).sort()
    assert.deepEqual(names, ["katana.frag", "wipe.frag"])
    for (const name of names) {
      const file = join(out, `${name}.qsb`)
      assert.ok(existsSync(file), name)
      const info = reflection(file)
      assert.deepEqual(info.combinedImageSamplers.map(sampler => sampler.name), ["source"], name)
      const offsets = Object.fromEntries(info.uniformBlocks[0].members.map(member => [member.name, member.offset]))
      assert.equal(offsets.qt_Matrix, 0, name)
      assert.equal(offsets.qt_Opacity, 64, name)
      for (const member of info.uniformBlocks[0].members) {
        if (member.name.startsWith("qt_")) continue
        assert.match(effect, new RegExp(`property \\w+ ${member.name}\\b`), `${name}: ${member.name}`)
      }
    }
  } finally {
    rmSync(out, { recursive: true })
  }
})

test("build-shaders.sh falls back to precompiled .frag.qsb files when qsb is missing", () => {
  const out = mkdtempSync(join(tmpdir(), "aresta-shaders-fallback-"))
  try {
    const inPlace = spawnSync("bash", [script], {
      env: { ...process.env, QSB: "" },
      encoding: "utf8",
    })
    assert.equal(inPlace.status, 0, inPlace.stderr)

    const copyRun = spawnSync("bash", [script, out], {
      env: { ...process.env, QSB: "" },
      encoding: "utf8",
    })
    assert.equal(copyRun.status, 0, copyRun.stderr)

    for (const name of ["katana.frag.qsb", "wipe.frag.qsb"]) {
      const committed = join(shaders, name)
      const copied = join(out, name)
      assert.ok(existsSync(committed), name)
      assert.ok(existsSync(copied), name)
      assert.deepEqual(readFileSync(copied), readFileSync(committed), name)
    }
  } finally {
    rmSync(out, { recursive: true })
  }
})
