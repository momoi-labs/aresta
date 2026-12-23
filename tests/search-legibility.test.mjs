import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const menu = readFileSync(new URL("../plugins/menu/Menu.qml", import.meta.url), "utf8")
const settings = readFileSync(new URL("../app-nsh/previews.tsx", import.meta.url), "utf8")
const controlCenter = readFileSync(new URL("../plugins/control-center/ControlCenterView.qml", import.meta.url), "utf8")

const alphaFor = (panelsAlpha) => 0.84 + Math.max(0, Math.min(1, (panelsAlpha - 0.3) / 0.7)) * 0.15

test("search card uses the Control Center opacity floor", () => {
  assert.match(controlCenter, /effectiveAlpha: translucent && blur \? 0\.55 \+ alphaT \* 0\.2 : 0\.84 \+ alphaT \* 0\.15/)
  assert.match(menu, /alphaT: Math\.max\(0, Math\.min\(1, \(root\.panelsAlpha - 0\.3\) \/ 0\.7\)\)/)
  assert.match(menu, /effectiveAlpha: root\.panelsTranslucent && root\.panelsBlur \? 0\.55 \+ root\.alphaT \* 0\.2 : 0\.84 \+ root\.alphaT \* 0\.15/)
  assert.match(menu, /cardBackground: root\.panelsTranslucent \? Qt\.rgba\([^)]*root\.effectiveAlpha\)/)
  assert.ok(Math.abs(alphaFor(0.7) - 0.9257) < 0.001)
  assert.equal(alphaFor(0.3), 0.84)
  assert.equal(alphaFor(1), 0.99)
})

test("settings preview of the search card uses the same opacity floor", () => {
  assert.match(settings, /clamp\(num\(s, "panels_opacity"\) \/ 100, 0\.3, 1\)/)
  assert.match(settings, /const t = \(panelAlpha\(s\) - 0\.3\) \/ 0\.7;/)
  assert.match(settings, /: 0\.84 \+ t \* 0\.15/)
  assert.match(settings, /SearchPreview[\s\S]*?alpha\(p\.t\.background, effectiveAlpha\(p\.s\)\)/)
})

test("search card has an elevation shadow that meets its border", () => {
  assert.match(menu, /RectangularShadow \{/)
  assert.match(menu, /maskInverted: true/)
  assert.match(menu, /x: 49\s+y: 49\s+width: Math\.max\(0, card\.width - 2\)\s+height: Math\.max\(0, card\.height - 2\)\s+radius: Math\.max\(0, root\.cornerRadius - 1\)/)
  assert.doesNotMatch(menu, /cardShine/)
})

test("search detail text is stronger than before", () => {
  assert.match(menu, /detailOpacity: root\.lightCard \? 0\.68 : 0\.72/)
  assert.equal((menu.match(/opacity: root\.detailOpacity/g) || []).length, 2)
})

test("empty search list leaves room above and below the message", () => {
  assert.match(menu, /if \(displayModel\.count === 0\) return root\.calcResult \? 0 : emptyState\.implicitHeight \+ root\.px\(24\) \* 2/)
  assert.match(menu, /id: emptyState/)
})
