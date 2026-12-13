import QtQuick
import Quickshell.Services.Polkit as Polkit
import qs.Commons
import "Authorization.js" as Model

Item {
  id: service
  property var expected: null

  Polkit.PolkitAgent {
    id: polkitAgent
    path: "/org/omarchy/PolkitAgent"
    onAuthenticationRequestStarted: {
      var dialog = dialogLoader.openDialog()
      if (dialog) dialog.begin()
      else if (flow) flow.cancelAuthenticationRequest()
    }
  }

  Loader {
    id: dialogLoader
    active: false
    sourceComponent: Authorization {
      id: currentDialog
      agent: polkitAgent
      onIdle: {
        if (dialogLoader.item === currentDialog) dialogLoader.active = false
      }
      onStarted: {
        if (Model.matches(service.expected, request.command, Date.now())) {
          if (!Model.privateText(service.expected.label)) reason = service.expected.label
          service.expected = null
          expiry.stop()
        }
      }
    }

    function openDialog() {
      active = true
      if (!item) active = false
      return item
    }
  }

  Timer { id: expiry; interval: 60000; onTriggered: service.expected = null }

  ShellIpc {
    target: "omarchy.polkit"

    function expect(program: string, label: string): string {
      if (!program || program.length > 4096 || !label || label.length > 500 || /[\x00-\x1f\x7f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(label)) return "invalid"
      service.expected = { program: program, label: label, until: Date.now() + 60000 }
      expiry.restart()
      return "ok"
    }

    function unlockDrive(device: string, label: string): string {
      if (!Model.driveAllowed(device) || device.length > 128 || label.length > 256) return "invalid"
      var dialog = dialogLoader.openDialog()
      return dialog ? dialog.queueDrive(device, label) : "unavailable"
    }

    function arestaStatus(): string {
      if (!polkitAgent.isRegistered) return "unregistered"
      var dialog = dialogLoader.item
      if (dialog && dialog.visible && dialog.flow && dialog.pending && dialog.account) return "prompt"
      return polkitAgent.isActive || dialog ? "busy" : "ready"
    }
  }
}
