import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import model from "../plugins/polkit/Authorization.js"

const exec = "org.freedesktop.policykit.exec"
const request = (command, target = "the super user") => "Authentication is needed to run " + String.fromCharCode(96) + command + "' as " + target
const echo = request("/usr/bin/echo oi")

test("the registered agent releases the dialog and its helpers when idle", () => {
  const service = readFileSync(new URL("../plugins/polkit/PolkitService.qml", import.meta.url), "utf8")
  const panel = readFileSync(new URL("../plugins/polkit/Authorization.qml", import.meta.url), "utf8")
  assert.match(service, /Loader\s*\{\s*id: dialogLoader\s*active: false\s*sourceComponent: Authorization/)
  assert.match(service, /if \(dialogLoader\.item === currentDialog\) dialogLoader\.active = false/)
  assert.match(service, /if \(!item\) active = false/)
  assert.match(panel, /if \(!busy\) \{ idle\(\); return \}/)
  assert.doesNotMatch(service, /\b(?:FileView|Process|PanelWindow)\s*\{/)
})

test("disabling AI explanations hides Explain command and blocks auto-explain", () => {
  const card = readFileSync(new URL("../plugins/polkit/AuthorizationCard.qml", import.meta.url), "utf8")
  const panel = readFileSync(new URL("../plugins/polkit/Authorization.qml", import.meta.url), "utf8")
  const preview = readFileSync(new URL("../app-nsh/previews.tsx", import.meta.url), "utf8")
  const main = readFileSync(new URL("../app-nsh/data.ts", import.meta.url), "utf8")
  const explanation = readFileSync(new URL("../plugins/polkit/Explanation.qml", import.meta.url), "utf8")
  assert.match(card, /readonly property bool eligible: !!panel\.request\.question && !panel\.submitted && panel\.preferences\.ai/)
  assert.match(card, /if \(eligible && panel\.preferences\.summary\) runExplanation\(\)/)
  assert.match(card, /running: spinner\.visible/)
  assert.doesNotMatch(card, /!card\.previewing/)
  assert.match(panel, /function onIsResponseRequiredChanged\(\)\s*\{\s*if \(root\.flow && root\.flow\.isResponseRequired\) root\.submitted = false\s*card\.clearResponse\(\)/)
  assert.match(card, /text: card\.original && panel\.request\.command \? strings\.t\("authorizeCommand"\) : panel\.heading/)
  assert.match(card, /id: commandBox\s+visible: !!panel\.request\.command && !panel\.hiddenRequest\b/)
  assert.match(preview, /original \? "Authorize running command" : "Run a command as root\?"/)
  assert.match(preview, /const summary = on\(s, "authorization_summary"\) && on\(s, "authorization_ai"\)/)
  assert.match(preview, /if \(on\(p\.s, "authorization_ai"\) && !card\.summary\)/)
  assert.doesNotMatch(preview, /Ask AI/)
  assert.match(main, /key: "authorization_summary", requires: "authorization_ai"/)
  assert.match(card, /if \(card\.explanation !== "loading"\) return/)
  assert.match(explanation, /decodeURIComponent\(url\.slice\(7\)\)/)
  assert.match(explanation, /if \(!exited \|\| !streamDone\) return/)
  assert.match(explanation, /Component\.onDestruction:\s*\{\s*settled = true/)
})

test("the checking field is disabled and shows a fixed mask independent of the response", () => {
  const card = readFileSync(new URL("../plugins/polkit/AuthorizationCard.qml", import.meta.url), "utf8")
  assert.match(card, /id: field\s+visible: panel\.submitted \|\|/)
  assert.match(card, /enabled: field\.visible && panel\.pending && !panel\.submitted/)
  assert.match(card, /text: panel\.submitted \? "•{8}" : panel\.placeholder/)
  assert.match(card, /function clearResponse\(\)\s*\{\s*input\.clear\(\)/)
})

test("the password focus ring matches the slimmer Settings preview", () => {
  const card = readFileSync(new URL("../plugins/polkit/AuthorizationCard.qml", import.meta.url), "utf8")
  const ring = card.match(/id: field\b[\s\S]*?Rectangle \{([^{}]*\{[^{}]*\}[^{}]*visible: input\.activeFocus)\s*\}/)?.[1]
  assert.ok(ring)
  assert.match(ring, /anchors \{ fill: parent; margins: -border\.width \}/)
  assert.match(ring, /\bradius: field\.radius \+ border\.width\n/)
  assert.match(ring, /border\.width: Style\.spaceReal\(1\.25\)\n/)
  assert.match(ring, /border\.pixelAligned: false\n/)
  assert.match(ring, /border\.color: Util\.alpha\(card\.accent, 0\.55\)\n/)
})

test("pkexec separates the target from the offered identity and keeps the full path", () => {
  assert.deepEqual(model.command(echo), { text: "/usr/bin/echo oi", path: "/usr/bin/echo", target: "root" })
  for (const target of ["user alice", "user Alice Test (alice)"])
    assert.equal(model.command(request("/tmp/echo oi", target)).target, "alice")
  assert.equal(model.identityName({ string: "bob", displayName: "Robert" }), "bob")
  assert.equal(model.identityName({ id: 0 }), "0")
  for (const message of ["Autenticação necessária", echo + " as user alice", request("/bin/a ... b"),
    request("/tmp/x\n<em>"), request("/tmp/x\u202e"), request("/tmp/x\u200f"), request("/bin/foo' as user alice"),
    request("echo oi"), request("/usr/bin/id", "user alice)")])
    assert.equal(model.command(message), null)
  assert.equal(model.describe("unrelated", echo).command, undefined)
  assert.equal(model.literal("<b>\u202e\u0007\nOK"), "<b>\\u202e\\u0007\nOK")
})

test("non-sensitive commands provide AI questions, sensitive ones stay blocked, and only trusted icons resolve", () => {
  const safe = model.describe(exec, request("/usr/bin/echo oi", "user alice"))
  assert.equal(safe.icon, "terminal")
  assert.equal(safe.help, "echo")
  assert.equal(safe.question, model.describe(exec, echo).question)
  const preview = model.prompt(safe.command.text, safe.command.target, "en")
  assert.match(preview, /Target user: alice/)
  assert.match(preview, /Command: \/usr\/bin\/echo oi/)
  assert.doesNotMatch(preview, /Authentication is needed/)
  const custom = model.describe(exec, request("/usr/bin/systemctl restart nginx"))
  assert.equal(custom.help, undefined)
  assert.equal(custom.question, "What does /usr/bin/systemctl restart nginx do?")
  for (const command of ["/usr/bin/echo oi ... oi", "/usr/bin/id --token=a"])
    assert.equal(model.describe(exec, request(command)).question, undefined)
  for (const s of ["--password=sample", "--token test", "API_KEY=sample", "https://test@example.org", "-pfake", "Authorization: Bearer demo"])
    assert.equal(model.describe(exec, request("/tmp/tool " + s)).sensitive, true, s)
  for (const id of ["unlock", "authorizeCLI", "authorizeSshAgent"]) {
    const vault = model.describe("com.1password.1Password." + id, echo)
    assert.equal(vault.icon, "1password")
    assert.equal(vault.vault, true)
    assert.equal(vault.question, undefined)
  }
  for (const id of ["org.omarchy.setup-security-fingerprint-enroll", "org.omarchy.pkg-add-curated.editor"])
    assert.equal(model.describe(id, echo).icon, "omarchy")
  for (const name of ["https://example.org", "/tmp/app.svg", "../../x", "<b>test</b>", undefined])
    assert.equal(model.describe("other", echo, name).icon, "")
  assert.equal(model.describe("other", echo, "org.gnome.DiskUtility").icon, "org.gnome.DiskUtility")
})

test("each built-in command has an offline summary and localized question in both languages", () => {
  for (const language of ["en", "pt-BR"]) {
    const strings = JSON.parse(readFileSync(new URL(`../plugins/polkit/i18n/${language}.json`, import.meta.url)))
    for (const name of ["echo oi", "id", "whoami", "true", "pacman -Syu", "pacman -Qu"]) {
      const command = request("/usr/bin/" + name, "user alice")
      const {help, question} = model.describe(exec, command, "", language)
      assert.ok(strings[help] && strings[help + "Impact"])
      assert.match(question, language === "pt-BR" ? /^(O que|Qual)/ : /^(What|Whose)/)
      const preview = model.prompt("/usr/bin/" + name, "alice", language)
      assert.match(preview, language === "pt-BR" ? /Brazilian Portuguese/ : /English/)
      assert.doesNotMatch(preview, /Authentication is needed/)
    }
  }
})

test("authorization preferences use top-level flags and leave the provider alone", () => {
  const defaults = {original: false, summary: false, ai: true}
  assert.deepEqual(model.preferences(""), defaults)
  assert.deepEqual(model.preferences('authorization_ai = "no"\n[other]\nauthorization_original = true'), defaults)
  assert.deepEqual(model.preferences("authorization_original = true\nauthorization_summary=true\nauthorization_ai = false # offline\nauthorization_enabled=true"),
    {original: true, summary: true, ai: false})
})

test("dialog frame follows window preferences and Omarchy overrides", () => {
  const custom = "window_rounding = 8\nwindow_rounding_power = 4.2\nborder_size=2\nshadow_enabled=false\nshadow_active_opacity=120"
  const frame = model.windowSettings(custom)
  assert.equal(frame.window_rounding, 8)
  assert.equal(frame.window_rounding_power, 4.2)
  assert.equal(frame.border_size, 2)
  assert.equal(frame.shadow_enabled, false)
  assert.equal(frame.shadow_active_opacity, 100)
  const blocked = model.windowSettings("", false, false, true, true)
  assert.equal(blocked.corners_enabled, false)
  assert.equal(blocked.border_size, 0)
  assert.equal(blocked.shadow_enabled, false)
  assert.equal(model.windowSettings("corners_enabled=false", false, true).window_rounding, 6)
  assert.equal(model.windowSettings("windows_enabled = false").border_enabled, false)
  assert.equal(model.windowSettings("[other]\nshadow_enabled=false").shadow_enabled, true)
})

test("AI explanations require both plain text sections and handle fenced or direct JSON", () => {
  const fields = {effect: "Prints  oi.\n", impact: "No changes."}
  assert.deepEqual(model.answer(JSON.stringify(fields)), {effect: "Prints oi.", impact: "No changes."})
  assert.deepEqual(model.answer("```json\n" + JSON.stringify(fields) + "\n```"), {effect: "Prints oi.", impact: "No changes."})
  for (const bad of ["bad", "{}", JSON.stringify({effect: "only"}), JSON.stringify({...fields, impact: " "}),
    JSON.stringify({...fields, effect: 123}), JSON.stringify({...fields, impact: "x".repeat(241)})])
    assert.equal(model.answer(bad), null)
})

test("explain-command dispatches to Omarchy's configured default agent", t => {
  const home = mkdtempSync(join(tmpdir(), "aresta-explain-"))
  t.after(() => rmSync(home, {recursive: true, force: true}))
  const bin = join(home, "bin")
  mkdirSync(bin)
  const script = fileURLToPath(new URL("../plugins/polkit/explain-command", import.meta.url))
  writeFileSync(join(bin, "omarchy-default-agent"), "#!/bin/bash\necho \"$MOCK_AGENT\"\n", {mode: 0o700})
  writeFileSync(join(bin, "omarchy-models"), "#!/bin/bash\nprintf '%s\\n%s\\n%s\\n' /tmp/ext.js ollama qwen3\n", {mode: 0o700})
  writeFileSync(join(bin, "claude"), "#!/bin/bash\necho '{\"result\":\"{\\\"effect\\\":\\\"Restarts nginx.\\\",\\\"impact\\\":\\\"Reloads web server.\\\"}\"}'\n", {mode: 0o700})
  writeFileSync(join(bin, "codex"), "#!/bin/bash\nwhile (($#)); do if [[ $1 == -o ]]; then out=$2; shift 2; else shift; fi; done\necho '{\"effect\":\"Lista pacotes.\",\"impact\":\"Nenhuma alteração.\"}' > \"$out\"\n", {mode: 0o700})
  writeFileSync(join(bin, "pi"), "#!/bin/bash\nfor flag in --no-session --no-tools --no-mcp --no-extensions --no-skills --no-prompt-templates --no-context-files; do\n  printf '%s\\n' \"$@\" | grep -qx -- \"$flag\" || { echo \"missing $flag\" >&2; exit 9; }\ndone\necho '{\"effect\":\"Prints oi.\",\"impact\":\"No system changes.\"}'\n", {mode: 0o700})
  const run = (agent, cmd, lang = "en") => spawnSync(script, [lang, "root", cmd], {
    encoding: "utf8",
    env: {HOME: home, PATH: `${bin}:/usr/bin:/bin`, MOCK_AGENT: agent, ...(process.env.TMPDIR ? {TMPDIR: process.env.TMPDIR} : {})},
    timeout: 10000
  })
  const claudeOut = run("claude", "/usr/bin/systemctl restart nginx")
  assert.equal(claudeOut.status, 0, claudeOut.stderr)
  assert.deepEqual(model.answer(claudeOut.stdout), {effect: "Restarts nginx.", impact: "Reloads web server."})
  const codexOut = run("codex", "/usr/bin/pacman -Qu", "pt-BR")
  assert.equal(codexOut.status, 0, codexOut.stderr)
  assert.deepEqual(model.answer(codexOut.stdout), {effect: "Lista pacotes.", impact: "Nenhuma alteração."})
  const piOut = run("pi", "/usr/bin/echo oi")
  assert.equal(piOut.status, 0, piOut.stderr)
  assert.deepEqual(model.answer(piOut.stdout), {effect: "Prints oi.", impact: "No system changes."})
  const localOut = run("local", "/usr/bin/echo oi")
  assert.equal(localOut.status, 0, localOut.stderr)
  assert.deepEqual(model.answer(localOut.stdout), {effect: "Prints oi.", impact: "No system changes."})
  assert.equal(run("agy", "/usr/bin/echo oi").status, 3)
  assert.equal(run("unsupported-cli", "/usr/bin/echo oi").status, 3)
  assert.notEqual(run("", "/usr/bin/echo oi").status, 0)
  assert.equal(run("claude", "/usr/bin/echo " + "a".repeat(2100)).status, 2)
})

test("hints match exact executions until expiration, and drive paths name block devices", () => {
  const target = model.command(echo)
  for (const program of ["echo oi", "/usr/bin/echo oi"]) {
    assert.equal(model.matches({program, until: 500}, target, 499), true)
    assert.equal(model.matches({program, until: 500}, target, 501), false)
  }
  assert.equal(model.matches({program: "echo oi", until: 500}, model.command(request("/tmp/echo oi")), 400), false)
  for (const program of ["echo", "/tmp/echo oi", "./echo oi", "echo oi!"])
    assert.equal(model.matches({program, until: 500}, target, 400), false)
  for (const path of ["/dev/sda1", "/dev/nvme0n1p3", "/dev/mmcblk0p1", "/dev/loop0"])
    assert.equal(model.driveAllowed(path), true)
  for (const path of ["--help", "/tmp/sda", "/dev/fd/0", "/dev/sda;echo", "/dev/../sda"])
    assert.equal(model.driveAllowed(path), false)
  assert.equal(model.fingerprintConfigured("# auth sufficient pam_fprintd.so"), false)
  assert.equal(model.fingerprintConfigured("auth sufficient pam_fprintd.so"), true)
})

const plugin = "dev.momoi-labs.aresta.polkit"
const installer = fileURLToPath(new URL("../scripts/aresta-polkit", import.meta.url))
const original = {
  plugins: [{id: "first"}, {id: "example.polkit", settings: {mode: "custom"}}, {id: "last"}],
  disabledPlugins: ["other", "omarchy.polkit"],
  cloneSourceRestores: ["example.polkit", "other"]
}

function setup(t, initial = original) {
  const home = mkdtempSync(join(tmpdir(), "aresta-polkit-"))
  t.after(() => rmSync(home, {recursive: true, force: true}))
  const config = join(home, ".config/omarchy")
  const file = join(config, "shell.json")
  const link = join(config, "plugins", plugin)
  const current = join(home, ".local/state/aresta/polkit/current")
  mkdirSync(join(config, "plugins"), {recursive: true})
  const save = state => writeFileSync(file, JSON.stringify(state))
  save(initial)
  const read = () => JSON.parse(readFileSync(file, "utf8"))
  const command = join(home, "mock")
  writeFileSync(command, String.raw`#!/usr/bin/python3
import json, os, sys, pathlib
scenario = os.environ["SCENARIO"]
config = pathlib.Path.home() / ".config/omarchy/shell.json"
data = json.loads(config.read_bytes())
active = [item["id"] for item in data["plugins"]]
stock = "omarchy.polkit"
agent = "dev.momoi-labs.aresta.polkit"
cmd = pathlib.Path(sys.argv[0]).name
gate = pathlib.Path.home() / "gate"
if scenario == "missing-down":
    if cmd == "omarchy-restart-shell":
        gate.touch()
    if cmd == "omarchy-shell" and not gate.exists():
        sys.exit(1)
    if cmd == "omarchy-hyprland-session-locked":
        sys.exit(1)
    scenario = "missing"
if scenario.startswith("late-") and agent in active and not gate.exists():
    gate.write_text("3")
    data["changed"] = True
    config.write_text(json.dumps(data))
if scenario.startswith("late-") and gate.exists() and int(gate.read_text()) > 0:
    if cmd == "omarchy-restart-shell" or (cmd == "hyprctl" and gate.read_text() != "3" and agent in active):
        (pathlib.Path.home() / "unsafe").touch()
    scenario = scenario[5:]
    if cmd == "hyprctl":
        gate.write_text(str(int(gate.read_text()) - 1))
if cmd == "qs":
    if sys.argv[1] == "ipc":
        if scenario != "hotswap" or active or stock not in data.get("disabledPlugins", []):
            print("target omarchy.polkit")
    elif scenario == "hotswap":
        log_file = pathlib.Path.home() / "qs.log"
        if log_file.exists():
            print(log_file.read_text(), end="")
    elif scenario == "custom":
        print("example agent connected")
    elif scenario != "unregistered":
        print("omarchy polkit agent registered")
    sys.exit()
if cmd == "omarchy-plugin-validate":
    sys.exit(scenario == "invalid")
if cmd == "hyprctl":
    print(json.dumps({"display": {"levels":{"3":[{"namespace":"omarchy-polkit"}] if scenario == "busy" else []}}}))
elif cmd == "omarchy-restart-shell":
    if scenario == "hotswap":
        (pathlib.Path.home() / "restarted").touch()
    if scenario == "restart" and agent not in active:
        sys.exit(1)
    if scenario == "registration" and agent in active:
        data["changed"] = True
        config.write_text(json.dumps(data))
elif sys.argv[-1] == "reloadConfig" and scenario == "hotswap":
    if stock not in data.get("disabledPlugins", []) and not active:
        with (pathlib.Path.home() / "qs.log").open("a") as log:
            log.write("2026-12-12 18:00:00.000 INFO omarchy polkit agent registered\n")
    print("ok")
elif sys.argv[-1] == "status":
    print(json.dumps(dict(locked=scenario=="locked", pending=False, secure=False, requested=False, sessionLocked=False)))
elif sys.argv[-1] == "listPlugins":
    print(json.dumps([dict(id=stock, enabled=scenario=="two" or stock not in data.get("disabledPlugins",[]))] +
                     [dict(id=i, enabled=i in active, clonedFrom=stock) for i in ([agent] if scenario == "missing" else [agent, "example.polkit"])]))
elif sys.argv[-1] == "ping":
    print("ok")
elif sys.argv[-1] == "arestaStatus":
    print("unregistered" if scenario=="registration" else "ready")
else:
    sys.exit(1)
`, {mode: 0o700})
  for (const name of ["omarchy-plugin-validate", "omarchy-hyprland-session-locked", "qs", "hyprctl", "omarchy-shell", "omarchy-restart-shell"])
    symlinkSync(command, join(home, name))
  function run(action, scenario = "", script = installer) {
    return spawnSync("/usr/bin/python3", [script, action], {
      encoding: "utf8", env: {HOME: home, PATH: home, SCENARIO: scenario}, timeout: 20000
    })
  }
  return {read, save, run, link, current, file, home}
}

test("switch and restore preserve settings, order, private backup and unrelated edits", t => {
  const app = setup(t)
  const on = app.run("enable")
  assert.equal(on.status, 0, on.stderr)
  assert.equal(app.read().plugins[1].id, plugin)
  assert.equal(readlinkSync(app.link), join(app.current, "plugin"))
  assert.equal(statSync(join(app.current, "shell.json")).mode & 0o777, 0o600)
  assert.deepEqual(JSON.parse(readFileSync(join(app.current, "shell.json"))), original)
  const edited = app.read()
  edited.plugins.push({id:"added"})
  edited.disabledPlugins.push("changed")
  edited.cloneSourceRestores.push("new")
  app.save(edited)
  const off = app.run("restore", "custom", join(app.current, "aresta-polkit"))
  assert.equal(off.status, 0, off.stderr)
  assert.deepEqual(app.read(), {
    plugins: [...original.plugins, {id:"added"}],
    disabledPlugins: [...original.disabledPlugins, "changed"],
    cloneSourceRestores: [...original.cloneSourceRestores, "new"]
  })
  assert.equal(existsSync(app.current), false)
  assert.equal(existsSync(app.link), false)
})

test("stock provider is restored when no prior clone was selected", t => {
  const app = setup(t, {plugins: []})
  assert.equal(app.run("enable").status, 0)
  assert.equal(app.run("restore").status, 0)
  assert.deepEqual(app.read(), {plugins: []})
})

test("failed registration rolls back across a restart without losing unrelated edits", t => {
  const app = setup(t)
  const result = app.run("enable", "registration")
  assert.equal(result.status, 1)
  assert.match(result.stdout, /Restored example.polkit/)
  assert.deepEqual(app.read(), {...original, changed: true})
  assert.equal(existsSync(app.link), false)
  assert.equal(existsSync(app.current), false)
})

test("ambiguous providers, locked sessions, current requests and foreign links stop activation", t => {
  const app = setup(t)
  for (const scenario of ["two", "locked", "busy", "invalid"]) {
    assert.equal(app.run("enable", scenario).status, 1, scenario)
    assert.equal(existsSync(app.link), false)
    assert.deepEqual(app.read(), original)
  }
  symlinkSync("elsewhere", app.link)
  assert.equal(app.run("enable").status, 1)
  assert.equal(readlinkSync(app.link), "elsewhere")
})

for (const state of ["locked", "busy"]) {
  test("a late " + state + " state restores disk selection before waiting to restart", t => {
    const app = setup(t)
    const result = app.run("enable", "late-" + state)
    assert.equal(result.status, 1)
    assert.deepEqual(app.read(), {...original, changed: true})
    assert.equal(existsSync(join(app.home, "unsafe")), false)
    assert.match(result.stdout, /Restored example.polkit/)
    assert.equal(existsSync(app.link), false)
    assert.equal(existsSync(app.current), false)
  })
}

test("install defaults on, updates preserve the choice and uninstall recovers the original agent", t => {
  const app = setup(t)
  const run = (action, scenario = "", script) => {
    const result = app.run(action, scenario, script)
    assert.equal(result.status, 0, result.stderr)
  }
  run("install")
  assert.equal(app.read().plugins[1].id, plugin)
  run("install")
  assert.equal(app.read().plugins[1].id, plugin)
  const helper = join(app.current, "aresta-polkit")
  run("disable", "", helper)
  const stock = {plugins: [{id:"first"}, {id:"last"}], disabledPlugins: ["other"], cloneSourceRestores:["other"]}
  assert.deepEqual(app.read(), stock)
  app.save({...stock, added: true})
  run("install")
  assert.deepEqual(app.read(), {...stock, added: true})
  run("enable", "", helper)
  assert.equal(app.read().plugins[1].id, plugin)
  run("restore", "", helper)
  assert.deepEqual(app.read(), {...original, added: true})
  assert.equal(existsSync(app.link), false)
})

test("failed switch offers recovery from the saved copy without a checkout", t => {
  const app = setup(t)
  assert.equal(app.run("install").status, 0)
  assert.equal(app.run("disable", "restart").status, 1)
  assert.equal(app.read().plugins[1].id, plugin)
  assert.equal(readFileSync(join(app.current, "pending"), "utf8"), "disable")
  const result = app.run("retry", "", join(app.current, "aresta-polkit"))
  assert.equal(result.status, 0, result.stderr)
  assert.equal(existsSync(join(app.current, "pending")), false)
  assert.equal(app.read().disabledPlugins.includes("omarchy.polkit"), false)
  assert.equal(app.run("restore", "missing").status, 0)
  assert.equal(app.read().disabledPlugins.includes("omarchy.polkit"), false)
})

test("one retry recovers stock if the original agent was removed while the shell was down", t => {
  const app = setup(t)
  assert.equal(app.run("install").status, 0)
  writeFileSync(join(app.current, "pending"), "restore")
  const retry = app.run("retry", "missing-down", join(app.current, "aresta-polkit"))
  assert.equal(retry.status, 0, retry.stderr)
  assert.match(retry.stdout, /Restored omarchy.polkit/)
  assert.equal(app.read().disabledPlugins.includes("omarchy.polkit"), false)
  assert.equal(existsSync(app.link), false)
  assert.equal(existsSync(app.current), false)
})

test("stock must register before the helper accepts a switch", t => {
  const app = setup(t, {plugins: []})
  assert.equal(app.run("install").status, 0)
  const result = app.run("disable", "unregistered")
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stderr, /Could not verify omarchy.polkit/)
  assert.equal(app.read().plugins[0].id, plugin)
  assert.equal(app.run("retry").status, 0)
  assert.deepEqual(app.read(), {plugins: []})
})

test("switching between known providers hot-swaps without restarting the shell", t => {
  const app = setup(t, {plugins: []})
  assert.equal(app.run("install").status, 0)
  const helper = join(app.current, "aresta-polkit")
  const off = app.run("disable", "hotswap", helper)
  assert.equal(off.status, 0, off.stderr)
  assert.deepEqual(app.read(), {plugins: []})
  assert.equal(existsSync(join(app.home, "restarted")), false)
  const on = app.run("enable", "hotswap", helper)
  assert.equal(on.status, 0, on.stderr)
  assert.equal(app.read().plugins[0].id, plugin)
  assert.equal(existsSync(join(app.home, "restarted")), false)
  // Interrupted hot-swap left in UNLOADED state recovers via retry
  app.save({plugins: [], disabledPlugins: ["omarchy.polkit"]})
  writeFileSync(join(app.current, "pending"), "disable")
  const blocked = app.run("enable", "", helper)
  assert.equal(blocked.status, 1)
  assert.match(blocked.stderr, /aresta-polkit retry/)
  const recovered = app.run("retry", "", helper)
  assert.equal(recovered.status, 0, recovered.stderr)
  assert.deepEqual(app.read(), {plugins: []})
})

const settingsSource = (name) => readFileSync(new URL(`../app-nsh/${name}`, import.meta.url), "utf8")

test("Settings buttons show a keyboard focus ring", () => {
  const buttons = ["App.tsx", "ui.tsx"].flatMap((name) => settingsSource(name).split("<BaseButton").slice(1)).map((button) => button.slice(0, 700))
  const labels = ['accessibilityLabel="Back"', 'accessibilityLabel="Forward"', 'accessibilityLabel="Details"', 'accessibilityLabel="Cancel"', "accessibilityLabel={s.name}", "${h.displayLabel} in ${h.sectionName}", "`Reset ${row.label}`", "checks passed`", "dependency.actionLabel"]
  for (const label of labels) {
    const matching = buttons.filter((button) => button.includes(label))
    assert.ok(matching.length > 0, label)
    assert.ok(matching.some((button) => button.includes("focus-visible:ring-2")), label)
  }
  assert.ok(buttons.some((button) => button.includes("accessibilityLabel={s.name}") && button.includes("focus-visible:ring-primary-foreground")))
})

test("Settings text uses readable color tokens", () => {
  for (const name of ["App.tsx", "ui.tsx", "previews.tsx"]) assert.doesNotMatch(settingsSource(name), /text-subtle-foreground|text-foreground\/38|text-primary(?!-)/, name)
})
