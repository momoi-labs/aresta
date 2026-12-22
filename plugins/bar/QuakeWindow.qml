pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Shapes
import Quickshell
import Quickshell.Hyprland
import Quickshell.Wayland
import Quickshell.Io
import qs.Commons
import "Quake.js" as Quake

PanelWindow {
  id: root

  required property var settings
  required property color paper
  required property color ink
  signal resized(var values)

  readonly property var monitor: screen ? Hyprland.monitorFor(screen) : null
  readonly property var info: monitor?.lastIpcObject ?? ({})
  readonly property bool opened: info.specialWorkspace?.name === "special:qconsole"
  readonly property bool elsewhere: Hyprland.monitors.values.some(m => m !== monitor && m.lastIpcObject?.specialWorkspace?.name === "special:qconsole")
  readonly property var clients: Hyprland.toplevels.values.filter(w => w.workspace?.name === "special:qconsole")
  readonly property bool hasWindow: clients.length === 1 && !clients[0].lastIpcObject?.floating
  readonly property var consoleWindow: hasWindow ? clients[0].wayland : null
  readonly property bool single: clients.length === 0 || hasWindow
  readonly property bool active: settings.quake_expand && single
  readonly property real barFill: active && hasWindow && !elsewhere ? (holdBar ? 1 : surface.frame.barFill) : 0
  readonly property string position: settings.quake_position
  readonly property string style: settings.quake_style
  readonly property int rounding: Quake.clamp(Math.round(settings.quake_radius), 0, 36)
  readonly property int duration: Style.reduceMotion || style === "none" ? 0 : Quake.clamp(settings.quake_duration, 160, 600)
  readonly property bool instant: style === "none" || duration > 0
  readonly property var reserved: info.reserved || [0, settings.bar_height, 0, 0]
  readonly property int extent: Math.max(1, screen.width - reserved[0] - reserved[2])
  readonly property int area: Math.max(1, screen.height - reserved[1] - reserved[3])
  readonly property var panel: Quake.panel(extent, area, position, draft ? draft.w : settings.quake_width,
    draft ? draft.h : settings.quake_height, draft ? draft.x : settings.quake_center)
  readonly property real center: (extent + panel.left - panel.right) / 2
  readonly property real wide: extent - panel.left - panel.right
  readonly property real tall: area - panel.bottom
  readonly property bool settled: opened && progress === 1 && !motion.running
  readonly property bool expanded: opened || progress > 0 || motion.running || drag !== null
  readonly property bool openPending: awaitOpen.running || (applier.queued !== null && applier.queued.show === true)
  readonly property bool maskActive: drag !== null || (expanded && stage === 0 && (opened || (!openPending && style !== "none")))
  readonly property bool wantOpenInFlight: goal && (awaitOpen.running || (applier.active !== null && applier.active.show === true && !applier.active.canceled) || (applier.queued !== null && applier.queued.show === true))
  property real progress: 0
  property bool holdBar: false
  property bool goal: false
  property var draft: null
  property var drag: null
  property bool previewing: false
  property bool retracting: false
  property bool closeOnOpen: false
  property int closeSeq: 0
  property var barSurface: null
  property int stage: 0
  property int stageSwaps: 0
  property int stageNeed: 1
  property int closeStage: 0
  property int closeSwaps: 0
  property bool closeSynced: false
  property bool closeInstant: false
  readonly property int closeNeed: 2
  property bool panelMapped: false
  property bool panelReady: false
  property bool barReady: false
  property color sampled: "transparent"
  property var sampleSource: null
  property int capture: 0
  readonly property var sampleTarget: settled && active && settings.quake_match_window && clients.length === 1 ? clients[0].wayland : null
  readonly property color fill: settings.quake_match_window && sampled.a > 0 ? sampled : paper

  readonly property bool present: active && !elsewhere && (!monitor?.activeWorkspace?.lastIpcObject?.hasfullscreen || expanded)

  color: "transparent"
  visible: present && (expanded || holdBar || stage > 0)
  anchors { top: true; left: true; right: true }
  implicitHeight: area
  exclusionMode: ExclusionMode.Normal
  WlrLayershell.namespace: "aresta-quake-panel"
  WlrLayershell.layer: WlrLayer.Top
  WlrLayershell.keyboardFocus: root.drag ? WlrKeyboardFocus.Exclusive : WlrKeyboardFocus.None
  mask: Region {
    width: root.maskActive ? root.extent : 0
    height: root.maskActive ? root.area : 0
    Region {
      intersection: Intersection.Subtract
      x: root.panel.left + 8
      y: 7
      width: root.maskActive && root.settled && root.hasWindow && !root.drag ? root.wide - 16 : 0
      height: root.maskActive && root.settled && root.hasWindow && !root.drag ? root.tall - 15 : 0
    }
  }

  PanelWindow {
    screen: root.screen
    visible: root.present
    color: "transparent"
    anchors { top: true; left: true; right: true }
    implicitHeight: 1
    exclusionMode: ExclusionMode.Normal
    WlrLayershell.namespace: "aresta-quake"
    WlrLayershell.layer: WlrLayer.Top
    WlrLayershell.keyboardFocus: WlrKeyboardFocus.None
    mask: Region {}
  }

  function startAwaitOpen(ms) {
    awaitOpen.interval = ms
    awaitOpen.restart()
  }

  function startAwaitClose(ms) {
    awaitClose.seq = closeSeq
    awaitClose.interval = ms
    awaitClose.restart()
  }

  function apply(show) {
    applier.enqueue(show)
  }

  function cancelStage() {
    stageTimeout.stop()
    stage = 0
    stageSwaps = 0
    panelReady = false
    barReady = false
  }

  function cancelCloseStage() {
    waitForFrame.stop()
    closeStageTimeout.stop()
    closeStage = 0
    closeSwaps = 0
    closeSynced = false
    closeInstant = false
  }

  function beginCloseHandoff() {
    if (!opened || !active || !duration || progress <= 0 || clients.length !== 1 || !screen) {
      cancelCloseStage()
      if (style !== "none" && duration > 0 && opened && active) {
        closeInstant = true
      } else if (!goal && active && style !== "none") {
        dimTo(0)
      }
      apply(false)
      return
    }
    if (closeStage > 0) return
    closeInstant = false
    closeStage = 1
    closeSwaps = 0
    closeSynced = false
    waitForFrame.restart()
    advanceCloseStage()
  }

  function advanceCloseStage() {
    if (closeStage !== 1) return
    if (!retracting || !opened || !active || !duration || clients.length !== 1) {
      commitCloseStage(false)
      return
    }
    if (!closeShot.hasContent || !snapshot.hasContent) return
    waitForFrame.stop()
    closeStage = 2
    closeSwaps = 0
    closeSynced = false
    closeStageTimeout.restart()
    surface.Window.window?.update()
  }

  function commitCloseStage(ready) {
    if (closeStage !== 1 && closeStage !== 2) return
    waitForFrame.stop()
    closeStageTimeout.stop()
    if (!retracting || !opened) {
      cancelCloseStage()
      return
    }
    var coverReady = !!ready && closeStage === 2 && closeSynced && closeSwaps >= closeNeed && closeShot.hasContent && snapshot.hasContent
    closeSwaps = 0
    closeSynced = false
    if (coverReady) {
      closeInstant = false
      closeStage = 3
      if (!goal && active && style !== "none") dimTo(0)
    } else {
      closeStage = 0
      closeInstant = style !== "none"
    }
    apply(false)
  }

  function beginStage2(need) {
    if (stage !== 1 || !goal || opened || style !== "none") {
      cancelStage()
      return
    }
    stage = 2
    stageSwaps = 0
    stageNeed = need
    panelReady = false
    barReady = !barSurface || !barSurface.visible || barFill === 1
    progress = 1
    stageTimeout.restart()
    surface.Window.window?.update()
    if (!barReady) barSurface.update()
  }

  function commitStagedOpen() {
    if (stage === 0) return
    var open = goal && !opened && style === "none"
    if (open) {
      cancelStage()
      apply(true)
    } else {
      if (!opened && !motion.running) progress = 0
      cancelStage()
    }
  }

  function toggle(preview) {
    if (drag) return
    closePreview.stop()
    previewing = preview && !opened
    if (!active) {
      apply(!opened)
      if (previewing) closePreview.restart()
    } else {
      move(!goal)
    }
  }

  function move(show) {
    var canceledQueuedClose = false
    if (show) {
      nativeClose = false
      applier.setCanceled(false)
      if (applier.active !== null && applier.active.show === false) applier.enqueue(true)
      else if (applier.queued && applier.queued.show === false) {
        applier.queued = null
        canceledQueuedClose = true
      }
    } else {
      applier.setCanceled(true)
      if (applier.queued && applier.queued.show === true) {
        if (retracting && opened) applier.enqueue(false)
        else applier.queued = null
      }
    }
    if (guard.running) guard.restart()
    motion.stop()
    if (!show && surface.frame.barFill === 1) holdBar = true
    if (!show && stage > 0) {
      if (!opened) progress = 0
      cancelStage()
    }
    var closeBusy = retracting && (awaitClose.running || waitForFrame.running || closeStageTimeout.running || closeStage === 1 || closeStage === 2 || (applier.queued !== null && applier.queued.show === false))
    var stageClose = !show && opened && !closeBusy && active && duration > 0 && progress > 0 && clients.length === 1 && !!screen
    if (stageClose) {
      retracting = true
      closeInstant = false
      closeStage = 1
      closeSwaps = 0
      closeSynced = false
    }
    goal = show
    if (awaitOpen.running) {
      if (!opened) {
        closeOnOpen = !show
        return
      }
      awaitOpen.stop()
      closeOnOpen = false
    } else {
      closeOnOpen = false
    }
    if (!show && opened) {
      if (closeBusy) {
        if (closeStage !== 1 && closeStage !== 2 && applier.active !== null && applier.active.show !== false && (!applier.queued || applier.queued.show !== false)) applier.enqueue(false)
        return
      }
      retracting = true
      if (stageClose) {
        waitForFrame.restart()
        advanceCloseStage()
      } else {
        beginCloseHandoff()
      }
      return
    }
    if (show && retracting) {
      if (closeStage === 1 || closeStage === 2) {
        if (opened) restoreOpen()
        else {
          cancelCloseStage()
          retracting = false
          holdBar = false
        }
      } else if ((canceledQueuedClose || !awaitClose.running) && opened) {
        restoreOpen()
      }
      return
    }
    if (show && !clients.length) {
      progress = show && opened ? 1 : 0
      if (show && !opened) apply(true)
      return
    }
    if (style === "none") {
      if (show && !opened) {
        if (stage > 0) return
        if (panelMapped) {
          stage = 1
          beginStage2(2)
        } else {
          progress = 0
          stage = 1
          stageTimeout.restart()
        }
      } else {
        progress = show && opened ? 1 : 0
      }
      return
    }
    var target = show ? 1 : 0
    if (progress === target) {
      if (show && !opened) apply(true)
      else if (show && previewing) closePreview.restart()
      return
    }
    motion.to = target
    motion.duration = Math.round(duration * Math.abs(progress - target))
    motion.start()
  }

  function sync() {
    if (drag || motion.running) return
    if (!opened) dimTo(0)
    goal = opened
    progress = opened ? 1 : 0
    if (opened) apply()
  }

  function restoreOpen() {
    if (!opened || drag) return
    closeSeq++
    awaitClose.stop()
    cancelCloseStage()
    motion.stop()
    cancelStage()
    retracting = false
    closeOnOpen = false
    nativeClose = false
    holdBar = false
    if (!dimFade.running) specialDim = 1
    goal = true
    progress = 1
    if (active && style !== "none" && dimWanted !== dimStrength) dimTo(dimStrength)
  }

  function resetInteraction() {
    closeSeq++
    applier.setCanceled(false)
    applier.queued = null
    cancelStage()
    cancelCloseStage()
    motion.stop()
    awaitOpen.stop()
    awaitClose.stop()
    closePreview.stop()
    refit.stop()
    closeOnOpen = false
    retracting = false
    nativeClose = false
    previewing = false
    drag = null
    draft = null
    goal = false
    progress = 0
    if (!opened) dimTo(0)
  }

  onOpenedChanged: {
    var closingInFlight = opened && applier.active !== null && applier.active.show === false && !goal && (!applier.queued || applier.queued.show !== true)
    var canceledOpen = opened && (closeOnOpen || (applier.active !== null && applier.active.show === true && applier.active.canceled))
    var keepOpen = !opened && (retracting && goal || wantOpenInFlight)
    var instantClosed = !opened && closeInstant
    if (!closingInFlight) closeSeq++
    awaitClose.stop()
    if (!opened) cancelCloseStage()
    if (opened) {
      cancelStage()
      if (!closingInFlight) cancelCloseStage()
      if (!closingInFlight && !canceledOpen) fadeSpecialDim()
    } else {
      dimFade.stop()
      if (keepOpen && active && style !== "none") {
        dimmer.sent = -1
        dimTo(dimStrength)
      } else if (dimWanted > 0) {
        dimTo(0)
      }
    }
    if (!dimFade.running) specialDim = opened ? 1 : 0
    if (closingInFlight) {
      awaitOpen.stop()
      closeOnOpen = false
      if (active) {
        retracting = true
        startAwaitClose(1000)
      }
    } else if (opened && (awaitOpen.running || canceledOpen)) {
      if (canceledOpen) {
        awaitOpen.stop()
        closeOnOpen = false
        move(false)
      } else {
        progress = 1
        holdBar = false
        awaitOpen.stop()
        if (previewing) closePreview.restart()
      }
    } else if (!opened && wantOpenInFlight) {
      retracting = false
      if (drag && drag.side !== "retract") endDrag(true)
      if (!applier.running && applier.active === null) {
        if (!awaitOpen.running) startAwaitOpen(1000)
        Hyprland.refreshMonitors()
      }
    } else if (retracting && !opened) {
      retracting = false
      if (instantClosed && (!goal || drag?.side === "retract")) {
        nativeClose = false
        if (drag) {
          drag = null
          goal = false
        }
        progress = 0
      } else {
        nativeClose = !pluginDims && (drag?.side === "retract" || (!goal && progress > 0))
        if (drag && drag.side === "retract") progress = drag.targetProgress
        else if (!drag) move(goal)
      }
    } else {
      if (opened) {
        retracting = false
        holdBar = false
      }
      sync()
    }
  }
  onExpandedChanged: if (!expanded) nativeClose = false
  onProgressChanged: {
    swapsAtRest = 0
    if (progress === 0 && !visible) holdBar = false
    else if (progress === 0 && holdBar) surface.Window.window?.update()
  }
  onVisibleChanged: {
    if (!visible) {
      panelMapped = false
      if (closeStage === 1 || closeStage === 2) commitCloseStage(false)
      if (progress === 0) holdBar = false
    }
  }
  onClientsChanged: {
    if ((closeStage === 1 || closeStage === 2) && clients.length !== 1) commitCloseStage(false)
  }
  onConsoleWindowChanged: {
    sampled = "transparent"
    if (!consoleWindow && holdBar) holdBar = false
  }
  onStyleChanged: {
    if (stage > 0 && style !== "none") {
      if (!opened) progress = 0
      cancelStage()
      if (goal && !opened) move(true)
    }
    if ((closeStage === 1 || closeStage === 2) && !duration) commitCloseStage(false)
  }
  property int swapsAtRest: 0
  Connections {
    target: root.visible ? surface.Window.window : null
    function onAfterAnimating() {
      if (root.closeStage === 2) root.closeSynced = true
    }
    function onFrameSwapped() {
      root.panelMapped = true
      if (root.stage === 1) {
        root.beginStage2(2)
      } else if (root.stage === 2) {
        if (++root.stageSwaps >= root.stageNeed) {
          root.panelReady = true
          if (root.barReady) root.commitStagedOpen()
        } else {
          surface.Window.window.update()
        }
      } else if (root.closeStage === 2) {
        if (!root.closeSynced) {
          surface.Window.window.update()
        } else if (++root.closeSwaps >= root.closeNeed) {
          root.commitCloseStage(true)
        } else {
          surface.Window.window.update()
        }
      } else if (root.holdBar && root.progress === 0) {
        if (++root.swapsAtRest > 1) root.holdBar = false
        else surface.Window.window.update()
      }
    }
  }
  Connections {
    target: root.stage === 2 && !root.barReady ? root.barSurface : null
    function onFrameSwapped() {
      root.barReady = true
      if (root.panelReady) root.commitStagedOpen()
    }
  }
  onElsewhereChanged: if (elsewhere) resetInteraction()
  onActiveChanged: {
    if (!active) {
      resetInteraction()
      if (opened) apply()
    } else {
      sync()
    }
  }
  Component.onCompleted: sync()
  onPanelChanged: if (settled && active && !drag && !retracting) refit.restart()
  onRoundingChanged: if (settled && active && !retracting) refit.restart()
  property int resampleIndex: 0
  readonly property var resampleDelays: [150, 150, 200, 500]
  onSampleTargetChanged: {
    sampleSource = null
    capture++
    resample.stop()
    resampleIndex = 0
    if (sampleTarget) sampleWindow.restart()
    else sampleWindow.stop()
  }
  Connections {
    target: Hyprland
    function onRawEvent(event) {
      if (event.name === "configreloaded" && root.settled && root.active) refit.restart()
    }
  }
  Timer {
    id: sampleWindow
    interval: 150
    onTriggered: {
      root.sampleSource = root.sampleTarget
      root.resampleIndex = 0
      resample.interval = root.resampleDelays[0]
      resample.restart()
    }
  }
  Timer {
    id: resample
    interval: 150
    onTriggered: {
      root.sampleSource = null
      root.capture++
      root.sampleSource = root.sampleTarget
      root.resampleIndex++
      if (root.resampleIndex < root.resampleDelays.length) {
        interval = root.resampleDelays[root.resampleIndex]
        restart()
      }
    }
  }
  Timer {
    id: stageTimeout
    interval: 100
    onTriggered: root.commitStagedOpen()
  }
  Timer {
    id: guard
    interval: root.duration + 1500
    repeat: true
    running: root.expanded || root.stage > 0 || root.closeStage > 0
    onTriggered: {
      Hyprland.refreshMonitors()
      if (pointer.pressed && Date.now() - pointer.seen < 10000) return
      root.endDrag(true)
      if (motion.running || awaitOpen.running || awaitClose.running || applier.running || applier.active !== null || waitForFrame.running || closeStageTimeout.running || stageTimeout.running) return
      if (root.opened) {
        if (root.retracting || !root.goal || root.progress !== 1 || root.holdBar || root.stage > 0 || root.closeStage > 0 || root.closeInstant) root.restoreOpen()
        return
      }
      root.holdBar = false
      root.resetInteraction()
    }
  }
  Timer {
    interval: 150
    running: root.holdBar && !root.expanded
    onTriggered: root.holdBar = false
  }
  Timer { id: waitForFrame; interval: 65; onTriggered: root.commitCloseStage(false) }
  Timer { id: closeStageTimeout; interval: 65; onTriggered: root.commitCloseStage(false) }
  Timer {
    id: awaitOpen
    interval: 1000
    onTriggered: {
      Hyprland.refreshMonitors()
      if (!dimFade.running) root.specialDim = root.opened ? 1 : 0
      if (root.opened && root.closeOnOpen) {
        root.closeOnOpen = false
        root.move(false)
      } else if (root.opened && root.goal) {
        root.progress = 1
        root.holdBar = false
      } else {
        root.closeOnOpen = false
        root.sync()
      }
    }
  }
  Timer {
    id: awaitClose
    property int seq: 0
    interval: 1000
    onTriggered: {
      if (seq !== root.closeSeq) return
      Hyprland.refreshMonitors()
      if (root.retracting && root.opened && !root.drag) root.restoreOpen()
    }
  }
  Timer {
    id: applierTimeout
    interval: 3000
    onTriggered: {
      if (!applier.running) {
        applier.active = null
        applier.queued = null
        return
      }
      if (applier.active) applier.active.aborted = true
      applier.signal(15)
      applierKill.restart()
    }
  }
  Timer {
    id: applierKill
    interval: 250
    onTriggered: if (applier.running) applier.signal(9)
  }
  Process {
    id: applier
    property var active: null
    property var queued: null
    function setCanceled(value) {
      if (active === null || active.show !== true || active.canceled === value) return
      active = {
        show: active.show,
        handoff: active.handoff,
        closeSeq: active.closeSeq,
        afterClose: active.afterClose,
        aborted: active.aborted,
        canceled: value
      }
    }
    function enqueue(show) {
      if (running || active !== null) {
        queued = Quake.queueCommand(queued, show)
        return
      }
      launch(show, false)
    }
    function launch(show, afterClose) {
      var instantClose = show === false && root.closeInstant
      var handoff = root.style === "none" || instantClose || (root.instant && show === true)
      var still = root.style === "none" || instantClose
      var args = [root.panel.left, root.panel.right, root.panel.bottom, root.rounding, show === undefined ? "nil" : show, root.info.id ?? -1, handoff, still]
      var command = ["hyprctl", "eval", 'package.loaded["aresta.quake"].apply(' + args.join(",") + ")"]
      if (show === false) root.closeSeq++
      active = { show: show, handoff: handoff, closeSeq: show === false ? root.closeSeq : 0, afterClose: !!afterClose, aborted: false, canceled: false }
      if (root.active) {
        if (show === true) {
          root.goal = true
          root.startAwaitOpen(1000)
        } else if (show === false && root.retracting) {
          root.startAwaitClose(1000)
        }
      }
      applierKill.stop()
      applierTimeout.restart()
      exec(command)
    }
    onExited: function(exitCode, exitStatus) {
      applierTimeout.stop()
      applierKill.stop()
      var done = active
      var next = queued
      active = null
      queued = null
      var ok = exitCode === 0 && exitStatus === 0 && (!done || !done.aborted)
      var step = Quake.finishCommand(done, next, ok, {
        active: root.active,
        opened: root.opened,
        goal: root.goal,
        retracting: root.retracting,
        closeSeq: root.closeSeq,
        awaitOpen: awaitOpen.running,
        pluginDims: root.pluginDims
      })
      if (step.clearCloseOnOpen) root.closeOnOpen = false
      if (step.stopClose) {
        awaitClose.stop()
        root.cancelCloseStage()
        root.retracting = false
      }
      if (step.startClose) {
        if (surface.frame.barFill === 1) root.holdBar = true
        root.goal = false
        root.retracting = true
      }
      if (step.setSpecialDim) root.specialDim = 1
      if (step.reassertDim && root.active && root.style !== "none") {
        dimmer.sent = -1
        root.dimTo(root.dimStrength)
      }
      if (step.shortenOpen) root.startAwaitOpen(step.shortenOpen)
      if (step.shortenClose) root.startAwaitClose(step.shortenClose)
      if (step.refreshMonitors) Hyprland.refreshMonitors()
      if ("launch" in step && !(step.launch === false && (root.closeStage === 1 || root.closeStage === 2))) launch(step.launch, step.afterClose)
    }
  }
  Timer { id: refit; interval: 30; onTriggered: if (root.opened && root.active && !root.retracting) root.apply() }
  Timer {
    id: closePreview
    interval: 1000
    onTriggered: if (root.opened && root.previewing) root.toggle(false)
  }

  NumberAnimation {
    id: motion
    target: root
    property: "progress"
    onFinished: {
      if (root.goal && !root.opened) {
        root.apply(true)
      } else if (root.goal && root.previewing) closePreview.restart()
    }
  }

  property real specialDim: 0
  property var specialMotion: ({})
  property var hyprOptions: ({})
  readonly property real dimStrength: hyprOptions["decoration:dim_special"] ?? 0.6
  property bool pluginDims: false
  property bool nativeClose: false
  property real dimWanted: -1
  onPluginDimsChanged: if (pluginDims && !goal && !opened) dimTo(0)
  onGoalChanged: {
    if (goal) nativeClose = false
    if (active && style !== "none") {
      if (goal || (closeStage !== 1 && closeStage !== 2 && !closeInstant)) dimTo(goal ? dimStrength : 0)
    } else if (!goal && !opened && dimWanted > 0) dimTo(0)
  }
  function dimTo(value) {
    if (!pluginDims) return
    dimWanted = value
    if (!dimmer.running) dimmer.send()
  }
  Process {
    id: dimmer
    property real sent: -1
    function send() {
      sent = root.dimWanted
      exec(["hyprctl", "eval", 'package.loaded["aresta.quake"].dim(' + (root.info.id ?? -1) + "," + sent + ")"])
    }
    onExited: if (root.dimWanted !== sent) send()
  }
  function fadeSpecialDim() {
    var motion = specialMotion.in
    dimFade.stop()
    if (!motion || !motion.duration || (instant && pluginDims)) return
    dimFade.from = 0
    dimFade.to = 1
    dimFade.duration = motion.duration
    dimFade.easing.bezierCurve = motion.curve
    dimFade.start()
  }
  NumberAnimation {
    id: dimFade
    target: root
    property: "specialDim"
    easing.type: Easing.BezierSpline
    onFinished: root.specialDim = root.opened ? 1 : 0
  }
  Process {
    id: animations
    command: ["hyprctl", "animations", "-j"]
    stdout: StdioCollector {
      onStreamFinished: {
        try {
          root.specialMotion = Quake.specialMotion(JSON.parse(text), root.hyprOptions["animations:enabled"])
        } catch (error) {}
      }
    }
  }
  Process {
    id: options
    running: true
    command: ["hyprctl", "-j", "--batch", "getoption decoration:dim_special; getoption animations:enabled"]
    stdout: StdioCollector {
      onStreamFinished: {
        root.hyprOptions = Quake.options(text)
        animations.running = true
        plugins.running = true
      }
    }
  }
  Process {
    id: plugins
    command: ["hyprctl", "eval", 'package.loaded["aresta.quake"].capable()']
    stdout: StdioCollector {
      onStreamFinished: root.pluginDims = Quake.pluginDims(text)
    }
  }
  Connections {
    target: Hyprland
    function onRawEvent(event) {
      if (event.name === "configreloaded") options.running = true
    }
  }

  Rectangle {
    anchors.fill: parent
    visible: root.specialDim === 0 && !root.pluginDims && !root.nativeClose && (root.style !== "none" || root.opened)
    color: "#000000"
    opacity: root.dimStrength * Quake.ramp(root.progress, 0, 1)
  }

  Shape {
    anchors.fill: parent
    visible: opacity > 0 && !root.pluginDims
    opacity: root.specialDim > 0 ? Quake.backdrop(root.dimStrength, root.dimStrength * root.specialDim) : 0
    ShapePath {
      fillColor: "#000000"
      fillRule: ShapePath.OddEvenFill
      strokeColor: "transparent"
      PathRectangle { width: root.width; height: root.height }
      PathRectangle {
        x: root.center - root.wide / 2
        width: root.wide
        height: root.tall
        bottomLeftRadius: root.rounding
        bottomRightRadius: root.rounding
      }
    }
  }

  Shape {
    id: surface
    readonly property var frame: Quake.motion(root.style, root.progress, root.center, root.wide, root.tall, 70, 11)
    visible: root.hasWindow && height > 0 && opacity > 0
    width: frame.width
    height: frame.height
    x: frame.x
    y: frame.y
    opacity: frame.opacity
    preferredRendererType: Shape.CurveRenderer
    readonly property real radius: Quake.radius(root.rounding, frame.growth, 10)
    readonly property real hollow: root.settled || root.closeStage >= 2 || root.style === "none" || !root.duration ? 1 : snapshot.captureSource !== null && (content.visible || root.opened) ? frame.hollow : 0
    ShapePath {
      fillColor: Qt.rgba(root.fill.r, root.fill.g, root.fill.b, root.fill.a * (1 - surface.hollow))
      strokeColor: "transparent"
      PathSvg { path: Quake.outline(surface.width, surface.height, surface.radius, false) }
    }
    ShapePath {
      fillColor: root.fill
      strokeColor: "transparent"
      PathSvg { path: Quake.outline(surface.width, surface.height, surface.radius, true) }
    }
  }

  ScreencopyView {
    id: closeShot
    captureSource: root.closeStage > 0 && root.screen ? root.screen : null
    live: false
    paintCursor: false
    width: root.screen ? root.screen.width : 1
    height: root.screen ? root.screen.height : 1
    onHasContentChanged: if (hasContent && root.closeStage === 1) root.advanceCloseStage()
  }

  ShaderEffectSource {
    id: closeTexture
    sourceItem: closeShot
    sourceRect: Qt.rect(root.reserved[0] + root.panel.left, root.reserved[1], root.wide, root.tall)
    width: root.wide
    height: root.tall
    hideSource: true
    visible: false
  }

  ScreencopyView {
    id: snapshot
    readonly property bool moving: root.retracting || (!root.opened && (root.progress > 0 || root.goal)) || root.drag?.side === "retract" || (root.opened && root.specialDim < 1)
    captureSource: moving && root.duration && root.active && root.clients.length === 1 ? root.clients[0].wayland : null
    live: false
    paintCursor: false
    onHasContentChanged: {
      if (hasContent && root.closeStage === 1) root.advanceCloseStage()
    }
    width: root.wide
    height: root.tall
  }

  ShaderEffectSource {
    id: texture
    sourceItem: snapshot
    hideSource: true
    visible: false
  }

  ScreencopyView {
    id: corner
    captureSource: root.sampleSource
    live: false
    paintCursor: false
    width: root.wide
    height: root.tall
    onHasContentChanged: if (hasContent) root.sample(cornerPixel)
  }

  Item {
    id: cornerPixel
    width: 2
    height: 1
    opacity: 0

    ShaderEffectSource {
      x: 0
      y: 0
      width: 1
      height: 1
      sourceItem: corner
      hideSource: true
      sourceRect: Qt.rect(1, 1, 1, 1)
    }

    Item {
      x: 1
      y: 0
      width: 1
      height: 1

      Rectangle {
        anchors.fill: parent
        color: "#000000"
      }

      ShaderEffectSource {
        anchors.fill: parent
        sourceItem: corner
        sourceRect: Qt.rect(1, 1, 1, 1)
      }
    }
  }

  function sample(source) {
    var id = capture
    Qt.callLater(() => {
      if (id !== capture) return
      source.grabToImage(result => {
        if (id !== capture) return
        reader.capture = id
        probe.source = result.url
      }, Qt.size(2, 1))
    })
  }

  Image {
    id: probe
    width: 2
    height: 1
    opacity: 0
    onStatusChanged: if (status === Image.Ready) reader.requestPaint()
  }

  Canvas {
    id: reader
    width: 2
    height: 1
    opacity: 0
    property int capture: 0
    onPaint: {
      if (probe.status !== Image.Ready) return
      var context = getContext("2d")
      context.clearRect(0, 0, 2, 1)
      context.drawImage(probe, 0, 0, 2, 1)
      var data = context.getImageData(0, 0, 2, 1).data
      var resolved = Quake.sampledColor([data[0], data[1], data[2], data[3]], [data[4], data[5], data[6], data[7]])
      var id = capture
      Qt.callLater(() => {
        if (id === root.capture && resolved) root.sampled = Qt.rgba(resolved.r, resolved.g, resolved.b, resolved.a)
      })
      probe.source = ""
    }
  }

  Shape {
    id: closeCover
    visible: root.closeStage >= 2 && root.opened && closeShot.hasContent
    x: surface.x
    y: surface.y
    width: surface.width
    height: surface.height
    preferredRendererType: Shape.CurveRenderer
    ShapePath {
      strokeColor: "transparent"
      fillItem: closeTexture
      PathRectangle {
        width: closeCover.width
        height: closeCover.height
        bottomLeftRadius: root.rounding
        bottomRightRadius: root.rounding
      }
    }
  }

  Shape {
    id: content
    visible: !closeCover.visible && !(root.settled && root.specialDim === 1) && snapshot.captureSource !== null && snapshot.hasContent
    opacity: surface.frame.content * surface.opacity
    x: surface.x
    y: surface.y
    width: surface.width
    height: surface.height
    preferredRendererType: Shape.CurveRenderer
    ShapePath {
      strokeColor: "transparent"
      fillItem: texture
      fillTransform: PlanarTransform.fromAffineMatrix(1, 0, 0, 1, (content.width - snapshot.width) / 2, surface.frame.shift)
      PathRectangle {
        width: content.width
        height: content.height
        bottomLeftRadius: root.rounding
        bottomRightRadius: root.rounding
      }
    }
  }

  function edge(x, y) {
    if (!hasWindow) return ""
    if (!settled) return surface.visible && Math.abs(x - center) <= 33 && Math.abs(y - surface.y - surface.height) < 16 ? "retract" : ""
    var left = x - panel.left, right = extent - panel.right - x
    if (left < -10 || right < -10 || y > tall + 10) return ""
    var side = left < 24 ? "left" : right < 24 ? "right" : ""
    if (y >= tall - 24 && side) return "bottom-" + side
    if (y < 24 && side) return "top-" + side
    if (y < 7) return "top"
    if (y >= tall - 8) return Math.abs(x - center) <= 33 ? "retract" : "bottom"
    return side
  }

  function endDrag(cancel) {
    if (!drag) return
    var action = drag
    drag = null
    if (action.side === "retract") {
      var dragged = action.moved && opened && duration > 0 ? action.targetProgress : progress
      var target = cancel ? action.open : action.moved ? dragged > 0.5 : !action.open
      if (retracting) {
        if (closeStage === 1 || closeStage === 2) {
          if (target) {
            restoreOpen()
            return
          }
          applier.setCanceled(true)
          if (applier.queued && applier.queued.show === true) applier.queued = null
          goal = false
          return
        }
        goal = target
        var canceledQueuedClose = false
        if (target) {
          applier.setCanceled(false)
          if (applier.active !== null && applier.active.show === false) applier.enqueue(true)
          else if (applier.queued && applier.queued.show === false) {
            applier.queued = null
            canceledQueuedClose = true
          }
        } else {
          applier.setCanceled(true)
          if (applier.queued && applier.queued.show === true) applier.enqueue(false)
        }
        if (target && (canceledQueuedClose || !awaitClose.running) && opened) {
          restoreOpen()
        } else if (opened && !awaitClose.running) {
          if (applier.queued !== null && applier.queued.show === false) {
          } else if (applier.active !== null && applier.active.show === false) startAwaitClose(1000)
          else restoreOpen()
        }
      } else move(target)
    } else if (draft) {
      if (!cancel) {
        var values = {}
        if (draft.w !== action.panel.w) values.quake_width = draft.w
        if (draft.h !== action.panel.h) values.quake_height = draft.h
        if (position === "free" && draft.x !== action.panel.x) values.quake_center = draft.x
        if (Object.keys(values).length) resized(values)
      }
      draft = null
      refit.restart()
    }
  }

  MouseArea {
    id: pointer
    anchors.fill: parent
    hoverEnabled: true
    preventStealing: true
    focus: true
    readonly property string side: root.drag ? root.drag.side : root.edge(mouseX, mouseY)
    property double seen: 0
    cursorShape: {
      if (side === "retract") return pressed ? Qt.ClosedHandCursor : Qt.OpenHandCursor
      if (side === "top" || side === "bottom") return Qt.SizeVerCursor
      if (side === "left" || side === "right") return Qt.SizeHorCursor
      if (side === "top-left" || side === "bottom-right") return Qt.SizeFDiagCursor
      return side ? Qt.SizeBDiagCursor : Qt.ArrowCursor
    }
    Keys.onEscapePressed: root.endDrag(true)
    Keys.onPressed: event => {
      if (!root.settled || root.drag || !side || side === "retract") return
      var dx = event.key === Qt.Key_Left ? -1 : event.key === Qt.Key_Right ? 1 : 0
      var dy = event.key === Qt.Key_Up ? -1 : event.key === Qt.Key_Down ? 1 : 0
      if (!dx && !dy) return
      root.drag = { side: side, panel: root.panel }
      root.draft = Quake.resize(root.panel, root.position, side, dx / (root.position === "center" ? 2 : 1), dy)
      root.endDrag(false)
      event.accepted = true
    }
    onPressed: mouse => {
      seen = Date.now()
      if (root.drag || !root.maskActive) return
      root.previewing = false
      var side = root.edge(mouse.x, mouse.y)
      if (!side) {
        root.move(false)
        return
      }
      motion.stop()
      root.drag = { side: side, x: mouse.x, y: mouse.y, panel: root.panel, open: root.goal, start: root.progress, moved: false, targetProgress: root.progress }
    }
    onPositionChanged: mouse => {
      var press = root.drag
      if (!press) return
      var dy = mouse.y - press.y
      if (press.side === "retract") {
        if (!press.moved && Math.abs(dy) <= 3) return
        press.moved = true
        var nextProgress = Quake.clamp(press.start + dy / root.tall, 0, 1)
        press.targetProgress = nextProgress
        if (root.opened && !root.retracting) {
          root.retracting = true
          root.holdBar = true
          root.beginCloseHandoff()
        }
        if (!root.opened || !root.duration) root.progress = nextProgress
      } else {
        root.draft = Quake.resize(press.panel, root.position, press.side, (mouse.x - press.x) * 100 / root.extent, dy * 100 / root.area)
        if (!refit.running) refit.start()
      }
    }
    onReleased: root.endDrag(false)
    onCanceled: root.endDrag(true)
  }

  Rectangle {
    visible: root.draft !== null
    x: root.center - width / 2
    y: root.tall / 2 - height / 2
    height: 30
    width: label.implicitWidth + 22
    color: root.ink
    radius: 8
    Text {
      id: label
      anchors.centerIn: parent
      color: root.paper
      text: Math.round(root.panel.w) + "% × " + Math.round(root.panel.h) + "%"
      font.pixelSize: 12
      font.weight: Font.DemiBold
    }
  }
}
