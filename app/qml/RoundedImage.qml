pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Shapes

Item {
  id: root

  property real radius: 0
  property alias source: image.source
  property alias sourceSize: image.sourceSize
  property alias asynchronous: image.asynchronous
  readonly property bool ready: image.status === Image.Ready && image.implicitWidth > 0 && image.implicitHeight > 0
    && width > 0 && height > 0
  readonly property real ratio: Window.window ? Window.window.devicePixelRatio : 1
  readonly property rect crop: {
    if (!ready)
      return Qt.rect(0, 0, 1, 1)
    var across = width / image.implicitWidth
    var down = height / image.implicitHeight
    if (across > down) {
      var rows = Math.max(1, Math.floor(down / across * image.implicitHeight))
      return Qt.rect(0, Math.ceil((image.implicitHeight - rows) / 2), image.implicitWidth, rows)
    }
    var columns = Math.max(1, Math.floor(across / down * image.implicitWidth))
    return Qt.rect(Math.ceil((image.implicitWidth - columns) / 2), 0, columns, image.implicitHeight)
  }

  Image {
    id: image
    visible: false
    smooth: root.smooth
    fillMode: Image.PreserveAspectCrop
  }

  Shape {
    visible: root.ready
    preferredRendererType: Shape.CurveRenderer

    ShapePath {
      strokeColor: "transparent"
      fillItem: image
      fillTransform: PlanarTransform.fromAffineMatrix(root.ratio * root.width / root.crop.width, 0, 0,
        root.ratio * root.height / root.crop.height, -root.crop.x * root.width / root.crop.width,
        -root.crop.y * root.height / root.crop.height)

      PathRectangle {
        width: root.width
        height: root.height
        radius: root.radius
      }
    }
  }
}
