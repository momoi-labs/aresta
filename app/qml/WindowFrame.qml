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
  default property alias content: body.data

  readonly property bool aresta: backend.revision >= 0 && backend.flag("traffic_lights_enabled")
  readonly property bool grey: backend.revision >= 0 && backend.flag("traffic_lights_grey_inactive")
  readonly property bool hoverIcons: backend.revision >= 0 && backend.flag("traffic_light_icons_on_hover")
  readonly property string align: backend.revision >= 0 ? backend.text("title_align") : "center"
  readonly property bool buttonsRight: backend.revision >= 0 && backend.text("traffic_lights_position") === "right"
  readonly property real lightSize: backend.revision >= 0 ? Math.floor(backend.number("traffic_light_size")) : 14
  readonly property bool rounded: backend.revision >= 0 && backend.flag("corners_enabled")
  readonly property real roundingPower: rounded ? Math.max(1, Math.min(10, backend.number("window_rounding_power"))) : 2
  readonly property real radius: rounded ? Math.round(backend.number("window_rounding") * 2 / roundingPower) * roundingPower / 2 : 0
  readonly property real barRadius: Math.max(0, Math.floor(radius - 2))
  readonly property real bodyRadius: Math.max(0, Math.floor(radius) - 1)
  readonly property bool neutralBorder: backend.revision >= 0 && backend.flag("border_enabled")
  readonly property real borderSize: neutralBorder ? Math.floor(backend.number("border_size")) : 2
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
  readonly property real lightsWidth: 3 * lightSize + 2 * lightGap
  readonly property real omarchyWidth: 3 * 20 + 2 * 8
  readonly property bool dark: backend.appearanceDark
  readonly property bool shadows: backend.revision >= 0 && backend.flag("shadow_enabled")
  readonly property real shadowRange: backend.revision >= 0 ? Math.min(Math.floor(backend.number("shadow_range")), 60) : 45
  readonly property real shadowOffset: backend.revision >= 0 ? Math.floor(backend.number("shadow_offset")) : 0
  readonly property var themeColors: {
    var map = {}
    var list = backend.themePalette(backend.themeName)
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
    : Qt.rgba(0, 0, 0, backend.number(dark ? "border_dark_opacity" : "border_light_opacity") / 100)
  readonly property real shadowStrength: (backend.revision >= 0
    ? backend.number(focused ? "shadow_active_opacity" : "shadow_inactive_opacity") : focused ? 20 : 13) / 100
  readonly property var shadowRings: {
    var rings = []
    var covered = 0
    for (var reach = shadowRange; reach >= 0; reach--) {
      var target = shadowStrength * Math.pow(1 - Math.max(reach - 0.5, 0) / Math.max(shadowRange, 1), 2)
      var steps = Math.round(255 * (1 - (1 - target) / (1 - covered)))
      if (steps < 1)
        continue
      covered = 1 - (1 - covered) * (1 - steps / 255)
      rings.push({ reach: reach, alpha: steps / 255 })
    }
    return rings
  }
  readonly property var lights: [
    { icon: "×", color: "#ff5f57" },
    { icon: "−", color: "#febc2e" },
    { icon: "□", color: "#28c840" }
  ]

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

  Item {
    id: shadow
    visible: frame.shadows
    x: -frame.shadowRange
    y: frame.shadowOffset - frame.shadowRange
    width: frame.width + 2 * frame.shadowRange
    height: frame.height + 2 * frame.shadowRange
    layer.enabled: true
    layer.format: ShaderEffectSource.RGBA16F

    Repeater {
      model: frame.shadowRings

      Shape {
        id: ring
        required property var modelData
        readonly property real inset: frame.shadowRange - modelData.reach
        readonly property real corner: frame.radius + modelData.reach
        preferredRendererType: Shape.CurveRenderer

        ShapePath {
          strokeColor: "transparent"
          fillColor: Qt.rgba(0, 0, 0, ring.modelData.alpha)
          PathSvg {
            path: frame.outline(ring.inset, ring.inset, shadow.width - ring.inset, shadow.height - ring.inset,
              [ring.corner, ring.corner, ring.corner, ring.corner])
          }
        }
      }
    }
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
          [frame.radius + frame.borderSize, frame.radius + frame.borderSize, frame.radius + frame.borderSize, frame.radius + frame.borderSize])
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

  Text {
    readonly property bool centered: frame.aresta && frame.align === "center"
    readonly property bool rightAligned: frame.aresta && frame.align === "right"
    x: !frame.aresta ? 10 : centered ? (parent.width - width) / 2
      : frame.buttonsRight ? frame.sideInset : frame.sideInset + 2 * frame.lightGap + frame.lightsWidth
    width: !frame.aresta ? parent.width - 36 - frame.omarchyWidth
      : centered ? parent.width - 2 * frame.sideInset - 4 * frame.lightGap - 2 * frame.lightsWidth
      : parent.width - 2 * frame.sideInset - 2 * frame.lightGap - frame.lightsWidth
    height: frame.barHeight
    verticalAlignment: Text.AlignVCenter
    horizontalAlignment: centered ? Text.AlignHCenter : rightAligned ? Text.AlignRight : Text.AlignLeft
    elide: Text.ElideRight
    text: frame.title
    color: frame.foreground
    font.family: "monospace"
    font.pixelSize: 12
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
      model: ["−", "□", "×"]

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
