function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function panel(width, height, position, size, tall, center) {
  var minWidth = Math.min(79, Math.max(34, Math.ceil(25600 / width)))
  var minHeight = Math.min(94, Math.max(26, Math.ceil(11000 / height)))
  var automatic = Math.min(Math.max(75, minWidth), height * 100 / width)
  var w = clamp(size || automatic, minWidth, 96)
  var h = clamp(tall, minHeight, 94)
  var limit = 2 + w / 2
  var x = position === "free" ? clamp(center, limit, 100 - limit)
    : position === "left" ? limit : position === "right" ? 100 - limit : 50
  return { w: w, h: h, x: x, minWidth: minWidth, minHeight: minHeight,
    left: Math.round(width * (x - w / 2) / 100), right: Math.round(width * (100 - x - w / 2) / 100),
    bottom: Math.ceil(height * (100 - h) / 100) }
}

function resize(start, position, side, dx, dy) {
  var w = start.w, x = start.x
  var sign = side.endsWith("left") ? -1 : side.endsWith("right") ? 1 : 0
  if (sign && position === "free") {
    var fixed = x - sign * w / 2
    w = clamp(w + sign * dx, start.minWidth, sign < 0 ? fixed - 2 : 98 - fixed)
    x = fixed + sign * w / 2
  } else if (sign) {
    w = clamp(w + sign * dx * (position === "center" ? 2 : 1), start.minWidth, 96)
  }
  var vertical = side.startsWith("top") || side.startsWith("bottom")
  return { w: w, x: x, h: vertical ? clamp(start.h + dy, start.minHeight, 94) : start.h }
}

function ramp(value, start, end) {
  var t = clamp((value - start) / (end - start), 0, 1)
  return t * t * (3 - 2 * t)
}

function frame(progress, center, width, height, startWidth, startHeight) {
  var spread = ramp(progress, 0, 0.63)
  var growth = ramp(progress, 0.24, 1)
  var barFill = ramp(progress, 0, 0.24)
  var lip = startHeight * barFill
  var w = startWidth + (width - startWidth) * spread
  return { x: center - w / 2,
    width: w, height: lip + (height - lip) * growth, growth: growth, barFill: barFill }
}

function outline(width, height, radius, shoulders) {
  var a = Math.min(radius * .82, height * .45)
  var b = Math.min(radius, height - a, width / 2)
  var path = "M" + (-a) + " 0 Q0 0 0 " + a
  if (shoulders) path += " V0 Z M" + width + " 0 V" + a
  else path += " V" + (height - b) + " q0 " + b + " " + b + " " + b + " h" + (width - 2*b) + " q" + b + " 0 " + b + " " + (-b) + " V" + a
  return path + " Q" + width + " 0 " + (width + a) + " 0 Z"
}

function backdrop(dim, below) {
  return below >= 1 ? 0 : clamp(1 - (1 - dim) / (1 - below), 0, 1)
}

function specialMotion(data) {
  var leaves = {}, curves = {}
  ;(data[0] || []).forEach(leaf => leaves[leaf.name] = leaf)
  ;(data[1] || []).forEach(curve => curves[curve.name] = [curve.X0, curve.Y0, curve.X1, curve.Y1, 1, 1])
  function resolve(names) {
    var leaf = names.map(name => leaves[name]).find(leaf => leaf && leaf.overridden) || leaves.global
    if (!leaf || !leaf.enabled) return { duration: 0 }
    return { duration: Math.round(leaf.speed * 100), curve: curves[leaf.bezier] || [0, 0, 1, 1, 1, 1] }
  }
  return { in: resolve(["specialWorkspaceIn", "specialWorkspace", "workspaces"]) }
}
