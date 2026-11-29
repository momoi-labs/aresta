import QtQuick

ShaderEffect {
  required property string style
  property variant source
  property real progress: 0
  property vector2d resolution: Qt.vector2d(width, height)
  property real slant: -0.18
  property real dirAngle: -30 * Math.PI / 180
  property real intensity: 1.0
  property real seed: 7
  property color inkColor: "#2a2d31"
  property color paperColor: "#f4f1ea"
  property color accentColor: "#c4473a"

  fragmentShader: Qt.resolvedUrl("shaders/" + style + ".frag.qsb")
}
