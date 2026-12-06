pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Shapes
import Aresta as App

Column {
  id: root

  required property Theme ui
  required property App.Backend backend
  signal copyReportRequested(string report)
  signal copyCommandRequested(string command)
  signal exportRequested()
  signal importRequested()

  property var transfer: ({})

  property bool passedOpen: false

  readonly property var issues: {
    var revision = backend.checkRevision
    if (revision < 0) return []
    try {
      return JSON.parse(backend.doctorIssues())
    } catch (e) {
      return []
    }
  }

  readonly property bool hasError: {
    for (var i = 0; i < issues.length; i++) {
      if (issues[i].kind === "err") return true
    }
    return false
  }

  readonly property var passed: {
    var revision = backend.checkRevision
    if (revision < 0) return []
    try {
      return JSON.parse(backend.passedChecks())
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

  readonly property int totalChecks: {
    var count = passed.length
    for (var i = 0; i < issues.length; i++) {
      count += issues[i].affects && issues[i].affects.length > 0 ? issues[i].affects.length : 1
    }
    return count
  }

  spacing: 18

  component StatusCircle: Rectangle {
    id: circle
    property string kind: "ok"
    property real diameter: 18

    width: diameter
    height: diameter
    radius: diameter / 2
    color: kind === "err" ? root.ui.errorBadge : kind === "warn" ? root.ui.warningBadge : root.ui.ok

    Shape {
      anchors.centerIn: parent
      width: circle.diameter * 0.56
      height: circle.diameter * 0.56
      preferredRendererType: Shape.CurveRenderer

      ShapePath {
        strokeColor: "#ffffff"
        strokeWidth: 1.5
        fillColor: "transparent"
        capStyle: ShapePath.RoundCap
        joinStyle: ShapePath.RoundJoin
        PathSvg {
          path: circle.kind === "err"
            ? "M2.4 2.4 L7.6 7.6 M7.6 2.4 L2.4 7.6"
            : circle.kind === "warn"
              ? "M5 1.4 V5.8"
              : "M1.6 5.4 L4.1 7.9 L8.6 2.6"
        }
      }

      ShapePath {
        strokeColor: "transparent"
        fillColor: circle.kind === "warn" ? "#ffffff" : "transparent"
        PathSvg { path: "M5 7.8 A0.85 0.85 0 1 1 5 9.5 A0.85 0.85 0 1 1 5 7.8" }
      }

      transform: Scale {
        xScale: (circle.diameter * 0.56) / 10
        yScale: (circle.diameter * 0.56) / 10
      }
    }
  }

  Rectangle {
    width: root.width
    height: heroInner.height + 36
    radius: 12
    color: root.ui.box

    Item {
      id: heroInner
      x: 18
      y: 18
      width: parent.width - 36
      height: Math.max(46, heroText.implicitHeight, heroButtons.visible ? heroButtons.height : 0)

      Item {
        id: spinnerBox
        visible: root.backend.checking
        x: 3
        anchors.verticalCenter: parent.verticalCenter
        width: 40
        height: 40

        Shape {
          anchors.fill: parent
          preferredRendererType: Shape.CurveRenderer

          ShapePath {
            strokeColor: root.ui.separator
            strokeWidth: 3
            fillColor: "transparent"
            PathAngleArc {
              centerX: 20
              centerY: 20
              radiusX: 17
              radiusY: 17
              startAngle: 0
              sweepAngle: 360
            }
          }

          ShapePath {
            strokeColor: root.ui.accent
            strokeWidth: 3
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            PathAngleArc {
              centerX: 20
              centerY: 20
              radiusX: 17
              radiusY: 17
              startAngle: -90
              sweepAngle: 100
            }
          }

          RotationAnimation on rotation {
            from: 0
            to: 360
            duration: 800
            loops: Animation.Infinite
            running: root.backend.checking
          }
        }
      }

      StatusCircle {
        visible: !root.backend.checking
        x: 0
        anchors.verticalCenter: parent.verticalCenter
        diameter: 46
        kind: root.hasError ? "err" : root.issues.length > 0 ? "warn" : "ok"
      }

      Column {
        id: heroText
        x: 62
        width: parent.width - 62 - (heroButtons.visible ? heroButtons.width + 14 : 0)
        anchors.verticalCenter: parent.verticalCenter
        spacing: 2

        Text {
          width: parent.width
          text: root.backend.checking
            ? qsTr("Checking your system…")
            : root.totalChecks === 0
              ? qsTr("Could not read Hyprland options")
              : root.issues.length === 0
                ? qsTr("Your system is ready")
                : root.issues.length === 1
                  ? qsTr("1 issue found")
                  : qsTr("%1 issues found").arg(root.issues.length)
          color: root.ui.text
          font.family: root.ui.fontFamily
          font.pixelSize: 16
          font.weight: Font.DemiBold
          elide: Text.ElideRight
        }

        Text {
          width: parent.width
          text: root.backend.checking
            ? qsTr("Reading Hyprland, plugins, services and files")
            : root.totalChecks === 0
              ? qsTr("Make sure Hyprland is running and try again")
              : root.issues.length === 0
                ? (root.backend.checkedAt !== ""
                  ? qsTr("All %1 checks passed · Last checked today at %2").arg(root.passed.length).arg(root.backend.checkedAt)
                  : qsTr("All %1 checks passed").arg(root.passed.length))
                : (root.backend.checkedAt !== ""
                  ? qsTr("%1 checks passed · Last checked today at %2").arg(root.passed.length).arg(root.backend.checkedAt)
                  : qsTr("%1 checks passed").arg(root.passed.length))
          color: root.ui.textSecondary
          font.family: root.ui.fontFamily
          font.pixelSize: 12
          font.features: { "tnum": 1 }
          elide: Text.ElideRight
        }
      }

      Row {
        id: heroButtons
        visible: !root.backend.checking
        anchors.right: parent.right
        anchors.verticalCenter: parent.verticalCenter
        spacing: 8

        Rectangle {
          width: copyLabel.implicitWidth + 22
          height: 28
          radius: 7
          color: copyArea.pressed ? root.ui.control : root.ui.controlSoft
          border.width: 1
          border.color: root.ui.controlBorder

          Text {
            id: copyLabel
            anchors.centerIn: parent
            text: qsTr("Copy Report")
            color: root.ui.text
            font.family: root.ui.fontFamily
            font.pixelSize: 12
          }

          MouseArea {
            id: copyArea
            anchors.fill: parent
            cursorShape: Qt.PointingHandCursor
            onClicked: root.copyReportRequested(root.backend.doctorReport())
          }
        }

        Rectangle {
          width: againLabel.implicitWidth + 22
          height: 28
          radius: 7
          color: againArea.pressed ? root.ui.control : root.ui.controlSoft
          border.width: 1
          border.color: root.ui.controlBorder

          Text {
            id: againLabel
            anchors.centerIn: parent
            text: qsTr("Check Again")
            color: root.ui.text
            font.family: root.ui.fontFamily
            font.pixelSize: 12
          }

          MouseArea {
            id: againArea
            anchors.fill: parent
            cursorShape: Qt.PointingHandCursor
            onClicked: root.backend.checkAgain()
          }
        }
      }
    }
  }

  Column {
    visible: !root.backend.checking && root.reverted.length > 0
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
                font.pixelSize: 12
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
    visible: !root.backend.checking && root.issues.length > 0
    width: root.width
    spacing: 8

    Text {
      leftPadding: 10
      text: qsTr("Issues")
      color: root.ui.text
      font.family: root.ui.fontFamily
      font.pixelSize: 13
      font.weight: Font.Bold
    }

    Rectangle {
      width: parent.width
      height: issueList.implicitHeight
      radius: 12
      color: root.ui.box

      Column {
        id: issueList
        width: parent.width

        Repeater {
          model: root.issues

          Item {
            id: issueBlock
            required property var modelData
            required property int index

            readonly property bool hasAction: modelData.action !== ""
            readonly property bool hasCommand: !hasAction && modelData.command !== ""
            readonly property bool hasAffects: !!(modelData.affects && modelData.affects.length > 0)

            width: issueList.width
            implicitHeight: issueCol.implicitHeight + 24

            Rectangle {
              visible: issueBlock.index > 0
              x: 12
              width: parent.width - 24
              height: 1
              color: root.ui.separator
            }

            Column {
              id: issueCol
              x: 12
              y: 12
              width: parent.width - 24
              spacing: 8

              Item {
                width: parent.width
                height: Math.max(26, issueHeadText.implicitHeight, issueBlock.hasAction ? actionButton.height : 0)

                StatusCircle {
                  x: 0
                  y: 1
                  diameter: 18
                  kind: issueBlock.modelData.kind === "err" ? "err" : "warn"
                }

                Column {
                  id: issueHeadText
                  x: 28
                  width: parent.width - 28 - (issueBlock.hasAction ? actionButton.width + 12 : 0)
                  spacing: 2

                  Text {
                    width: parent.width
                    text: issueBlock.modelData.title
                    color: root.ui.text
                    font.family: root.ui.fontFamily
                    font.pixelSize: 13
                    font.weight: Font.Medium
                    wrapMode: Text.Wrap
                  }

                  Text {
                    width: parent.width
                    text: issueBlock.modelData.subtitle
                    color: root.ui.textSecondary
                    font.family: root.ui.fontFamily
                    font.pixelSize: 12
                    wrapMode: Text.Wrap
                  }
                }

                Rectangle {
                  id: actionButton
                  visible: issueBlock.hasAction
                  anchors.right: parent.right
                  anchors.verticalCenter: parent.verticalCenter
                  width: actionLabel.implicitWidth + 18
                  height: 26
                  radius: 7
                  color: actionArea.pressed ? root.ui.control : root.ui.controlSoft
                  border.width: 1
                  border.color: root.ui.controlBorder

                  Text {
                    id: actionLabel
                    anchors.centerIn: parent
                    text: issueBlock.modelData.action
                    color: root.ui.text
                    font.family: root.ui.fontFamily
                    font.pixelSize: 12
                  }

                  MouseArea {
                    id: actionArea
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: root.backend.revertToggle(issueBlock.modelData.toggle)
                  }
                }
              }

              Column {
                visible: issueBlock.hasAffects
                x: 28
                width: parent.width - 28
                spacing: 4

                Repeater {
                  model: issueBlock.modelData.affects || []

                  Item {
                    id: affectRow
                    required property var modelData
                    width: parent.width
                    height: Math.max(affectLabel.implicitHeight, affectKey.implicitHeight, affectVals.implicitHeight)

                    Text {
                      id: affectLabel
                      x: 0
                      width: Math.min(176, parent.width * 0.34)
                      anchors.verticalCenter: parent.verticalCenter
                      text: affectRow.modelData.label
                      color: root.ui.text
                      font.family: root.ui.fontFamily
                      font.pixelSize: 12
                      elide: Text.ElideRight
                    }

                    Text {
                      id: affectKey
                      x: affectLabel.width + 12
                      width: Math.max(0, affectVals.x - x - 12)
                      anchors.baseline: affectLabel.baseline
                      text: affectRow.modelData.option
                      color: root.ui.textTertiary
                      font.family: "monospace"
                      font.pixelSize: 11
                      elide: Text.ElideRight
                    }

                    Text {
                      id: affectVals
                      anchors.right: parent.right
                      anchors.baseline: affectLabel.baseline
                      text: qsTr("Aresta %1 · now %2")
                        .arg(affectRow.modelData.expected)
                        .arg(affectRow.modelData.actual)
                      color: root.ui.textSecondary
                      font.family: root.ui.fontFamily
                      font.pixelSize: 12
                      font.features: { "tnum": 1 }
                    }
                  }
                }
              }

              Rectangle {
                visible: issueBlock.hasCommand
                x: 28
                width: parent.width - 28
                height: Math.max(34, cmdText.implicitHeight + 12)
                radius: 6
                color: root.ui.controlSoft
                border.width: 1
                border.color: root.ui.separator

                Flickable {
                  anchors.left: parent.left
                  anchors.leftMargin: 10
                  anchors.right: copyCmdButton.left
                  anchors.rightMargin: 8
                  anchors.verticalCenter: parent.verticalCenter
                  height: cmdText.implicitHeight
                  contentWidth: cmdText.implicitWidth
                  contentHeight: cmdText.implicitHeight
                  clip: true
                  flickableDirection: Flickable.HorizontalFlick
                  boundsBehavior: Flickable.StopAtBounds

                  Text {
                    id: cmdText
                    text: issueBlock.modelData.command
                    color: root.ui.text
                    font.family: "monospace"
                    font.pixelSize: 12
                  }
                }

                Rectangle {
                  id: copyCmdButton
                  anchors.right: parent.right
                  anchors.rightMargin: 5
                  anchors.verticalCenter: parent.verticalCenter
                  width: copyCmdLabel.implicitWidth + 18
                  height: 24
                  radius: 6
                  color: copyCmdArea.pressed ? root.ui.key : root.ui.control
                  border.width: 1
                  border.color: root.ui.controlBorder

                  Text {
                    id: copyCmdLabel
                    anchors.centerIn: parent
                    text: qsTr("Copy")
                    color: root.ui.text
                    font.family: root.ui.fontFamily
                    font.pixelSize: 12
                  }

                  MouseArea {
                    id: copyCmdArea
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: root.copyCommandRequested(issueBlock.modelData.command)
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  Rectangle {
    visible: !root.backend.checking && root.passed.length > 0
    width: root.width
    height: passedCol.implicitHeight
    radius: 12
    color: root.ui.box

    Column {
      id: passedCol
      width: parent.width

      Item {
        id: discloseRow
        width: parent.width
        height: 40

        Row {
          x: 12
          anchors.verticalCenter: parent.verticalCenter
          spacing: 8

          Text {
            anchors.verticalCenter: parent.verticalCenter
            text: "›"
            color: discloseArea.containsMouse ? root.ui.text : root.ui.textSecondary
            font.family: root.ui.fontFamily
            font.pixelSize: 14
            rotation: root.passedOpen ? 90 : 0

            Behavior on rotation { NumberAnimation { duration: 150; easing.type: Easing.OutCubic } }
          }

          StatusCircle {
            anchors.verticalCenter: parent.verticalCenter
            diameter: 18
            kind: "ok"
          }

          Text {
            anchors.verticalCenter: parent.verticalCenter
            text: root.passed.length === 1
              ? qsTr("1 check passed")
              : qsTr("%1 checks passed").arg(root.passed.length)
            color: discloseArea.containsMouse ? root.ui.text : root.ui.textSecondary
            font.family: root.ui.fontFamily
            font.pixelSize: 13
          }
        }

        MouseArea {
          id: discloseArea
          anchors.fill: parent
          hoverEnabled: true
          cursorShape: Qt.PointingHandCursor
          onClicked: root.passedOpen = !root.passedOpen
        }
      }

      Rectangle {
        visible: root.passedOpen
        width: parent.width
        height: 1
        color: root.ui.separator
      }

      Column {
        visible: root.passedOpen
        width: parent.width

        Repeater {
          model: root.passedOpen ? root.passed : []

          Item {
            id: okRow
            required property var modelData
            required property int index

            width: passedCol.width
            implicitHeight: Math.max(44, okLabels.implicitHeight + 14)

            Rectangle {
              visible: okRow.index > 0
              x: 12
              width: parent.width - 24
              height: 1
              color: root.ui.separator
            }

            StatusCircle {
              x: 12
              anchors.verticalCenter: parent.verticalCenter
              diameter: 18
              kind: "ok"
            }

            Column {
              id: okLabels
              x: 42
              width: parent.width - 42 - 12 - okVal.implicitWidth - 14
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

            Text {
              id: okVal
              anchors.right: parent.right
              anchors.rightMargin: 12
              anchors.verticalCenter: parent.verticalCenter
              text: okRow.modelData.actual
              color: root.ui.textSecondary
              font.family: root.ui.fontFamily
              font.pixelSize: 12
              font.features: { "tnum": 1 }
            }
          }
        }
      }
    }
  }

  Column {
    objectName: "transferSection"
    width: root.width
    spacing: 8

    Text {
      leftPadding: 10
      text: qsTr("Backup & Restore")
      color: root.ui.text
      font.family: root.ui.fontFamily
      font.pixelSize: 13
      font.weight: Font.Bold
    }

    Rectangle {
      objectName: "transferCard"
      width: parent.width
      height: transferCol.implicitHeight + 24
      radius: 12
      color: root.ui.box

      Column {
        id: transferCol
        x: 12
        y: 12
        width: parent.width - 24
        spacing: 12

        Item {
          readonly property bool stacked: width < 460
          width: parent.width
          height: stacked
            ? transferText.height + 10 + transferButtons.height
            : Math.max(transferText.height, transferButtons.height)

          Column {
            id: transferText
            objectName: "transferText"
            width: parent.stacked ? parent.width : parent.width - transferButtons.width - 14
            y: parent.stacked ? 0 : Math.round((parent.height - height) / 2)
            spacing: 2

            Text {
              width: parent.width
              text: qsTr("Settings file")
              color: root.ui.text
              font.family: root.ui.fontFamily
              font.pixelSize: 13
              font.weight: Font.Medium
              wrapMode: Text.Wrap
            }

            Text {
              width: parent.width
              text: qsTr("Export your Aresta settings and plugin choices to a file, or import them from one. Import keeps a copy of your current settings first.")
              color: root.ui.textSecondary
              font.family: root.ui.fontFamily
              font.pixelSize: 12
              wrapMode: Text.Wrap
            }
          }

          Row {
            id: transferButtons
            objectName: "transferButtons"
            x: parent.stacked ? 0 : parent.width - width
            y: parent.stacked ? transferText.height + 10 : Math.round((parent.height - height) / 2)
            spacing: 8

            Repeater {
              model: [
                { label: qsTr("Export…"), name: "exportButton" },
                { label: qsTr("Import…"), name: "importButton" }
              ]

              Rectangle {
                id: transferButton
                required property var modelData
                objectName: modelData.name
                width: transferLabel.implicitWidth + 22
                height: 28
                radius: 7
                color: transferArea.pressed ? root.ui.control : root.ui.controlSoft
                border.width: 1
                border.color: root.ui.controlBorder

                Text {
                  id: transferLabel
                  anchors.centerIn: parent
                  text: transferButton.modelData.label
                  color: root.ui.text
                  font.family: root.ui.fontFamily
                  font.pixelSize: 12
                }

                MouseArea {
                  id: transferArea
                  anchors.fill: parent
                  cursorShape: Qt.PointingHandCursor
                  onClicked: transferButton.modelData.name === "exportButton" ? root.exportRequested() : root.importRequested()
                }
              }
            }
          }
        }

        Item {
          objectName: "transferFeedback"
          visible: !!root.transfer.message
          width: parent.width
          height: visible ? feedbackText.implicitHeight : 0

          StatusCircle {
            x: 0
            y: 1
            diameter: 18
            kind: root.transfer.ok ? "ok" : "err"
          }

          Column {
            id: feedbackText
            x: 28
            width: parent.width - 28
            spacing: 4

            Text {
              width: parent.width
              text: root.transfer.message || ""
              color: root.ui.text
              font.family: root.ui.fontFamily
              font.pixelSize: 13
              font.weight: Font.Medium
              wrapMode: Text.Wrap
            }

            Text {
              visible: text !== ""
              width: parent.width
              text: root.transfer.details || ""
              color: root.transfer.ok ? root.ui.textSecondary : root.ui.text
              font.family: root.transfer.ok ? root.ui.fontFamily : "monospace"
              font.pixelSize: root.transfer.ok ? 12 : 11
              wrapMode: Text.WrapAnywhere
            }
          }
        }
      }
    }
  }
}
