import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import vm from "node:vm"

const quake = {}
vm.runInNewContext(readFileSync(new URL("../plugins/bar/Quake.js", import.meta.url), "utf8"), quake)

test("the console retracts completely and expands below its configured center", () => {
  for (const [width, height] of [[70, 11], [28, 5]]) {
    const closed = quake.frame(0, 700, 400, 300, width, height)
    assert.equal(closed.height, 0)
    assert.equal(closed.barFill, 0)
    assert.equal(quake.frame(0.24, 700, 400, 300, width, height).barFill, 1)
    const moving = quake.frame(0.4, 700, 400, 300, width, height)
    assert.equal(moving.x + moving.width / 2, 700)
    const open = quake.frame(1, 700, 400, 300, width, height)
    assert.equal(open.barFill, 1)
    assert.deepEqual([open.x, open.width, open.height], [500, 400, 300])
  }
})

test("automatic size uses the available height and keeps a two to one console", () => {
  const box = quake.panel(2000, 1100, "center", 0, 50, 70)
  assert.equal(box.left, 450)
  assert.equal(box.right, 450)
  assert.equal(box.bottom, 550)
})

test("free corners move both axes and leave the opposite side fixed", () => {
  const start = quake.panel(2000, 1100, "free", 50, 50, 60)
  for (const side of ["top-left", "bottom-left", "top-right", "bottom-right"]) {
    const left = side.endsWith("left")
    const result = quake.resize(start, "free", side, left ? -5 : 5, 10)
    const box = quake.panel(2000, 1100, "free", result.w, result.h, result.x)
    assert.equal(box.left, start.left - (left ? 100 : 0))
    assert.equal(box.right, start.right - (left ? 0 : 100))
    assert.equal(box.bottom, start.bottom - 110)
  }
})

test("side and base gestures only change their own dimension", () => {
  const start = quake.panel(1000, 600, "free", 50, 50, 65)
  const right = quake.resize(start, "free", "right", 70, 10)
  assert.equal(right.h, 50)
  assert.equal(right.x + right.w / 2, 98)
  assert.equal(right.x - right.w / 2, 40)
  for (const side of ["top", "bottom"]) {
    const base = quake.resize(start, "free", side, 30, 100)
    assert.equal(base.w, 50)
    assert.equal(base.h, 94)
    assert.equal(base.x, 65)
  }
})

test("left, center and right keep their anchors across resizes and display changes", () => {
  for (const position of ["left", "center", "right"]) {
    const start = quake.panel(1900, 1000, position, 60, 50, 14)
    const resized = quake.resize(start, position, "left", -8, 0)
    const box = quake.panel(1000, 800, position, resized.w, resized.h, resized.x)
    if (position === "center") assert.equal(box.left, box.right)
    else assert.equal(box[position], 20)
    assert.equal(box.w, position === "center" ? 76 : 68)
  }
})

test("the expansion and contraction share a clamped two-stage timeline", () => {
  assert.equal(quake.ramp(0.24, 0.24, 1), 0)
  assert.ok(quake.ramp(0.24, 0, 0.63) > 0)
  assert.equal(quake.ramp(0.63, 0, 0.63), 1)
  assert.ok(quake.ramp(0.63, 0.24, 1) < 1)
  assert.equal(quake.ramp(1, 0.24, 1), 1)
})
