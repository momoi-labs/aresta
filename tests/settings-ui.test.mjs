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
  const labels = ['accessibilityLabel="Back"', 'accessibilityLabel="Forward"', 'accessibilityLabel="Details"', 'accessibilityLabel="Cancel"', "accessibilityLabel={s.name}", "${h.displayLabel} in ${h.sectionName}", "`Reset ${row.label}`", "checks passed`", "dependency.actionLabel"]
  for (const label of labels) {
    const matching = buttons.filter((button) => button.includes(label))
    assert.ok(matching.length > 0, label)
    assert.ok(matching.some((button) => button.includes("focus-visible:ring-2")), label)
  }
  assert.ok(buttons.some((button) => button.includes("accessibilityLabel={s.name}") && button.includes("bg-primary focus-visible:ring-foreground")))
})

test("Settings text uses readable color tokens", () => {
  for (const name of ["App.tsx", "ui.tsx", "previews.tsx"]) assert.doesNotMatch(settingsSource(name), /text-subtle-foreground|text-foreground\/38|text-primary(?!-)/, name)
})
