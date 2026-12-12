pragma ComponentBehavior: Bound

import QtQuick
import Aresta as App

Item {
  id: preview

  required property Theme ui
  required property App.Backend backend
  required property string wallpaperUrl

  readonly property bool original: backend.revision >= 0 && backend.flag("authorization_original")
  readonly property bool summary: backend.revision >= 0 && backend.flag("authorization_summary")
  readonly property bool ai: backend.revision >= 0 && backend.flag("authorization_ai")
  readonly property var windows: {
    var values = {}
    if (backend.revision >= 0 && backend.checkRevision >= 0) {
      var styled = backend.flag("windows_enabled")
      values.windows_enabled = styled
      values.corners_enabled = (styled || backend.rowDisabled("corners_enabled")) && backend.effectiveFlag("corners_enabled")
      values.border_enabled = backend.rowDisabled("border_enabled") || (styled && backend.effectiveFlag("border_enabled"))
      values.shadow_enabled = !backend.rowDisabled("shadow_enabled") && (!styled || backend.effectiveFlag("shadow_enabled"))
      for (var key of ["window_rounding", "window_rounding_power", "border_size", "border_light_opacity", "border_dark_opacity", "shadow_range", "shadow_offset", "shadow_active_opacity"])
        values[key] = backend.effectiveNumber(key)
    }
    return values
  }
  implicitHeight: card.height + 88

  component Caption: Text {
    width: parent.width
    textFormat: Text.PlainText
    horizontalAlignment: Text.AlignHCenter
    font.family: preview.ui.fontFamily
    font.pixelSize: 12
    color: preview.ui.text
    wrapMode: Text.Wrap
  }

  RoundedImage {
    anchors.fill: parent
    anchors.margins: 12
    anchors.topMargin: 0
    radius: 8
    source: preview.wallpaperUrl
    sourceSize.width: 1200
    asynchronous: true
  }

  Rectangle {
    anchors.fill: parent
    anchors.margins: 12
    anchors.topMargin: 0
    color: Qt.alpha(preview.ui.text, 0.1)
    radius: 8
  }

  AuthorizationFrame {
    id: card
    anchors.centerIn: parent
    anchors.verticalCenterOffset: -12
    width: Math.min(parent.width - 48, 284)
    height: details.implicitHeight + 28
    windows: preview.windows
    background: preview.ui.window
    accent: preview.ui.accent
    foreground: preview.ui.text
    factor: 0.82

    Column {
      id: details
      x: 18
      y: 14
      width: parent.width - 36
      spacing: 7

      Image {
        anchors.horizontalCenter: parent.horizontalCenter
        width: 44
        height: 44
        source: "lock.svg"
        sourceSize.width: 132
        Rectangle {
          width: 18
          height: 18
          anchors.right: parent.right
          anchors.bottom: parent.bottom
          radius: 4
          color: "#24252b"
          border.color: "#888888"
          Text {
            anchors.centerIn: parent
            text: ">_"
            font.family: "monospace"
            font.pixelSize: 10
            color: "white"
          }
        }
      }
      Caption {
        text: qsTr("Run a command as root?")
        font.pixelSize: 15
        font.weight: Font.DemiBold
      }
      Rectangle {
        width: parent.width
        height: command.implicitHeight + 16
        radius: 7
        color: preview.ui.controlSoft
        Column {
          id: command
          x: 10
          y: 8
          width: parent.width - 20
          spacing: 5
          Row {
            Text {
              font.family: "monospace"
              font.pixelSize: 13
              text: "/usr/bin/echo"
              color: card.linkColor
            }
            Text {
              font.family: "monospace"
              font.pixelSize: 13
              text: " oi"
              color: preview.ui.text
            }
          }
          Caption {
            visible: preview.summary
            horizontalAlignment: Text.AlignLeft
            text: qsTr("Prints \"oi\" in the terminal.\nNo files change.")
          }
        }
      }
      Caption {
        visible: preview.original
        color: preview.ui.textSecondary
        text: qsTr("Authentication is needed to run \u0060/usr/bin/echo oi' as the super user")
      }
      Row {
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 32
        Caption {
          width: implicitWidth
          color: card.linkColor
          text: preview.summary ? qsTr("Hide") : qsTr("Explain command   Ctrl+E")
        }
        Caption {
          width: implicitWidth
          visible: preview.summary && preview.ai
          color: card.linkColor
          text: qsTr("Ask local AI")
        }
      }
    }
  }
}
