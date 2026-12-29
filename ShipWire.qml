import QtQuick
import qs.Commons
import "hulls.js" as Hulls

// The selected ship as a slowly turning line drawing with hidden lines removed.
// It turns while `turning`, also when desktop animations are off: the user
// asked for this movement by name, and it runs only while the popup is open.
Canvas {
  id: root
  property string ship: "freighter"
  property color lineColor: "white"
  property color fillColor: "black"      // the surface it is drawn on
  property real lineWidth: Math.max(0.6, Style.spaceReal(0.7))
  property bool turning: false
  property real angle: 0.6

  onShipChanged: requestPaint()
  onLineColorChanged: requestPaint()
  onFillColorChanged: requestPaint()
  onAngleChanged: requestPaint()

  Timer {
    interval: 33
    repeat: true
    running: root.turning
    onTriggered: root.angle = (root.angle + 0.013) % (2 * Math.PI)   // 16 s a turn
  }

  onPaint: {
    const ctx = getContext("2d")
    ctx.reset()
    const hull = Hulls.get(ship)
    const scale = 0.96 * Math.min(width / 2 / hull.extent[0], height / 2 / hull.extent[1])
    const flat = Hulls.project(hull.points, angle)
    const seen = flat.map(function(p) { return [width / 2 + p[0] * scale, height / 2 - p[1] * scale] })
    // Far to near: each face covers what lies behind it. Far edges are fainter.
    ctx.strokeStyle = lineColor
    ctx.fillStyle = fillColor
    ctx.lineWidth = lineWidth
    ctx.lineJoin = "round"
    for (const part of Hulls.visible(hull, flat)) {
      ctx.beginPath()
      ctx.moveTo(seen[part.ids[0]][0], seen[part.ids[0]][1])
      for (let i = 1; i < part.ids.length; i++) ctx.lineTo(seen[part.ids[i]][0], seen[part.ids[i]][1])
      if (!part.line) {
        ctx.closePath()
        ctx.globalAlpha = 1
        ctx.fill()
      }
      ctx.globalAlpha = Math.max(0.3, Math.min(1, 0.68 + part.depth * 0.4))
      ctx.stroke()
    }
  }
}
