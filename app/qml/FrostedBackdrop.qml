pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Effects

Item {
  id: root

  property Item source
  property real radius: 0
  readonly property rect area: {
    if (!source || !source.parent || width <= 0 || height <= 0)
      return Qt.rect(0, 0, 0, 0)
    var x = -source.x
    var y = -source.y
    for (var item = root; item && item !== source.parent; item = item.parent) {
      x += item.x
      y += item.y
    }
    return Qt.rect(x, y, width, height)
  }

  ShaderEffectSource {
    id: capture
    anchors.fill: parent
    visible: false
    live: true
    sourceItem: root.source
    sourceRect: root.area
  }

  Rectangle {
    id: mask
    anchors.fill: parent
    radius: root.radius
    visible: false
    layer.enabled: true
  }

  MultiEffect {
    anchors.fill: parent
    source: capture
    autoPaddingEnabled: false
    blurEnabled: true
    blur: 1
    blurMax: 24
    saturation: 0.25
    maskEnabled: true
    maskSource: mask
    maskThresholdMin: 0.5
    maskSpreadAtMin: 1
  }
}
