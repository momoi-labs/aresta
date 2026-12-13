pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Shapes
import Aresta as App

Item {
  id: preview

  required property Theme ui
  required property App.Backend backend
  required property string wallpaperUrl
  property bool aresta: true

  readonly property bool original: backend.revision >= 0 && backend.flag("authorization_original")
  readonly property bool ai: backend.revision >= 0 && backend.flag("authorization_ai")
  readonly property bool summary: ai && backend.revision >= 0 && backend.flag("authorization_summary")
  readonly property string account: backend.userName()
  readonly property color fieldColor: Qt.alpha(preview.ui.text, 0.065)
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
  readonly property real stockRadius: preview.windows.corners_enabled
    ? Math.min(12, Math.round(preview.windows.window_rounding * 0.5)) : 0

  implicitHeight: stage.y + stage.height + 12

  component Caption: Text {
    width: parent.width
    textFormat: Text.PlainText
    horizontalAlignment: Text.AlignHCenter
    font.family: preview.ui.fontFamily
    font.pixelSize: 12
    color: preview.ui.text
    wrapMode: Text.Wrap
  }

  component SummarySection: Column {
    id: section
    required property string heading
    required property string body
    width: parent.width
    spacing: 2

    Caption {
      horizontalAlignment: Text.AlignLeft
      text: section.heading
      font.pixelSize: 11
      font.weight: Font.DemiBold
    }

    Caption {
      horizontalAlignment: Text.AlignLeft
      text: section.body
      font.pixelSize: 12
      color: Qt.alpha(preview.ui.text, 0.86)
    }
  }

  Rectangle {
    id: stage
    x: 12
    y: 6
    width: parent.width - 24
    height: 484
    radius: 10
    color: preview.ui.controlSoft
    border.width: 1
    border.color: preview.ui.separator
    clip: true

    RoundedImage {
      anchors.fill: parent
      anchors.margins: 1
      radius: 9
      source: preview.wallpaperUrl
      sourceSize.width: 1400
      asynchronous: true
    }

    Item {
      visible: preview.aresta
      anchors.fill: parent

      Rectangle {
        anchors.fill: parent
        anchors.margins: 1
        radius: 9
        color: Qt.alpha(preview.ui.background, 0.32)
      }

      AuthorizationFrame {
        id: card
        anchors.centerIn: parent
        width: Math.min(stage.width - 48, 336)
        height: details.implicitHeight + 32
        windows: preview.windows
        background: preview.ui.window
        accent: preview.ui.accent
        foreground: preview.ui.text
        factor: 0.9

        Column {
          id: details
          x: 20
          y: 16
          width: parent.width - 40
          spacing: 7

          Image {
            anchors.horizontalCenter: parent.horizontalCenter
            width: 46
            height: 46
            source: "lock.svg"
            sourceSize.width: 138
            Rectangle {
              width: 19
              height: 19
              anchors.right: parent.right
              anchors.bottom: parent.bottom
              radius: 4.5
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
            text: preview.original ? qsTr("Authorize running command") : qsTr("Run a command as root?")
            font.pixelSize: 15
            font.weight: Font.DemiBold
          }

          Rectangle {
            width: parent.width
            height: command.implicitHeight + 16
            radius: 8
            color: preview.fieldColor
            border.width: 1
            border.color: Qt.alpha(preview.ui.text, 0.1)

            Column {
              id: command
              x: 11
              y: 8
              width: parent.width - 22
              spacing: 6

              Item {
                width: parent.width
                height: Math.max(commandText.implicitHeight, infoBadge.height)

                Row {
                  id: commandText
                  anchors.left: parent.left
                  anchors.verticalCenter: parent.verticalCenter
                  Text {
                    font.family: "monospace"
                    font.pixelSize: 13
                    font.weight: Font.Medium
                    text: "/usr/bin/echo"
                    color: card.linkColor
                  }
                  Text {
                    font.family: "monospace"
                    font.pixelSize: 13
                    font.weight: Font.Medium
                    text: " oi"
                    color: preview.ui.text
                  }
                }

                Rectangle {
                  id: infoBadge
                  anchors.right: parent.right
                  anchors.verticalCenter: parent.verticalCenter
                  width: 18
                  height: 18
                  radius: 9
                  color: preview.original ? Qt.alpha(card.linkColor, 0.16) : "transparent"

                  Text {
                    anchors.centerIn: parent
                    text: "ⓘ"
                    font.family: preview.ui.fontFamily
                    font.pixelSize: 14
                    color: card.linkColor
                  }
                }
              }

              Rectangle {
                visible: preview.summary
                width: parent.width
                height: 1
                color: Qt.alpha(preview.ui.text, 0.14)
              }

              SummarySection {
                visible: preview.summary
                heading: qsTr("What it does")
                body: qsTr("Prints \"oi\" in the terminal.")
              }

              SummarySection {
                visible: preview.summary
                heading: qsTr("System impact")
                body: qsTr("No files change. Root access is optional.")
              }

              Item {
                visible: preview.summary
                width: parent.width
                height: 16

                Caption {
                  width: parent.width
                  anchors.verticalCenter: parent.verticalCenter
                  font.pixelSize: 12
                  font.weight: Font.Medium
                  color: card.linkColor
                  text: qsTr("Hide")
                }
              }
            }
          }

          Item {
            visible: preview.ai && !preview.summary
            width: parent.width
            height: 16

            Caption {
              width: parent.width
              anchors.verticalCenter: parent.verticalCenter
              font.pixelSize: 12
              font.weight: Font.Medium
              color: card.linkColor
              text: qsTr("Explain command   Ctrl+E")
            }
          }

          Caption {
            topPadding: 3
            font.pixelSize: 12
            text: qsTr("Enter your password to allow this.")
          }

          Rectangle {
            width: parent.width
            height: 28
            radius: 6
            color: preview.fieldColor
            border.width: 1
            border.color: Qt.alpha(preview.ui.text, 0.12)

            Rectangle {
              id: avatar
              x: 8
              anchors.verticalCenter: parent.verticalCenter
              width: 16
              height: 16
              radius: 8
              color: preview.ui.accent

              Text {
                anchors.centerIn: parent
                text: preview.account.charAt(0).toUpperCase()
                font.family: preview.ui.fontFamily
                font.pixelSize: 10
                font.weight: Font.DemiBold
                color: card.accentText
              }
            }

            Text {
              anchors.left: avatar.right
              anchors.leftMargin: 8
              anchors.right: chevron.left
              anchors.rightMargin: 6
              anchors.verticalCenter: parent.verticalCenter
              textFormat: Text.PlainText
              text: preview.account
              elide: Text.ElideRight
              font.family: preview.ui.fontFamily
              font.pixelSize: 12
              color: preview.ui.text
            }

            Text {
              id: chevron
              anchors.right: parent.right
              anchors.rightMargin: 9
              anchors.verticalCenter: parent.verticalCenter
              text: "▾"
              font.family: preview.ui.fontFamily
              font.pixelSize: 11
              color: preview.ui.textSecondary
            }
          }

          Rectangle {
            width: parent.width
            height: 28
            radius: 6
            color: preview.fieldColor
            border.width: 1
            border.color: Qt.alpha(preview.ui.text, 0.16)

            Rectangle {
              anchors.fill: parent
              anchors.margins: -2.5
              color: "transparent"
              radius: 8.5
              border.width: 2.5
              border.color: Qt.alpha(preview.ui.accent, 0.55)
            }

            Rectangle {
              x: 9
              anchors.verticalCenter: parent.verticalCenter
              width: 1.5
              height: 14
              color: Qt.alpha(preview.ui.text, 0.72)
            }

            Text {
              x: 13
              anchors.verticalCenter: parent.verticalCenter
              textFormat: Text.PlainText
              text: qsTr("Password")
              font.family: preview.ui.fontFamily
              font.pixelSize: 12
              color: Qt.alpha(preview.ui.text, 0.55)
            }
          }

          Item {
            width: parent.width
            height: 36

            Row {
              y: 6
              width: parent.width
              spacing: 8

              Rectangle {
                width: (parent.width - parent.spacing) / 2
                height: 30
                radius: 6
                color: Qt.alpha(preview.ui.text, 0.105)

                Text {
                  anchors.centerIn: parent
                  textFormat: Text.PlainText
                  text: qsTr("Cancel")
                  font.family: preview.ui.fontFamily
                  font.pixelSize: 13
                  font.weight: Font.Medium
                  color: preview.ui.text
                }
              }

              Rectangle {
                width: (parent.width - parent.spacing) / 2
                height: 30
                radius: 6
                color: preview.ui.accent

                Text {
                  anchors.centerIn: parent
                  textFormat: Text.PlainText
                  text: qsTr("Run")
                  font.family: preview.ui.fontFamily
                  font.pixelSize: 13
                  font.weight: Font.Medium
                  color: card.accentText
                }
              }
            }
          }
        }
      }
    }

    Item {
      visible: !preview.aresta
      anchors.fill: parent

      Rectangle {
        anchors.fill: parent
        anchors.margins: 1
        radius: 9
        color: Qt.alpha(preview.ui.background, 0.5)
      }

      Column {
        anchors.centerIn: parent
        spacing: 11

        Rectangle {
          anchors.horizontalCenter: parent.horizontalCenter
          width: Math.min(stage.width - 48, Math.max(stockHeading.implicitWidth, stockProgram.implicitWidth) + 28)
          height: stockHeader.implicitHeight + 16
          radius: preview.stockRadius
          color: preview.ui.background

          Column {
            id: stockHeader
            anchors.centerIn: parent
            width: parent.width - 24
            spacing: 3

            Text {
              id: stockHeading
              width: parent.width
              horizontalAlignment: Text.AlignHCenter
              elide: Text.ElideRight
              textFormat: Text.PlainText
              text: qsTr("Authorize running command")
              font.family: preview.ui.fontFamily
              font.pixelSize: 13
              color: preview.ui.foreground
            }

            Text {
              id: stockProgram
              width: parent.width
              horizontalAlignment: Text.AlignHCenter
              elide: Text.ElideMiddle
              textFormat: Text.PlainText
              text: "/usr/bin/echo oi"
              font.family: preview.ui.fontFamily
              font.pixelSize: 12
              color: preview.ui.foreground
              opacity: 0.6
            }
          }
        }

        Rectangle {
          anchors.horizontalCenter: parent.horizontalCenter
          width: Math.min(stage.width - 48, 320)
          height: 62
          radius: preview.stockRadius
          color: preview.ui.background
          border.width: 2
          border.color: preview.ui.accent

          Row {
            anchors.fill: parent
            anchors.leftMargin: 16
            anchors.rightMargin: 16
            spacing: 14

            Shape {
              anchors.verticalCenter: parent.verticalCenter
              width: 18
              height: 22
              preferredRendererType: Shape.CurveRenderer

              ShapePath {
                strokeColor: preview.ui.accent
                strokeWidth: 2.2
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: "M5 9 V6 A4 4 0 0 1 13 6 V9" }
              }

              ShapePath {
                strokeColor: "transparent"
                fillColor: preview.ui.accent
                PathSvg { path: "M2.5 9 H15.5 A1.5 1.5 0 0 1 17 10.5 V19.5 A1.5 1.5 0 0 1 15.5 21 H2.5 A1.5 1.5 0 0 1 1 19.5 V10.5 A1.5 1.5 0 0 1 2.5 9 Z" }
              }
            }

            Item {
              width: parent.width - 32
              height: parent.height

              Rectangle {
                anchors.left: parent.left
                anchors.verticalCenter: parent.verticalCenter
                width: 2
                height: 22
                color: preview.ui.foreground
              }

              Text {
                anchors.left: parent.left
                anchors.leftMargin: 4
                anchors.right: parent.right
                anchors.verticalCenter: parent.verticalCenter
                elide: Text.ElideRight
                textFormat: Text.PlainText
                text: qsTr("Enter password...")
                font.family: preview.ui.fontFamily
                font.pixelSize: 18
                color: preview.ui.foreground
                opacity: 0.36
              }
            }
          }
        }

        Rectangle {
          anchors.horizontalCenter: parent.horizontalCenter
          width: stockCancel.implicitWidth + 24
          height: 28
          radius: preview.stockRadius
          color: preview.ui.background

          Text {
            id: stockCancel
            anchors.centerIn: parent
            textFormat: Text.PlainText
            text: qsTr("Cancel")
            font.family: preview.ui.fontFamily
            font.pixelSize: 12
            color: preview.ui.foreground
            opacity: 0.72
          }
        }
      }
    }
  }
}
