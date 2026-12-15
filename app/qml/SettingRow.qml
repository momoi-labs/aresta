pragma ComponentBehavior: Bound

import QtQuick
import Aresta as App

Item {
  id: row

  required property Theme ui
  required property App.Backend backend
  required property var setting
  property bool first: false
  property bool blocked: false

  readonly property int revision: backend.revision
  readonly property int checkRevision: backend.checkRevision
  readonly property bool recording: setting.type === "shortcut" && backend.recording === setting.key
  readonly property bool missing: setting.type === "plugin" && !backend.pluginInstalled(setting.plugin)
  readonly property bool auto: revision >= 0 && setting.type === "appearance" && backend.flag("appearance_auto")
  readonly property string hint: {
    if (setting.type === "authorization") {
      if (backend.authorizationBusy) return qsTr("Switching authorization dialog...")
      switch (backend.authorizationState) {
      case "retry": return qsTr("The last switch was interrupted. Retry when the session is unlocked.")
      case "external": return qsTr("Another installation manages this agent.")
      case "missing": return qsTr("Update your Aresta installation to enable authorization.")
      case "conflict": return qsTr("An earlier installation needs attention. Check the saved Polkit backup.")
      case "unknown": return qsTr("Could not identify a single Polkit agent. Check the Omarchy shell.")
      }
    }
    if (missing) return qsTr("Not installed. Run install.sh to add it to ~/.config/omarchy/plugins.")
    if (recording) return qsTr("Esc cancels. Backspace removes the shortcut.")
    if (setting.type === "theme") {
      let count = revision >= 0 ? Array.from(backend.themeNames(setting.dark)).length : 0
      return setting.dark ? qsTr("%n dark theme(s) installed", "", count) : qsTr("%n light theme(s) installed", "", count)
    }
    if (setting.type === "app") {
      return revision >= 0 ? backend.appDetail(backend.text(setting.key)) : (setting.hint || "")
    }
    if (auto) {
      if (backend.autoError !== "") return qsTr("No location. Auto changes nothing until weather.json or the network gives one.")
      if (backend.autoNext <= 0) return backend.text("appearance_auto_schedule") === "custom" ? qsTr("Finding the next switch...") : qsTr("Finding sunrise and sunset...")
      let next = new Date(backend.autoNext)
      let day = next.toDateString() === new Date().toDateString() ? qsTr("today") : Qt.formatDate(next, "ddd")
      let text = backend.autoSolar
        ? (backend.autoNextDark ? qsTr("Switches to Dark %1 at %2, at sunset") : qsTr("Switches to Light %1 at %2, at sunrise"))
        : (backend.autoNextDark ? qsTr("Switches to Dark %1 at %2") : qsTr("Switches to Light %1 at %2"))
      return text.arg(day).arg(Qt.formatTime(next, "HH:mm"))
    }
    return setting.hint || ""
  }

  readonly property bool toggleBlocked: !!setting.key && checkRevision >= 0 && backend.rowDisabled(setting.key)
  readonly property bool available: !blocked && !toggleBlocked && !setting.locked && (!setting.requires || (revision >= 0
    && (setting.requires.plugin ? backend.pluginEnabled(setting.requires.plugin) : backend.flag(setting.requires))))
    && (!setting.unless || (revision >= 0 && backend.text(setting.unless[0]) !== setting.unless[1]))

  enabled: available
  onAvailableChanged: if (!available && recording) backend.stopRecording()
  opacity: available ? 1 : 0.4
  implicitHeight: Math.max(42, labels.implicitHeight + 14, control.implicitHeight + 14)

  Rectangle {
    visible: !row.first
    x: 12
    width: parent.width - 24
    height: 1
    color: row.ui.separator
  }

  Column {
    id: labels
    x: 12
    width: parent.width - 24 - control.width - 14
    anchors.verticalCenter: parent.verticalCenter

    Text {
      width: parent.width
      text: row.setting.label
      color: row.ui.text
      font.family: row.ui.fontFamily
      font.pixelSize: 13
      wrapMode: Text.Wrap
    }

    Text {
      visible: row.hint !== ""
      width: parent.width
      topPadding: 1
      text: row.hint
      color: row.setting.type === "app" && row.revision >= 0 && row.backend.appMissing(row.backend.text(row.setting.key))
        ? row.ui.record : row.ui.textSecondary
      font.family: row.ui.fontFamily
      font.pixelSize: 11
      wrapMode: Text.Wrap
    }
  }

  Loader {
    id: control
    anchors.right: parent.right
    anchors.rightMargin: 12
    anchors.verticalCenter: parent.verticalCenter
    sourceComponent: {
      switch (row.setting.type) {
      case "toggle": return toggleControl
      case "plugin": return pluginControl
      case "authorization": return row.backend.authorizationState === "retry" ? actionControl : authorizationControl
      case "slider": return sliderControl
      case "stepper": return stepperControl
      case "select": return selectControl
      case "text": return textControl
      case "time": return timeControl
      case "shortcut": return shortcutControl
      case "omarchy": return omarchyControl
      case "segment": return segmentControl
      case "appearance": return appearanceControl
      case "theme": return themeControl
      case "app": return appControl
      case "clear": return actionControl
      }
      return null
    }
  }

  Component {
    id: toggleControl
    MacToggle {
      ui: row.ui
      checked: row.revision >= 0 && row.checkRevision >= 0 && row.backend.effectiveFlag(row.setting.key)
      onToggled: value => row.backend.setFlag(row.setting.key, value)
    }
  }

  Component {
    id: authorizationControl
    MacToggle {
      ui: row.ui
      enabled: !row.backend.authorizationBusy && ["on", "off"].includes(row.backend.authorizationState)
      opacity: enabled ? 1 : 0.4
      checked: ["on", "external"].includes(row.backend.authorizationState)
      Accessible.name: row.setting.label
      onToggled: value => row.backend.switchAuthorization(value)
    }
  }

  Component {
    id: pluginControl
    MacToggle {
      ui: row.ui
      enabled: !row.missing
      opacity: enabled ? 1 : 0.4
      checked: row.revision >= 0 && row.backend.pluginEnabled(row.setting.plugin)
      onToggled: value => row.backend.setPluginEnabled(row.setting.plugin, value, row.setting.fallback || "")
    }
  }

  Component {
    id: sliderControl
    MacSlider {
      ui: row.ui
      from: row.setting.min
      to: row.setting.max
      stepSize: row.setting.step || 1
      unit: row.setting.unit || ""
      value: row.setting.display ? row.setting.display() : row.revision >= 0 && row.checkRevision >= 0 ? row.backend.effectiveNumber(row.setting.key) : 0
      onMoved: value => row.backend.setNumber(row.setting.key, value)
    }
  }

  Component {
    id: stepperControl
    MacStepper {
      ui: row.ui
      from: row.setting.min
      to: row.setting.max
      stepSize: row.setting.step || 1
      unit: row.setting.unit || ""
      value: row.revision >= 0 && row.checkRevision >= 0 ? row.backend.effectiveNumber(row.setting.key) : 0
      onMoved: value => row.backend.setNumber(row.setting.key, value)
    }
  }

  Component {
    id: selectControl
    MacSelect {
      ui: row.ui
      readonly property string stored: row.revision >= 0 && row.checkRevision >= 0 ? row.backend.effectiveText(row.setting.key) : ""
      options: row.setting.options
      value: row.setting.otherwise && !options.some(option => option.value === stored) ? row.setting.otherwise : stored
      onPicked: value => row.backend.setText(row.setting.key, value)
    }
  }

  Component {
    id: textControl
    Rectangle {
      implicitWidth: 190
      implicitHeight: 26
      radius: 7
      color: row.ui.controlSoft
      border.width: 1
      border.color: input.activeFocus ? row.ui.accent : row.ui.controlBorder

      TextInput {
        id: input
        anchors.fill: parent
        anchors.leftMargin: 9
        anchors.rightMargin: 9
        verticalAlignment: TextInput.AlignVCenter
        clip: true
        text: row.revision >= 0 ? row.backend.text(row.setting.key) : ""
        color: row.ui.text
        selectionColor: row.ui.accent
        selectedTextColor: row.ui.accentText
        font.family: "monospace"
        font.pixelSize: 12
        onEditingFinished: row.backend.setText(row.setting.key, text)
      }
    }
  }

  Component {
    id: timeControl
    Rectangle {
      implicitWidth: 64
      implicitHeight: 26
      radius: 7
      color: row.ui.controlSoft
      border.width: 1
      border.color: !time.valid ? row.ui.record : time.activeFocus ? row.ui.accent : row.ui.controlBorder

      TextInput {
        id: time
        readonly property string stored: row.revision >= 0 ? row.backend.text(row.setting.key) : ""
        readonly property bool valid: /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(text)

        function commit() {
          if (valid && text !== stored) row.backend.setText(row.setting.key, text)
          else text = stored
        }

        anchors.fill: parent
        horizontalAlignment: TextInput.AlignHCenter
        verticalAlignment: TextInput.AlignVCenter
        activeFocusOnTab: true
        inputMask: "99:99"
        inputMethodHints: Qt.ImhTime
        text: stored
        color: row.ui.text
        selectionColor: row.ui.accent
        selectedTextColor: row.ui.accentText
        font.family: row.ui.fontFamily
        font.pixelSize: 13
        font.features: { "tnum": 1 }
        onStoredChanged: text = stored
        onAccepted: commit()
        onActiveFocusChanged: activeFocus ? selectAll() : commit()
      }
    }
  }

  Component {
    id: shortcutControl
    ShortcutKeys {
      ui: row.ui
      labels: row.revision >= 0 ? row.backend.shortcutLabels(row.setting.key) : []
      recording: row.recording
      onClicked: row.backend.startRecording(row.setting.key)
      onCancelled: row.backend.stopRecording()
    }
  }

  Component {
    id: omarchyControl
    ShortcutKeys {
      ui: row.ui
      labels: row.setting.keys
      locked: true
    }
  }

  Component {
    id: segmentControl
    MacSegmented {
      ui: row.ui
      readonly property string stored: row.revision >= 0 && row.checkRevision >= 0 ? row.backend.effectiveText(row.setting.key) : ""
      options: row.setting.options
      value: row.setting.otherwise && !options.some(option => option.value === stored) ? row.setting.otherwise : stored
      onPicked: value => row.backend.setText(row.setting.key, value)
    }
  }

  Component {
    id: appearanceControl
    MacSegmented {
      ui: row.ui
      options: [
        { value: "light", label: qsTr("Light") },
        { value: "dark", label: qsTr("Dark") },
        { value: "auto", label: qsTr("Auto") }
      ]
      value: row.auto ? "auto" : row.backend.themeDark(row.backend.themeName) ? "dark" : "light"
      onPicked: value => row.backend.setAppearance(value)
    }
  }

  Component {
    id: actionControl
    Rectangle {
      readonly property bool retry: row.setting.type === "authorization"
      enabled: !retry || !row.backend.authorizationBusy
      opacity: enabled ? 1 : 0.4
      activeFocusOnTab: true
      function trigger() {
        if (retry) row.backend.switchAuthorization(false)
        else row.setting.keys.forEach(key => row.backend.clearList(key))
      }
      Keys.onSpacePressed: trigger()
      Keys.onReturnPressed: trigger()
      implicitWidth: clearLabel.implicitWidth + 24
      implicitHeight: 26
      radius: 7
      color: clearArea.pressed ? row.ui.control : row.ui.controlSoft
      border.width: 1
      border.color: activeFocus ? row.ui.accent : row.ui.controlBorder

      Text {
        id: clearLabel
        anchors.centerIn: parent
        text: parent.retry ? qsTr("Retry switch") : row.setting.button
        color: row.ui.text
        font.family: row.ui.fontFamily
        font.pixelSize: 13
      }

      MouseArea {
        id: clearArea
        anchors.fill: parent
        onClicked: parent.trigger()
      }
    }
  }

  Component {
    id: themeControl
    ThemePicker {
      ui: row.ui
      backend: row.backend
      names: row.revision >= 0 ? row.backend.themeNames(row.setting.dark) : []
      value: row.revision >= 0 ? row.backend.text(row.setting.key) : ""
      onPicked: name => row.backend.pickTheme(row.setting.dark, name)
    }
  }

  Component {
    id: appControl
    AppPicker {
      ui: row.ui
      backend: row.backend
      value: row.revision >= 0 ? row.backend.text(row.setting.key) : ""
      onPicked: value => row.backend.setText(row.setting.key, value)
    }
  }
}
