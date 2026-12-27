import QtQuick
import QtQuick.Controls.Basic as Controls
import QtQuick.Shapes
import qs.Commons
import qs.Commons as Commons
import "Authorization.js" as Model

AuthorizationFrame {
  id: card
  required property var panel
  required property var strings
  property bool picking: false
  property bool revealed: false
  property bool original: false
  property string explanation: ""
  property var answer: null
  readonly property bool hasSummary: !!panel.request.help
  readonly property bool eligible: !!panel.request.question && !panel.submitted && panel.preferences.ai
  readonly property bool canExplain: eligible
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
    if (eligible && panel.preferences.summary) runExplanation()
  }

  function explain() {
    if (!canExplain) return
    picking = false
    if (explanation) setExplanation("")
    else runExplanation()
    refocus()
  }

  function runExplanation() {
    if (!canExplain || !panel.request.command) return
    var commandText = panel.request.command.text
    var targetUser = panel.request.command.target
    var language = strings.language
    setExplanation("loading")
    loader.setSource(Qt.resolvedUrl("Explanation.qml"), {
      language: language,
      targetUser: targetUser,
      commandText: commandText
    })
  }

  Loader { id: loader }
  Connections {
    target: loader.item
    function onResult(text) {
      if (card.explanation !== "loading") return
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
    } else if (event.key === Qt.Key_E && event.modifiers === Qt.ControlModifier && canExplain) {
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
        text: card.original && panel.request.command ? strings.t("authorizeCommand") : panel.heading
        font.pixelSize: card.size + Style.space(3)
        font.weight: Font.DemiBold
      }
      TextEdit {
        id: literal
        visible: !panel.hiddenRequest && !panel.request.command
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
              width: Math.max(Style.space(22), card.size + Style.space(9))
              height: width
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
              background: Rectangle {
                radius: height / 2
                color: card.original ? Util.alpha(card.linkColor, 0.16) : Util.alpha(card.ink, info.down ? 0.2 : info.hovered ? 0.15 : 0)
                border.color: info.visualFocus ? card.linkColor : "transparent"
                border.width: Style.space(2)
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
            text: card.explanation === "ready" ? strings.t("answer") : ""
            color: Util.alpha(card.ink, 0.78)
            font.pixelSize: card.size - 1
          }
          Section {
            visible: card.explanation === "ready" || (card.explanation === "offline" && card.hasSummary)
            title: strings.t("effect")
            value: card.answer ? card.answer.effect : panel.request.help ? strings.t(panel.request.help) : ""
          }
          Section {
            visible: card.explanation === "ready" || (card.explanation === "offline" && card.hasSummary)
            title: strings.t("impact")
            value: card.answer ? card.answer.impact : panel.request.help ? strings.t(panel.request.help + "Impact") : ""
          }
          Row {
            visible: card.explanation === "offline" || card.explanation === "loading"
            width: parent.width
            spacing: Style.space(7)
            Shape {
              id: spinner
              visible: card.explanation === "loading"
              width: Style.space(13)
              height: width
              anchors.verticalCenter: parent.verticalCenter
              preferredRendererType: Shape.CurveRenderer
              ShapePath {
                strokeColor: Util.alpha(card.ink, 0.18)
                strokeWidth: 1.8
                fillColor: "transparent"
                PathAngleArc {
                  centerX: spinner.width / 2
                  centerY: spinner.height / 2
                  radiusX: spinner.width / 2 - 1.5
                  radiusY: spinner.height / 2 - 1.5
                  startAngle: 0
                  sweepAngle: 360
                }
              }
              ShapePath {
                strokeColor: card.linkColor
                strokeWidth: 1.8
                capStyle: ShapePath.RoundCap
                fillColor: "transparent"
                PathAngleArc {
                  centerX: spinner.width / 2
                  centerY: spinner.height / 2
                  radiusX: spinner.width / 2 - 1.5
                  radiusY: spinner.height / 2 - 1.5
                  startAngle: -90
                  sweepAngle: 240
                }
              }
              RotationAnimator on rotation {
                from: 0
                to: 360
                duration: 850
                loops: Animation.Infinite
                running: spinner.visible
              }
            }
            Label {
              width: parent.width - (spinner.visible ? spinner.width + parent.spacing : 0)
              anchors.verticalCenter: parent.verticalCenter
              horizontalAlignment: Text.AlignLeft
              text: parent.visible ? strings.t(card.explanation) : ""
              font.pixelSize: card.size - 1
              color: Util.alpha(card.ink, 0.78)
            }
          }
          Row {
            visible: !!card.explanation
            width: parent.width
            Action {
              width: more.visible ? parent.width / 2 : parent.width
              link: true
              text: strings.t("hide")
              onClicked: {
                card.setExplanation("")
                card.refocus()
              }
            }
            Action {
              id: more
              width: parent.width / 2
              visible: card.explanation === "offline" && card.canExplain
              link: true
              text: strings.t("again")
              onClicked: {
                card.runExplanation()
                card.refocus()
              }
            }
          }
        }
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
        visible: panel.preferences.ai && panel.request.icon === "terminal" && !panel.request.question
        text: strings.t("disabled")
        font.pixelSize: card.size - 2
        color: Util.alpha(card.ink, 0.78)
      }
      Action {
        visible: card.canExplain && !card.explanation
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
            id: avatarBadge
            anchors { left: parent.left; leftMargin: Style.space(8); verticalCenter: parent.verticalCenter }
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
            anchors {
              left: avatarBadge.right
              leftMargin: Style.space(6)
              right: pickerChevron.left
              rightMargin: Style.space(4)
              verticalCenter: parent.verticalCenter
            }
            text: panel.account
            horizontalAlignment: Text.AlignLeft
          }
          Label {
            id: pickerChevron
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
          anchors { fill: parent; margins: -border.width }
          color: "transparent"
          radius: field.radius + border.width
          border.width: Style.spaceReal(1.25)
          border.pixelAligned: false
          border.color: Util.alpha(card.accent, 0.55)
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
          enabled: field.visible && panel.pending && !panel.submitted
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
            if (event.key === Qt.Key_E && event.modifiers === Qt.ControlModifier && card.canExplain) {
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
      opacity: panel.submitted ? 0.55 : 1
      enabled: input.enabled && input.text.length > 0
      onClicked: panel.submit()
    }
  }
}
