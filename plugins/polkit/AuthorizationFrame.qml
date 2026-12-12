import QtQuick
import QtQuick.Effects

Item {
  id: frame

  required property var windows
  required property color background
  required property color accent
  required property color foreground
  property real factor: 1
  readonly property bool styled: windows.windows_enabled
  readonly property real power: windows.corners_enabled ? windows.window_rounding_power : 2
  readonly property real radius: windows.corners_enabled
    ? Math.min(20, Math.round(windows.window_rounding * 2 / power)) * power / 2 * factor : 0
  readonly property real edge: (windows.border_enabled ? windows.border_size : 2) * factor
  readonly property bool dark: light(background) <= 0.5
  readonly property color linkColor: {
    var base = light(background)
    for (var step = 0; step < 10; step++) {
      var tone = Qt.tint(accent, Qt.alpha(foreground, step / 10))
      var value = light(tone)
      if ((Math.max(value, base) + 0.05) / (Math.min(value, base) + 0.05) >= 5) return tone
    }
    return foreground
  }
  readonly property color accentText: light(accent) > 0.18 ? "#111113" : "white"

  function light(c) {
    function channel(v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b)
  }

  RectangularShadow {
    anchors.fill: parent
    visible: frame.windows.shadow_enabled && blur > 0 && color.a > 0
    radius: frame.radius > 0 ? frame.radius + frame.edge : 0
    offset.y: (frame.styled ? frame.windows.shadow_offset : 0) * frame.factor
    blur: (frame.styled ? frame.windows.shadow_range : 16) * frame.factor
    color: Qt.rgba(0, 0, 0, frame.styled ? frame.windows.shadow_active_opacity / 100 : 0.21)
  }

  Squircle {
    anchors.fill: parent
    radius: frame.radius > 0 ? frame.radius + frame.edge : 0
    power: frame.power
    color: frame.background
    borderWidth: frame.edge
    borderColor: frame.windows.border_enabled
      ? Qt.rgba(0, 0, 0, (frame.dark ? frame.windows.border_dark_opacity : frame.windows.border_light_opacity) / 100)
      : frame.accent
  }
}
