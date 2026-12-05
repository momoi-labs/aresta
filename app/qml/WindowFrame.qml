pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Shapes
import Aresta as App

Item {
  id: frame

  required property Theme ui
  required property App.Backend backend
  property bool focused: true
  property string title: ""
  property string themeName: backend.themeName
  default property alias content: body.data

  readonly property bool aresta: backend.revision >= 0 && backend.flag("traffic_lights_enabled")
  readonly property bool grey: backend.revision >= 0 && backend.flag("traffic_lights_grey_inactive")
  readonly property bool hoverIcons: backend.revision >= 0 && backend.flag("traffic_light_icons_on_hover")
  readonly property string align: backend.revision >= 0 ? backend.text("title_align") : "center"
  readonly property string barContent: backend.revision >= 0 ? backend.text("title_bar_content") : "title"
  readonly property bool showTitle: aresta && barContent !== "icon"
  readonly property bool showIcon: !aresta || barContent === "icon" || barContent === "both"
  readonly property bool tileButton: backend.revision >= 0 && backend.flag("title_bar_tile_button")
  readonly property bool buttonsRight: backend.revision >= 0 && backend.text("traffic_lights_position") === "right"
  readonly property real lightSize: backend.revision >= 0 ? Math.floor(backend.number("traffic_light_size")) : 14
  readonly property int checkRevision: backend.checkRevision
  readonly property bool cornersBlocked: checkRevision >= 0 && backend.rowDisabled("corners_enabled")
  readonly property bool borderBlocked: checkRevision >= 0 && backend.rowDisabled("border_enabled")
  readonly property bool shadowBlocked: checkRevision >= 0 && backend.rowDisabled("shadow_enabled")
  readonly property bool styled: backend.revision >= 0 && backend.flag("windows_enabled")
  readonly property bool rounded: (styled || cornersBlocked) && checkRevision >= 0 && backend.effectiveFlag("corners_enabled")
  readonly property real roundingPower: rounded && checkRevision >= 0 ? Math.max(1, Math.min(10, backend.effectiveNumber("window_rounding_power"))) : 2
  readonly property real radius: rounded && checkRevision >= 0 ? Math.min(20, Math.round(backend.effectiveNumber("window_rounding") * 2 / roundingPower)) * roundingPower / 2 : 0
  readonly property real outerRadius: styled || cornersBlocked ? radius + borderSize : 0
  readonly property real barRadius: Math.max(0, Math.floor(radius - 2))
  readonly property real bodyRadius: Math.max(0, Math.floor(radius) - 1)
  readonly property bool neutralBorder: styled && checkRevision >= 0 && backend.effectiveFlag("border_enabled")
  readonly property real borderSize: borderBlocked || neutralBorder ? Math.floor(backend.effectiveNumber("border_size")) : 2
  readonly property real barHeight: 30
  readonly property real lightInset: Math.round((barHeight - lightSize) / 2)
  readonly property real sideInset: {
    var outer = radius + borderSize
    var row = borderSize + lightInset + lightSize / 2
    if (row >= outer)
      return lightInset
    return lightInset + Math.round(outer - outer * Math.pow(1 - Math.pow((outer - row) / outer, roundingPower), 1 / roundingPower))
  }
  readonly property real lightGap: lightInset + borderSize
  readonly property real lightsWidth: lights.length * lightSize + (lights.length - 1) * lightGap
  readonly property real omarchyWidth: 4 * 20 + 3 * 8
  readonly property real iconSize: Math.max(12, Math.min(20, barHeight - 12))
  readonly property real iconGap: Math.round((aresta ? sideInset : 10) * 0.6)
  readonly property bool dark: themeName === backend.themeName ? backend.appearanceDark : backend.themeDark(themeName)
  readonly property bool shadows: backend.revision >= 0 && checkRevision >= 0 && !shadowBlocked && (!styled || backend.effectiveFlag("shadow_enabled"))
  readonly property real shadowSize: backend.revision >= 0 && checkRevision >= 0 ? Math.min(Math.floor(backend.effectiveNumber("shadow_range")), 60) : 45
  readonly property real shadowReach: styled ? Math.floor(shadowSize * 4 / 3 + 0.5) : 16
  readonly property real shadowOffset: !styled ? 0 : backend.revision >= 0 && checkRevision >= 0 ? Math.floor(backend.effectiveNumber("shadow_offset")) : 18
  readonly property real shadowRadius: radius > 0
    ? Math.floor(radius + borderSize - borderSize * (Math.SQRT2 - 1) * Math.max(2 - roundingPower, 0)) : 0
  readonly property var themeColors: {
    var map = {}
    var list = backend.themePalette(frame.themeName)
    for (var i = 0; i < list.length; i++) {
      var parts = list[i].split("|")
      map[parts[0]] = parts[1]
    }
    return map
  }
  readonly property color background: themeColors.background || ui.background
  readonly property color foreground: themeColors.foreground || ui.foreground
  readonly property color barColor: themeColors.lighter_background && themeColors.lighter_background !== themeColors.background
    ? themeColors.lighter_background : themeColors.selection || background
  readonly property color edgeColor: backend.revision < 0 || !neutralBorder
    ? (focused ? themeColors.hyprland_active_border || themeColors.accent || ui.foreground
      : themeColors.hyprland_inactive_border || "#aa595959")
    : Qt.rgba(0, 0, 0, (checkRevision >= 0 ? backend.effectiveNumber(dark ? "border_dark_opacity" : "border_light_opacity") : backend.number(dark ? "border_dark_opacity" : "border_light_opacity")) / 100)
  readonly property real shadowStrength: !styled ? 0x35 / 255 : Math.floor(Math.max(0, Math.min(100, backend.revision >= 0 && checkRevision >= 0
    ? backend.effectiveNumber(focused ? "shadow_active_opacity" : "shadow_inactive_opacity") : focused ? 20 : 13)) * 255 / 100 + 0.5) / 255
  readonly property var lights: [
    { icon: "×", color: "#ff5f57" },
    { icon: "−", color: "#febc2e" },
    { icon: "□", color: "#28c840" }
  ].concat(tileButton ? [{ icon: "◫", color: "#8e8e93" }] : [])

  function outline(left, top, right, bottom, radii) {
    var path = ""
    for (var corner = 0; corner < 4; corner++) {
      var radius = Math.max(0, Math.min(radii[corner], (right - left) / 2, (bottom - top) / 2))
      for (var step = 0; step <= 32; step++) {
        var angle = (180 + corner * 90 + step * 2.8125) * Math.PI / 180
        var across = Math.cos(angle)
        var down = Math.sin(angle)
        var x = (corner === 0 || corner === 3 ? left + radius : right - radius)
          + radius * Math.sign(across) * Math.pow(Math.abs(across), 2 / roundingPower)
        var y = (corner < 2 ? top + radius : bottom - radius)
          + radius * Math.sign(down) * Math.pow(Math.abs(down), 2 / roundingPower)
        path += (path ? " L" : "M") + x.toFixed(2) + " " + y.toFixed(2)
      }
    }
    return path + " Z"
  }

  App.WindowShadow {
    visible: frame.shadows
    reach: frame.shadowReach
    corner: frame.shadowRadius
    power: frame.roundingPower
    strength: frame.shadowStrength
    falloff: frame.styled ? 0 : 3
    margin: frame.shadowReach + frame.borderSize
    offset: frame.shadowOffset
    inner: frame.radius
    x: -margin
    y: frame.shadowOffset - margin
    width: frame.width + 2 * margin
    height: frame.height + 2 * margin
  }

  Shape {
    preferredRendererType: Shape.CurveRenderer

    ShapePath {
      strokeColor: "transparent"
      fillColor: frame.barColor
      PathSvg { path: frame.outline(0, 0, frame.width, frame.height, [frame.barRadius, frame.barRadius, frame.bodyRadius, frame.bodyRadius]) }
    }

    ShapePath {
      strokeColor: "transparent"
      fillColor: frame.background
      PathSvg { path: frame.outline(0, frame.barHeight, frame.width, frame.height, [0, 0, frame.bodyRadius, frame.bodyRadius]) }
    }

    ShapePath {
      strokeColor: "transparent"
      fillColor: frame.borderSize > 0 ? frame.edgeColor : "transparent"
      fillRule: ShapePath.OddEvenFill
      PathSvg {
        path: frame.outline(-frame.borderSize, -frame.borderSize, frame.width + frame.borderSize, frame.height + frame.borderSize,
          [frame.outerRadius, frame.outerRadius, frame.outerRadius, frame.outerRadius])
          + " " + frame.outline(0, 0, frame.width, frame.height, [frame.radius, frame.radius, frame.radius, frame.radius])
      }
    }
  }

  Item {
    id: body
    y: frame.barHeight
    width: frame.width
    height: frame.height - frame.barHeight
  }

  Item {
    id: titleArea
    readonly property bool centered: frame.aresta && frame.align !== "left"
    x: !frame.aresta ? 10 : centered ? (parent.width - width) / 2
      : frame.buttonsRight ? frame.sideInset : frame.sideInset + 2 * frame.lightGap + frame.lightsWidth
    width: !frame.aresta ? parent.width - 36 - frame.omarchyWidth
      : centered ? parent.width - 2 * frame.sideInset - 4 * frame.lightGap - 2 * frame.lightsWidth
      : parent.width - 2 * frame.sideInset - 2 * frame.lightGap - frame.lightsWidth
    height: frame.barHeight

    Row {
      x: titleArea.centered ? Math.round((titleArea.width - width) / 2) : 0
      height: parent.height
      spacing: frame.iconGap

      Rectangle {
        visible: frame.showIcon
        anchors.verticalCenter: parent.verticalCenter
        width: frame.iconSize
        height: frame.iconSize
        radius: Math.round(frame.iconSize / 4)
        color: frame.themeColors.accent || frame.foreground

        Text {
          anchors.centerIn: parent
          text: frame.title.charAt(0)
          color: frame.background
          font.family: "sans"
          font.bold: true
          font.pixelSize: Math.round(frame.iconSize * 0.6)
        }
      }

      Text {
        visible: frame.showTitle
        width: Math.max(0, Math.min(implicitWidth, titleArea.width - (frame.showIcon ? frame.iconSize + frame.iconGap : 0)))
        height: parent.height
        verticalAlignment: Text.AlignVCenter
        elide: Text.ElideRight
        text: frame.title
        color: frame.foreground
        font.family: "monospace"
        font.pixelSize: 12
      }
    }
  }

  Row {
    visible: frame.aresta
    x: frame.buttonsRight ? parent.width - width - frame.sideInset : frame.sideInset
    y: frame.lightInset
    spacing: frame.lightGap

    HoverHandler { id: lightsHover }

    Repeater {
      model: frame.buttonsRight ? frame.lights.slice().reverse() : frame.lights

      Rectangle {
        id: light
        required property var modelData
        width: frame.lightSize
        height: frame.lightSize
        radius: Math.floor(frame.lightSize / 2)
        color: frame.focused || !frame.grey ? modelData.color : "#998e8e93"

        Text {
          anchors.centerIn: parent
          visible: !frame.hoverIcons || lightsHover.hovered
          text: light.modelData.icon
          color: "#99000000"
          font.family: "sans"
          font.pixelSize: Math.round(frame.lightSize * 0.62)
        }
      }
    }
  }

  Row {
    visible: !frame.aresta
    anchors.right: parent.right
    anchors.rightMargin: 10
    y: 5
    spacing: 8

    Repeater {
      model: ["−", "□", "◫", "×"]

      Rectangle {
        id: button
        required property string modelData
        width: 20
        height: 20
        color: frame.barColor

        Text {
          anchors.centerIn: parent
          text: button.modelData
          color: frame.foreground
          font.family: "sans"
          font.pixelSize: 12
        }
      }
    }
  }
}
