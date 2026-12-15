pragma ComponentBehavior: Bound

import QtCore
import QtQuick
import QtQuick.Dialogs
import QtQuick.Shapes
import QtQuick.Window
import Aresta as App
import "Quake.js" as Quake

Window {
  id: window

  width: 1040
  height: 690
  minimumWidth: 760
  minimumHeight: 480
  visible: true
  title: qsTr("Aresta Settings")
  color: look.window

  readonly property int reservedHeight: panel === "quake" ? store.reservedHeight(screen.name) : 0
  readonly property int consoleArea: Math.max(1, screen.height - (reservedHeight || store.number("bar_height")))
  readonly property bool quakeActive: store.revision >= 0 && store.pluginEnabled(barPlugin) && store.flag("quake_expand")
  readonly property var consolePanel: store.revision >= 0 ? Quake.panel(screen.width, consoleArea,
    store.text("quake_position"), store.number("quake_width"), store.number("quake_height"), store.number("quake_center")) : null

  property string panel: "appearance"
  property var back: []
  property var forward: []
  property string query: ""
  property string target: ""
  property string reportSheet: ""
  property string toastMessage: ""
  property var transferResult: ({})

  readonly property var titleAlignOptions: [
    { value: "left", label: qsTr("Left") },
    { value: "center", label: qsTr("Center") },
    { value: "right", label: qsTr("Right") }
  ]

  readonly property var titleContentOptions: [
    { value: "title", label: qsTr("Title") },
    { value: "icon", label: qsTr("App icon") },
    { value: "both", label: qsTr("Both") }
  ]

  readonly property var buttonPositionOptions: [
    { value: "left", label: qsTr("Left") },
    { value: "right", label: qsTr("Right") }
  ]

  readonly property var desktopPositions: [
    { value: "menus", label: qsTr("After the menus") },
    { value: "center", label: qsTr("Center") },
    { value: "status", label: qsTr("Before the status icons") }
  ]

  readonly property var desktopStyles: [
    { value: "numbers", label: qsTr("Numbers") },
    { value: "dots", label: qsTr("Dots") }
  ]

  readonly property var selectionColors: [
    { value: "gray", label: qsTr("Gray") },
    { value: "accent", label: qsTr("Theme accent") }
  ]

  readonly property var transitionStyles: [
    { value: "crossfade", label: qsTr("Crossfade") },
    { value: "wipe", label: qsTr("Omarchy wipe") },
    { value: "katana", label: qsTr("Katana") }
  ]

  readonly property var scheduleOptions: [
    { value: "solar", label: qsTr("Sunset to Sunrise") },
    { value: "custom", label: qsTr("Custom") }
  ]

  function customSchedule() {
    return store.flag("appearance_auto") && store.text("appearance_auto_schedule") === "custom"
  }

  readonly property string barPlugin: "dev.momoi-labs.aresta"
  readonly property string searchPlugin: "dev.momoi-labs.aresta.menu"
  readonly property string dockPlugin: "dev.momoi-labs.aresta.dock"

  readonly property var previewMenu: [
    { icon: "\u{f003b}", label: qsTr("Apps"), menu: false, provider: true },
    { icon: "\u{f09d1}", label: qsTr("Learn"), menu: true },
    { icon: "\u{f03d8}", label: qsTr("Appearance"), menu: true },
    { icon: "\u{f14de}", label: qsTr("Trigger"), menu: true },
    { icon: "\ue615", label: qsTr("Setup"), menu: true },
    { icon: "\u{f0249}", label: qsTr("Install"), menu: true },
    { icon: "\u{f0b4c}", label: qsTr("Remove"), menu: true },
    { icon: "\uf021", label: qsTr("Update"), menu: true },
    { icon: "\uea74", label: qsTr("About"), menu: false },
    { icon: "\uf011", label: qsTr("System"), menu: true }
  ]

  readonly property var previewApps: [
    { name: qsTr("Files"), glyph: "\uf07b", top: "#4aa8ff", bottom: "#0a6cf0" },
    { name: qsTr("Terminal"), glyph: "\uf120", top: "#48484a", bottom: "#1c1c1e" },
    { name: qsTr("Music"), glyph: "\uf001", top: "#ff6b78", bottom: "#fa233b" },
    { name: qsTr("Calculator"), glyph: "\uf1ec", top: "#ffb340", bottom: "#ff9500" },
    { name: qsTr("Settings"), glyph: "\uf013", top: "#aeaeb2", bottom: "#7c7c80" }
  ]

  readonly property var previewDesktops: [
    { id: 1, occupied: true, current: false },
    { id: 2, occupied: true, current: true },
    { id: 3, occupied: false, current: false },
    { id: 4, occupied: true, current: false },
    { id: 5, occupied: false, current: false }
  ]

  component Desktops: Row {
    id: desktops
    required property Theme ui
    required property color ink
    property var items: []
    property string style: "numbers"
    property bool occupiedOnly: false
    spacing: style === "dots" ? 7 : 3

    Repeater {
      model: desktops.items.filter(function(item) { return !desktops.occupiedOnly || item.occupied || item.current })

      Item {
        id: desktop
        required property var modelData
        width: desktops.style === "dots" ? (modelData.current ? 18 : 7) : 20
        height: 18

        Rectangle {
          visible: desktops.style === "numbers" && desktop.modelData.current
          anchors.fill: parent
          radius: 5
          color: desktops.ui.accent
        }

        Text {
          visible: desktops.style === "numbers"
          anchors.horizontalCenter: parent.horizontalCenter
          y: Math.round((parent.height - height) / 2)
          text: desktop.modelData.id
          color: desktop.modelData.current ? desktops.ui.accentText : desktop.modelData.occupied ? desktops.ink : Qt.alpha(desktops.ink, 0.4)
          font.family: desktops.ui.fontFamily
          font.pixelSize: 12
          font.weight: desktop.modelData.current ? Font.Bold : Font.Medium
        }

        Rectangle {
          visible: desktops.style === "dots"
          anchors.horizontalCenter: parent.horizontalCenter
          y: Math.round((parent.height - height) / 2)
          width: parent.width
          height: 7
          radius: 3.5
          color: desktop.modelData.current ? desktops.ui.accent : desktop.modelData.occupied ? Qt.alpha(desktops.ink, 0.7) : "transparent"
          border.width: desktop.modelData.current || desktop.modelData.occupied ? 0 : 1.2
          border.color: Qt.alpha(desktops.ink, 0.6)
        }
      }
    }
  }

  readonly property string themeTitle: store.revision >= 0 ? store.themeTitle(store.themeName) : ""

  function fileUrl(path) {
    return path === "" ? "" : "file://" + path.split("/").map(encodeURIComponent).join("/")
  }

  function localPath(url) {
    return decodeURIComponent(url.toString().replace(/^file:\/\//, ""))
  }

  function pictureName(path) {
    var base = path.split("/").pop().replace(/\.[^.]*$/, "")
    return base.split(/[-_ ]+/).filter(function(word) { return word !== "" })
      .map(function(word) { return word.charAt(0).toUpperCase() + word.slice(1) }).join(" ")
  }

  readonly property bool battery: store.hasBattery()

  readonly property var sections: [
    { id: "appearance", name: qsTr("Appearance"), block: 1, groups: [
      { title: qsTr("Appearance"), rows: [
        { type: "appearance_preview", label: qsTr("Appearance preview") },
        { type: "appearance", label: qsTr("Appearance"), hint: qsTr("Auto follows sunrise and sunset, or your own times") },
        { type: "segment", key: "appearance_auto_schedule", shown: () => store.flag("appearance_auto"), label: qsTr("Schedule"), options: scheduleOptions, otherwise: "solar" },
        { type: "time", key: "appearance_auto_light", shown: customSchedule, label: qsTr("Light at") },
        { type: "time", key: "appearance_auto_dark", shown: customSchedule, label: qsTr("Dark at") },
        { type: "theme", key: "light_theme", dark: false, label: qsTr("Light theme") },
        { type: "theme", key: "dark_theme", dark: true, label: qsTr("Dark theme") }
      ], note: qsTr("Each list shows only themes of its mode. \"Aresta Light\" and \"Aresta Dark\" are the defaults.") },
      { title: qsTr("Panels"), rows: [
        { type: "toggle", key: "panels_translucent", label: qsTr("Translucent panels"), hint: qsTr("Translucent background for Control Center, Aresta Search and the app switcher") },
        { type: "toggle", key: "panels_blur", requires: "panels_translucent", label: qsTr("Blur behind panels"), hint: qsTr("Frosted glass behind Menu Bar, Dock, Aresta Search, Control Center and App Switcher") },
        { type: "slider", key: "panels_opacity", requires: "panels_translucent", label: qsTr("Panel background opacity"), min: 30, max: 100, step: 5, unit: "%" },
        { type: "toggle", key: "panels_align_right", label: qsTr("Align panels to right corner"), hint: qsTr("Open Control Center and hidden status panels in the top-right corner") }
      ] }
    ] },
    { id: "wallpaper", name: qsTr("Wallpaper"), block: 1, groups: [
      { rows: [
        { type: "wallpaper", label: qsTr("Current wallpaper") },
        { type: "toggle", key: "wallpaper_keep", label: qsTr("Keep this wallpaper when the theme changes"), hint: qsTr("Off: your light and dark themes show the matching wallpaper. Other themes show their own.") }
      ] },
      { kind: "sources", rows: [{ label: qsTr("Add Photo"), hint: qsTr("Add Folder") }] }
    ] },
    { id: "menubar", name: qsTr("Menu Bar"), block: 1, groups: [
      { rows: [
        { type: "plugin", plugin: barPlugin, fallback: "omarchy.bar", label: qsTr("Use the Aresta menu bar"), hint: qsTr("Off brings back the Omarchy bar") }
      ] },
      { title: qsTr("Desktops"), requires: { plugin: barPlugin }, rows: [
        { type: "bar", label: qsTr("Menu bar preview") },
        { type: "toggle", key: "bar_desktops", label: qsTr("Show desktops in the menu bar"), hint: qsTr("Click a desktop to go there. Scroll over the row to move to the next one.") },
        { type: "segment", key: "bar_desktops_position", label: qsTr("Position"), options: desktopPositions },
        { type: "segment", key: "bar_desktops_style", label: qsTr("Style"), options: desktopStyles },
        { type: "toggle", key: "bar_desktops_occupied_only", label: qsTr("Only desktops with windows"), hint: qsTr("The current desktop always shows") }
      ], note: qsTr("Desktops are the Hyprland workspaces of this monitor. In the preview: desktop 2 is current, 1 and 4 have windows, 3 and 5 are empty.") },
      { requires: { plugin: barPlugin }, rows: [
        { type: "slider", key: "bar_opacity", label: qsTr("Menu bar background opacity"), hint: qsTr("Uses your theme background color"), min: 0, max: 100, step: 5, unit: "%" }
      ] },
      { title: qsTr("Size"), requires: { plugin: barPlugin }, rows: [
        { type: "stepper", key: "bar_height", label: qsTr("Menu bar height"), min: 20, max: 48, unit: "px" },
        { type: "slider", key: "status_icon_scale", label: qsTr("Status icon size"), min: 100, max: 150, step: 5, unit: "%" },
        { type: "stepper", key: "status_item_space", label: qsTr("Space per status item"), min: 20, max: 60, unit: "px" }
      ] },
      { title: qsTr("Clock"), requires: { plugin: barPlugin }, rows: [
        { type: "text", key: "clock_format", label: qsTr("Clock format"), hint: qsTr("Qt date format, like ddd d MMM  HH:mm") }
      ] }
    ] },
    { id: "dock", name: qsTr("Dock"), block: 1, groups: [
      { rows: [
        { type: "plugin", plugin: dockPlugin, label: qsTr("Use the Aresta Dock"), hint: qsTr("Off brings back the Omarchy dock") },
        { type: "dock", label: qsTr("Dock preview") },
        { type: "slider", requires: { plugin: dockPlugin }, key: "dock_size", label: qsTr("Size"), min: 32, max: 80, step: 2, unit: "px" },
        { type: "toggle", requires: { plugin: dockPlugin }, key: "dock_magnification", label: qsTr("Magnification"), hint: qsTr("Icons grow under the pointer") },
        { type: "toggle", requires: { plugin: dockPlugin }, key: "dock_autohide", label: qsTr("Automatically hide and show the Dock"), hint: qsTr("Move the pointer to the bottom edge to show it") },
        { type: "toggle", requires: { plugin: dockPlugin }, key: "dock_indicators", label: qsTr("Show indicators for open applications") },
        { type: "toggle", requires: { plugin: dockPlugin }, key: "dock_recents", label: qsTr("Show recent apps in Dock"), hint: qsTr("The last 3 apps that are not pinned") }
      ], note: qsTr("Drag a pinned app to reorder it. Right-click an app to keep it in the Dock or remove it. Minimized windows show next to the Trash.") }
    ] },
    { id: "search", name: qsTr("Search"), block: 1, groups: [
      { rows: [
        { type: "plugin", plugin: searchPlugin, label: qsTr("Use Aresta Search") },
        { type: "search", label: qsTr("Search preview") },
        { type: "slider", requires: { plugin: searchPlugin }, key: "search_size", label: qsTr("Size"), min: 80, max: 150, step: 10, unit: "%" },
        { type: "segment", requires: { plugin: searchPlugin }, key: "search_selection", label: qsTr("Selection color"), options: selectionColors },
        { type: "toggle", requires: { plugin: searchPlugin }, key: "search_filters", label: qsTr("Show filters"), hint: qsTr("Buttons under the search field. Ctrl+1 to Ctrl+9 work either way.") },
        { type: "toggle", requires: { plugin: searchPlugin }, key: "search_menu_on_open", label: qsTr("Show menu on open"), hint: qsTr("Off opens only the search field until you type") },
        { type: "toggle", requires: { plugin: searchPlugin }, key: "search_shortcuts", label: qsTr("Show shortcuts"), hint: qsTr("Keyboard hints at the bottom of the card") },
        { type: "toggle", requires: { plugin: searchPlugin }, key: "search_movable", label: qsTr("Movable"), hint: qsTr("Drag the card to move it, or its top or bottom edge to change its height. It opens that way next time.") },
        { type: "clear", requires: { plugin: searchPlugin }, keys: ["search_position", "search_height"], label: qsTr("Position"), hint: qsTr("Saved for each display"), button: qsTr("Reset position") }
      ] }
    ] },
    { id: "titlebars", name: qsTr("Title Bars"), block: 1, groups: [
      { rows: [
        { type: "toggle", key: "traffic_lights_enabled", label: qsTr("Use the Aresta title bars") },
        { type: "titlebars", label: qsTr("Title bar preview") }
      ] },
      { title: qsTr("Windows"), rows: [
        { type: "toggle", key: "title_bars_always", requires: "traffic_lights_enabled", label: qsTr("Always show title bars"), hint: qsTr("Show on tiled windows too, not only on floating workspaces") },
        { type: "segment", key: "traffic_lights_position", requires: "traffic_lights_enabled", label: qsTr("Button position"), options: buttonPositionOptions },
        { type: "toggle", key: "traffic_lights_grey_inactive", requires: "traffic_lights_enabled", label: qsTr("Grey traffic lights on unfocused windows") },
        { type: "toggle", key: "traffic_light_icons_on_hover", requires: "traffic_lights_enabled", label: qsTr("Show icons in traffic lights on hover") },
        { type: "segment", key: "title_bar_content", requires: "traffic_lights_enabled", label: qsTr("Title bar shows"), options: titleContentOptions },
        { type: "select", key: "title_align", requires: "traffic_lights_enabled", label: qsTr("Window title alignment"), options: titleAlignOptions },
        { type: "toggle", key: "title_bar_tile_button", requires: "traffic_lights_enabled", label: qsTr("Show the tile button"), hint: qsTr("A grey button after the traffic lights that tiles the window") },
        { type: "stepper", key: "traffic_light_size", requires: "traffic_lights_enabled", label: qsTr("Traffic light size"), min: 8, max: 24, unit: "px" }
      ] }
    ] },
    { id: "windows", name: qsTr("Windows"), block: 1, groups: [
      { rows: [
        { type: "toggle", key: "windows_enabled", label: qsTr("Use the Aresta window style"), hint: qsTr("Off brings back Omarchy's windows") },
        { type: "titlebars", label: qsTr("Window preview") }
      ] },
      { title: qsTr("Window Corners"), requires: "windows_enabled", rows: [
        { type: "toggle", key: "corners_enabled", label: qsTr("Rounded corners"), hint: qsTr("Off brings back Omarchy's square corners") },
        { type: "slider", key: "window_rounding", requires: "corners_enabled", label: qsTr("Window corner radius"), min: 0, max: 24, step: 1, unit: "px" },
        { type: "slider", key: "window_rounding_power", requires: "corners_enabled", label: qsTr("Window corner shape"), hint: qsTr("2 is a circle arc, 4 is a squircle"), min: 2, max: 5, step: 0.1 }
      ] },
      { title: qsTr("Window Border"), requires: "windows_enabled", rows: [
        { type: "toggle", key: "border_enabled", label: qsTr("Thin neutral border"), hint: qsTr("Off brings back Omarchy's colored border") },
        { type: "stepper", key: "border_size", requires: "border_enabled", label: qsTr("Window border width"), min: 0, max: 8, unit: "px" },
        { type: "slider", key: "border_light_opacity", requires: "border_enabled", label: qsTr("Border opacity, light themes"), min: 0, max: 100, step: 1, unit: "%" },
        { type: "slider", key: "border_dark_opacity", requires: "border_enabled", label: qsTr("Border opacity, dark themes"), min: 0, max: 100, step: 1, unit: "%" }
      ] },
      { title: qsTr("Window Shadow"), requires: "windows_enabled", rows: [
        { type: "toggle", key: "shadow_enabled", label: qsTr("Show window shadows") },
        { type: "slider", key: "shadow_range", requires: "shadow_enabled", label: qsTr("Shadow size"), min: 0, max: 60, step: 1, unit: "px" },
        { type: "stepper", key: "shadow_offset", requires: "shadow_enabled", label: qsTr("Shadow vertical offset"), min: 0, max: 40, unit: "px" },
        { type: "slider", key: "shadow_active_opacity", requires: "shadow_enabled", label: qsTr("Shadow strength, focused window"), min: 0, max: 100, step: 1, unit: "%" },
        { type: "slider", key: "shadow_inactive_opacity", requires: "shadow_enabled", label: qsTr("Shadow strength, unfocused window"), min: 0, max: 100, step: 1, unit: "%" }
      ] }
    ] },
    { id: "controlcenter", name: qsTr("Control Center"), block: 1, groups: [
      { requires: { plugin: barPlugin }, warning: qsTr("Control Center needs the Aresta menu bar. Turn on \"Use the Aresta menu bar\" in Menu Bar."), rows: [
        { type: "toggle", key: "control_center_enabled", label: qsTr("Use Control Center") }
      ] },
      { title: qsTr("Panel"), requires: { plugin: barPlugin }, rows: [
        { type: "cc", label: qsTr("Control Center preview") },
        { type: "toggle", key: "control_center_halo", requires: "control_center_enabled", label: qsTr("Show panel frame"), hint: qsTr("Subtle backdrop frame around the floating controls") },
        { type: "toggle", key: "cc_wifi", requires: "control_center_enabled", label: qsTr("Wi-Fi") },
        { type: "toggle", key: "cc_bluetooth", requires: "control_center_enabled", label: qsTr("Bluetooth") },
        { type: "toggle", key: "cc_focus", requires: "control_center_enabled", label: qsTr("Focus") },
        { type: "toggle", key: "cc_display", requires: "control_center_enabled", label: qsTr("Display") },
        { type: "toggle", key: "cc_sound", requires: "control_center_enabled", label: qsTr("Sound") },
        { type: "toggle", key: "cc_media", requires: "control_center_enabled", label: qsTr("Now Playing") }
      ] },
      { title: qsTr("Also show in the menu bar"), requires: { plugin: barPlugin }, rows: [
        { type: "toggle", key: "cc_bar_network", requires: "control_center_enabled", label: qsTr("Wi-Fi in the menu bar") },
        { type: "toggle", key: "cc_bar_bluetooth", requires: "control_center_enabled", label: qsTr("Bluetooth in the menu bar") },
        { type: "toggle", key: "cc_bar_audio", requires: "control_center_enabled", label: qsTr("Sound in the menu bar") },
        { type: "toggle", key: "cc_bar_monitor", requires: "control_center_enabled", label: qsTr("System monitor in the menu bar") },
        { type: "toggle", key: "cc_bar_power", requires: "control_center_enabled", locked: !battery, label: qsTr("Battery in the menu bar"), hint: battery ? "" : qsTr("This computer has no battery") }
      ] }
    ] },
    { id: "switcher", name: qsTr("App Switcher"), block: 1, groups: [
      { rows: [
        { type: "toggle", key: "switcher_enabled", label: qsTr("Use the Aresta app switcher"), hint: qsTr("Off brings back Omarchy's Super+Tab and Super+Shift+Tab, which go to the next and previous workspace") },
        { type: "switcher", label: qsTr("App switcher preview") }
      ] },
      { title: qsTr("Shortcuts"), rows: [
        { type: "shortcut", key: "shortcut_switcher_next", label: qsTr("Switch apps"), hint: qsTr("Hold the first modifier to keep the switcher open") },
        { type: "shortcut", key: "shortcut_switcher_previous", label: qsTr("Switch apps backwards") }
      ] }
    ] },
    { id: "quake", name: qsTr("Quake Console"), block: 1, groups: [
      { requires: { plugin: barPlugin }, warning: qsTr("Turn on the Aresta menu bar to expand the console from it."), rows: [
        { type: "toggle", key: "quake_expand", label: qsTr("Use the Aresta Quake console"), hint: qsTr("Off restores Omarchy's layout and slide. Cycle windows keeps its shortcut.") },
        { type: "app", key: "quake_app", requires: "quake_expand", label: qsTr("Default app"), hint: qsTr("Opens when the Aresta Quake console starts empty. Supports desktop shortcuts (.desktop) or any executable file.") },
        { type: "segment", key: "quake_position", requires: "quake_expand", label: qsTr("Console position"), options: [
          { value: "left", label: qsTr("Left") }, { value: "center", label: qsTr("Center") },
          { value: "right", label: qsTr("Right") }, { value: "free", label: qsTr("Free") }
        ], otherwise: "center" },
        { type: "quake_preview", key: "quake_center", label: qsTr("Quake preview") },
        { type: "slider", key: "quake_width", requires: "quake_expand", label: qsTr("Width"), display: () => window.consolePanel.w, min: 34, max: 96, unit: "%" },
        { type: "slider", key: "quake_height", requires: "quake_expand", label: qsTr("Height"), min: 26, max: 94, unit: "%" },
        { type: "slider", key: "quake_radius", requires: "quake_expand", label: qsTr("Corner radius"), min: 0, max: 36, unit: "px" },
        { type: "segment", key: "quake_style", requires: "quake_expand", label: qsTr("Animation"), options: [
          { value: "slide", label: qsTr("Slide") }, { value: "fade", label: qsTr("Fade") },
          { value: "curtain", label: qsTr("Curtain") }, { value: "dynamic", label: qsTr("Dynamic") },
          { value: "none", label: qsTr("None") }
        ], otherwise: "dynamic" },
        { type: "slider", key: "quake_duration", requires: "quake_expand", unless: ["quake_style", "none"], label: qsTr("Duration"), min: 160, max: 600, step: 20, unit: "ms" },
        { type: "toggle", key: "quake_match_window", requires: "quake_expand", label: qsTr("Match the bar to the window"), hint: qsTr("Paints the menu bar with the console window's color.") }
      ] },
      { title: qsTr("Shortcuts"), requires: { plugin: barPlugin, flag: "quake_expand" }, rows: [
        { type: "toggle", key: "quake_enabled", label: qsTr("Use custom shortcuts"), hint: qsTr("Off uses Super+` to toggle and Super+Shift+` to move when available. If Super+` is taken, Quake tries Super+Alt+`.") },
        { type: "shortcut", key: "shortcut_quake_toggle", requires: "quake_enabled", label: qsTr("Toggle Quake console") },
        { type: "shortcut", key: "shortcut_quake_move", requires: "quake_enabled", label: qsTr("Move window to Quake console") }
      ] }
    ] },
    { id: "animations", name: qsTr("Animations"), block: 1, groups: [
      { rows: [
        { type: "toggle", key: "transitions_enabled", label: qsTr("Use Aresta transitions"), hint: qsTr("Plays the style below when the theme, the wallpaper or a window setting changes. Off brings back Omarchy's default transitions.") },
        { type: "animation_preview", label: qsTr("Transition preview") },
        { type: "segment", key: "transitions_style", requires: "transitions_enabled", label: qsTr("Style"), options: transitionStyles, otherwise: "crossfade" }
      ] }
    ] },
    { id: "authorization", name: qsTr("Authorization"), block: 2, groups: [
      { rows: [
        { type: "authorization", label: qsTr("Use Aresta for authorization"), hint: qsTr("Off brings back the Omarchy authorization dialog") },
        { type: "authorization_preview", label: qsTr("Authorization preview") }
      ] },
      { title: qsTr("Command details"), requires: { authorization: true }, rows: [
        { type: "toggle", key: "authorization_original", label: qsTr("Show the original system message"), hint: qsTr("Use Omarchy's heading instead of naming the target account.") },
        { type: "toggle", key: "authorization_ai", label: qsTr("Offer AI explanations"), hint: qsTr("Use Omarchy's default agent to explain commands. Ctrl+E toggles the explanation.") },
        { type: "toggle", key: "authorization_summary", requires: "authorization_ai", label: qsTr("Explain commands automatically"), hint: qsTr("Run the AI explanation as soon as the dialog opens.") }
      ], note: qsTr("Private or shortened requests are never sent to AI.") }
    ] },
    { id: "keyboard", name: qsTr("Shortcuts"), block: 2, groups: [
      { title: qsTr("Keyboard Shortcuts"), rows: [
        { type: "toggle", key: "quit_enabled", label: qsTr("Use Quit app"), hint: qsTr("Off brings back Omarchy's Super+Q, which closes only the window") },
        { type: "shortcut", key: "shortcut_quit", label: qsTr("Quit app"), hint: qsTr("Closes every window of the app, on all workspaces") },
        { type: "toggle", key: "cycle_enabled", label: qsTr("Use Cycle windows"), hint: qsTr("Off frees the shortcut. Set the Quake keys in Quake Console.") },
        { type: "shortcut", key: "shortcut_cycle", label: qsTr("Cycle windows of the same app"), hint: qsTr("Skips minimized windows") }
      ] },
      { title: qsTr("Windows"), rows: [
        { type: "omarchy", label: qsTr("Close window"), keys: ["Super", "W"] },
        { type: "omarchy", label: qsTr("Minimize to the Dock"), keys: ["Super", "M"] }
      ], note: qsTr("Omarchy owns these two. Change them in the Omarchy keybindings.") }
    ] },
    { id: "doctor", name: qsTr("Doctor"), block: 3, groups: [], terms: [
      { label: qsTr("Export settings") },
      { label: qsTr("Import settings") },
      { label: qsTr("Backup & Restore") }
    ] }
  ]

  readonly property var currentSection: {
    for (var i = 0; i < sections.length; i++)
      if (sections[i].id === panel) return sections[i]
    return sections[0]
  }

  readonly property var results: {
    var needle = query.trim().toLowerCase()
    var hits = []
    if (!needle || store.revision < 0) return hits
    for (var s = 0; s < sections.length; s++) {
      var section = sections[s]
      for (var g = 0; g < section.groups.length; g++) {
        var group = section.groups[g]
        for (var r = 0; r < group.rows.length; r++) {
          var item = group.rows[r]
          if (item.shown && !item.shown()) continue
          var haystack = [item.label, item.hint || "", group.title || "", section.name].join(" ").toLowerCase()
          if (haystack.indexOf(needle) !== -1) hits.push({ section: section.id, sectionName: section.name, label: item.label })
        }
      }
      var terms = section.terms || []
      for (var t = 0; t < terms.length; t++) {
        if ([terms[t].label, section.name].join(" ").toLowerCase().indexOf(needle) !== -1)
          hits.push({ section: section.id, sectionName: section.name, label: terms[t].label })
      }
    }
    return hits
  }

  function copyText(text) {
    clipboardHelper.text = text
    clipboardHelper.selectAll()
    clipboardHelper.copy()
  }

  function showReport(text) {
    copyText(text)
    reportSheet = text
  }

  function copyCommand(command) {
    copyText(command)
    toastMessage = qsTr("Command copied")
    toastTimer.restart()
  }

  function showTransfer(reply) {
    try {
      transferResult = JSON.parse(reply)
    } catch (e) {
      transferResult = { ok: false, message: qsTr("Unexpected reply"), details: reply }
    }
    if (transferResult.ok) {
      toastMessage = transferResult.backup
        ? qsTr("%1 · Backup in %2").arg(transferResult.message).arg(transferResult.backup)
        : transferResult.message
      toastTimer.restart()
    }
  }

  function open(id) {
    store.stopRecording()
    if (id !== panel) {
      back = back.concat([panel])
      forward = []
      panel = id
      content.contentY = 0
    }
  }

  function reveal(row) {
    target = ""
    var top = row.mapToItem(page, 0, 0).y - 40
    content.contentY = Math.max(0, Math.min(top, content.contentHeight - content.height))
  }

  function goBack() {
    if (back.length === 0) return
    store.stopRecording()
    forward = forward.concat([panel])
    panel = back[back.length - 1]
    back = back.slice(0, -1)
    content.contentY = 0
  }

  function goForward() {
    if (forward.length === 0) return
    store.stopRecording()
    back = back.concat([panel])
    panel = forward[forward.length - 1]
    forward = forward.slice(0, -1)
    content.contentY = 0
  }

  App.Backend { id: store }

  Theme {
    id: look
    background: store.background
    foreground: store.foreground
    accent: store.accent
  }

  Image {
    visible: false
    source: window.fileUrl(store.currentWallpaper)
    sourceSize.width: 1400
    fillMode: Image.PreserveAspectCrop
    asynchronous: true
  }

  Timer {
    interval: 250
    running: true
    repeat: true
    onTriggered: store.tick()
  }

  onPanelChanged: {
    store.refreshCheck()
    if (panel === "authorization") store.refreshAuthorization()
  }
  onActiveChanged: {
    if (active) {
      store.refreshThemes()
      store.refreshCheck()
      if (panel === "authorization") store.refreshAuthorization()
    } else {
      store.stopRecording()
    }
  }
  Component.onDestruction: store.stopRecording()

  Shortcut { enabled: store.recording === ""; sequences: [StandardKey.Find]; onActivated: search.forceActiveFocus() }
  Shortcut { enabled: store.recording === ""; sequences: [StandardKey.Quit, StandardKey.Close]; onActivated: Qt.quit() }
  Shortcut { enabled: store.recording === ""; sequence: "Alt+Left"; onActivated: window.goBack() }
  Shortcut { enabled: store.recording === ""; sequence: "Alt+Right"; onActivated: window.goForward() }

  Item {
    id: recorder
    focus: store.recording !== ""
    onFocusChanged: if (focus) forceActiveFocus()
    Keys.onPressed: event => {
      event.accepted = true
      var plain = (event.modifiers & (Qt.ControlModifier | Qt.AltModifier | Qt.MetaModifier | Qt.ShiftModifier)) === 0
      if (plain && event.key === Qt.Key_Escape) store.stopRecording()
      else if (plain && event.key === Qt.Key_Backspace) store.clearShortcut()
      else store.record(event.modifiers, event.nativeScanCode)
    }
  }

  Rectangle {
    id: sidebar

    x: 8
    y: 8
    width: Math.max(232, window.width * 0.276)
    height: parent.height - 16
    radius: 15
    color: look.sidebar
    border.width: 1
    border.color: look.separator

    Rectangle {
      id: searchBox
      x: 10
      y: 12
      width: parent.width - 20
      height: 30
      radius: 15
      color: look.control
      border.width: 1
      border.color: search.activeFocus ? look.accent : look.controlBorder

      Shape {
        x: 10
        y: 8
        width: 14
        height: 14
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
          strokeColor: look.textSecondary
          strokeWidth: 1.7
          fillColor: "transparent"
          capStyle: ShapePath.RoundCap
          PathSvg { path: "M6 2 A4 4 0 1 1 6 10 A4 4 0 1 1 6 2 M9.2 9.2 L12.5 12.5" }
        }
      }

      TextInput {
        id: search
        x: 30
        width: parent.width - 40
        height: parent.height
        verticalAlignment: TextInput.AlignVCenter
        clip: true
        color: look.text
        selectionColor: look.accent
        selectedTextColor: look.accentText
        font.family: look.fontFamily
        font.pixelSize: 13
        onTextChanged: window.query = text
        Keys.onEscapePressed: { text = ""; focus = false }

        Text {
          anchors.verticalCenter: parent.verticalCenter
          visible: search.text === ""
          text: qsTr("Search")
          color: look.textSecondary
          font: search.font
        }
      }
    }

    ListView {
      id: navigation
      x: 10
      y: searchBox.y + searchBox.height + 12
      width: parent.width - 20
      height: parent.height - y - 10
      visible: window.query.trim() === "" || window.results.length > 0
      clip: true
      spacing: 0
      model: window.query.trim() === "" ? window.sections : window.results

      delegate: Item {
        id: entry
        required property var modelData
        required property int index

        readonly property bool searching: window.query.trim() !== ""
        readonly property string sectionId: searching ? modelData.section : modelData.id
        readonly property bool selected: !searching && window.panel === sectionId
        readonly property bool gap: !searching && index > 0 && window.sections[index - 1].block !== modelData.block

        width: ListView.view.width
        height: item.height + (gap ? 16 : 0)

        Rectangle {
          id: item
          y: entry.gap ? 16 : 0
          width: parent.width
          height: entry.searching ? 40 : 34
          radius: 10
          color: entry.selected ? look.accent : area.containsMouse ? look.hover : "transparent"

          readonly property bool hasBadge: !entry.searching && entry.sectionId === "doctor" && !store.checking && store.issueCount > 0

          SectionIcon {
            x: 8
            anchors.verticalCenter: parent.verticalCenter
            kind: entry.sectionId
          }

          Column {
            x: 39
            width: parent.width - 47 - (item.hasBadge ? countBadge.width + 8 : 0)
            anchors.verticalCenter: parent.verticalCenter

            Text {
              width: parent.width
              elide: Text.ElideRight
              text: entry.searching ? entry.modelData.label : entry.modelData.name
              color: entry.selected ? look.accentText : look.text
              font.family: look.fontFamily
              font.pixelSize: 13
            }

            Text {
              visible: entry.searching
              text: entry.searching ? entry.modelData.sectionName : ""
              color: look.textSecondary
              font.family: look.fontFamily
              font.pixelSize: 11
            }
          }

          Rectangle {
            id: countBadge
            visible: item.hasBadge
            anchors.right: parent.right
            anchors.rightMargin: 8
            anchors.verticalCenter: parent.verticalCenter
            width: Math.max(18, countBadgeText.implicitWidth + 10)
            height: 18
            radius: 9
            color: entry.selected ? look.accentText : look.warningBadge

            Text {
              id: countBadgeText
              anchors.centerIn: parent
              text: store.issueCount
              color: entry.selected ? look.accent : look.warningBadgeText
              font.family: look.fontFamily
              font.pixelSize: 11
              font.weight: Font.Bold
              font.features: { "tnum": 1 }
            }
          }

          MouseArea {
            id: area
            anchors.fill: parent
            hoverEnabled: true
            onClicked: {
              var label = entry.modelData ? (entry.modelData.label || "") : ""
              window.open(entry.sectionId)
              search.text = ""
              window.target = label
            }
          }
        }
      }
    }

    Column {
      visible: !navigation.visible
      width: parent.width - 24
      x: 12
      anchors.verticalCenter: parent.verticalCenter
      spacing: 4

      Text {
        width: parent.width
        horizontalAlignment: Text.AlignHCenter
        text: qsTr("No Results")
        color: look.text
        font.family: look.fontFamily
        font.pixelSize: 15
        font.weight: Font.Bold
      }

      Text {
        width: parent.width
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.Wrap
        text: qsTr("Nothing matches \"%1\". Check the spelling, or search for a section name.").arg(window.query.trim())
        color: look.textSecondary
        font.family: look.fontFamily
        font.pixelSize: 13
      }
    }
  }

  Item {
    id: main
    anchors.left: sidebar.right
    anchors.right: parent.right
    anchors.top: parent.top
    anchors.bottom: parent.bottom

    Rectangle {
      id: navPill
      x: 8
      y: 11
      width: 72
      height: 32
      radius: 16
      color: look.box
      border.width: 1
      border.color: look.separator

      Repeater {
        model: [-1, 1]

        Item {
          id: navButton
          required property int modelData
          readonly property bool active: modelData < 0 ? window.back.length > 0 : window.forward.length > 0
          x: modelData < 0 ? 0 : 36
          width: 36
          height: 32

          Shape {
            anchors.centerIn: parent
            width: 8
            height: 13
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
              strokeColor: navButton.active ? look.text : look.textTertiary
              strokeWidth: 1.9
              fillColor: "transparent"
              capStyle: ShapePath.RoundCap
              joinStyle: ShapePath.RoundJoin
              PathSvg { path: navButton.modelData < 0 ? "M6.5 1.5 L1.5 6.5 L6.5 11.5" : "M1.5 1.5 L6.5 6.5 L1.5 11.5" }
            }
          }

          MouseArea {
            anchors.fill: parent
            enabled: navButton.active
            onClicked: navButton.modelData < 0 ? window.goBack() : window.goForward()
          }
        }
      }
    }

    Text {
      anchors.left: navPill.right
      anchors.leftMargin: 12
      anchors.right: errorText.left
      anchors.verticalCenter: navPill.verticalCenter
      text: window.currentSection.name
      color: look.text
      font.family: look.fontFamily
      font.pixelSize: 15
      font.weight: Font.Bold
      elide: Text.ElideRight
    }

    Text {
      id: errorText
      anchors.right: parent.right
      anchors.rightMargin: 24
      anchors.verticalCenter: navPill.verticalCenter
      width: Math.min(implicitWidth, parent.width / 2)
      text: store.error
      color: look.record
      font.family: look.fontFamily
      font.pixelSize: 12
      elide: Text.ElideRight
    }

    Flickable {
      id: content
      anchors.fill: parent
      anchors.topMargin: 54
      anchors.leftMargin: 8
      anchors.rightMargin: 24
      contentHeight: page.implicitHeight + 24
      clip: true
      boundsBehavior: Flickable.StopAtBounds

      Column {
        id: page
        width: Math.min(content.width, 720)
        spacing: 20
        topPadding: 2

        Item {
          id: toggleBanner
          readonly property string pageMessage: store.checkRevision >= 0 ? store.pageWarning(window.currentSection.id) : ""
          readonly property bool openAlert: window.currentSection.id === "appearance" && pageMessage === "" && !store.checking && store.issueCount > 0
          readonly property string message: pageMessage !== ""
            ? pageMessage
            : openAlert
              ? (store.issueCount === 1
                ? qsTr("1 issue found.")
                : qsTr("%1 issues found.").arg(store.issueCount))
              : ""
          visible: message !== ""
          width: page.width
          height: bannerRow.height

          TextMetrics {
            id: bannerMetrics
            font: bannerText.font
            text: toggleBanner.message
          }

          Item {
            id: bannerRow
            readonly property real maxTextWidth: Math.max(0, toggleBanner.width - 20 - warnIcon.width - 6 - 6 - bannerLink.implicitWidth)
            width: warnIcon.width + 6 + bannerText.width + 6 + bannerLink.implicitWidth
            height: Math.max(warnIcon.height, bannerText.implicitHeight, bannerLink.implicitHeight)
            anchors.horizontalCenter: parent.horizontalCenter

            Shape {
              id: warnIcon
              x: 0
              y: 0
              width: 14
              height: 14
              preferredRendererType: Shape.CurveRenderer

              ShapePath {
                strokeColor: look.textSecondary
                strokeWidth: 1.3
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                joinStyle: ShapePath.RoundJoin
                PathSvg { path: "M7 1.6 L12.8 11.8 Q13.2 12.5 12.4 12.5 H1.6 Q0.8 12.5 1.2 11.8 Z M7 5.2 V8.3" }
              }

              ShapePath {
                strokeColor: "transparent"
                fillColor: look.textSecondary
                PathSvg { path: "M7 9.65 A0.75 0.75 0 1 1 7 11.15 A0.75 0.75 0 1 1 7 9.65" }
              }
            }

            Text {
              id: bannerText
              x: warnIcon.width + 6
              y: Math.max(0, Math.round((warnIcon.height - implicitHeight) / 2))
              width: Math.min(Math.ceil(bannerMetrics.advanceWidth), bannerRow.maxTextWidth)
              text: toggleBanner.message
              color: look.textSecondary
              font.family: look.fontFamily
              font.pixelSize: 11
              horizontalAlignment: Text.AlignHCenter
              wrapMode: Text.Wrap
            }

            Text {
              id: bannerLink
              x: warnIcon.width + 6 + bannerText.width + 6
              anchors.baseline: bannerText.baseline
              text: qsTr("Details…")
              color: look.accent
              opacity: bannerLinkArea.pressed ? 0.7 : 1
              font.family: look.fontFamily
              font.pixelSize: 11
              font.underline: bannerLinkArea.containsMouse || activeFocus
              activeFocusOnTab: true
              Keys.onReturnPressed: window.open("doctor")
              Keys.onEnterPressed: window.open("doctor")
              Keys.onSpacePressed: window.open("doctor")

              MouseArea {
                id: bannerLinkArea
                anchors.fill: parent
                anchors.margins: -4
                hoverEnabled: true
                cursorShape: Qt.PointingHandCursor
                onClicked: window.open("doctor")
              }
            }
          }
        }

        Loader {
          active: window.currentSection.id === "doctor"
          visible: active
          width: page.width
          sourceComponent: doctorPageView
        }

        Repeater {
          model: window.currentSection.groups

          Column {
            id: group
            required property var modelData
            width: page.width
            spacing: 8

            readonly property bool sources: group.modelData.kind === "sources"
            readonly property var needs: group.modelData.requires
            readonly property bool blocked: !!needs && (needs.authorization
              ? (store.authorizationState !== "on" && store.authorizationState !== "external") || store.authorizationBusy
              : !(store.revision >= 0
                && (needs.plugin ? store.pluginEnabled(needs.plugin) : store.flag(needs))
                && (!needs.flag || store.flag(needs.flag))))

            Text {
              visible: !!group.modelData.title
              leftPadding: 10
              text: group.modelData.title || ""
              color: look.text
              font.family: look.fontFamily
              font.pixelSize: 13
              font.weight: Font.Bold
            }

            Loader {
              active: group.sources
              visible: active
              width: parent.width
              sourceComponent: sourcesView
            }

            Rectangle {
              visible: !group.sources
              width: parent.width
              height: rows.implicitHeight
              radius: 12
              color: look.box

              Column {
                id: rows
                width: parent.width

                Repeater {
                  model: group.modelData.rows

                  Loader {
                    id: rowLoader
                    required property var modelData
                    required property int index
                    readonly property bool targeted: window.target !== "" && window.target === modelData.label
                    width: rows.width
                    visible: !modelData.shown || (store.revision >= 0 && modelData.shown())
                    opacity: group.blocked && sourceComponent !== settingRow && sourceComponent !== quakePreviewRow ? 0.4 : 1
                    onTargetedChanged: if (targeted) Qt.callLater(window.reveal, rowLoader)
                    sourceComponent: group.sources ? null
                      : modelData.type === "appearance_preview" ? appearancePreviewRow
                      : modelData.type === "authorization_preview" ? authorizationPreviewRow
                      : modelData.type === "animation_preview" ? animationPreviewRow
                      : modelData.type === "quake_preview" ? quakePreviewRow
                      : modelData.type === "wallpaper" ? wallpaperRow
                      : modelData.type === "bar" ? barRow
                      : modelData.type === "dock" ? dockRow
                      : modelData.type === "titlebars" ? titleBarsRow
                      : modelData.type === "search" ? searchRow
                      : modelData.type === "switcher" ? switcherRow
                      : modelData.type === "cc" ? ccRow : settingRow

                    Component {
                      id: settingRow
                      SettingRow {
                        ui: look
                        backend: store
                        setting: rowLoader.modelData
                        first: rowLoader.index === 0
                        blocked: group.blocked
                      }
                    }
                  }
                }
              }
            }

            Text {
              visible: group.blocked && !!group.modelData.warning
              width: parent.width
              leftPadding: 10
              rightPadding: 10
              text: group.modelData.warning || ""
              color: look.text
              font.family: look.fontFamily
              font.pixelSize: 13
              font.weight: Font.Bold
              wrapMode: Text.Wrap
            }

            Text {
              visible: !!group.modelData.note
              width: parent.width
              leftPadding: 10
              rightPadding: 10
              text: group.modelData.note || ""
              color: look.textSecondary
              font.family: look.fontFamily
              font.pixelSize: 12
              wrapMode: Text.Wrap
            }
          }
        }

        Item {
          visible: window.currentSection.id !== "doctor"
          width: page.width
          height: restoreButton.height

          Rectangle {
            visible: window.currentSection.id === "quake"
            enabled: window.quakeActive
            opacity: enabled ? 1 : 0.4
            anchors.right: restoreButton.left
            anchors.rightMargin: 10
            width: playLabel.implicitWidth + 24
            height: 26
            radius: 7
            color: playArea.pressed ? look.control : look.controlSoft
            border.width: 1
            border.color: look.controlBorder
            activeFocusOnTab: true
            Keys.onReturnPressed: store.previewQuake()
            Keys.onSpacePressed: store.previewQuake()

            Text {
              id: playLabel
              anchors.centerIn: parent
              text: qsTr("Preview Quake")
              color: look.text
              font.family: look.fontFamily
              font.pixelSize: 13
            }
            MouseArea {
              id: playArea
              anchors.fill: parent
              onClicked: store.previewQuake()
            }
          }

          Rectangle {
            id: restoreButton
            readonly property bool active: store.revision >= 0 && store.currentWallpaper.length >= 0 && store.themeName.length >= 0
              && (window.currentSection.id !== "quake" || window.quakeActive)
              && !store.pageDefault(window.currentSection.id)
              && !window.currentSection.groups.every(group => !!group.requires && !store.pluginEnabled(group.requires.plugin))
            anchors.right: parent.right
            width: restoreLabel.implicitWidth + 24
            height: 26
            radius: 7
            opacity: active ? 1 : 0.4
            color: restoreArea.pressed ? look.control : look.controlSoft
            border.width: 1
            border.color: look.controlBorder

            Text {
              id: restoreLabel
              anchors.centerIn: parent
              text: qsTr("Restore Defaults")
              color: look.text
              font.family: look.fontFamily
              font.pixelSize: 13
            }

            MouseArea {
              id: restoreArea
              anchors.fill: parent
              enabled: restoreButton.active
              onClicked: store.restoreDefaults(window.currentSection.id)
            }
          }
        }
      }
    }
  }

  FileDialog {
    id: photoDialog
    title: qsTr("Add Photo")
    nameFilters: [qsTr("Pictures (*.jpg *.jpeg *.png *.gif *.bmp *.webp)")]
    onAccepted: store.addPhoto(window.localPath(selectedFile))
  }

  FileDialog {
    id: exportDialog
    title: qsTr("Export Settings")
    fileMode: FileDialog.SaveFile
    defaultSuffix: "toml"
    currentFolder: StandardPaths.standardLocations(StandardPaths.HomeLocation)[0]
    selectedFile: currentFolder + "/aresta-settings.toml"
    nameFilters: [qsTr("TOML files (*.toml)"), qsTr("All files (*)")]
    onAccepted: window.showTransfer(store.exportSettings(window.localPath(selectedFile)))
  }

  FileDialog {
    id: importDialog
    title: qsTr("Import Settings")
    fileMode: FileDialog.OpenFile
    nameFilters: [qsTr("TOML files (*.toml)"), qsTr("All files (*)")]
    onAccepted: window.showTransfer(store.importSettings(window.localPath(selectedFile)))
  }

  FolderDialog {
    id: folderDialog
    title: qsTr("Add Folder")
    onAccepted: store.addFolder(window.localPath(selectedFolder))
  }

  TextEdit {
    id: clipboardHelper
    visible: false
  }

  Timer {
    id: toastTimer
    interval: 2600
    onTriggered: window.toastMessage = ""
  }

  Rectangle {
    id: toastPill
    visible: window.toastMessage !== ""
    anchors.horizontalCenter: parent.horizontalCenter
    anchors.bottom: parent.bottom
    anchors.bottomMargin: 18
    z: 25
    width: Math.min(toastLabel.implicitWidth + 28, parent.width - 32)
    height: toastLabel.height + 18
    radius: 9
    color: look.text

    Text {
      id: toastLabel
      anchors.centerIn: parent
      width: Math.min(implicitWidth, window.width - 60)
      wrapMode: Text.Wrap
      horizontalAlignment: Text.AlignHCenter
      text: window.toastMessage
      color: look.window
      font.family: look.fontFamily
      font.pixelSize: 12
    }
  }

  Shortcut {
    enabled: window.reportSheet !== ""
    sequence: "Escape"
    onActivated: window.reportSheet = ""
  }

  Rectangle {
    visible: window.reportSheet !== ""
    anchors.fill: parent
    z: 30
    color: Qt.rgba(0, 0, 0, 0.35)

    MouseArea {
      anchors.fill: parent
      onClicked: window.reportSheet = ""
    }

    Rectangle {
      id: reportCard
      anchors.horizontalCenter: parent.horizontalCenter
      y: 48
      width: Math.min(540, parent.width - 48)
      height: reportCol.implicitHeight + 36
      radius: 12
      color: look.window
      border.width: 1
      border.color: look.separator

      MouseArea {
        anchors.fill: parent
      }

      Column {
        id: reportCol
        x: 18
        y: 18
        width: parent.width - 36
        spacing: 12

        Column {
          width: parent.width
          spacing: 3

          Text {
            width: parent.width
            text: qsTr("Report copied")
            color: look.text
            font.family: look.fontFamily
            font.pixelSize: 14
            font.weight: Font.Bold
          }

          Text {
            width: parent.width
            text: qsTr("Paste it in an issue or a chat. It has no personal paths beyond ~.")
            color: look.textSecondary
            font.family: look.fontFamily
            font.pixelSize: 12
            wrapMode: Text.Wrap
          }
        }

        Rectangle {
          width: parent.width
          height: Math.min(340, Math.max(96, reportContent.implicitHeight + 24))
          radius: 8
          color: look.box
          clip: true

          Flickable {
            anchors.fill: parent
            anchors.margins: 12
            contentWidth: width
            contentHeight: reportContent.implicitHeight
            clip: true
            boundsBehavior: Flickable.StopAtBounds

            TextEdit {
              id: reportContent
              width: parent.width
              readOnly: true
              selectByMouse: true
              wrapMode: TextEdit.Wrap
              text: window.reportSheet
              color: look.text
              selectionColor: look.accent
              selectedTextColor: look.accentText
              font.family: "monospace"
              font.pixelSize: 11
            }
          }
        }

        Item {
          width: parent.width
          height: doneButton.height

          Rectangle {
            id: doneButton
            anchors.right: parent.right
            width: doneLabel.implicitWidth + 28
            height: 28
            radius: 7
            color: doneArea.pressed ? Qt.darker(look.accent, 1.1) : look.accent

            Text {
              id: doneLabel
              anchors.centerIn: parent
              text: qsTr("Done")
              color: look.accentText
              font.family: look.fontFamily
              font.pixelSize: 12
              font.weight: Font.Medium
            }

            MouseArea {
              id: doneArea
              anchors.fill: parent
              cursorShape: Qt.PointingHandCursor
              onClicked: window.reportSheet = ""
            }
          }
        }
      }
    }
  }

  Component {
    id: doctorPageView

    DoctorPage {
      ui: look
      backend: store
      onCopyReportRequested: text => window.showReport(text)
      onCopyCommandRequested: command => window.copyCommand(command)
      transfer: window.transferResult
      onExportRequested: exportDialog.open()
      onImportRequested: importDialog.open()
    }
  }

  Component {
    id: appearancePreviewRow

    AppearancePreview {
      ui: look
      backend: store
      themeTitle: window.themeTitle
      wallpaperUrl: window.fileUrl(store.currentWallpaper)
    }
  }

  Component {
    id: authorizationPreviewRow
    AuthorizationPreview {
      aresta: store.authorizationState === "on" || store.authorizationState === "external"
      ui: look
      backend: store
      wallpaperUrl: window.fileUrl(store.currentWallpaper)
    }
  }

  Component {
    id: animationPreviewRow

    AnimationPreview {
      ui: look
      backend: store
    }
  }

  Component {
    id: quakePreviewRow

    QuakePreview {
      active: window.quakeActive
      nativeWidth: Math.min(1, 2 * Math.floor(window.consoleArea / 2) / window.screen.width)
      ui: look
      backend: store
      wallpaper: window.fileUrl(store.currentWallpaper)
      panel: window.consolePanel
    }
  }

  Component {
    id: wallpaperRow

    Item {
      implicitHeight: 158

      Rectangle {
        id: picture
        x: 14
        y: 14
        width: 208
        height: 130
        radius: 8
        color: look.controlSoft
        clip: true

        RoundedImage {
          radius: 8
          anchors.fill: parent
          source: store.thumbnails >= 0 ? store.thumbnail(store.currentWallpaper, 512) : ""
          sourceSize.width: 416
          asynchronous: true
        }
      }

      Column {
        anchors.left: picture.right
        anchors.leftMargin: 16
        anchors.right: parent.right
        anchors.rightMargin: 14
        anchors.verticalCenter: picture.verticalCenter
        spacing: 4

        Text {
          width: parent.width
          elide: Text.ElideRight
          text: store.currentWallpaper === "" ? qsTr("No wallpaper") : window.pictureName(store.currentWallpaper)
          color: look.text
          font.family: look.fontFamily
          font.pixelSize: 15
          font.weight: Font.DemiBold
        }

        Text {
          width: parent.width
          elide: Text.ElideMiddle
          text: store.shortPath(store.currentWallpaper)
          color: look.textSecondary
          font.family: look.fontFamily
          font.pixelSize: 12
        }

        Text {
          topPadding: 6
          text: store.revision >= 0 && store.flag("wallpaper_keep") ? qsTr("Stays when you change the theme.") : qsTr("Light and dark show the matching wallpaper.")
          color: look.textSecondary
          font.family: look.fontFamily
          font.pixelSize: 12
        }
      }
    }
  }

  Component {
    id: sourcesView

    Column {
      id: sources
      spacing: 20
      readonly property int perRow: Math.max(1, Math.floor((width - 20 + 10) / 138))

      Repeater {
        model: store.wallpapers >= 0 && store.themeName !== "-" ? store.wallpaperSources() : []

        Column {
          id: source
          required property string modelData
          readonly property var parts: modelData.split("\t")
          readonly property var images: store.wallpapers >= 0 ? store.wallpaperImages(parts[2]) : []
          property bool expanded: false
          width: sources.width
          spacing: 8

          Item {
            width: parent.width
            height: 18

            Row {
              x: 10
              spacing: 8
              anchors.verticalCenter: parent.verticalCenter

              Text {
                text: source.parts[0]
                color: look.text
                font.family: look.fontFamily
                font.pixelSize: 13
                font.weight: Font.Bold
              }

              Text {
                text: source.parts[1] !== "" ? source.parts[1] : store.shortPath(source.parts[2]) + "/"
                color: look.textSecondary
                font.family: look.fontFamily
                font.pixelSize: 12
              }
            }

            Text {
              visible: source.images.length > sources.perRow
              anchors.right: parent.right
              anchors.rightMargin: 10
              anchors.verticalCenter: parent.verticalCenter
              text: source.expanded ? qsTr("Show Less") : qsTr("Show All (%1)").arg(source.images.length)
              color: look.accent
              font.family: look.fontFamily
              font.pixelSize: 12

              MouseArea {
                anchors.fill: parent
                cursorShape: Qt.PointingHandCursor
                onClicked: source.expanded = !source.expanded
              }
            }
          }

          Rectangle {
            width: parent.width
            height: source.images.length > 0 ? thumbs.implicitHeight + 20 : empty.implicitHeight + 32
            radius: 12
            color: look.box

            Text {
              id: empty
              visible: source.images.length === 0
              x: 14
              width: parent.width - 28
              anchors.verticalCenter: parent.verticalCenter
              wrapMode: Text.Wrap
              textFormat: Text.StyledText
              text: qsTr("Nothing here yet. Add Photo copies a picture into <tt>%1/</tt>.").arg(store.shortPath(source.parts[2]))
              color: look.textSecondary
              font.family: look.fontFamily
              font.pixelSize: 12
            }

            Flow {
              id: thumbs
              x: 10
              y: 10
              width: parent.width - 20
              spacing: 10

              Repeater {
                model: source.expanded ? source.images : source.images.slice(0, sources.perRow)

                Item {
                  id: thumb
                  required property string modelData
                  readonly property bool current: modelData === store.currentWallpaper
                  width: 128
                  height: 100

                  Rectangle {
                    x: -3
                    y: -3
                    width: 134
                    height: 86
                    radius: 10
                    color: "transparent"
                    border.width: 3
                    border.color: thumb.current ? look.accent : "transparent"
                  }

                  Rectangle {
                    width: 128
                    height: 80
                    radius: 7
                    color: look.controlSoft
                    border.width: 1
                    border.color: look.separator
                    clip: true

                    RoundedImage {
                      radius: 6
                      anchors.fill: parent
                      anchors.margins: 1
                      source: store.thumbnails >= 0 ? store.thumbnail(thumb.modelData, 256) : ""
                      sourceSize.width: 256
                      asynchronous: true
                    }
                  }

                  Text {
                    y: 84
                    width: parent.width
                    horizontalAlignment: thumb.current ? Text.AlignHCenter : Text.AlignLeft
                    elide: Text.ElideRight
                    text: window.pictureName(thumb.modelData)
                    color: thumb.current ? look.text : look.textSecondary
                    font.family: look.fontFamily
                    font.pixelSize: 11
                    font.weight: thumb.current ? Font.Bold : Font.Normal
                  }

                  MouseArea {
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: store.setWallpaper(thumb.modelData)
                  }
                }
              }
            }
          }
        }
      }

      Row {
        anchors.right: parent.right
        spacing: 8

        Repeater {
          model: [
            { label: qsTr("Add Folder…"), dialog: folderDialog },
            { label: qsTr("Add Photo…"), dialog: photoDialog }
          ]

          Rectangle {
            id: button
            required property var modelData
            width: buttonLabel.implicitWidth + 24
            height: 26
            radius: 7
            color: buttonArea.pressed ? look.control : look.controlSoft
            border.width: 1
            border.color: look.controlBorder

            Text {
              id: buttonLabel
              anchors.centerIn: parent
              text: button.modelData.label
              color: look.text
              font.family: look.fontFamily
              font.pixelSize: 13
            }

            MouseArea {
              id: buttonArea
              anchors.fill: parent
              onClicked: button.modelData.dialog.open()
            }
          }
        }
      }
    }
  }

  Component {
    id: barRow

    Item {
      id: preview
      readonly property bool shown: store.revision >= 0 && store.flag("bar_desktops")
      readonly property string position: store.revision >= 0 ? store.text("bar_desktops_position") : ""
      readonly property string style: store.revision >= 0 ? store.text("bar_desktops_style") : ""
      readonly property bool occupiedOnly: store.revision >= 0 && store.flag("bar_desktops_occupied_only")
      readonly property color ink: look.text
      implicitHeight: 174

      Timer {
        id: minute
        property date now: new Date()
        interval: 1000
        running: true
        repeat: true
        onTriggered: now = new Date()
      }

      Rectangle {
        x: 12
        y: 12
        width: parent.width - 24
        height: 150
        radius: 10
        color: look.controlSoft
        border.width: 1
        border.color: look.separator
        clip: true

        RoundedImage {
          radius: 9
          anchors.fill: parent
          anchors.margins: 1
          source: store.thumbnails >= 0 ? store.thumbnail(store.currentWallpaper, 512) : ""
          asynchronous: true
        }

        Rectangle {
          id: strip
          x: 1
          y: 1
          width: parent.width - 2
          height: 29
          topLeftRadius: 9
          topRightRadius: 9
          color: Qt.alpha(look.background, (store.revision >= 0 ? store.number("bar_opacity") : 50) / 100)

          Row {
            x: 12
            anchors.verticalCenter: parent.verticalCenter
            spacing: 14

            Rectangle {
              anchors.verticalCenter: parent.verticalCenter
              width: 13
              height: 13
              radius: 3
              color: "transparent"
              border.width: 1.3
              border.color: preview.ink
            }

            Repeater {
              model: strip.width >= 560 ? [qsTr("Ghostty"), qsTr("File"), qsTr("Edit"), qsTr("View")] : [qsTr("Ghostty")]
              Text {
                required property string modelData
                required property int index
                anchors.verticalCenter: parent.verticalCenter
                text: modelData
                color: preview.ink
                font.family: look.fontFamily
                font.pixelSize: 12
                font.letterSpacing: index === 0 ? 0.15 : 0
                font.weight: index === 0 ? Font.DemiBold : Font.Normal
              }
            }

            Desktops {
              visible: preview.shown && preview.position === "menus"
              anchors.verticalCenter: parent.verticalCenter
              ui: look
              ink: preview.ink
              items: window.previewDesktops
              style: preview.style
              occupiedOnly: preview.occupiedOnly
            }
          }

          Desktops {
            visible: preview.shown && preview.position === "center"
            anchors.centerIn: parent
            ui: look
            ink: preview.ink
            items: window.previewDesktops
            style: preview.style
            occupiedOnly: preview.occupiedOnly
          }

          Row {
            anchors.right: parent.right
            anchors.rightMargin: 12
            anchors.verticalCenter: parent.verticalCenter
            spacing: 16

            Desktops {
              visible: preview.shown && preview.position === "status"
              anchors.verticalCenter: parent.verticalCenter
              ui: look
              ink: preview.ink
              items: window.previewDesktops
              style: preview.style
              occupiedOnly: preview.occupiedOnly
            }

            Shape {
              anchors.verticalCenter: parent.verticalCenter
              width: 16
              height: 12
              preferredRendererType: Shape.CurveRenderer
              ShapePath {
                strokeColor: preview.ink
                strokeWidth: 1.5
                fillColor: "transparent"
                capStyle: ShapePath.RoundCap
                PathSvg { path: "M1 4.5 Q8 -1.5 15 4.5 M3.5 7 Q8 3.5 12.5 7 M6 9.5 Q8 8 10 9.5" }
              }
            }

            Rectangle {
              anchors.verticalCenter: parent.verticalCenter
              width: 18
              height: 9
              radius: 2.5
              color: "transparent"
              border.width: 1.2
              border.color: preview.ink

              Rectangle { x: 2; y: 2; width: 10; height: 5; radius: 1; color: preview.ink }
            }

            Text {
              anchors.verticalCenter: parent.verticalCenter
              text: Qt.formatDateTime(minute.now, store.revision >= 0 ? store.text("clock_format") : "")
              color: preview.ink
              font.family: look.fontFamily
              font.pixelSize: 12
            }
          }
        }
      }
    }
  }

  Component {
    id: dockRow

    Item {
      id: dockPreview
      readonly property bool on: store.revision >= 0 && store.pluginEnabled(window.dockPlugin)
      readonly property bool autohide: store.revision >= 0 && store.flag("dock_autohide")
      readonly property bool indicators: store.revision >= 0 && store.flag("dock_indicators")
      readonly property bool recents: store.revision >= 0 && store.flag("dock_recents")
      readonly property bool magnify: store.revision >= 0 && store.flag("dock_magnification")
      readonly property real tile: (store.revision >= 0 ? store.number("dock_size") : 58) * 0.5
      readonly property bool darkBg: look.background.hslLightness < 0.5
      readonly property var tiles: ["#8e8e93", "#0a7aff", "#30a8c8", "#34c759", "#ff9f0a"].concat(recents ? ["", "#af52de", "#ff375f"] : []).concat(["", "#d1d1d6", "#aeaeb2"])
      implicitHeight: 174

      Rectangle {
        x: 12
        y: 12
        width: parent.width - 24
        height: 150
        radius: 10
        color: look.controlSoft
        border.width: 1
        border.color: look.separator
        clip: true

        RoundedImage {
          radius: 9
          anchors.fill: parent
          anchors.margins: 1
          source: store.thumbnails >= 0 ? store.thumbnail(store.currentWallpaper, 512) : ""
          asynchronous: true
        }

        Rectangle {
          id: dockPanel
          anchors.horizontalCenter: parent.horizontalCenter
          y: parent.height - height - 4 + (dockPreview.autohide ? height - 5 : 0)
          width: dockTiles.width + 10
          height: dockPreview.tile + 12
          radius: Math.min(13, Math.round(height * 0.32))
          color: dockPreview.darkBg ? Qt.rgba(52 / 255, 52 / 255, 56 / 255, 0.5) : Qt.rgba(246 / 255, 246 / 255, 246 / 255, 0.5)
          border.width: 1
          border.color: dockPreview.darkBg ? Qt.rgba(1, 1, 1, 0.16) : Qt.rgba(1, 1, 1, 0.6)
          opacity: dockPreview.on ? 1 : 0.35

          Behavior on y { NumberAnimation { duration: 180; easing.type: Easing.OutCubic } }

          Row {
            id: dockTiles
            x: 5
            y: 3
            spacing: Math.round(dockPreview.tile * 0.14)

            Repeater {
              model: dockPreview.tiles

              Item {
                id: dockTile
                required property string modelData
                required property int index
                readonly property real grow: dockPreview.magnify ? ([1, 1.15, 1.4, 1.15][index] || 1) : 1
                width: modelData === "" ? 1 : dockPreview.tile * grow
                height: dockPreview.tile + 7

                Rectangle {
                  width: parent.width
                  height: dockTile.modelData === "" ? dockPreview.tile * 0.84 : parent.width
                  y: dockTile.modelData === "" ? dockPreview.tile * 0.08 : dockPreview.tile - height
                  radius: dockTile.modelData === "" ? 0 : width * 0.22
                  color: dockTile.modelData === "" ? (dockPreview.darkBg ? Qt.rgba(1, 1, 1, 0.24) : Qt.rgba(0, 0, 0, 0.2)) : dockTile.modelData
                }

                Rectangle {
                  visible: dockPreview.indicators && (dockTile.index === 1 || dockTile.index === 3)
                  anchors.horizontalCenter: parent.horizontalCenter
                  y: dockPreview.tile + 2
                  width: 3
                  height: 3
                  radius: 1.5
                  color: dockPreview.darkBg ? Qt.rgba(1, 1, 1, 0.85) : Qt.rgba(0, 0, 0, 0.74)
                }
              }
            }
          }
        }
      }
    }
  }

  Component {
    id: titleBarsRow

    Item {
      implicitHeight: 280

      Rectangle {
        id: desk
        x: 12
        y: 12
        width: parent.width - 24
        height: 256
        radius: 10
        color: look.controlSoft
        border.width: 1
        border.color: look.separator
        clip: true

        RoundedImage {
          radius: 9
          anchors.fill: parent
          anchors.margins: 1
          source: window.fileUrl(store.currentWallpaper)
          sourceSize.width: 1400
          asynchronous: true
        }

        Repeater {
          model: [
            { focused: false, title: qsTr("Files"), x: 0.06, y: 10, width: 0.5, height: 124 },
            { focused: true, title: qsTr("Terminal"), x: 0.4, y: 42, width: 0.54, height: 124 }
          ]

          WindowFrame {
            required property var modelData
            ui: look
            backend: store
            focused: modelData.focused
            title: modelData.title
            x: Math.round(desk.width * modelData.x)
            y: modelData.y
            width: Math.round(desk.width * modelData.width)
            height: modelData.height
          }
        }
      }
    }
  }

  Component {
    id: searchRow

    Item {
      id: spot
      readonly property bool aresta: store.revision >= 0 && store.pluginEnabled(window.searchPlugin)
      readonly property real size: store.revision >= 0 ? Math.max(80, Math.min(150, store.number("search_size"))) / 100 : 1
      readonly property bool accentRows: store.revision >= 0 && store.text("search_selection") === "accent"
      readonly property bool filters: store.revision >= 0 && store.flag("search_filters")
      readonly property bool list: store.revision >= 0 && store.flag("search_menu_on_open")
      readonly property bool footer: store.revision >= 0 && store.flag("search_shortcuts")
      readonly property bool translucent: store.revision >= 0 && store.flag("panels_translucent")
      readonly property bool blur: store.revision >= 0 && store.checkRevision >= 0 && store.effectiveFlag("panels_blur")
      readonly property real panelAlpha: Math.max(0.3, Math.min(1, (store.revision >= 0 ? store.number("panels_opacity") : 70) / 100))
      readonly property real effectiveAlpha: blur
        ? 0.55 + Math.max(0, Math.min(1, (panelAlpha - 0.3) / 0.7)) * 0.2
        : 0.84 + Math.max(0, Math.min(1, (panelAlpha - 0.3) / 0.7)) * 0.15
      readonly property real rounding: store.revision >= 0 && store.flag("corners_enabled") ? store.number("window_rounding") : 0
      readonly property real zoom: 0.5
      readonly property real gaps: 5
      readonly property real screenHeight: desk.height / zoom
      readonly property var items: window.previewMenu
      readonly property color activeBorder: {
        var list = store.themePalette(store.themeName)
        for (var i = 0; i < list.length; i++) {
          var parts = list[i].split("|")
          if (parts[0] === "hyprland_active_border") return parts[1]
        }
        return look.foreground
      }
      implicitHeight: 304

      function fold(count, row, gap, peek, available) {
        function total(rows) { return rows * row + (rows - 1) * gap }
        if (total(count) <= available) return total(count)
        var full = 0
        while (full < count && total(full + 1) <= available) full++
        while (full > 1 && total(full) + gap + peek > available) full--
        return full < 1 ? Math.max(available, row) : total(full) + gap + peek
      }

      Rectangle {
        id: desk
        x: 12
        y: 12
        width: parent.width - 24
        height: 280
        radius: 10
        color: look.controlSoft
        border.width: 1
        border.color: look.separator
        clip: true

        RoundedImage {
          id: spotWallpaper
          radius: 9
          anchors.fill: parent
          anchors.margins: 1
          source: window.fileUrl(store.currentWallpaper)
          sourceSize.width: 1400
          asynchronous: true
        }

        Item {
          id: card
          visible: spot.aresta
          readonly property real unit: spot.size * spot.zoom
          readonly property bool light: look.background.hslLightness > 0.5
          readonly property color ink: look.foreground
          readonly property color line: Qt.alpha(ink, light ? 0.1 : 0.12)
          readonly property color accentInk: look.accent.hslLightness > 0.6 ? "#000000" : "#ffffff"
          readonly property color rowFill: spot.accentRows ? look.accent : Qt.alpha(light ? "#000000" : "#ffffff", light ? 0.12 : 0.15)
          readonly property color rowInk: spot.accentRows ? accentInk : ink
          readonly property bool divider: spot.filters || spot.list
          readonly property real header: 56 * spot.size
          readonly property real filterBar: spot.filters ? 46 * spot.size : 0
          readonly property real footerBar: spot.footer ? 32 * spot.size : 0
          readonly property real margin: 8 * spot.size
          readonly property real row: 56 * spot.size
          readonly property real peek: Math.round(row * 0.55)
          readonly property real chrome: header + filterBar + footerBar + (spot.footer ? 1 : 0) + (divider ? 1 : 0) + (spot.list ? margin * 2 : 0)
          readonly property real offset: Math.max(spot.gaps, Math.round(spot.screenHeight * 0.2))
          readonly property real rowsHeight: spot.fold(spot.items.length, row, 0, peek,
            Math.min(spot.screenHeight - spot.gaps - offset - chrome, row * 7 + peek, Math.round(spot.screenHeight * 0.7)))
          x: (desk.width - width) / 2
          y: offset * spot.zoom
          width: Math.min(640 * unit, desk.width - 2 * spot.gaps * spot.zoom)
          height: Math.min(chrome + (spot.list ? rowsHeight : 0), spot.screenHeight - 2 * spot.gaps) * spot.zoom

          function px(points) { return points * unit }

          FrostedBackdrop {
            anchors.fill: parent
            radius: card.px(25)
            source: spotWallpaper
            visible: spot.translucent && spot.blur
          }

          Rectangle {
            anchors.fill: parent
            radius: card.px(25)
            color: spot.translucent ? Qt.alpha(look.background, spot.effectiveAlpha) : look.background
            border.width: 1
            border.color: spot.translucent ? (card.light ? Qt.rgba(0, 0, 0, 0.14) : Qt.rgba(1, 1, 1, 0.22)) : card.line
          }

          Column {
            anchors.fill: parent

            Item {
              width: parent.width
              height: card.header * spot.zoom

              Text {
                id: glyph
                x: card.px(16)
                anchors.verticalCenter: parent.verticalCenter
                text: ""
                color: card.ink
                opacity: 0.55
                font.family: look.fontFamily
                font.pixelSize: card.px(22)
              }

              Text {
                anchors.left: glyph.right
                anchors.leftMargin: 10 * spot.zoom
                anchors.verticalCenter: parent.verticalCenter
                text: qsTr("Search...")
                color: card.ink
                opacity: 0.4
                font.family: look.fontFamily
                font.pixelSize: card.px(26)
              }
            }

            Rectangle {
              visible: card.divider
              x: card.px(16)
              width: parent.width - 2 * x
              height: 1
              color: card.line
            }

            Item {
              visible: spot.filters
              width: parent.width
              height: card.filterBar * spot.zoom

              Row {
                x: card.px(14)
                anchors.verticalCenter: parent.verticalCenter
                spacing: card.px(8)

                Repeater {
                  model: spot.items.filter(function(item) { return item.menu || item.provider })

                  Rectangle {
                    id: filter
                    required property var modelData
                    width: card.px(32)
                    height: width
                    radius: width / 2
                    color: Qt.alpha(card.ink, 0.08)

                    Text {
                      anchors.centerIn: parent
                      text: filter.modelData.icon
                      color: card.ink
                      font.family: look.fontFamily
                      font.pixelSize: card.px(16)
                    }
                  }
                }
              }
            }

            Item {
              visible: spot.list
              width: parent.width
              height: (card.rowsHeight + card.margin * 2) * spot.zoom

              Item {
                id: cardRows
                anchors.fill: parent
                anchors.margins: card.margin * spot.zoom
                clip: true

                Column {
                  width: parent.width

                  Repeater {
                    model: spot.items

                    Rectangle {
                      id: cardEntry
                      required property var modelData
                      required property int index
                      readonly property bool current: index === 0
                      readonly property color ink: current ? card.rowInk : card.ink
                      width: cardRows.width
                      height: card.row * spot.zoom
                      radius: card.px(14)
                      color: current ? card.rowFill : "transparent"

                      Text {
                        id: entryIcon
                        x: card.px(10)
                        width: card.px(32)
                        anchors.verticalCenter: parent.verticalCenter
                        horizontalAlignment: Text.AlignHCenter
                        text: cardEntry.modelData.icon
                        color: cardEntry.ink
                        font.family: look.fontFamily
                        font.pixelSize: card.px(20)
                      }

                      Text {
                        anchors.left: entryIcon.right
                        anchors.leftMargin: card.px(10)
                        anchors.verticalCenter: parent.verticalCenter
                        text: cardEntry.modelData.label
                        color: cardEntry.ink
                        font.family: look.fontFamily
                        font.pixelSize: card.px(18)
                      }

                      Row {
                        visible: cardEntry.current
                        anchors.right: parent.right
                        anchors.rightMargin: card.px(12)
                        anchors.verticalCenter: parent.verticalCenter
                        spacing: card.px(6)

                        Text {
                          anchors.verticalCenter: parent.verticalCenter
                          text: cardEntry.modelData.menu || cardEntry.modelData.provider ? qsTr("Open") : qsTr("Run")
                          color: cardEntry.ink
                          opacity: 0.7
                          font.family: look.fontFamily
                          font.pixelSize: card.px(13)
                        }

                        Rectangle {
                          anchors.verticalCenter: parent.verticalCenter
                          width: card.px(20)
                          height: width
                          radius: card.px(5)
                          color: spot.accentRows ? Qt.alpha(cardEntry.ink, 0.14) : card.light ? "#ffffff" : Qt.alpha("#ffffff", 0.12)

                          Text {
                            anchors.centerIn: parent
                            text: "↵"
                            color: cardEntry.ink
                            opacity: !spot.accentRows && card.light ? 0.6 : 1
                            font.family: look.fontFamily
                            font.pixelSize: card.px(13)
                          }
                        }
                      }

                      Text {
                        visible: !cardEntry.current && cardEntry.modelData.menu
                        anchors.right: parent.right
                        anchors.rightMargin: card.px(10)
                        anchors.verticalCenter: parent.verticalCenter
                        text: "›"
                        color: cardEntry.ink
                        opacity: 0.45
                        font.family: look.fontFamily
                        font.pixelSize: card.px(18)
                      }
                    }
                  }
                }
              }

              Rectangle {
                visible: spot.items.length * card.row > card.rowsHeight + 1
                x: cardRows.x + cardRows.width + (cardRows.x - width) / 2
                y: cardRows.y
                width: card.px(3)
                height: cardRows.height * card.rowsHeight / (spot.items.length * card.row)
                radius: width / 2
                color: Qt.alpha(card.ink, 0.3)
              }
            }

            Rectangle {
              visible: spot.footer
              width: parent.width
              height: 1
              color: card.line
            }

            Item {
              visible: spot.footer
              width: parent.width
              height: card.footerBar * spot.zoom

              Row {
                anchors.right: parent.right
                anchors.rightMargin: card.px(16)
                anchors.verticalCenter: parent.verticalCenter
                spacing: card.px(16)

                Repeater {
                  model: spot.list ? ["⌃1–9 filter", "esc close", "↵ open"] : ["⌃1–9 filter", "esc close"]

                  Text {
                    required property string modelData
                    text: modelData
                    color: card.ink
                    opacity: 0.5
                    font.family: look.fontFamily
                    font.pixelSize: card.px(13)
                  }
                }
              }
            }
          }
        }

        Rectangle {
          visible: !spot.aresta
          anchors.fill: parent
          anchors.margins: 1
          radius: 9
          color: Qt.alpha(look.background, 0.5)
        }

        Rectangle {
          id: stock
          visible: !spot.aresta
          readonly property real padding: 18
          readonly property real header: 34
          readonly property real row: 50
          readonly property real gap: 3
          readonly property real rowsHeight: spot.fold(spot.items.length, row, gap, Math.round(row * 0.55),
            Math.min(spot.screenHeight - 2 * spot.gaps - 2 * padding - header - 6, Math.round(spot.screenHeight * 0.7)))
          anchors.centerIn: parent
          width: 300 * spot.zoom
          height: Math.min(2 * padding + header + 6 + rowsHeight, spot.screenHeight - 2 * spot.gaps) * spot.zoom
          radius: spot.rounding * spot.zoom
          color: look.background
          border.width: 1
          border.color: spot.activeBorder

          Column {
            x: stock.padding * spot.zoom
            y: x
            width: parent.width - 2 * x
            spacing: 6 * spot.zoom

            Text {
              height: stock.header * spot.zoom
              verticalAlignment: Text.AlignVCenter
              text: qsTr("Go…")
              color: look.foreground
              opacity: 0.58
              font.family: "monospace"
              font.pixelSize: 16 * spot.zoom
            }

            Item {
              width: parent.width
              height: stock.rowsHeight * spot.zoom
              clip: true

              Column {
                width: parent.width
                spacing: stock.gap * spot.zoom

                Repeater {
                  model: spot.items

                  Rectangle {
                    id: line
                    required property var modelData
                    required property int index
                    readonly property color ink: index === 0 ? look.accent : look.foreground
                    width: parent.width
                    height: stock.row * spot.zoom
                    radius: spot.rounding * spot.zoom
                    color: index === 0 ? Qt.alpha(look.foreground, 0.08) : "transparent"

                    Text {
                      id: lineIcon
                      x: 8 * spot.zoom
                      width: 36 * spot.zoom
                      anchors.verticalCenter: parent.verticalCenter
                      horizontalAlignment: Text.AlignHCenter
                      text: line.modelData.icon
                      color: line.ink
                      font.family: "monospace"
                      font.pixelSize: 18 * spot.zoom
                    }

                    Text {
                      anchors.left: lineIcon.right
                      anchors.leftMargin: 6 * spot.zoom
                      anchors.verticalCenter: parent.verticalCenter
                      text: line.modelData.label
                      color: line.ink
                      font.family: "monospace"
                      font.pixelSize: 16 * spot.zoom
                      font.weight: Font.Medium
                    }

                    Text {
                      visible: line.modelData.menu
                      anchors.right: parent.right
                      anchors.rightMargin: 8 * spot.zoom
                      anchors.verticalCenter: parent.verticalCenter
                      text: "›"
                      color: line.ink
                      opacity: 0.36
                      font.family: "monospace"
                      font.pixelSize: 16 * spot.zoom
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  Component {
    id: switcherRow

    Item {
      id: switcher
      readonly property bool aresta: store.revision >= 0 && store.flag("switcher_enabled")
      readonly property bool translucent: store.revision >= 0 && store.flag("panels_translucent")
      readonly property bool blur: store.revision >= 0 && store.checkRevision >= 0 && store.effectiveFlag("panels_blur")
      readonly property real panelAlpha: {
        var alpha = Math.max(0.3, Math.min(1, (store.revision >= 0 ? store.number("panels_opacity") : 70) / 100))
        return blur ? Math.max(0.5, alpha) : alpha
      }
      readonly property bool darkBg: look.background.hslLightness < 0.5
      readonly property color surface: look.mix(0.1)
      readonly property var apps: window.previewApps
      readonly property int selected: 1
      readonly property real padding: 26
      readonly property real paddingTop: 27
      readonly property real cell: 102
      readonly property real gap: 14
      readonly property real naturalWidth: padding * 2 + apps.length * cell + (apps.length - 1) * gap
      readonly property real zoom: Math.min(0.7, (desk.width - 40) / naturalWidth)
      implicitHeight: 214

      function px(points) { return points * zoom }

      Rectangle {
        id: desk
        x: 12
        y: 12
        width: parent.width - 24
        height: 190
        radius: 10
        color: look.controlSoft
        border.width: 1
        border.color: look.separator
        clip: true

        RoundedImage {
          id: switcherWallpaper
          radius: 9
          anchors.fill: parent
          anchors.margins: 1
          source: window.fileUrl(store.currentWallpaper)
          sourceSize.width: 1400
          asynchronous: true
        }

        Rectangle {
          id: strip
          anchors.centerIn: parent
          width: switcher.px(switcher.naturalWidth)
          height: switcher.px(156)
          radius: switcher.px(47)
          color: switcher.translucent ? Qt.alpha(switcher.surface, switcher.panelAlpha) : switcher.surface
          border.width: 1
          border.color: switcher.translucent ? (switcher.darkBg ? Qt.rgba(1, 1, 1, 0.22) : Qt.rgba(0, 0, 0, 0.14)) : Qt.alpha(look.text, 0.12)

          FrostedBackdrop {
            z: -1
            anchors.fill: parent
            radius: parent.radius
            source: switcherWallpaper
            visible: switcher.translucent && switcher.blur
          }

          Rectangle {
            anchors.fill: parent
            anchors.margins: 1
            radius: parent.radius - 1
            visible: switcher.translucent
            gradient: Gradient {
              GradientStop { position: 0.0; color: Qt.rgba(1, 1, 1, switcher.darkBg ? 0.07 : 0.22) }
              GradientStop { position: 0.45; color: "transparent" }
            }
          }

          Repeater {
            model: switcher.apps

            Item {
              id: slot
              required property var modelData
              required property int index
              x: switcher.px(switcher.padding + index * (switcher.cell + switcher.gap))
              y: switcher.px(switcher.paddingTop)
              width: switcher.px(switcher.cell)
              height: width

              Rectangle {
                anchors.fill: parent
                radius: switcher.px(27)
                visible: slot.index === switcher.selected
                color: Qt.alpha(look.text, 0.28)
              }

              Rectangle {
                anchors.centerIn: parent
                width: switcher.px(78)
                height: width
                radius: switcher.px(18)
                border.width: 1
                border.color: Qt.rgba(0, 0, 0, 0.12)
                gradient: Gradient {
                  GradientStop { position: 0.0; color: slot.modelData.top }
                  GradientStop { position: 1.0; color: slot.modelData.bottom }
                }

                Text {
                  anchors.centerIn: parent
                  text: slot.modelData.glyph
                  color: "#ffffff"
                  font.family: look.fontFamily
                  font.pixelSize: switcher.px(40)
                }
              }
            }
          }

          Text {
            readonly property real center: switcher.px(switcher.padding + switcher.selected * (switcher.cell + switcher.gap) + switcher.cell / 2)
            x: center - width / 2
            y: switcher.px(switcher.paddingTop + switcher.cell + 17) - baselineOffset
            text: switcher.apps[switcher.selected].name
            color: look.text
            font.family: look.fontFamily
            font.pixelSize: switcher.px(13)
            font.weight: Font.DemiBold
          }
        }

        Rectangle {
          visible: !switcher.aresta
          anchors.fill: parent
          anchors.margins: 1
          radius: 9
          color: Qt.alpha(look.background, 0.5)
        }
      }
    }
  }

  Component {
    id: ccRow

    Item {
      id: ccPreview
      readonly property int tick: store.revision
      readonly property bool on: tick >= 0 && store.flag("control_center_enabled")
      readonly property bool halo: tick >= 0 && store.flag("control_center_halo")
      readonly property bool translucent: tick >= 0 && store.flag("panels_translucent")
      readonly property bool blur: tick >= 0 && store.checkRevision >= 0 && store.effectiveFlag("panels_blur")
      readonly property real panelAlpha: Math.max(0.3, Math.min(1, (tick >= 0 ? store.number("panels_opacity") : 70) / 100))
      readonly property bool darkBg: look.background.hslLightness < 0.5
      readonly property real effectiveAlpha: {
        var t = Math.max(0, Math.min(1, (panelAlpha - 0.3) / 0.7))
        return blur ? 0.55 + t * 0.2 : 0.84 + t * 0.15
      }
      readonly property color pillBg: translucent
        ? Qt.alpha(darkBg ? Qt.lighter(look.background, 1.35) : look.background, effectiveAlpha)
        : (halo ? (darkBg ? Qt.lighter(look.background, 1.35) : Qt.darker(look.background, 1.04)) : look.background)
      readonly property color pillBorder: darkBg ? Qt.rgba(1, 1, 1, 0.22) : Qt.rgba(0, 0, 0, 0.12)
      readonly property color ink: look.text
      readonly property var barIcons: {
        var all = [
          { key: "cc_bar_network", path: "M1 4.5 Q8 -1.5 15 4.5 M3.5 7 Q8 3.5 12.5 7 M6 9.5 Q8 8 10 9.5" },
          { key: "cc_bar_bluetooth", path: "M5 3 L11 9 L8 11.5 V0.5 L11 3 L5 9" },
          { key: "cc_bar_audio", path: "M2 4.5 H4.5 L8 1.5 V10.5 L4.5 7.5 H2 Z M10.5 4 Q12 6 10.5 8 M12.5 2.5 Q15 6 12.5 9.5" },
          { key: "cc_bar_monitor", path: "M1 6.5 H4.5 L6.5 2 L9.5 10.5 L11.5 6.5 H15" },
          { key: "cc_bar_power", path: "M2.5 2.5 H11.5 Q13 2.5 13 4 V8 Q13 9.5 11.5 9.5 H2.5 Q1 9.5 1 8 V4 Q1 2.5 2.5 2.5 Z M15 5 V7 M3.5 5 H9 V7 H3.5 Z" }
        ]
        return all.filter(function(item) {
          if (item.key === "cc_bar_power" && !window.battery) return false
          return ccPreview.tick >= 0 && (!ccPreview.on || store.flag(item.key))
        })
      }
      function has(key) { return tick >= 0 && store.flag(key) }
      implicitHeight: 278

      Timer {
        id: ccMinute
        property date now: new Date()
        interval: 1000
        running: true
        repeat: true
        onTriggered: now = new Date()
      }

      Rectangle {
        x: 12
        y: 12
        width: parent.width - 24
        height: 254
        radius: 10
        color: look.controlSoft
        border.width: 1
        border.color: look.separator
        clip: true

        RoundedImage {
          id: ccWallpaper
          radius: 9
          anchors.fill: parent
          anchors.margins: 1
          source: window.fileUrl(store.currentWallpaper)
          sourceSize.width: 1400
          asynchronous: true
        }

        Rectangle {
          x: 1
          y: 1
          width: parent.width - 2
          height: 29
          color: Qt.alpha(look.background, (ccPreview.tick >= 0 ? store.number("bar_opacity") : 50) / 100)

          Text {
            x: 12
            anchors.verticalCenter: parent.verticalCenter
            text: qsTr("Ghostty")
            color: ccPreview.ink
            font.family: look.fontFamily
            font.pixelSize: 12
            font.letterSpacing: 0.15
            font.weight: Font.DemiBold
          }

          Row {
            anchors.right: parent.right
            anchors.rightMargin: 12
            anchors.verticalCenter: parent.verticalCenter
            spacing: 14

            Repeater {
              model: ccPreview.barIcons
              Shape {
                id: ccIcon
                required property var modelData
                anchors.verticalCenter: parent.verticalCenter
                width: 16
                height: 12
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                  strokeColor: ccPreview.ink
                  strokeWidth: 1.4
                  fillColor: "transparent"
                  capStyle: ShapePath.RoundCap
                  joinStyle: ShapePath.RoundJoin
                  PathSvg { path: ccIcon.modelData.path }
                }
              }
            }

            Item {
              visible: ccPreview.on
              anchors.verticalCenter: parent.verticalCenter
              width: 16
              height: 13

              Repeater {
                model: 2
                Rectangle {
                  required property int index
                  y: index * 7
                  width: 16
                  height: 6
                  radius: 3
                  color: "transparent"
                  border.width: 1.2
                  border.color: ccPreview.ink
                  Rectangle { x: parent.index === 0 ? 10.5 : 2.5; y: 1.5; width: 3; height: 3; radius: 1.5; color: ccPreview.ink }
                }
              }
            }

            Text {
              anchors.verticalCenter: parent.verticalCenter
              text: Qt.formatDateTime(ccMinute.now, ccPreview.tick >= 0 ? store.text("clock_format") : "")
              color: ccPreview.ink
              font.family: look.fontFamily
              font.pixelSize: 12
            }
          }
        }

        Rectangle {
          visible: ccPreview.on
          anchors.right: parent.right
          anchors.rightMargin: 10
          y: 35
          width: 166 + (ccPreview.halo ? 12 : 0)
          height: Math.min(parent.height - 43, ccBody.implicitHeight + (ccPreview.halo ? 12 : 0))
          radius: ccPreview.halo ? 18 : 0
          color: !ccPreview.halo
            ? "transparent"
            : ccPreview.translucent
              ? Qt.alpha(look.background, Math.max(0.24, Math.min(0.55, ccPreview.panelAlpha * 0.48)))
              : look.background
          border.width: ccPreview.halo ? 1 : 0
          border.color: ccPreview.translucent ? (ccPreview.darkBg ? Qt.rgba(1, 1, 1, 0.16) : Qt.rgba(0, 0, 0, 0.12)) : look.separator

          Column {
            id: ccBody
            x: ccPreview.halo ? 6 : 0
            y: ccPreview.halo ? 6 : 0
            width: 166
            spacing: 5

            Row {
              visible: ccPreview.has("cc_wifi") || ccPreview.has("cc_bluetooth") || ccPreview.has("cc_media")
              width: ccBody.width
              spacing: 6

              Column {
                id: ccLinkStack
                readonly property int linkCount: (ccPreview.has("cc_wifi") ? 1 : 0) + (ccPreview.has("cc_bluetooth") ? 1 : 0)
                visible: linkCount > 0
                width: ccPreview.has("cc_media") ? 80 : ccBody.width
                spacing: 6

                Repeater {
                  model: [
                    { key: "cc_wifi", name: qsTr("Wi-Fi"), on: true },
                    { key: "cc_bluetooth", name: qsTr("Bluetooth"), on: true }
                  ].filter(function(item) { return ccPreview.has(item.key) })

                  Rectangle {
                    id: ccLinkPill
                    required property var modelData
                    width: ccLinkStack.width
                    height: ccPreview.has("cc_media") ? (ccLinkStack.linkCount === 1 ? 80 : 37) : 28
                    radius: Math.min(height / 2, 18)
                    color: ccPreview.pillBg
                    border.width: 1
                    border.color: ccPreview.pillBorder

                    FrostedBackdrop {
                      z: -1
                      anchors.fill: parent
                      radius: parent.radius
                      source: ccWallpaper
                      visible: ccPreview.translucent && ccPreview.blur
                    }

                    Rectangle {
                      id: ccLinkDot
                      x: 5
                      anchors.verticalCenter: parent.verticalCenter
                      width: 18
                      height: 18
                      radius: 9
                      color: ccLinkPill.modelData.on ? (ccPreview.darkBg ? "#ffffff" : look.accent) : look.control
                    }

                    Text {
                      anchors.left: ccLinkDot.right
                      anchors.leftMargin: 5
                      anchors.right: parent.right
                      anchors.rightMargin: 6
                      anchors.verticalCenter: parent.verticalCenter
                      elide: Text.ElideRight
                      text: ccLinkPill.modelData.name
                      color: look.text
                      font.family: look.fontFamily
                      font.pixelSize: 9
                      font.weight: Font.DemiBold
                    }
                  }
                }
              }

              Rectangle {
                visible: ccPreview.has("cc_media")
                width: 80
                height: 80
                radius: 13
                color: ccPreview.pillBg
                border.width: 1
                border.color: ccPreview.pillBorder

                FrostedBackdrop {
                  z: -1
                  anchors.fill: parent
                  radius: parent.radius
                  source: ccWallpaper
                  visible: ccPreview.translucent && ccPreview.blur
                }

                Rectangle {
                  x: 7
                  y: 7
                  width: 20
                  height: 20
                  radius: 5
                  gradient: Gradient {
                    orientation: Gradient.Horizontal
                    GradientStop { position: 0.0; color: look.accent }
                    GradientStop { position: 0.6; color: "#db34f2" }
                    GradientStop { position: 1.0; color: "#ff9230" }
                  }
                }

                Text {
                  x: 7
                  y: 31
                  width: parent.width - 14
                  elide: Text.ElideRight
                  text: qsTr("Now Playing")
                  color: look.text
                  font.family: look.fontFamily
                  font.pixelSize: 9
                  font.weight: Font.DemiBold
                }

                Row {
                  anchors.horizontalCenter: parent.horizontalCenter
                  anchors.bottom: parent.bottom
                  anchors.bottomMargin: 7
                  spacing: 8

                  Repeater {
                    model: 3
                    Rectangle {
                      width: 5
                      height: 5
                      radius: 2.5
                      color: look.text
                      opacity: 0.72
                    }
                  }
                }
              }
            }

            Row {
              width: ccBody.width
              spacing: 5

              Rectangle {
                visible: ccPreview.has("cc_focus")
                width: ccBody.width - 66
                height: 28
                radius: 14
                color: ccPreview.pillBg
                border.width: 1
                border.color: ccPreview.pillBorder

                FrostedBackdrop {
                  z: -1
                  anchors.fill: parent
                  radius: parent.radius
                  source: ccWallpaper
                  visible: ccPreview.translucent && ccPreview.blur
                }

                Rectangle {
                  id: ccFocusDot
                  x: 5
                  anchors.verticalCenter: parent.verticalCenter
                  width: 18
                  height: 18
                  radius: 9
                  color: look.control
                }

                Text {
                  anchors.left: ccFocusDot.right
                  anchors.leftMargin: 5
                  anchors.right: parent.right
                  anchors.rightMargin: 6
                  anchors.verticalCenter: parent.verticalCenter
                  elide: Text.ElideRight
                  text: qsTr("Focus")
                  color: look.text
                  font.family: look.fontFamily
                  font.pixelSize: 9
                  font.weight: Font.DemiBold
                }
              }

              Item {
                visible: !ccPreview.has("cc_focus")
                width: ccBody.width - 66
                height: 28
              }

              Rectangle {
                width: 28
                height: 28
                radius: 14
                color: ccPreview.darkBg ? "#ffffff" : ccPreview.pillBg
                border.width: 1
                border.color: ccPreview.darkBg ? Qt.rgba(1, 1, 1, 0.95) : ccPreview.pillBorder

                FrostedBackdrop {
                  z: -1
                  anchors.fill: parent
                  radius: parent.radius
                  source: ccWallpaper
                  visible: ccPreview.translucent && ccPreview.blur
                }

                Item {
                  anchors.centerIn: parent
                  width: 10
                  height: 10
                  Rectangle {
                    anchors.fill: parent
                    radius: 5
                    color: "transparent"
                    border.width: 1.2
                    border.color: ccPreview.darkBg ? "#16181c" : look.text
                  }
                  Item {
                    x: 5
                    width: 5
                    height: 10
                    clip: true
                    Rectangle {
                      x: -5
                      width: 10
                      height: 10
                      radius: 5
                      color: ccPreview.darkBg ? "#16181c" : look.text
                    }
                  }
                }
              }

              Rectangle {
                width: 28
                height: 28
                radius: 14
                color: ccPreview.pillBg
                border.width: 1
                border.color: ccPreview.pillBorder

                FrostedBackdrop {
                  z: -1
                  anchors.fill: parent
                  radius: parent.radius
                  source: ccWallpaper
                  visible: ccPreview.translucent && ccPreview.blur
                }

                Rectangle {
                  anchors.centerIn: parent
                  width: 8
                  height: 8
                  radius: 4
                  color: look.text
                  opacity: 0.78
                }
              }
            }

            Repeater {
              model: [
                { key: "cc_display", name: qsTr("Display"), level: 0.72 },
                { key: "cc_sound", name: qsTr("Sound"), level: 0.56 }
              ].filter(function(item) { return ccPreview.has(item.key) })

              Rectangle {
                id: ccSlide
                required property var modelData
                width: ccBody.width
                height: 31
                radius: 14
                color: ccPreview.pillBg
                border.width: 1
                border.color: ccPreview.pillBorder

                FrostedBackdrop {
                  z: -1
                  anchors.fill: parent
                  radius: parent.radius
                  source: ccWallpaper
                  visible: ccPreview.translucent && ccPreview.blur
                }

                Text {
                  x: 9
                  y: 5
                  text: ccSlide.modelData.name
                  color: look.text
                  font.family: look.fontFamily
                  font.pixelSize: 9
                  font.weight: Font.DemiBold
                }

                Rectangle {
                  x: 9
                  y: 20
                  width: parent.width - 18
                  height: 4
                  radius: 2
                  color: Qt.alpha(look.text, 0.18)

                  Rectangle {
                    width: parent.width * ccSlide.modelData.level
                    height: 4
                    radius: 2
                    color: ccPreview.darkBg ? "#ffffff" : "#1f2328"
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
