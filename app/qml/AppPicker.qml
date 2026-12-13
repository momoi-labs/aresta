pragma ComponentBehavior: Bound

import QtCore
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Dialogs
import QtQuick.Shapes
import Aresta as App

Row {
  id: picker

  required property Theme ui
  required property App.Backend backend
  property string value: ""
  signal picked(string value)

  property var installedApps: []
  property string query: ""
  property bool openingDialog: false

  readonly property string currentLabel: backend.revision >= 0 ? backend.appLabel(value) : ""

  readonly property var filteredItems: {
    const raw = query.trim()
    const needle = raw.toLowerCase()
    const out = []
    if (needle === "" || "omarchy default agent omarchy-agent".indexOf(needle) !== -1) {
      out.push({
        kind: "default",
        id: "",
        name: qsTr("Omarchy default"),
        subtext: "omarchy-agent",
        value: ""
      })
    }

    let currentMatchedInstalled = picker.value === ""
    let exactListed = false
    const matches = []
    for (let i = 0; i < installedApps.length; i++) {
      const app = installedApps[i]
      if (app.path === picker.value || (picker.value !== "" && picker.value.indexOf("/") === -1 && app.id === picker.value)) {
        currentMatchedInstalled = true
      }
      if (app.path === raw || app.id === raw || app.shortPath === raw) exactListed = true
      if (needle === ""
          || app.name.toLowerCase().indexOf(needle) !== -1
          || app.id.toLowerCase().indexOf(needle) !== -1
          || app.shortPath.toLowerCase().indexOf(needle) !== -1
          || app.path.toLowerCase().indexOf(needle) !== -1) {
        matches.push({
          kind: "desktop",
          id: app.id,
          name: app.name,
          subtext: app.shortPath,
          value: app.path
        })
      }
    }

    if (!currentMatchedInstalled && picker.value !== "") {
      const customLabel = backend.revision >= 0 ? backend.appLabel(picker.value) : picker.value
      const customDetail = backend.revision >= 0 ? backend.appDetail(picker.value) : picker.value
      if (picker.value === raw) exactListed = true
      if (needle === ""
          || customLabel.toLowerCase().indexOf(needle) !== -1
          || customDetail.toLowerCase().indexOf(needle) !== -1
          || picker.value.toLowerCase().indexOf(needle) !== -1) {
        out.push({
          kind: "current",
          id: "",
          name: customLabel,
          subtext: customDetail,
          value: picker.value
        })
      }
    }

    for (let j = 0; j < matches.length; j++) {
      out.push(matches[j])
    }

    const validPathShape = raw.startsWith("/") || raw.startsWith("~/") || raw.toLowerCase().endsWith(".desktop")
    if (raw !== "" && !exactListed && validPathShape && raw.indexOf("\"") === -1) {
      out.push({
        kind: "custom",
        id: "",
        name: qsTr("Use \"%1\"").arg(raw),
        subtext: qsTr("Executable path or desktop shortcut"),
        value: raw
      })
    }
    return out
  }

  spacing: 8

  function localPath(url) {
    return decodeURIComponent(url.toString().replace(/^file:\/\//, ""))
  }

  function isSelected(item) {
    if (item.value === picker.value) return true
    if (item.kind === "desktop" && picker.value !== "" && picker.value.indexOf("/") === -1 && item.id === picker.value) return true
    return false
  }

  function refreshApps() {
    try {
      installedApps = JSON.parse(backend.desktopApps())
    } catch (e) {
      installedApps = []
    }
  }

  function openPopup() {
    refreshApps()
    query = ""
    searchInput.text = ""
    let selected = 0
    for (let i = 0; i < filteredItems.length; i++) {
      if (isSelected(filteredItems[i])) {
        selected = i
        break
      }
    }
    list.currentIndex = selected
    popup.open()
  }

  function chooseItem(index) {
    if (index < 0 || index >= filteredItems.length) return
    const next = filteredItems[index].value
    popup.close()
    picker.picked(next)
  }

  Rectangle {
    id: selectorButton
    implicitWidth: Math.min(200, buttonRow.implicitWidth + 16)
    implicitHeight: 26
    radius: 7
    color: selectorArea.containsMouse || popup.opened ? picker.ui.hover : picker.ui.controlSoft
    border.width: activeFocus ? 2 : 1
    border.color: activeFocus ? Qt.alpha(picker.ui.accent, 0.6) : picker.ui.controlBorder
    activeFocusOnTab: true
    Accessible.role: Accessible.ComboBox
    Accessible.name: qsTr("Default app: %1").arg(picker.currentLabel)
    Keys.onSpacePressed: picker.openPopup()
    Keys.onReturnPressed: picker.openPopup()
    Keys.onDownPressed: picker.openPopup()

    Row {
      id: buttonRow
      x: 8
      width: parent.width - 16
      anchors.verticalCenter: parent.verticalCenter
      spacing: 6

      Text {
        width: Math.min(implicitWidth, 166)
        elide: Text.ElideRight
        text: picker.currentLabel
        textFormat: Text.PlainText
        color: picker.ui.text
        font.family: picker.ui.fontFamily
        font.pixelSize: 13
        anchors.verticalCenter: parent.verticalCenter
      }

      Shape {
        width: 10
        height: 14
        anchors.verticalCenter: parent.verticalCenter
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
          strokeColor: picker.ui.textSecondary
          strokeWidth: 1.6
          fillColor: "transparent"
          capStyle: ShapePath.RoundCap
          joinStyle: ShapePath.RoundJoin
          PathSvg { path: "M2 5 L5 2 L8 5 M2 9 L5 12 L8 9" }
        }
      }
    }

    MouseArea {
      id: selectorArea
      anchors.fill: parent
      hoverEnabled: true
      cursorShape: Qt.PointingHandCursor
      onClicked: picker.openPopup()
    }
  }

  Rectangle {
    id: chooseButton
    implicitWidth: chooseLabel.implicitWidth + 20
    implicitHeight: 26
    radius: 7
    color: chooseArea.pressed ? picker.ui.control : picker.ui.controlSoft
    border.width: activeFocus ? 2 : 1
    border.color: activeFocus ? picker.ui.accent : picker.ui.controlBorder
    activeFocusOnTab: true
    Accessible.role: Accessible.Button
    Accessible.name: qsTr("Choose app file or desktop shortcut")
    Keys.onSpacePressed: fileDialog.open()
    Keys.onReturnPressed: fileDialog.open()

    Text {
      id: chooseLabel
      anchors.centerIn: parent
      text: qsTr("Choose…")
      color: picker.ui.text
      font.family: picker.ui.fontFamily
      font.pixelSize: 13
    }

    MouseArea {
      id: chooseArea
      anchors.fill: parent
      cursorShape: Qt.PointingHandCursor
      onClicked: fileDialog.open()
    }
  }

  FileDialog {
    id: fileDialog
    title: qsTr("Choose Quake Console App")
    fileMode: FileDialog.OpenFile
    currentFolder: StandardPaths.standardLocations(StandardPaths.HomeLocation)[0]
    nameFilters: [qsTr("All files (*)"), qsTr("Desktop shortcuts (*.desktop)")]
    onAccepted: picker.picked(picker.localPath(selectedFile))
  }

  Popup {
    id: popup
    y: picker.height + 6
    x: picker.width - width
    width: 360
    height: Math.min(360, searchFrame.height + 8 + Math.min(240, Math.max(38, picker.filteredItems.length * 40 - 2)) + 8 + popupFooter.height + 16)
    margins: 8
    padding: 8
    modal: false
    focus: true
    closePolicy: Popup.CloseOnEscape | Popup.CloseOnPressOutside
    onOpened: {
      picker.openingDialog = false
      searchInput.forceActiveFocus()
      list.positionViewAtIndex(Math.max(0, list.currentIndex), ListView.Contain)
    }
    onClosed: {
      if (!picker.openingDialog) selectorButton.forceActiveFocus()
      picker.openingDialog = false
    }

    background: Rectangle {
      radius: 12
      color: picker.ui.sidebar
      border.width: 1
      border.color: picker.ui.keyBorder
    }

    contentItem: Item {
      Rectangle {
        id: searchFrame
        width: parent.width
        height: 28
        radius: 8
        color: picker.ui.controlSoft
        border.width: 1
        border.color: searchInput.activeFocus ? picker.ui.accent : picker.ui.controlBorder

        TextInput {
          id: searchInput
          anchors.fill: parent
          anchors.leftMargin: 9
          anchors.rightMargin: 9
          verticalAlignment: TextInput.AlignVCenter
          clip: true
          color: picker.ui.text
          selectionColor: picker.ui.accent
          selectedTextColor: picker.ui.accentText
          font.family: picker.ui.fontFamily
          font.pixelSize: 12
          Accessible.name: qsTr("Search desktop apps or enter a path")
          onTextChanged: {
            picker.query = text
            list.currentIndex = picker.filteredItems.length > 0 ? 0 : -1
          }
          Keys.onDownPressed: {
            if (list.count > 0) {
              list.currentIndex = Math.min(list.count - 1, list.currentIndex + 1)
              list.positionViewAtIndex(list.currentIndex, ListView.Contain)
            }
          }
          Keys.onUpPressed: {
            if (list.count > 0) {
              list.currentIndex = Math.max(0, list.currentIndex - 1)
              list.positionViewAtIndex(list.currentIndex, ListView.Contain)
            }
          }
          Keys.onReturnPressed: picker.chooseItem(list.currentIndex)
          Keys.onEnterPressed: picker.chooseItem(list.currentIndex)
          Keys.onEscapePressed: popup.close()

          Text {
            anchors.verticalCenter: parent.verticalCenter
            visible: searchInput.text === ""
            text: qsTr("Search desktop apps or enter a path…")
            color: picker.ui.textSecondary
            font: searchInput.font
          }
        }
      }

      ListView {
        id: list
        y: searchFrame.height + 8
        width: parent.width
        height: parent.height - searchFrame.height - 8 - popupFooter.height - 8
        clip: true
        spacing: 2
        boundsBehavior: Flickable.StopAtBounds
        highlightFollowsCurrentItem: false
        model: picker.filteredItems

        delegate: Rectangle {
          id: itemRow
          required property var modelData
          required property int index
          readonly property bool selected: picker.isSelected(modelData)
          readonly property bool highlighted: ListView.isCurrentItem || rowArea.containsMouse

          width: list.width
          height: 38
          radius: 7
          color: highlighted ? picker.ui.accent : "transparent"

          Text {
            x: 8
            anchors.verticalCenter: parent.verticalCenter
            text: itemRow.selected ? "✓" : ""
            color: itemRow.highlighted ? picker.ui.accentText : picker.ui.text
            font.pixelSize: 12
          }

          Column {
            x: 24
            width: parent.width - 32
            anchors.verticalCenter: parent.verticalCenter
            spacing: 1

            Text {
              width: parent.width
              elide: Text.ElideRight
              text: itemRow.modelData.name
              textFormat: Text.PlainText
              color: itemRow.highlighted ? picker.ui.accentText : picker.ui.text
              font.family: picker.ui.fontFamily
              font.pixelSize: 12
              font.weight: itemRow.selected ? Font.DemiBold : Font.Normal
            }

            Text {
              width: parent.width
              elide: Text.ElideMiddle
              text: itemRow.modelData.subtext
              textFormat: Text.PlainText
              color: itemRow.highlighted ? Qt.alpha(picker.ui.accentText, 0.8) : picker.ui.textSecondary
              font.family: picker.ui.fontFamily
              font.pixelSize: 10
            }
          }

          MouseArea {
            id: rowArea
            anchors.fill: parent
            hoverEnabled: true
            cursorShape: Qt.PointingHandCursor
            onEntered: list.currentIndex = itemRow.index
            onClicked: picker.chooseItem(itemRow.index)
          }
        }
      }

      Item {
        id: popupFooter
        anchors.bottom: parent.bottom
        width: parent.width
        height: 28

        Rectangle {
          width: parent.width
          height: 1
          color: picker.ui.separator
        }

        Text {
          x: 4
          anchors.verticalCenter: parent.verticalCenter
          anchors.verticalCenterOffset: 2
          text: qsTr("Choose File…")
          color: picker.ui.accent
          font.family: picker.ui.fontFamily
          font.pixelSize: 12
          font.underline: browseLinkArea.containsMouse

          MouseArea {
            id: browseLinkArea
            anchors.fill: parent
            anchors.margins: -4
            hoverEnabled: true
            cursorShape: Qt.PointingHandCursor
            onClicked: {
              picker.openingDialog = true
              popup.close()
              fileDialog.open()
            }
          }
        }

        Text {
          anchors.right: parent.right
          anchors.rightMargin: 4
          anchors.verticalCenter: parent.verticalCenter
          anchors.verticalCenterOffset: 2
          text: qsTr("↑↓ move · ↵ pick · Esc closes")
          color: picker.ui.textTertiary
          font.family: picker.ui.fontFamily
          font.pixelSize: 11
        }
      }
    }
  }
}
