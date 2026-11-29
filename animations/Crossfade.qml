pragma ComponentBehavior: Bound

// Copyright (c) 2026 Sebastian Webber
// Licensed under the MIT License. See LICENSE.

import QtQuick
import Quickshell
import Quickshell.Hyprland
import Quickshell.Io
import Quickshell.Wayland
import qs.Commons as Commons

Item {
  id: root

  readonly property int reloadSettle: 150
  readonly property int themeSettle: 350
  readonly property int reloadLimit: 2000
  readonly property int themeLimit: 6000

  property bool held: false
  property bool theme: false
  property bool reload: false
  property string owner: ""
  property int ahead: 0
  property real thawed: 0
  property bool fading: false
  property real cover: 1

  function hold(forTheme) {
    if (fading) {
      fade.stop()
      finish()
    }
    if (forTheme) {
      theme = true
      ahead -= 1
    } else {
      reload = true
    }
    cover = 1
    held = true
    settle.stop()
    limit.interval = theme ? themeLimit : reloadLimit
    limit.restart()
  }

  function own(id) {
    owner = id
    ahead += 1
  }

  function release(delay) {
    if (!held || fading || theme || reload) return
    settle.interval = Math.max(delay, thawed + themeSettle - Date.now())
    settle.restart()
  }

  function thaw(id) {
    if (!held || fading || !theme || ahead !== 0 || id !== owner) return
    theme = false
    thawed = Date.now()
    Quickshell.execDetached(["sh", "-c", "omarchy-shell background setInstant \"$(readlink \"$HOME/.local/state/omarchy/current/background\")\""])
    release(themeSettle)
  }

  function settled() {
    reload = false
    release(reloadSettle)
  }

  function reveal() {
    if (!held || fading) return
    settle.stop()
    limit.stop()
    fading = true
    fade.restart()
  }

  function finish() {
    held = false
    fading = false
    theme = false
    reload = false
    ahead = Math.max(ahead, 0)
    thawed = 0
  }

  GlobalShortcut { appid: "aresta"; name: "freeze"; description: "Transition: hold the screen for a reload"; onPressed: root.hold(false) }
  GlobalShortcut { appid: "aresta"; name: "freeze-theme"; description: "Transition: hold the screen for a theme"; onPressed: root.hold(true) }

  IpcHandler {
    target: "aresta.animations"
    function own(id: string): void { root.own(id) }
    function thaw(id: string): void { root.thaw(id) }
  }

  Connections {
    target: Hyprland
    enabled: root.held && root.reload
    function onRawEvent(event) {
      if (event && String(event.name) === "configreloaded") root.settled()
    }
  }

  Timer { id: settle; onTriggered: root.reveal() }
  Timer { id: limit; onTriggered: root.reveal() }

  NumberAnimation {
    id: fade
    target: root
    property: "cover"
    from: 1
    to: 0
    duration: Commons.Style.duration(840)
    easing.type: Easing.OutCubic
    onFinished: root.finish()
  }

  Variants {
    model: root.held ? Quickshell.screens : []

    delegate: Component {
      PanelWindow {
        id: overlay

        required property var modelData

        screen: modelData
        color: "transparent"
        exclusionMode: ExclusionMode.Ignore
        mask: Region {}
        WlrLayershell.namespace: "aresta-transition"
        WlrLayershell.layer: WlrLayer.Overlay
        WlrLayershell.keyboardFocus: WlrKeyboardFocus.None

        anchors {
          top: true
          bottom: true
          left: true
          right: true
        }

        ScreencopyView {
          anchors.fill: parent
          captureSource: overlay.screen
          live: false
          paintCursor: false
          opacity: root.cover
        }
      }
    }
  }
}
