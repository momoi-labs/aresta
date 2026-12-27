import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const settingsSource = (name) => readFileSync(new URL(`../app-nsh/${name}`, import.meta.url), "utf8")

function openingTag(source) {
  let depth = 0
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "{") depth++
    else if (source[i] === "}") depth--
    else if (source[i] === ">" && depth === 0) return source.slice(0, i)
  }
  assert.fail("unclosed <BaseButton")
}

test("Settings buttons show a keyboard focus ring", () => {
  const buttons = ["App.tsx", "ui.tsx"].flatMap((name) => settingsSource(name).split(/<BaseButton\b/).slice(1)).map(openingTag)
  const labels = ['accessibilityLabel="Back"', 'accessibilityLabel="Forward"', 'accessibilityLabel="Details"', 'accessibilityLabel={props.accessibilityLabel ?? props.label}', "accessibilityLabel={s.name}", "${h.displayLabel} in ${h.sectionName}", "`Reset ${row.label}`", "checks passed`", "dependency.actionLabel"]
  for (const label of labels) {
    const matching = buttons.filter((button) => button.includes(label))
    assert.ok(matching.length > 0, label)
    assert.ok(matching.some((button) => button.includes("focus-visible:ring-2")), label)
  }
  assert.ok(buttons.some((button) => button.includes("accessibilityLabel={s.name}") && button.includes("bg-primary focus-visible:ring-foreground")))
  assert.match(settingsSource("ui.tsx"), /<ActionButton label="Cancel"/)
  for (const label of ["Copy Report", "Check Again", "Export…", "Import…"]) assert.match(settingsSource("App.tsx"), new RegExp(`<ActionButton label="${label}"`))
})

test("Settings text uses readable color tokens", () => {
  for (const name of ["App.tsx", "ui.tsx", "previews.tsx"]) assert.doesNotMatch(settingsSource(name), /text-subtle-foreground|text-foreground\/38|text-primary(?!-)/, name)
})

test("Settings group titles stand apart from row labels", () => {
  const source = settingsSource("ui.tsx")
  for (const name of ["Card", "LiveCard"]) {
    const start = source.indexOf(`export function ${name}(`)
    assert.notEqual(start, -1, name)
    const card = source.slice(start, source.indexOf("\n}\n", start))
    assert.match(card, /<View class=\{`gap-2 \$\{props\.title \? "pt-1\.5" : ""\}/, name)
    assert.match(card, /props\.title \? <Text class="[^"]*text-\[14px\] leading-\[19px\] font-bold[^"]*">/, name)
  }
})

test("Settings off switches outline their track", () => {
  const track = settingsSource("ui.tsx").match(/trackClass=\{`([^\n]*)`\}/)?.[1]
  assert.ok(track)
  assert.match(track, /p-\[2px\] justify-center border checked:border-transparent/)
  assert.match(track, /"bg-secondary\/40 border-foreground\/\[0\.08\] checked:bg-primary\/40"/)
  assert.match(track, /"bg-secondary border-foreground\/\[0\.16\] checked:bg-primary"/)
})
