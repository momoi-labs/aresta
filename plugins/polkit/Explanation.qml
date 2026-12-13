import QtQuick
import Quickshell.Io
import "Authorization.js" as Model

Item {
  id: root
  required property string language
  required property string targetUser
  required property string commandText
  signal result(var answer)

  property bool settled: false
  property bool exited: false
  property bool streamDone: false
  property int exitCode: -1

  readonly property string script: {
    var url = Qt.resolvedUrl("explain-command").toString()
    if (!url.startsWith("file://")) return ""
    try {
      return decodeURIComponent(url.slice(7))
    } catch (e) {
      return ""
    }
  }

  function finish(value) {
    if (settled) return
    settled = true
    deadline.stop()
    client.running = false
    root.result(value)
  }

  function tryComplete() {
    if (!exited || !streamDone) return
    finish(exitCode === 0 ? Model.answer(output.text) : null)
  }

  Component.onCompleted: {
    if (!script) Qt.callLater(() => finish(null))
  }

  Component.onDestruction: {
    settled = true
    deadline.stop()
    client.running = false
  }

  Process {
    id: client
    running: root.script !== ""
    command: [root.script, root.language, root.targetUser, root.commandText]
    stdout: StdioCollector {
      id: output
      waitForEnd: true
      onStreamFinished: {
        root.streamDone = true
        root.tryComplete()
      }
    }
    onExited: code => {
      root.exitCode = code
      root.exited = true
      if (code !== 0) root.finish(null)
      else root.tryComplete()
    }
  }

  Timer {
    id: deadline
    interval: 32000
    running: root.script !== ""
    onTriggered: root.finish(null)
  }
}
