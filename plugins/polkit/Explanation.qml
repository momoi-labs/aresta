import QtQuick
import Quickshell.Io
import "Authorization.js" as Model

Item {
  id: root
  required property string payload
  signal result(var answer)

  Process {
    id: client
    running: true
    command: ["/usr/bin/curl", "-q", "--noproxy", "*", "--proto", "=http",
      "--max-time", "10", "--max-filesize", "32768", "-fs", "-H", "Content-Type: application/json",
      "--data-binary", root.payload, "http://127.0.0.1:11434/api/generate"]
    stdout: StdioCollector { id: output; waitForEnd: true }
    onExited: code => {
      if (deadline.running) {
        deadline.stop()
        root.result(code === 0 ? Model.answer(output.text) : null)
      }
    }
  }

  Timer {
    id: deadline
    interval: 11000
    running: true
    onTriggered: {
      client.running = false
      root.result(null)
    }
  }
}
