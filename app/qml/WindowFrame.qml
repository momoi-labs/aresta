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
  readonly property real shadowSize: backend.revision >= 0 ? Math.min(Math.floor(backend.number("shadow_range")), 60) : 45
  readonly property real shadowReach: Math.floor(shadowSize * 4 / 3 + 0.5)
  readonly property real shadowOffset: backend.revision >= 0 ? Math.floor(backend.number("shadow_offset")) : 18
  readonly property real shadowRadius: radius > 0
    ? Math.floor(radius + borderSize - borderSize * (Math.SQRT2 - 1) * Math.max(2 - roundingPower, 0)) : 0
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

  Canvas {
    id: shadow
    visible: frame.shadows
    readonly property real margin: frame.shadowReach + frame.borderSize
    readonly property var inputs: [width, height, frame.shadowReach, frame.shadowOffset, frame.shadowStrength,
      frame.shadowRadius, frame.roundingPower, frame.borderSize]
    readonly property var nodes: [0.0092196829, 0.0479413718, 0.1150486629, 0.2063410229, 0.3160842505, 0.4373832957,
      0.5626167043, 0.6839157495, 0.7936589771, 0.8849513371, 0.9520586282, 0.9907803171]
    readonly property var weights: [0.0235876682, 0.0534696630, 0.0800391643, 0.1015837134, 0.1167462683, 0.1245735229,
      0.1245735229, 0.1167462683, 0.1015837134, 0.0800391643, 0.0534696630, 0.0235876682]
    x: -margin
    y: frame.shadowOffset - margin
    width: frame.width + 2 * margin
    height: frame.height + 2 * margin
    onInputsChanged: requestPaint()
    onVisibleChanged: requestPaint()

    function erf(x) {
      var a = Math.abs(x)
      var t = 1 / (1 + 0.3275911 * a)
      var y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)
      return x < 0 ? -y : y
    }

    function span(from, to, at, sigma) {
      var scale = 0.70710678 / sigma
      return 0.5 * (erf((to - at) * scale) - erf((from - at) * scale))
    }

    onPaint: {
      var wide = Math.round(width) | 0
      var tall = Math.round(height) | 0
      if (wide < 1 || tall < 1)
        return
      var context = getContext("2d")
      var image = context.createImageData(wide, tall)
      var pixels = image.data
      var sigma = Math.max(frame.shadowReach / 3, 0.001)
      var extentX = Math.max(wide / 2 - frame.shadowReach, 0)
      var extentY = Math.max(tall / 2 - frame.shadowReach, 0)
      var radius = Math.min(frame.shadowRadius, extentX, extentY)
      var flatX = extentX - radius
      var flatY = extentY - radius
      var power = Math.max(frame.roundingPower, 1)
      var falloff = 0.5 / (sigma * sigma)
      var count = radius > 0 ? 12 : 0
      var nodes = shadow.nodes
      var weights = shadow.weights
      var columns = new Float64Array(wide * (2 + count))
      var rows = new Float64Array(tall * (2 + count))
      for (var x = 0; x < wide; x++) {
        var atX = x + 0.5 - wide / 2
        columns[x] = span(-extentX, extentX, atX, sigma)
        columns[wide + x] = span(-flatX, flatX, atX, sigma)
        for (var node = 0; node < count; node++) {
          var across = radius * Math.pow(1 - Math.pow(nodes[node], power), 1 / power)
          columns[(2 + node) * wide + x] = span(flatX, flatX + across, atX, sigma) + span(-flatX - across, -flatX, atX, sigma)
        }
      }
      for (var y = 0; y < tall; y++) {
        var atY = y + 0.5 - tall / 2
        rows[y] = span(-flatY, flatY, atY, sigma)
        rows[tall + y] = span(flatY, extentY, atY, sigma) + span(-extentY, -flatY, atY, sigma)
        for (node = 0; node < count; node++) {
          var lower = atY - flatY - radius * nodes[node]
          var upper = atY + flatY + radius * nodes[node]
          rows[(2 + node) * tall + y] = weights[node] * radius * 0.39894228 / sigma
            * (Math.exp(-lower * lower * falloff) + Math.exp(-upper * upper * falloff))
        }
      }
      var left = margin + frame.radius
      var right = wide - margin - frame.radius
      var top = margin - frame.shadowOffset + frame.radius
      var bottom = tall - margin - frame.shadowOffset - frame.radius
      var strength = 2 * frame.shadowStrength
      var at = 3
      for (y = 0; y < tall; y++) {
        for (x = 0; x < wide; x++, at += 4) {
          if (x >= left && x < right && y >= top && y < bottom)
            continue
          var cover = columns[x] * rows[y] + columns[wide + x] * rows[tall + y]
          for (node = 0; node < count; node++)
            cover += columns[((2 + node) * wide + x) | 0] * rows[((2 + node) * tall + y) | 0]
          pixels[at] = Math.round(255 * Math.min(strength * cover, 1)) | 0
        }
      }
      context.clearRect(0, 0, wide, tall)
      context.drawImage(image, 0, 0)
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
