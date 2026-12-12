import QtQuick
import QtQuick.Controls.Basic as Controls
import qs.Commons
import qs.Commons as Commons
import "Authorization.js" as Model

AuthorizationFrame {
  id: card
  required property var panel
  required property var strings
  property bool picking: false
  property bool revealed: false
  property bool details: false
  property bool original: false
  readonly property string payload: previewing && canAsk ? Model.payload(panel.request.question, strings.language) : ""
  property string explanation: ""
  property var answer: null
  readonly property bool previewing: explanation === "ask"
  readonly property bool eligible: !!panel.request.question && !panel.submitted
  readonly property bool canAsk: eligible && panel.preferences.ai
  readonly property string response: input.text
  readonly property color ink: foreground
  readonly property color fieldColor: Util.alpha(ink, 0.065)
  readonly property int inset: Style.space(24)
  readonly property int size: Math.max(11, Math.round(13 * Style.fontScale))
  readonly property string family: {
    var fonts = Qt.fontFamilies()
    return ["SF Pro Text", "SF Pro", "System Font", "Inter", "Noto Sans"].find(f => fonts.indexOf(f) >= 0) || "sans-serif"
  }

  windows: panel.windows
  background: Qt.alpha(Commons.Color.polkit.background, 1)
  foreground: Commons.Color.polkit.text
  accent: Commons.Color.polkit.accent
  width: Math.min(Math.max(1, panel.width - Style.space(16)), Math.max(Style.space(308), size * 20 + inset * 2))
  height: Math.min(Math.max(1, panel.height - Style.space(16)), body.height + inset + footer.height + Style.space(40))
  focus: true

  function clearResponse() {
    input.clear()
  }

  function setExplanation(next = "") {
    loader.source = ""
    details = false
    answer = null
    explanation = next
  }

  function reset() {
    clearResponse()
    picking = false
    original = false
    revealed = false
    setExplanation()
    scroll.contentY = 0
  }

  function refocus() {
    if (!panel.visible) return
    if (input.enabled && field.visible) input.forceActiveFocus()
    else card.forceActiveFocus()
  }

  function applyPreferences() {
    original = !!panel.request.command && !panel.hiddenRequest && panel.preferences.original
    if (eligible && panel.preferences.summary) setExplanation("summary")
  }

  function explain() {
    if (!eligible) return
    picking = false
    setExplanation(explanation ? "" : "summary")
    refocus()
  }

  function review() {
    if (!canAsk) return
    setExplanation("ask")
    refocus()
  }

  function send() {
    if (!canAsk || !previewing) return
    var request = payload
    details = false
    explanation = "loading"
    loader.setSource(Qt.resolvedUrl("Explanation.qml"), { payload: request })
    refocus()
  }

  Loader { id: loader }
  Connections {
    target: loader.item
    function onResult(text) {
      card.answer = text
      card.explanation = text ? "ready" : "offline"
      loader.source = ""
    }
  }

  Keys.onPressed: event => {
    if (event.key === Qt.Key_Escape) {
      if (picking) {
        picking = false
        refocus()
      } else panel.cancel()
    } else if (event.key === Qt.Key_E && event.modifiers === Qt.ControlModifier && eligible) {
      if (!event.isAutoRepeat) explain()
    } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
      if (!event.isAutoRepeat) panel.submit()
    } else return
    event.accepted = true
  }

  component Label: Text {
    width: parent.width
    textFormat: Text.PlainText
    color: card.ink
    font.family: card.family
    font.pixelSize: card.size
    wrapMode: Text.Wrap
    horizontalAlignment: Text.AlignHCenter
  }

  component Action: Controls.Button {
    id: action
    property bool primary: false
    property bool link: false
    property bool compact: false
    width: parent.width
    implicitHeight: Math.max(Style.space(link ? 19 : compact ? 26 : 32), contentItem.implicitHeight + Style.space(link ? 2 : 7))
    padding: 0
    opacity: enabled || primary ? 1 : 0.6
    Keys.onReturnPressed: event => { if (!event.isAutoRepeat) click() }
    Keys.onEnterPressed: event => { if (!event.isAutoRepeat) click() }
    contentItem: Label {
      text: action.text
      font.weight: action.compact ? Font.Normal : Font.Medium
      font.pixelSize: card.size + (action.link ? -1 : action.compact ? 0 : 1)
      color: action.primary ? card.accentText : action.link ? card.linkColor : card.ink
      verticalAlignment: Text.AlignVCenter
    }
    background: Rectangle {
      radius: Style.space(6)
      color: action.primary ? (action.down ? Qt.darker(card.accent, 1.1) : card.accent) : Util.alpha(card.ink, action.down ? 0.2 : action.hovered ? 0.15 : action.link ? 0 : 0.105)
      border.color: action.visualFocus ? card.linkColor : "transparent"
      border.width: Style.space(2)
    }
  }

  component Section: Column {
    required property string title
    required property string value
    width: parent.width
    spacing: Style.space(2)
    Label {
      horizontalAlignment: Text.AlignLeft
      text: parent.title
      font.weight: Font.DemiBold
      font.pixelSize: card.size - 1
    }
    Label {
      horizontalAlignment: Text.AlignLeft
      text: parent.value
      color: Util.alpha(card.ink, 0.88)
    }
  }

  Flickable {
    id: scroll
    anchors { top: parent.top; topMargin: card.inset; horizontalCenter: parent.horizontalCenter; bottom: footer.top; bottomMargin: Style.space(16) }
    width: parent.width - 2 * card.inset + Style.space(8)
    contentWidth: width
    contentHeight: body.height + Style.space(4)
    clip: true
    boundsBehavior: Flickable.StopAtBounds
    Controls.ScrollBar.vertical: Controls.ScrollBar {}

    Column {
      id: body
      x: Style.space(4)
      width: scroll.width - 2 * x
      spacing: Style.space(8)

      Item {
        anchors.horizontalCenter: parent.horizontalCenter
        width: Style.space(64)
        height: width + Style.space(8)
        Image {
          source: Qt.resolvedUrl("lock.svg")
          width: parent.width
          height: width
          sourceSize.width: 192
          fillMode: Image.PreserveAspectFit
        }
        Rectangle {
          visible: badge.status === Image.Ready
          width: Style.space(28)
          height: width
          anchors { right: parent.right; bottom: parent.bottom; bottomMargin: Style.space(10) }
          radius: Style.space(6)
          color: panel.request.icon === "omarchy" ? "#1a1c24" : "transparent"
          Image {
            id: badge
            anchors.fill: parent
            anchors.margins: panel.request.icon === "omarchy" ? Style.space(3) : 0
            source: panel.badge
            fillMode: Image.PreserveAspectFit
          }
        }
      }
      Label {
        text: panel.heading
        font.pixelSize: card.size + Style.space(3)
        font.weight: Font.DemiBold
      }
      Rectangle {
        id: commandBox
        visible: !!panel.request.command && !panel.hiddenRequest
        width: parent.width
        height: commandBody.height + 2 * commandBody.y
        radius: Style.space(8)
        color: card.fieldColor
        border.color: Util.alpha(card.ink, 0.1)

        Column {
          id: commandBody
          x: Style.space(11)
          y: Style.space(8)
          width: parent.width - 2 * x
          spacing: Style.space(9)
          Row {
            width: parent.width
            spacing: Style.space(5)
            TextEdit {
              id: command
              width: parent.width - info.width - parent.spacing
              anchors.verticalCenter: parent.verticalCenter
              text: commandBox.visible && panel.request.command ? panel.request.command.text : ""
              textFormat: TextEdit.PlainText
              font.family: Style.fontFamily
              font.pixelSize: card.size
              font.weight: Font.Medium
              color: card.ink
              wrapMode: TextEdit.Wrap
              readOnly: true
              activeFocusOnPress: false
              selectByMouse: true
              Text {
                Accessible.ignored: true
                textFormat: Text.PlainText
                text: command.text && panel.request.command ? panel.request.command.path : ""
                visible: command.lineCount === 1 && command.selectionStart === command.selectionEnd && /^[\x20-\x7e]+$/.test(command.text)
                font: command.font
                color: card.linkColor
              }
            }
            Action {
              id: info
              width: Math.max(Style.space(20), card.size + Style.space(5))
              link: true
              anchors.verticalCenter: parent.verticalCenter
              Accessible.name: strings.t(card.original ? "hideOriginal" : "original")
              Controls.ToolTip.visible: hovered
              Controls.ToolTip.text: Accessible.name
              contentItem: Label {
                text: "ⓘ"
                font.pixelSize: card.size + Style.space(3)
                verticalAlignment: Text.AlignVCenter
                color: card.linkColor
              }
              onClicked: {
                card.original = !card.original
                card.refocus()
              }
            }
          }
          Rectangle {
            visible: !!card.explanation
            width: parent.width
            height: 1
            color: Util.alpha(card.ink, 0.14)
          }
          Label {
            visible: !!text
            horizontalAlignment: Text.AlignLeft
            text: card.explanation === "ready" ? strings.t("answer").arg("qwen3:4b") : ""
            color: Util.alpha(card.ink, 0.78)
            font.pixelSize: card.size - 1
          }
          Section {
            visible: !!card.explanation
            title: card.previewing ? strings.t("preview").arg("qwen3:4b") : strings.t("effect")
            value: {
              if (card.previewing) return panel.request.question || ""
              if (card.answer) return card.answer.effect
              return panel.request.help ? strings.t(panel.request.help) : ""
            }
          }
          Section {
            visible: !!card.explanation && !card.previewing
            title: strings.t("impact")
            value: card.answer ? card.answer.impact : panel.request.help ? strings.t(panel.request.help + "Impact") : ""
          }
          Label {
            visible: card.previewing || card.explanation === "offline" || card.explanation === "loading"
            horizontalAlignment: Text.AlignLeft
            text: visible ? strings.t(card.previewing ? "privacy" : card.explanation) : ""
            font.pixelSize: card.size - 1
            color: Util.alpha(card.ink, 0.78)
          }
          Action {
            visible: card.previewing
            link: true
            text: strings.t(card.details ? "less" : "payload")
            onClicked: card.details = !card.details
          }
          Label {
            visible: card.details && card.previewing
            horizontalAlignment: Text.AlignLeft
            text: visible && card.payload ? JSON.stringify(JSON.parse(card.payload), null, 2) : ""
            font.family: Style.fontFamily
            font.pixelSize: card.size - 2
          }
          Row {
            visible: !!card.explanation
            width: parent.width
            Action {
              width: more.visible ? parent.width / 2 : parent.width
              link: true
              text: strings.t(card.previewing || card.answer ? "back" : "hide")
              onClicked: {
                card.setExplanation(card.previewing || card.answer ? "summary" : "")
                card.refocus()
              }
            }
            Action {
              id: more
              width: parent.width / 2
              visible: card.canAsk && card.explanation !== "loading" && !card.answer
              link: true
              text: strings.t(card.previewing ? "send" : card.explanation === "offline" ? "again" : "ask")
              onClicked: card.previewing ? card.send() : card.review()
            }
          }
        }
      }
      TextEdit {
        id: literal
        visible: !panel.hiddenRequest && (!panel.request.command || card.original)
        width: parent.width
        text: visible ? panel.message : ""
        readOnly: true
        textFormat: TextEdit.PlainText
        font.family: card.family
        font.pixelSize: card.size
        color: card.ink
        wrapMode: TextEdit.Wrap
        horizontalAlignment: TextEdit.AlignHCenter
        activeFocusOnPress: false
        selectByMouse: true
      }
      Action {
        visible: !!panel.request.sensitive
        link: true
        text: strings.t(card.revealed ? "hide" : "reveal")
        onClicked: {
          card.clearResponse()
          card.original = false
          card.revealed = !card.revealed
          card.refocus()
        }
      }
      Label {
        visible: !!panel.reason && !panel.hiddenRequest
        text: visible ? strings.t("hint").arg(panel.reason) : ""
        font.pixelSize: card.size - 1
        color: Util.alpha(card.ink, 0.8)
      }
      Label {
        visible: panel.request.icon === "terminal" && !panel.request.question
        text: strings.t("disabled")
        font.pixelSize: card.size - 2
        color: Util.alpha(card.ink, 0.78)
      }
      Action {
        visible: !!panel.request.question && !card.explanation
        enabled: card.eligible
        link: true
        text: strings.t("explain") + "   Ctrl+E"
        onClicked: card.explain()
      }
      Label {
        topPadding: Style.space(7)
        text: panel.instruction
      }
      Label {
        visible: !!text
        text: panel.flow ? (panel.flow.supplementaryMessage || "") : ""
        color: panel.flow && panel.flow.supplementaryIsError ? Commons.Color.polkit.textError : card.ink
      }
      Label {
        visible: panel.failed
        text: strings.t(panel.drive ? "driveError" : "retry")
        color: Commons.Color.polkit.textError
      }
      Action {
        id: user
        visible: !panel.drive && !!panel.account
        enabled: panel.canSwitch
        compact: true
        opacity: 1
        Accessible.name: strings.t("account") + " " + panel.account
        onClicked: {
          card.clearResponse()
          card.setExplanation()
          card.picking = !card.picking
          card.refocus()
        }
        contentItem: Item {
          implicitHeight: username.implicitHeight
          Rectangle {
            x: Style.space(8)
            anchors.verticalCenter: parent.verticalCenter
            width: card.size + Style.space(3)
            height: width
            radius: width / 2
            color: card.accent
            Label {
              anchors.centerIn: parent
              font.pixelSize: card.size - 2
              font.weight: Font.DemiBold
              color: card.accentText
              text: panel.account.charAt(0).toUpperCase()
            }
          }
          Label {
            id: username
            x: Style.space(17) + card.size
            width: parent.width - x - Style.space(22)
            text: panel.account
            horizontalAlignment: Text.AlignLeft
            anchors.verticalCenter: parent.verticalCenter
          }
          Label {
            visible: panel.canSwitch
            text: card.picking ? "▴" : "▾"
            width: Style.space(22)
            anchors { right: parent.right; verticalCenter: parent.verticalCenter }
          }
        }
        background: Rectangle {
          radius: Style.space(5)
          color: card.fieldColor
          border.color: user.visualFocus ? card.linkColor : Util.alpha(card.ink, 0.12)
        }
      }
      Repeater {
        model: card.picking ? panel.identities : []
        Action {
          required property int index
          required property var modelData
          text: Model.identityName(modelData)
          compact: true
          onClicked: panel.selectIdentity(index)
        }
      }
      Rectangle {
        id: field
        visible: panel.submitted || ((panel.pending || panel.failed) && !card.picking && !panel.hiddenRequest)
        width: parent.width
        height: Math.max(Style.space(27), input.implicitHeight + Style.space(9))
        radius: Style.space(5)
        color: card.fieldColor
        border.color: Util.alpha(card.ink, 0.16)
        Rectangle {
          anchors { fill: parent; margins: -Style.space(3) }
          color: "transparent"
          radius: Style.space(8)
          border.width: Style.space(3)
          border.color: Util.alpha(card.accent, 0.58)
          visible: input.activeFocus
        }
        Label {
          visible: panel.submitted || (!input.text.length && !input.preeditText.length)
          text: panel.submitted ? "••••••••" : panel.placeholder
          color: Util.alpha(card.ink, 0.65)
          horizontalAlignment: Text.AlignLeft
          maximumLineCount: 1
          elide: Text.ElideRight
          anchors { left: parent.left; leftMargin: Style.space(8); verticalCenter: parent.verticalCenter }
          width: parent.width - Style.space(16)
        }
        TextInput {
          id: input
          anchors { fill: parent; leftMargin: Style.space(8); rightMargin: Style.space(8) }
          verticalAlignment: TextInput.AlignVCenter
          enabled: field.visible && panel.pending && !panel.submitted && !card.previewing
          visible: !panel.submitted
          Accessible.name: panel.placeholder
          echoMode: panel.echo ? TextInput.Normal : TextInput.Password
          passwordCharacter: "•"
          passwordMaskDelay: 0
          inputMethodHints: Qt.ImhNoPredictiveText | Qt.ImhSensitiveData | Qt.ImhNoAutoUppercase
          color: card.ink
          font.family: card.family
          font.pixelSize: card.size
          activeFocusOnTab: true
          clip: true
          onTextEdited: scroll.contentY = Math.max(0, scroll.contentHeight - scroll.height)
          Keys.onPressed: event => {
            if (event.key === Qt.Key_E && event.modifiers === Qt.ControlModifier) {
              event.accepted = true
              if (!event.isAutoRepeat) card.explain()
            } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
              event.accepted = true
              if (!event.isAutoRepeat) panel.submit()
            }
          }
        }
      }
    }
  }

  Row {
    id: footer
    spacing: Style.space(8)
    anchors { bottom: parent.bottom; bottomMargin: Style.space(20); horizontalCenter: parent.horizontalCenter }
    width: parent.width - card.inset * 2
    Action {
      width: (footer.width - footer.spacing) / 2
      text: strings.t("cancel")
      onClicked: panel.cancel()
    }
    Action {
      width: (footer.width - footer.spacing) / 2
      text: panel.primaryText
      primary: true
      opacity: panel.submitted || card.previewing ? 0.55 : 1
      enabled: input.enabled && input.text.length > 0
      onClicked: panel.submit()
    }
  }
}
