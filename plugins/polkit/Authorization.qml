import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Wayland
import qs.Commons
import qs.Commons as Commons
import "Authorization.js" as Model

PanelWindow {
  id: root
  required property var agent
  property var flow: null
  signal started()
  signal idle()
  property string reason: ""
  property var drive: null
  property var queue: []
  property bool submitted: false
  property bool failed: false
  property bool fingerprint: false
  property bool lidClosed: true
  property string terminal: ""
  readonly property bool busy: !!flow || !!drive || queue.length > 0
  readonly property bool pending: !!drive || (!!flow && flow === agent.flow && flow.isResponseRequired && !flow.isCompleted && !flow.isCancelled)
  readonly property var request: flow ? Model.describe(flow.actionId, flow.message, flow.iconName, catalog.language) : ({})
  readonly property var identities: flow ? flow.identities : []
  readonly property var identity: flow ? flow.selectedIdentity : null
  readonly property string account: Model.identityName(identity)
  readonly property bool canSwitch: !!flow && !request.vault && identities.length > 1 && !submitted
  readonly property string prompt: flow ? String(flow.inputPrompt || "").trim() : ""
  readonly property bool echo: !!flow && flow.responseVisible
  readonly property bool password: !echo && /^(?:password|senha)\s*:?\s*$/i.test(prompt)
  readonly property bool reader: !!flow && !pending && !submitted && fingerprint && !lidClosed
  readonly property string message: {
    if (drive) return drive.label ? drive.label + "\n" + drive.device : drive.device
    return flow ? Model.literal(String(flow.message || flow.actionId || catalog.t("request"))) : ""
  }
  readonly property bool hiddenRequest: !!request.sensitive && !card.revealed
  readonly property var preferences: Model.preferences(settingsFile.text())
  readonly property var windows: Model.windowSettings(settingsFile.text(), sharp.active, rounded.active, noGaps.active, noAnimations.active)
  readonly property string primaryText: catalog.t(drive ? "unlock" : request.action || "allow")
  readonly property string heading: {
    if (drive) return catalog.t("drive")
    if (request.name) return request.name
    if (request.command) return catalog.t("runAs").arg(request.command.target)
    return catalog.t("authorize")
  }
  readonly property string instruction: {
    if (submitted) return catalog.t("checking")
    if (hiddenRequest) return catalog.t("hidden")
    if (drive) return catalog.t("enterDrive")
    if (!pending) return catalog.t(reader ? "fingerprint" : "waiting")
    if (!password) return prompt || catalog.t("request")
    return catalog.t(request.vault ? "enterLinux" : account === "root" ? "enterRoot" : "enter")
  }
  readonly property string placeholder: {
    if (drive) return catalog.t("passphrase")
    if (!password) return prompt
    return catalog.t(request.vault ? "linux" : account === "root" ? "root" : "password")
  }
  readonly property string badge: {
    var name = request.icon
    if (name === "terminal") {
      if (!terminal) return ""
      var entry = DesktopEntries.byId(terminal)
      name = entry ? entry.icon : ""
    }
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(name || "")) return ""
    return Quickshell.iconPath(name, true) || ""
  }

  visible: !!flow || !!drive
  anchors { top: true; bottom: true; left: true; right: true }
  color: "transparent"
  WlrLayershell.namespace: "omarchy-polkit"
  WlrLayershell.layer: WlrLayer.Overlay
  WlrLayershell.keyboardFocus: WlrKeyboardFocus.Exclusive
  exclusionMode: ExclusionMode.Ignore

  Commons.Translations { id: catalog; directory: Qt.resolvedUrl("i18n") }

  FileView {
    id: settingsFile
    readonly property string config: Quickshell.env("XDG_CONFIG_HOME") || ""
    path: (config.startsWith("/") ? config : Quickshell.env("HOME") + "/.config") + "/aresta/settings.toml"
    preload: false
    blockAllReads: true
    printErrors: false
  }

  component Toggle: FileView {
    required property string name
    readonly property string stateHome: Quickshell.env("XDG_STATE_HOME") || ""
    path: (stateHome.startsWith("/") ? stateHome : Quickshell.env("HOME") + "/.local/state") + "/omarchy/toggles/hypr/" + name + ".lua"
    preload: false
    blockAllReads: true
    printErrors: false
    readonly property bool active: text().length > 0
  }

  Toggle { id: sharp; name: "corners-sharp" }
  Toggle { id: rounded; name: "corners-rounded" }
  Toggle { id: noGaps; name: "window-no-gaps" }
  Toggle { id: noAnimations; name: "no-animations" }

  function queueDrive(device, label) {
    label = label.replace(/[\x00-\x1f\x7f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    if ((drive && device === drive.device) || queue.some(d => d.device === device)) return "ok"
    if (queue.length >= 16) return "busy"
    queue = queue.concat([{ device: device, label: label }])
    advance()
    return "ok"
  }

  function advance() {
    if (!busy) { idle(); return }
    if (agent.flow || agent.isActive || drive || flow || !queue.length) return
    clear()
    drive = queue[0]
    queue = queue.slice(1)
    Qt.callLater(card.refocus)
  }

  function clear() {
    card.reset()
    unlock.active = false
    submitted = false
    failed = false
    reason = ""
    drive = null
    flow = null
  }

  function begin() {
    if (drive) {
      queue = [drive].concat(queue)
    }
    clear()
    settingsFile.reload()
    flow = agent.flow
    if (!flow) { Qt.callLater(root.advance); return }
    card.applyPreferences()
    started()
    if (request.icon === "terminal" && !terminalLookup.running) terminalLookup.running = true
    if (fingerprint && !lid.running) lid.running = true
    Qt.callLater(card.refocus)
  }

  function finish() {
    clear()
    Qt.callLater(root.advance)
  }

  function cancel() {
    var active = flow
    finish()
    if (active && active === agent.flow && !active.isCompleted) active.cancelAuthenticationRequest()
  }

  function selectIdentity(index) {
    if (!canSwitch || index < 0 || index >= identities.length || flow !== agent.flow) return
    var choice = identities[index]
    if (choice === identity) {
      card.picking = false
      Qt.callLater(card.refocus)
      return
    }
    card.reset()
    failed = false
    flow.selectedIdentity = choice
    Qt.callLater(card.refocus)
  }

  function submit() {
    if (hiddenRequest || !pending || submitted || !card.response.length || card.picking) return
    submitted = true
    failed = false
    if (drive) {
      unlock.active = true
    } else {
      flow.submit(card.response)
    }
    card.reset()
    Qt.callLater(card.refocus)
  }

  Connections {
    target: root.agent
    function onFlowChanged() {
      if (root.flow && root.flow !== root.agent.flow) root.finish()
      if (!root.agent.flow) Qt.callLater(root.advance)
    }
    function onIsActiveChanged() {
      if (!root.agent.isActive) Qt.callLater(root.advance)
    }
  }

  Connections {
    target: root.flow
    function onAuthenticationSucceeded() { root.finish() }
    function onAuthenticationRequestCancelled() { root.finish() }
    function onAuthenticationFailed() {
      card.clearResponse()
      card.picking = false
      root.submitted = false
      root.failed = true
      Qt.callLater(card.refocus)
    }
    function onIsResponseRequiredChanged() {
      if (root.flow && root.flow.isResponseRequired) root.submitted = false
      card.clearResponse()
      card.picking = false
      Qt.callLater(card.refocus)
    }
    function onSelectedIdentityChanged() {
      card.reset()
      card.applyPreferences()
      Qt.callLater(card.refocus)
    }
    function onInputPromptChanged() { card.clearResponse() }
    function onResponseVisibleChanged() { card.clearResponse() }
  }

  Process {
    id: terminalLookup
    command: ["/usr/bin/xdg-terminal-exec", "--print-id"]
    stdout: StdioCollector {
      onStreamFinished: root.terminal = text.trim().split(":")[0].replace(/\.desktop$/, "")
    }
  }

  FileView {
    path: "/etc/pam.d/polkit-1"
    printErrors: false
    onLoaded: {
      root.fingerprint = Model.fingerprintConfigured(text())
      if (root.flow && root.fingerprint && !lid.running) lid.running = true
    }
    onLoadFailed: root.fingerprint = false
  }

  Process {
    id: lid
    command: ["/usr/bin/omarchy-hw-laptop-closed"]
    onExited: code => root.lidClosed = code === 0
  }

  Loader {
    id: unlock
    active: false
    sourceComponent: Item {
      id: attempt
      property string secret
      function complete(ok) {
        if (unlock.item !== attempt) return
        secret = ""
        if (ok) root.finish()
        else {
          unlock.active = false
          root.submitted = false
          root.failed = true
          card.refocus()
        }
      }
      Component.onCompleted: {
        secret = card.response
        process.command = ["/usr/bin/udisksctl", "unlock", "--no-user-interaction", "--block-device", root.drive.device, "--key-file", "/dev/stdin"]
        process.running = true
      }
      Component.onDestruction: {
        secret = ""
        process.running = false
      }
      Timer {
        interval: 30000
        running: true
        onTriggered: attempt.complete(false)
      }
      Process {
        id: process
        stdinEnabled: true
        stderr: StdioCollector {}
        onStarted: {
          if (unlock.item === attempt) write(attempt.secret)
          attempt.secret = ""
          stdinEnabled = false
        }
        onExited: code => attempt.complete(code === 0)
      }
    }
  }

  Rectangle {
    anchors.fill: parent
    color: Commons.Color.polkit.scrim
    MouseArea { anchors.fill: parent; onClicked: card.refocus() }
  }

  AuthorizationCard {
    id: card
    panel: root
    strings: catalog
    anchors.centerIn: parent
    LayoutMirroring.enabled: Commons.I18n.rightToLeft
    LayoutMirroring.childrenInherit: true
  }
}
