pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Shapes
import QtQuick.Window
import Aresta as App
import "Quake.js" as Quake

Item {
  id: root

  required property Theme ui
  required property App.Backend backend
  required property url wallpaper
  required property var panel
  required property bool active
  required property real nativeWidth

  readonly property string position: backend.revision >= 0 ? backend.text("quake_position") : "center"
  readonly property real previewScale: Math.min(Math.max(0, width - 24) / Math.max(1, Screen.width), 256 / Math.max(1, Screen.height))
  readonly property int duration: backend.revision >= 0 ? Quake.clamp(backend.number("quake_duration"), 160, 600) : 180
  readonly property string style: backend.revision >= 0 ? backend.text("quake_style") : "dynamic"
  readonly property real barOpacity: backend.revision >= 0 ? backend.number("bar_opacity") / 100 : 0.5
  readonly property real rounding: backend.revision >= 0 ? backend.number("quake_radius") * previewScale : 0
  readonly property real nativeRadius: backend.revision >= 0 && backend.checkRevision >= 0
    && (backend.flag("windows_enabled") || backend.rowDisabled("corners_enabled"))
    && backend.effectiveFlag("corners_enabled") ? backend.effectiveNumber("window_rounding") * previewScale : 0
  readonly property real center: drag.pressed ? drag.current : panel.x
  property bool ready: false
  property real progress: 1
  property string displayStyle: "dynamic"
  property string phase: "idle"

  implicitHeight: desktop.y + desktop.height + 12
  enabled: active

  function settle() {
    replay.stop()
    beat.stop()
    motion.stop()
    phase = "idle"
    displayStyle = style
    progress = 1
  }

  function startOpen() {
    beat.stop()
    motion.stop()
    if (!active || style === "none" || backend.reduceMotion()) {
      settle()
      return
    }
    displayStyle = style
    phase = "opening"
    motion.from = progress
    motion.to = 1
    motion.duration = Math.max(1, Math.round(duration * (1 - progress)))
    motion.start()
  }

  function transition() {
    replay.stop()
    if (!active || style === "none" || backend.reduceMotion()) {
      settle()
      return
    }
    if (progress <= 0) {
      startOpen()
      return
    }
    if (phase === "closing") return
    beat.stop()
    motion.stop()
    if (displayStyle === "none" && progress >= 1) displayStyle = style
    phase = "closing"
    motion.from = progress
    motion.to = 0
    motion.duration = Math.max(1, Math.round(duration * progress))
    motion.start()
  }

  Component.onCompleted: {
    displayStyle = style
    ready = true
  }
  onActiveChanged: if (ready) {
    if (!active) settle()
    else {
      displayStyle = style
      transition()
    }
  }
  onDurationChanged: if (ready && active) {
    if (style === "none" || backend.reduceMotion()) settle()
    else replay.restart()
  }
  onStyleChanged: if (ready && active) {
    replay.stop()
    if (style === "none" || backend.reduceMotion()) settle()
    else if (phase === "opening" && displayStyle === style) return
    else transition()
  }

  Timer { id: replay; interval: 180; onTriggered: root.transition() }
  Timer { id: beat; interval: 90; onTriggered: root.startOpen() }
  NumberAnimation {
    id: motion
    target: root
    property: "progress"
    onFinished: {
      if (root.phase === "closing") {
        if (!root.active || root.style === "none" || root.backend.reduceMotion()) {
          root.settle()
        } else {
          root.displayStyle = root.style
          root.phase = "paused"
          beat.restart()
        }
      } else if (root.phase === "opening") {
        root.phase = "idle"
        if (root.displayStyle !== root.style) root.transition()
      }
    }
  }

  function move(value) {
    var limit = 2 + panel.w / 2
    backend.setNumber("quake_center", Quake.clamp(value, limit, 100 - limit))
  }

  Rectangle {
    id: desktop
    anchors.horizontalCenter: parent.horizontalCenter
    y: 6
    width: Math.round(Screen.width * root.previewScale)
    height: Math.round(Screen.height * root.previewScale)
    radius: 9
    color: root.ui.control
    clip: true

    RoundedImage {
      anchors.fill: parent
      radius: desktop.radius
      source: root.wallpaper
      sourceSize.width: 1280
      asynchronous: true
    }

    Rectangle {
      anchors.fill: parent
      radius: desktop.radius
      color: Qt.rgba(0, 0, 0, 0.6 * Quake.ramp(root.progress, 0, 1))
    }

    Rectangle {
      id: bar
      z: 1
      width: parent.width
      height: 17
      topLeftRadius: desktop.radius
      topRightRadius: desktop.radius
      color: Qt.alpha(root.ui.background, root.barOpacity + (1 - root.barOpacity) * (root.active ? shape.frame.barFill : 0))
      Text {
        x: 10
        anchors.verticalCenter: parent.verticalCenter
        text: "\u{f303}"
        color: root.ui.text
        font.pixelSize: 9
      }
      Text {
        anchors.right: parent.right
        anchors.rightMargin: 10
        anchors.verticalCenter: parent.verticalCenter
        text: Qt.formatTime(new Date(), "HH:mm")
        color: root.ui.text
        font.family: root.ui.fontFamily
        font.pixelSize: 9
        font.weight: Font.DemiBold
      }
    }

    Rectangle {
      visible: !root.active
      anchors.fill: shape
      color: root.ui.background
      radius: root.nativeRadius
    }

    Shape {
      id: shape
      visible: root.active && height > 0 && opacity > 0
      readonly property real targetHeight: (desktop.height - bar.height) * (root.active ? root.panel.h : 50) / 100
      readonly property var frame: Quake.motion(root.active ? root.displayStyle : "dynamic", root.progress, desktop.width * root.center / 100,
        desktop.width * root.panel.w / 100, targetHeight,
        70 * root.previewScale, 11 * root.previewScale)
      readonly property real radius: Quake.radius(root.rounding, frame.growth, 10 * root.previewScale)
      x: root.active ? frame.x : (desktop.width - width) / 2
      y: bar.height - 1 + frame.y
      opacity: frame.opacity
      width: root.active ? frame.width : desktop.width * root.nativeWidth
      height: frame.height
      preferredRendererType: Shape.CurveRenderer
      ShapePath {
        strokeColor: "transparent"
        fillColor: root.ui.background
        PathSvg { path: Quake.outline(shape.width, shape.height, shape.radius, false) }
      }
    }

    Item {
      x: shape.x
      y: shape.y
      width: shape.width
      height: shape.height
      clip: true
      Text {
        x: (parent.width - implicitWidth) / 2
        y: shape.frame.shift + (shape.targetHeight - implicitHeight) / 2
        opacity: shape.frame.content * shape.opacity
        text: ">_"
        color: root.ui.text
        font.family: "monospace"
        font.pixelSize: 13
      }
    }

    Rectangle {
      anchors.fill: parent
      radius: desktop.radius
      color: "transparent"
      border.color: root.ui.controlBorder
    }

    Rectangle {
      id: grip
      visible: root.active && root.position === "free" && root.panel.w < 96
      width: 64
      height: 32
      radius: height / 2
      x: Quake.clamp(desktop.width * root.center / 100 - width / 2, 5, desktop.width - width - 5)
      readonly property real consoleBottom: shape.y + shape.targetHeight
      y: (desktop.height - consoleBottom < height + 16 ? consoleBottom : desktop.height) - height - 8
      activeFocusOnTab: true
      Accessible.name: qsTr("Move Quake horizontally")
      Accessible.role: Accessible.Slider
      color: drag.pressed ? root.ui.accent : root.ui.background
      border.color: activeFocus ? root.ui.accent : root.ui.controlBorder
      Keys.onLeftPressed: root.move(root.center - 1)
      Keys.onRightPressed: root.move(root.center + 1)
      Keys.onEscapePressed: drag.cancelledMove = true

      Shape {
        x: (parent.width - 38) / 2
        y: (parent.height - 16) / 2
        ShapePath {
          strokeColor: drag.pressed ? root.ui.accentText : root.ui.text
          strokeWidth: 1.6
          fillColor: "transparent"
          capStyle: ShapePath.RoundCap
          PathSvg { path: "M6 4L2 8L6 12M32 4L36 8L32 12" }
        }
        ShapePath {
          strokeColor: drag.pressed ? root.ui.accentText : root.ui.text
          strokeWidth: 2.8
          capStyle: ShapePath.RoundCap
          PathSvg { path: "M14 5.5h.2M19 5.5h.2M24 5.5h.2M14 10.5h.2M19 10.5h.2M24 10.5h.2" }
        }
      }

      MouseArea {
        id: drag
        property real start
        property real current
        property bool cancelledMove
        anchors.fill: parent
        preventStealing: true
        cursorShape: pressed ? Qt.ClosedHandCursor : Qt.OpenHandCursor
        onPressed: mouse => {
          grip.forceActiveFocus()
          cancelledMove = false
          current = root.panel.x
          start = mapToItem(desktop, mouse.x, mouse.y).x
        }
        onPositionChanged: mouse => {
          if (!pressed || cancelledMove) return
          var limit = 2 + root.panel.w / 2
          current = Quake.clamp(root.panel.x + (mapToItem(desktop, mouse.x, mouse.y).x - start) * 100 / desktop.width, limit, 100 - limit)
        }
        onReleased: if (!cancelledMove) root.move(current)
        onCancelledMoveChanged: if (cancelledMove) current = root.panel.x
      }
    }
  }
}
