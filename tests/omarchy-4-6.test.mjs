import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import vm from "node:vm"

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

test("the dock no longer uses ScreenMoveRemap, which Omarchy 4.6 removed", () => {
  assert.doesNotMatch(read("plugins/dock/DockWindow.qml"), /ScreenMoveRemap|remapGuard/)
})

test("the bar no longer drives the indicator peek Omarchy 4.6 removed", () => {
  assert.doesNotMatch(read("plugins/bar/Bar.qml"), /centerSectionRevealHeld|centerHoverRevealSuppressed|peeking|peekEdge/)
})

test("the bar honors Omarchy's bar-off toggle and syncHidden IPC", () => {
  const bar = read("plugins/bar/Bar.qml")
  assert.match(bar, /property bool barHidden: false/)
  assert.match(bar, /toggles\/bar-off/)
  assert.match(bar, /ShellIpc\s*\{[\s\S]*?target:\s*"omarchy\.bar"[\s\S]*?function syncHidden\(\): void/)
  assert.match(bar, /barHidden:\s*root\.barHidden/)
  assert.match(bar, /exclusionMode:\s*root\.barHidden \? ExclusionMode\.Ignore : ExclusionMode\.Normal/)
  assert.match(bar, /margins\s*\{\s*top:\s*root\.barHidden \? -root\.barSize : 0\s*\}/)
})

test("the bar requests one rescan when placed widgets have metadata but no components", () => {
  const bar = read("plugins/bar/Bar.qml")
  const check = bar.match(/function missingWidgets\(\) \{[\s\S]*?\n  \}/)[0]
  const state = {
    barWidgetRegistry: null,
    sectionOrder: ["center"],
    layout: { center: [{ id: "omarchy.clock" }] },
    widgetSlots: [{ moduleName: "omarchy.clock", activeItem: null }],
  }
  const missing = vm.runInNewContext(`(${check})`, state)
  assert.equal(missing(), false)
  state.barWidgetRegistry = { widgets: { "omarchy.clock": { component: null } } }
  assert.equal(missing(), true)
  state.widgetSlots.push({ moduleName: "omarchy.menu", activeItem: {} })
  assert.equal(missing(), false)
  state.widgetSlots.pop()
  state.layout.center = []
  assert.equal(missing(), false)
  state.layout.center = ["omarchy.clock"]
  state.barWidgetRegistry.widgets["omarchy.clock"].component = {}
  assert.equal(missing(), false)
  assert.match(bar, /running: !requested && root.missingWidgets\(\)[\s\S]*?requested = true[\s\S]*?"rescanPlugins"/)
})

test("the menu opens the keybindings view from Omarchy 4.6's keybindings mode", () => {
  const menu = read("plugins/menu/Menu.qml")
  assert.match(menu, /payload\.mode === "keybindings"[\s\S]*?openKeybindings\(\)/)
  assert.match(menu, /\["omarchy-menu-keybindings", "--records"\]/)
  assert.match(menu, /\["omarchy-menu-keybindings", "--dispatch", kbEntry\.dispatcher, kbEntry\.arg\]/)
})

test("a menu row that summons the menu reopens it in place instead of through the shell", () => {
  const runAction = read("plugins/menu/Menu.qml").match(/function runAction\(action\) \{[\s\S]*?\n  \}/)[0]
  assert.match(runAction, /summon\.id === "omarchy\.menu"[\s\S]*?root\.open\(summon\.payload\)[\s\S]*?return[\s\S]*?root\.shell\.summon/)
})

test("keybinding records split into labels and dispatch targets", () => {
  const model = {}
  vm.runInNewContext(read("plugins/menu/MenuModel.js").replace(/^\.pragma library$/m, ""), model)
  const parsed = JSON.parse(JSON.stringify(model.parseKeybindingsRecords("SUPER + K  Keybindings\tglobal\tomarchy:menu\n\nplain row\nSUPER + T  Run\texec\ta\tb\n")))
  assert.deepEqual(parsed.options, ["SUPER + K  Keybindings", "plain row", "SUPER + T  Run"])
  assert.deepEqual(parsed.entries, [
    { label: "SUPER + K  Keybindings", dispatcher: "global", arg: "omarchy:menu" },
    { label: "plain row", dispatcher: "", arg: "" },
    { label: "SUPER + T  Run", dispatcher: "exec", arg: "a\tb" },
  ])
})
