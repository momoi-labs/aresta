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
  readonly property int backdropMargin: 400
  readonly property string backgroundLink: Quickshell.env("HOME") + "/.local/state/omarchy/current/background"

  property bool held: false
  property bool theme: false
  property bool reload: false
  property string owner: ""
  property int ahead: 0
  property real settleUntil: 0
  property bool fading: false
  property real cover: 1
  property int backdropToken: 0
  property int backdropVersion: 0
  property url backdropUrl: ""
  property bool waitingBackdrop: false
  property real backdropStarted: 0
  property real backdropDecodeMs: 0
  property real backdropKeepUntil: 0
  property string style: "crossfade"
  property string activeStyle: "crossfade"

  function parseStyle(text) {
    var match = /^\s*transitions_style\s*=\s*"([^"]*)"/m.exec(text)
    var name = match ? match[1] : ""
    return name === "wipe" || name === "katana" ? name : "crossfade"
  }

  function clearBackdrop() {
    backdropClear.stop()
    backdropUrl = ""
    backdropStarted = 0
    backdropDecodeMs = 0
    backdropKeepUntil = 0
  }

  function hold(forTheme) {
    if (fading) {
      fade.stop()
      finish()
    }
    backdropClear.stop()
    if (!held) activeStyle = style
    if (forTheme) {
      theme = true
      ahead -= 1
      backdropToken += 1
      readlinkProc.pendingToken = 0
      waitingBackdrop = false
    } else {
      reload = true
    }
    cover = 1
    held = true
    settle.stop()
    limit.interval = (theme || waitingBackdrop) ? themeLimit : reloadLimit
    limit.restart()
  }

  function own(id) {
    owner = id
    ahead += 1
  }

  function release() {
    if (!held || fading || theme || reload || waitingBackdrop) return
    var remaining = settleUntil - Date.now()
    if (remaining <= 0) {
      reveal()
    } else {
      settle.interval = remaining
      settle.restart()
    }
  }

  function applyBackdrop(token, path) {
    if (token !== backdropToken || !held || fading) return
    if (!path || Commons.Util.isVideoPath(path) || Quickshell.screens.length === 0) {
      if (path) Quickshell.execDetached(["omarchy-shell", "background", "setInstant", path])
      clearBackdrop()
      waitingBackdrop = false
      release()
      return
    }
    backdropVersion += 1
    backdropStarted = Date.now()
    backdropDecodeMs = 0
    backdropUrl = Commons.Util.fileUrl(path) + "?v=" + backdropVersion
    Quickshell.execDetached(["omarchy-shell", "background", "setInstant", path])
    checkBackdrop()
  }

  function checkBackdrop() {
    if (!waitingBackdrop || !held || fading) return
    var count = backdrops.instances.length
    if (count === 0 || count < Quickshell.screens.length) return
    var anyReady = false
    for (var i = 0; i < count; i++) {
      var panel = backdrops.instances[i]
      if (!panel || panel.loadedVersion !== backdropVersion || !panel.ready) return
      if (panel.imageReady) anyReady = true
    }
    if (anyReady) {
      backdropDecodeMs = backdropStarted > 0 ? Math.max(0, Date.now() - backdropStarted) : 0
    } else {
      clearBackdrop()
    }
    waitingBackdrop = false
    release()
  }

  function thaw(id) {
    if (!held || fading || !theme || ahead !== 0 || id !== owner) return
    theme = false
    settleUntil = Math.max(settleUntil, Date.now() + themeSettle)
    backdropToken += 1
    waitingBackdrop = true
    var token = backdropToken
    if (readlinkProc.running) {
      readlinkProc.pendingToken = token
    } else {
      readlinkProc.token = token
      readlinkProc.pendingToken = 0
      readlinkProc.running = true
    }
  }

  function settled() {
    reload = false
    settleUntil = Math.max(settleUntil, Date.now() + reloadSettle)
    release()
  }

  function reveal() {
    if (!held || fading) return
    settle.stop()
    limit.stop()
    if (waitingBackdrop) {
      waitingBackdrop = false
      clearBackdrop()
    } else if (String(backdropUrl) !== "") {
      backdropKeepUntil = Date.now() + Math.min(themeLimit, backdropDecodeMs + backdropMargin)
    }
    fading = true
    fade.restart()
  }

  function finish() {
    held = false
    fading = false
    theme = false
    reload = false
    ahead = Math.max(ahead, 0)
    settleUntil = 0
    waitingBackdrop = false
    if (String(backdropUrl) !== "") {
      var remaining = backdropKeepUntil - Date.now()
      if (remaining <= 0) {
        clearBackdrop()
      } else {
        backdropClear.interval = remaining
        backdropClear.restart()
      }
    }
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
  Timer { id: backdropClear; onTriggered: if (!root.held) root.clearBackdrop() }

  FileView {
    id: settingsFile
    path: Quickshell.env("HOME") + "/.config/aresta/settings.toml"
    watchChanges: true
    printErrors: false
    onFileChanged: reload()
    onLoaded: root.style = root.parseStyle(text())
    onLoadFailed: {
      root.style = "crossfade"
      settingsRetry.restart()
    }
  }

  Timer { id: settingsRetry; interval: 2000; onTriggered: settingsFile.reload() }

  Process {
    id: readlinkProc
    property int token: 0
    property int pendingToken: 0
    command: ["readlink", "-f", root.backgroundLink]
    stdout: StdioCollector { id: readlinkOut }
    onExited: function(exitCode) {
      var finishedToken = token
      var resolved = exitCode === 0 ? String(readlinkOut.text || "").trim() : ""
      if (pendingToken > 0) {
        token = pendingToken
        pendingToken = 0
        running = true
        return
      }
      root.applyBackdrop(finishedToken, resolved)
    }
  }

  NumberAnimation {
    id: fade
    target: root
    property: "cover"
    from: 1
    to: 0
    duration: Commons.Style.duration(root.activeStyle === "katana" ? 600 : 840)
    easing.type: root.activeStyle === "katana" ? Easing.Linear : Easing.OutCubic
    onFinished: root.finish()
  }

  Variants {
    id: backdrops
    model: String(root.backdropUrl) !== "" ? Quickshell.screens : []

    delegate: Component {
      PanelWindow {
        id: panel

        required property var modelData
        property int readyFrames: 0
        property int loadedVersion: 0
        readonly property bool imageReady: image.status === Image.Ready && String(image.source) === String(root.backdropUrl)
        readonly property bool imageError: image.status === Image.Error && String(image.source) === String(root.backdropUrl)
        readonly property bool ready: imageError || (imageReady && readyFrames >= 2)

        Component.onCompleted: {
          if (imageError) {
            loadedVersion = root.backdropVersion
            root.checkBackdrop()
          }
        }
        Component.onDestruction: Qt.callLater(root.checkBackdrop)

        screen: modelData
        color: "transparent"
        exclusionMode: ExclusionMode.Ignore
        mask: Region {}
        WlrLayershell.namespace: "aresta-transition-bg"
        WlrLayershell.layer: WlrLayer.Background
        WlrLayershell.keyboardFocus: WlrKeyboardFocus.None

        anchors {
          top: true
          bottom: true
          left: true
          right: true
        }

        Image {
          id: image
          anchors.fill: parent
          source: root.backdropUrl
          sourceSize.width: Math.ceil(panel.screen.width * panel.screen.devicePixelRatio)
          sourceSize.height: Math.ceil(panel.screen.height * panel.screen.devicePixelRatio)
          fillMode: Image.PreserveAspectCrop
          asynchronous: true
          cache: false
          smooth: true
          mipmap: true

          onSourceChanged: {
            panel.readyFrames = 0
            panel.loadedVersion = 0
          }

          onStatusChanged: {
            panel.readyFrames = 0
            if (status === Image.Error && String(source) === String(root.backdropUrl)) {
              panel.loadedVersion = root.backdropVersion
              root.checkBackdrop()
            }
          }
        }

        FrameAnimation {
          running: panel.imageReady && panel.readyFrames < 2
          onTriggered: {
            panel.readyFrames += 1
            if (panel.readyFrames >= 2) {
              panel.loadedVersion = root.backdropVersion
              root.checkBackdrop()
            }
          }
        }
      }
    }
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
          id: frozen
          anchors.fill: parent
          captureSource: overlay.screen
          live: false
          paintCursor: false
          opacity: root.activeStyle === "crossfade" ? root.cover : 1
          layer.enabled: root.activeStyle !== "crossfade"
          layer.samplerName: "source"
          layer.smooth: true
          layer.mipmap: false
          layer.effect: TransitionEffect {
            style: root.activeStyle
            progress: 1 - root.cover
            resolution: Qt.vector2d(frozen.width * overlay.screen.devicePixelRatio, frozen.height * overlay.screen.devicePixelRatio)
          }
        }
      }
    }
  }
}
