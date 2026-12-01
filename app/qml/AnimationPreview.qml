pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Window
import Aresta as App

Item {
  id: root

  required property Theme ui
  required property App.Backend backend

  readonly property int checkRevision: backend.checkRevision
  readonly property bool blocked: checkRevision >= 0 && backend.rowDisabled("transitions_enabled")
  readonly property bool active: backend.revision >= 0 && checkRevision >= 0 && !blocked && backend.effectiveFlag("transitions_enabled")
  readonly property string style: {
    var stored = backend.revision >= 0 ? backend.text("transitions_style") : ""
    return stored === "wipe" || stored === "katana" ? stored : "crossfade"
  }
  readonly property string lightTheme: backend.revision >= 0 ? backend.text("light_theme") : ""
  readonly property string darkTheme: backend.revision >= 0 ? backend.text("dark_theme") : ""

  property bool dark: false
  property bool fromDark: false
  property bool playing: false
  property string playingStyle: "crossfade"
  property real cover: 1
  property bool ready: false

  Component.onCompleted: ready = true

  function play() {
    if (!active) return
    if (playing) {
      fade.stop()
      playing = false
    }
    playingStyle = style
    fade.duration = backend.reduceMotion() ? 0 : playingStyle === "katana" ? 600 : 840
    fade.easing.type = playingStyle === "katana" ? Easing.Linear : Easing.OutCubic
    fromDark = dark
    dark = !dark
    cover = 1
    playing = true
    fade.restart()
  }

  onStyleChanged: if (ready) play()
  onActiveChanged: if (!active && playing) {
    fade.stop()
    playing = false
  }

  NumberAnimation {
    id: fade
    target: root
    property: "cover"
    from: 1
    to: 0
    onFinished: root.playing = false
  }

  component Scene: Rectangle {
    id: scene

    required property bool night
    readonly property string themeName: night ? root.darkTheme : root.lightTheme

    radius: 9
    clip: true
    gradient: Gradient {
      GradientStop { position: 0; color: scene.night ? "#26324f" : "#cfe6ff" }
      GradientStop { position: 1; color: scene.night ? "#07090f" : "#fff1d6" }
    }

    Rectangle {
      width: parent.width
      height: 16
      topLeftRadius: scene.radius
      topRightRadius: scene.radius
      color: scene.night ? Qt.rgba(0, 0, 0, 0.45) : Qt.rgba(1, 1, 1, 0.65)

      Text {
        x: 12
        anchors.verticalCenter: parent.verticalCenter
        text: "\u{f303}"
        color: scene.night ? "#f2f2f2" : "#1c1c1e"
        font.pixelSize: 9
      }

      Text {
        anchors.right: parent.right
        anchors.rightMargin: 12
        anchors.verticalCenter: parent.verticalCenter
        text: scene.night ? qsTr("Dark") : qsTr("Light")
        color: scene.night ? "#f2f2f2" : "#1c1c1e"
        font.family: root.ui.fontFamily
        font.pixelSize: 9
        font.weight: Font.DemiBold
      }
    }

    WindowFrame {
      x: Math.round(scene.width * 0.07)
      y: Math.round(scene.height * 0.17)
      width: Math.round(scene.width * 0.5)
      height: Math.round(scene.height * 0.62)
      ui: root.ui
      backend: root.backend
      themeName: scene.themeName
      focused: false
      title: qsTr("seba@omarchy — ~")

      Column {
        x: 10
        y: 8
        spacing: 6

        Repeater {
          model: [0.8, 0.55, 0.7, 0.4]

          Rectangle {
            required property real modelData
            width: Math.round((scene.width * 0.5 - 20) * modelData)
            height: 6
            radius: 3
            color: scene.night ? Qt.rgba(1, 1, 1, 0.22) : Qt.rgba(0, 0, 0, 0.16)
          }
        }
      }
    }

    WindowFrame {
      x: Math.round(scene.width * 0.43)
      y: Math.round(scene.height * 0.3)
      width: Math.round(scene.width * 0.48)
      height: Math.round(scene.height * 0.56)
      ui: root.ui
      backend: root.backend
      themeName: scene.themeName
      title: scene.night ? qsTr("Dark theme") : qsTr("Light theme")

      Rectangle {
        x: 10
        y: 10
        width: parent.width - 20
        height: 22
        radius: 6
        color: scene.night ? Qt.rgba(1, 1, 1, 0.1) : Qt.rgba(0, 0, 0, 0.06)
      }

      Rectangle {
        x: 10
        y: 40
        width: Math.round((parent.width - 20) * 0.45)
        height: 8
        radius: 4
        color: scene.night ? Qt.rgba(1, 1, 1, 0.22) : Qt.rgba(0, 0, 0, 0.16)
      }
    }
  }

  implicitHeight: stage.y + stage.height + 10 + controls.height + 12

  Rectangle {
    id: stage
    x: 12
    y: 12
    width: parent.width - 24
    height: Math.round(width * Math.min(0.625, Math.max(0.42, Screen.height / Math.max(1, Screen.width))))
    radius: 10
    color: root.ui.controlSoft
    border.width: 1
    border.color: root.ui.separator
    opacity: root.active ? 1 : 0.55
    layer.enabled: !root.active
    clip: true

    Scene {
      anchors.fill: parent
      anchors.margins: 1
      night: root.dark
    }

    Loader {
      id: overlay
      anchors.fill: parent
      anchors.margins: 1
      active: root.playing
      sourceComponent: Scene {
        id: frozen
        night: root.fromDark
        opacity: root.playingStyle === "crossfade" ? root.cover : 1
        layer.enabled: true
        layer.samplerName: "source"
        layer.smooth: true
        layer.mipmap: false
        layer.effect: root.playingStyle === "crossfade" ? null : reveal

        Component {
          id: reveal

          TransitionEffect {
            style: root.playingStyle
            progress: 1 - root.cover
            resolution: Qt.vector2d(frozen.width * frozen.Screen.devicePixelRatio, frozen.height * frozen.Screen.devicePixelRatio)
          }
        }
      }
    }
  }

  Item {
    id: controls
    x: 22
    y: stage.y + stage.height + 10
    width: parent.width - 44
    height: 26

    Text {
      anchors.left: parent.left
      anchors.right: playButton.left
      anchors.rightMargin: 12
      anchors.verticalCenter: parent.verticalCenter
      elide: Text.ElideRight
      text: root.blocked ? qsTr("Transitions are off while animations are disabled in Hyprland")
        : !root.active ? qsTr("Turn on Aresta transitions to preview them")
        : root.dark ? qsTr("Next: Dark to Light") : qsTr("Next: Light to Dark")
      color: root.ui.textSecondary
      font.family: root.ui.fontFamily
      font.pixelSize: 12
    }

    Rectangle {
      id: playButton
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      implicitWidth: playLabel.implicitWidth + 24
      implicitHeight: 26
      width: implicitWidth
      height: implicitHeight
      radius: 7
      opacity: root.active ? 1 : 0.4
      color: playArea.pressed ? root.ui.control : root.ui.controlSoft
      border.width: 1
      border.color: root.ui.controlBorder

      Text {
        id: playLabel
        anchors.centerIn: parent
        text: qsTr("Preview")
        color: root.ui.text
        font.family: root.ui.fontFamily
        font.pixelSize: 13
      }

      MouseArea {
        id: playArea
        anchors.fill: parent
        enabled: root.active
        cursorShape: Qt.PointingHandCursor
        onClicked: root.play()
      }
    }
  }
}
