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
  readonly property bool single: clients.length === 0 || (clients.length === 1 && !clients[0].lastIpcObject?.floating)
  readonly property bool active: settings.quake_expand && single
  readonly property real barFill: active && !elsewhere ? (holdBar ? 1 : surface.frame.barFill) : 0
  readonly property string position: settings.quake_position
  readonly property string style: settings.quake_style
  readonly property int rounding: Quake.clamp(Math.round(settings.quake_radius), 0, 36)
  readonly property int duration: Style.reduceMotion ? 0 : Quake.clamp(settings.quake_duration, 160, 600)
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
  property real progress: 0
  property bool holdBar: false
  property bool goal: false
  property var draft: null
  property var drag: null
  property bool previewing: false
  property bool retracting: false
  property bool closeOnOpen: false
  property color sampled: "transparent"
  property var sampleSource: null
  property int capture: 0
  readonly property var sampleTarget: settled && active && settings.quake_match_window && clients.length === 1 ? clients[0].wayland : null
  readonly property color fill: settings.quake_match_window && sampled.a > 0 ? sampled : paper

  color: "transparent"
  visible: active && !elsewhere && (!monitor?.activeWorkspace?.lastIpcObject?.hasfullscreen || expanded)
  anchors { top: true; left: true; right: true }
  implicitHeight: expanded ? area : 21
  exclusionMode: ExclusionMode.Normal
  WlrLayershell.namespace: "aresta-quake"
  WlrLayershell.layer: WlrLayer.Top
  WlrLayershell.keyboardFocus: root.drag ? WlrKeyboardFocus.Exclusive : WlrKeyboardFocus.None
  mask: Region {
    width: root.expanded ? root.extent : 0
    height: root.expanded ? root.area : 0
    Region {
      intersection: Intersection.Subtract
      x: root.panel.left + 8
      y: 7
      width: root.settled && !root.drag ? root.wide - 16 : 0
      height: root.settled && !root.drag ? root.tall - 15 : 0
    }
  }

  function apply(show) {
    var args = [panel.left, panel.right, panel.bottom, rounding, show === undefined ? "nil" : show, info.id ?? -1]
    Quickshell.execDetached(["hyprctl", "eval", 'package.loaded["aresta.quake"].apply(' + args.join(",") + ")"])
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
    motion.stop()
    if (!show && surface.frame.barFill === 1) holdBar = true
    goal = show
    closeOnOpen = awaitOpen.running && !show
    if (awaitOpen.running) return
    if (!show && opened) {
      retracting = true
      if (duration && clients.length && !snapshot.hasContent) waitForFrame.restart()
      else apply(false)
      return
    }
    if (show && retracting) {
      if (waitForFrame.running) {
        waitForFrame.stop()
        retracting = false
      }
      return
    }
    motion.to = show ? 1 : 0
    motion.duration = Math.round(duration * Math.abs(progress - motion.to))
    motion.start()
  }

  function sync() {
    if (drag || motion.running) return
    goal = opened
    progress = opened ? 1 : 0
    if (opened) apply()
  }

  function resetInteraction() {
    motion.stop()
    awaitOpen.stop()
    waitForFrame.stop()
    closePreview.stop()
    refit.stop()
    closeOnOpen = false
    retracting = false
    previewing = false
    drag = null
    draft = null
    goal = false
    progress = 0
  }

  onOpenedChanged: {
    if (opened) fadeSpecialDim()
    else dimFade.stop()
    if (!dimFade.running) specialDim = opened ? 1 : 0
    if (opened && (awaitOpen.running || closeOnOpen)) {
      awaitOpen.stop()
      if (closeOnOpen) move(false)
      else if (previewing) closePreview.restart()
    } else if (retracting && !opened) {
      retracting = false
      waitForFrame.stop()
      if (!drag) move(goal)
    } else {
      sync()
    }
  }
  onProgressChanged: {
    swapsAtRest = 0
    if (progress === 0 && !visible) holdBar = false
    else if (progress === 0 && holdBar) surface.Window.window?.update()
  }
  onVisibleChanged: if (!visible && progress === 0) holdBar = false
  property int swapsAtRest: 0
  Connections {
    target: root.holdBar && root.progress === 0 ? surface.Window.window : null
    function onFrameSwapped() {
      if (++root.swapsAtRest > 1) root.holdBar = false
      else surface.Window.window.update()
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
  onRoundingChanged: if (settled && active) refit.restart()
  onSampleTargetChanged: {
    sampleSource = null
    capture++
    resample.stop()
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
      resample.restart()
    }
  }
  Timer {
    id: resample
    interval: 1000
    onTriggered: {
      root.sampleSource = null
      root.capture++
      root.sampleSource = root.sampleTarget
    }
  }
  Timer { id: waitForFrame; interval: 65; onTriggered: root.apply(false) }
  Timer { id: awaitOpen; interval: 1000; onTriggered: root.sync() }
  Timer { id: refit; interval: 30; onTriggered: if (root.opened && root.active) root.apply() }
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
        awaitOpen.restart()
        root.apply(true)
      } else if (root.goal && root.previewing) closePreview.restart()
    }
  }

  property real specialDim: 0
  property var specialMotion: ({})
  property var hyprOptions: ({})
  readonly property real dimStrength: hyprOptions["decoration:dim_special"] ?? 0.6
  function fadeSpecialDim() {
    var motion = specialMotion.in
    dimFade.stop()
    if (!motion || !motion.duration) return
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
      }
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
    visible: root.specialDim === 0
    color: "#000000"
    opacity: root.dimStrength * Quake.ramp(root.progress, 0, 1)
  }

  Shape {
    anchors.fill: parent
    visible: opacity > 0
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
    visible: height > 0 && opacity > 0
    width: frame.width
    height: frame.height
    x: frame.x
    y: frame.y
    opacity: frame.opacity
    preferredRendererType: Shape.CurveRenderer
    ShapePath {
      fillColor: root.fill
      strokeColor: "transparent"
      PathSvg {
        path: Quake.outline(surface.width, surface.height, 10 + (root.rounding - 10) * surface.frame.growth, root.settled && (root.specialDim === 1 || !content.visible))
      }
    }
  }

  ScreencopyView {
    id: snapshot
    readonly property bool moving: root.retracting || (!root.opened && (root.progress > 0 || root.goal)) || root.drag?.side === "retract" || (root.opened && root.specialDim < 1)
    captureSource: moving && root.duration && root.active && root.clients.length === 1 ? root.clients[0].wayland : null
    live: false
    paintCursor: false
    onHasContentChanged: {
      if (hasContent && waitForFrame.running) {
        waitForFrame.stop()
        root.apply(false)
      }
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

  ShaderEffectSource {
    id: cornerPixel
    sourceItem: corner
    hideSource: true
    sourceRect: Qt.rect(1, 1, 1, 1)
    width: 1
    height: 1
    opacity: 0
  }

  function sample(source) {
    var id = capture
    Qt.callLater(() => {
      if (id !== capture) return
      source.grabToImage(result => {
        if (id !== capture) return
        reader.capture = id
        probe.source = result.url
      })
    })
  }

  Image {
    id: probe
    width: 1
    height: 1
    opacity: 0
    onStatusChanged: if (status === Image.Ready) reader.requestPaint()
  }

  Canvas {
    id: reader
    width: 1
    height: 1
    opacity: 0
    property int capture: 0
    onPaint: {
      if (probe.status !== Image.Ready) return
      var context = getContext("2d")
      context.clearRect(0, 0, 1, 1)
      context.drawImage(probe, 0, 0)
      var data = context.getImageData(0, 0, 1, 1).data
      var color = Qt.rgba(data[0] / 255, data[1] / 255, data[2] / 255, data[3] / 255)
      var id = capture
      Qt.callLater(() => {
        if (id === root.capture && color.a > 0) root.sampled = color
      })
      probe.source = ""
    }
  }

  Shape {
    id: content
    visible: !(root.settled && root.specialDim === 1) && snapshot.captureSource !== null && snapshot.hasContent
    opacity: surface.frame.content * surface.opacity
    x: surface.x
    y: surface.y
    width: surface.width
    height: surface.height
    preferredRendererType: Shape.CurveRenderer
    ShapePath {
      strokeColor: "transparent"
      fillItem: texture
      fillTransform: PlanarTransform.fromAffineMatrix(surface.frame.stretch ? content.width / snapshot.width : 1, 0, 0, surface.frame.stretch ? content.height / snapshot.height : 1, 0, 0)
      PathRectangle {
        width: content.width
        height: content.height
        bottomLeftRadius: root.rounding
        bottomRightRadius: root.rounding
      }
    }
  }

  function edge(x, y) {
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
      var target = cancel ? action.open : action.moved ? progress > 0.5 : !action.open
      if (retracting) goal = target
      else move(target)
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
      if (root.drag) return
      root.previewing = false
      var side = root.edge(mouse.x, mouse.y)
      if (!side) {
        root.move(false)
        return
      }
      motion.stop()
      root.drag = { side: side, x: mouse.x, y: mouse.y, panel: root.panel, open: root.goal, start: root.progress, moved: false }
    }
    onPositionChanged: mouse => {
      var press = root.drag
      if (!press) return
      var dy = mouse.y - press.y
      if (press.side === "retract") {
        if (!press.moved && Math.abs(dy) <= 3) return
        if (!press.moved && root.opened) {
          root.retracting = true
          root.holdBar = true
          root.apply(false)
        }
        press.moved = true
        root.progress = Quake.clamp(press.start + dy / root.tall, 0, 1)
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
