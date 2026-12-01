pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Shapes
import Aresta as App

Column {
  id: root

  required property Theme ui
  required property App.Backend backend

  readonly property var items: {
    var revision = backend.checkRevision
    if (revision < 0) return []
    try {
      return JSON.parse(backend.checkItems())
    } catch (e) {
      return []
    }
  }

  readonly property var reverted: {
    var revision = backend.checkRevision
    if (revision < 0) return []
    try {
      return JSON.parse(backend.revertedToggles())
    } catch (e) {
      return []
    }
  }

  readonly property var divergences: items.filter(function(item) { return item.diverged })
  readonly property var matching: items.filter(function(item) { return !item.diverged })

  spacing: 20

  Item {
    width: root.width
    height: summaryRow.height

    Item {
      id: summaryRow
      readonly property real maxTextWidth: Math.max(0, root.width - 20 - summaryIcon.width - 8)
      width: summaryIcon.width + 8 + summaryText.width
      height: Math.max(summaryIcon.height, summaryText.implicitHeight)
      anchors.horizontalCenter: parent.horizontalCenter

      TextMetrics {
        id: summaryMetrics
        font: summaryText.font
        text: summaryText.text
      }

      Shape {
        id: summaryIcon
        x: 0
        y: Math.max(0, Math.round((summaryRow.height - height) / 2))
        width: 15
        height: 15
        preferredRendererType: Shape.CurveRenderer

        ShapePath {
          strokeColor: root.divergences.length > 0 ? root.ui.textSecondary : root.items.length > 0 ? root.ui.ok : root.ui.textSecondary
          strokeWidth: 1.4
          fillColor: "transparent"
          capStyle: ShapePath.RoundCap
          joinStyle: ShapePath.RoundJoin
          PathSvg {
            path: root.divergences.length > 0
              ? "M7.5 1.7 L13.7 12.6 Q14.1 13.3 13.3 13.3 H1.7 Q0.9 13.3 1.3 12.6 Z M7.5 5.5 V8.8"
              : "M7.5 1.5 A6 6 0 1 1 7.5 13.5 A6 6 0 1 1 7.5 1.5 M4.8 7.7 L6.7 9.6 L10.4 5.6"
          }
        }

        ShapePath {
          strokeColor: "transparent"
          fillColor: root.divergences.length > 0 ? root.ui.textSecondary : "transparent"
          PathSvg { path: "M7.5 10.3 A0.8 0.8 0 1 1 7.5 11.9 A0.8 0.8 0 1 1 7.5 10.3" }
        }
      }

      Text {
        id: summaryText
        x: summaryIcon.width + 8
        y: Math.max(0, Math.round((summaryRow.height - implicitHeight) / 2))
        width: Math.min(Math.ceil(summaryMetrics.advanceWidth), summaryRow.maxTextWidth)
        text: root.items.length === 0
          ? qsTr("Could not read Hyprland options.")
          : root.divergences.length === 0
            ? qsTr("All %1 checked settings match Aresta.").arg(root.items.length)
            : root.divergences.length === 1
              ? qsTr("1 setting differs from Aresta.")
              : qsTr("%1 settings differ from Aresta.").arg(root.divergences.length)
        color: root.ui.textSecondary
        font.family: root.ui.fontFamily
        font.pixelSize: 12
        wrapMode: Text.Wrap
      }
    }
  }

  Column {
    visible: root.reverted.length > 0
    width: root.width
    spacing: 8

    Text {
      leftPadding: 10
      text: qsTr("Reverted")
      color: root.ui.text
      font.family: root.ui.fontFamily
      font.pixelSize: 13
      font.weight: Font.Bold
    }

    Rectangle {
      width: parent.width
      height: revertedRows.implicitHeight
      radius: 12
      color: root.ui.box

      Column {
        id: revertedRows
        width: parent.width

        Repeater {
          model: root.reverted

          Item {
            id: revertedRow
            required property var modelData
            required property int index

            width: revertedRows.width
            implicitHeight: Math.max(48, revertedInfo.implicitHeight + 16)

            Rectangle {
              visible: revertedRow.index > 0
              x: 12
              width: parent.width - 24
              height: 1
              color: root.ui.separator
            }

            Column {
              id: revertedInfo
              x: 12
              width: parent.width - 24 - undoButton.width - 14
              anchors.verticalCenter: parent.verticalCenter
              spacing: 2

              Text {
                width: parent.width
                text: qsTr("%1 turned off").arg(revertedRow.modelData.label)
                color: root.ui.text
                font.family: root.ui.fontFamily
                font.pixelSize: 13
                elide: Text.ElideRight
              }

              Text {
                width: parent.width
                text: qsTr("Backup: %1").arg(revertedRow.modelData.backupPath)
                color: root.ui.textSecondary
                font.family: root.ui.fontFamily
                font.pixelSize: 11
                elide: Text.ElideMiddle
              }
            }

            Rectangle {
              id: undoButton
              anchors.right: parent.right
              anchors.rightMargin: 12
              anchors.verticalCenter: parent.verticalCenter
              width: undoLabel.implicitWidth + 24
              height: 26
              radius: 7
              color: undoArea.pressed ? root.ui.control : root.ui.controlSoft
              border.width: 1
              border.color: root.ui.controlBorder

              Text {
                id: undoLabel
                anchors.centerIn: parent
                text: qsTr("Undo")
                color: root.ui.text
                font.family: root.ui.fontFamily
                font.pixelSize: 13
              }

              MouseArea {
                id: undoArea
                anchors.fill: parent
                cursorShape: Qt.PointingHandCursor
                onClicked: root.backend.undoRevert(revertedRow.modelData.toggle)
              }
            }
          }
        }
      }
    }
  }

  Column {
    visible: root.divergences.length > 0
    width: root.width
    spacing: 8

    Text {
      leftPadding: 10
      text: qsTr("Divergences")
      color: root.ui.text
      font.family: root.ui.fontFamily
      font.pixelSize: 13
      font.weight: Font.Bold
    }

    Rectangle {
      width: parent.width
      height: divergenceRows.implicitHeight
      radius: 12
      color: root.ui.box

      Column {
        id: divergenceRows
        width: parent.width

        Repeater {
          model: root.divergences

          Item {
            id: divRow
            required property var modelData
            required property int index

            readonly property bool canRevert: modelData.sourceKind === "toggle"

            width: divergenceRows.width
            implicitHeight: Math.max(66, divInfo.implicitHeight + 18)

            Rectangle {
              visible: divRow.index > 0
              x: 12
              width: parent.width - 24
              height: 1
              color: root.ui.separator
            }

            Column {
              id: divInfo
              x: 12
              width: parent.width - 24 - (divRow.canRevert ? revertButton.width + 14 : 0)
              anchors.verticalCenter: parent.verticalCenter
              spacing: 3

              Row {
                width: parent.width
                spacing: 8

                Text {
                  text: divRow.modelData.label
                  color: root.ui.text
                  font.family: root.ui.fontFamily
                  font.pixelSize: 13
                  font.weight: Font.Medium
                }

                Text {
                  anchors.baseline: parent.children[0].baseline
                  text: divRow.modelData.option
                  color: root.ui.textTertiary
                  font.family: "monospace"
                  font.pixelSize: 11
                }
              }

              Text {
                width: parent.width
                text: qsTr("Aresta: %1   ·   Effective: %2")
                  .arg(divRow.modelData.expected)
                  .arg(divRow.modelData.actual)
                color: root.ui.textSecondary
                font.family: root.ui.fontFamily
                font.pixelSize: 12
                font.features: { "tnum": 1 }
                wrapMode: Text.Wrap
              }

              Text {
                width: parent.width
                text: divRow.modelData.location !== ""
                  ? divRow.modelData.sourceLabel + " · " + divRow.modelData.location
                  : divRow.modelData.sourceLabel
                color: root.ui.textSecondary
                font.family: root.ui.fontFamily
                font.pixelSize: 11
                elide: Text.ElideMiddle
              }
            }

            Rectangle {
              id: revertButton
              visible: divRow.canRevert
              anchors.right: parent.right
              anchors.rightMargin: 12
              anchors.verticalCenter: parent.verticalCenter
              width: revertLabel.implicitWidth + 20
              height: 26
              radius: 7
              color: revertArea.pressed ? root.ui.control : root.ui.controlSoft
              border.width: 1
              border.color: root.ui.controlBorder

              Text {
                id: revertLabel
                anchors.centerIn: parent
                text: qsTr("Revert to default")
                color: root.ui.text
                font.family: root.ui.fontFamily
                font.pixelSize: 12
              }

              MouseArea {
                id: revertArea
                anchors.fill: parent
                cursorShape: Qt.PointingHandCursor
                onClicked: root.backend.revertToggle(divRow.modelData.toggle)
              }
            }
          }
        }
      }
    }
  }

  Column {
    visible: root.matching.length > 0
    width: root.width
    spacing: 8

    Text {
      leftPadding: 10
      text: root.divergences.length > 0 ? qsTr("Matching Settings") : qsTr("Checked Settings")
      color: root.ui.text
      font.family: root.ui.fontFamily
      font.pixelSize: 13
      font.weight: Font.Bold
    }

    Rectangle {
      width: parent.width
      height: okRows.implicitHeight
      radius: 12
      color: root.ui.box

      Column {
        id: okRows
        width: parent.width

        Repeater {
          model: root.matching

          Item {
            id: okRow
            required property var modelData
            required property int index

            width: okRows.width
            implicitHeight: Math.max(42, okLabels.implicitHeight + 14)

            Rectangle {
              visible: okRow.index > 0
              x: 12
              width: parent.width - 24
              height: 1
              color: root.ui.separator
            }

            Column {
              id: okLabels
              x: 12
              width: parent.width - 24 - okStatus.width - 14
              anchors.verticalCenter: parent.verticalCenter
              spacing: 1

              Text {
                width: parent.width
                text: okRow.modelData.label
                color: root.ui.text
                font.family: root.ui.fontFamily
                font.pixelSize: 13
                elide: Text.ElideRight
              }

              Text {
                width: parent.width
                text: okRow.modelData.option
                color: root.ui.textTertiary
                font.family: "monospace"
                font.pixelSize: 11
                elide: Text.ElideRight
              }
            }

            Row {
              id: okStatus
              anchors.right: parent.right
              anchors.rightMargin: 12
              anchors.verticalCenter: parent.verticalCenter
              spacing: 10

              Text {
                anchors.verticalCenter: parent.verticalCenter
                text: okRow.modelData.actual
                color: root.ui.textSecondary
                font.family: root.ui.fontFamily
                font.pixelSize: 12
                font.features: { "tnum": 1 }
              }

              Text {
                anchors.verticalCenter: parent.verticalCenter
                text: qsTr("OK")
                color: root.ui.ok
                font.family: root.ui.fontFamily
                font.pixelSize: 12
                font.weight: Font.DemiBold
              }
            }
          }
        }
      }
    }
  }
}
