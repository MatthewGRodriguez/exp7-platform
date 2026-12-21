// Drive the real Mac cursor over the composer canvas. Clicks are bot-driven
// (source=pointer in the page if it records them; QA must label them bot-driven).
import AppKit
import Foundation

func sleepMs(_ ms: UInt32) { usleep(ms * 1000) }

func cgPoint(topLeftX: Double, topLeftY: Double) -> CGPoint {
  // CGEvent uses Quartz global coords (origin top-left of primary display).
  return CGPoint(x: topLeftX, y: topLeftY)
}

func moveTo(_ p: CGPoint) {
  let ev = CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: p, mouseButton: .left)
  ev?.post(tap: .cghidEventTap)
}

func drag(from: CGPoint, to: CGPoint, steps: Int = 12, flags: CGEventFlags = []) {
  moveTo(from); sleepMs(80)
  let down = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: from, mouseButton: .left)
  down?.flags = flags
  down?.post(tap: .cghidEventTap)
  sleepMs(50)
  for i in 1...steps {
    let t = Double(i) / Double(steps)
    let p = CGPoint(x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t)
    let ev = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDragged, mouseCursorPosition: p, mouseButton: .left)
    ev?.flags = flags
    ev?.post(tap: .cghidEventTap)
    sleepMs(20)
  }
  let up = CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: to, mouseButton: .left)
  up?.flags = flags
  up?.post(tap: .cghidEventTap)
  sleepMs(150)
}

func click(_ p: CGPoint) {
  moveTo(p); sleepMs(60)
  CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
  sleepMs(40)
  CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
  sleepMs(120)
}

guard CommandLine.arguments.count >= 2 else {
  fputs("usage: exp7-clicker <canvas.json>\n", stderr)
  exit(2)
}
let url = URL(fileURLWithPath: CommandLine.arguments[1])
// wait up to 90s for the file
var data: Data?
for _ in 0..<90 {
  data = try? Data(contentsOf: url)
  if let data, let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
    let w = (obj["cssW"] as? NSNumber)?.doubleValue ?? 0
    let y = (obj["cssY"] as? NSNumber)?.doubleValue ?? -9999
    if w > 100 && y >= 0 { break }
  }
  sleepMs(1000)
}
guard let data, let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
  fputs("no canvas.json\n", stderr)
  exit(3)
}
let x = (obj["screenTopLeftX"] as? NSNumber)?.doubleValue ?? 0
let y = (obj["screenTopLeftY"] as? NSNumber)?.doubleValue ?? 0
let w = (obj["screenW"] as? NSNumber)?.doubleValue ?? 0
let h = (obj["screenH"] as? NSNumber)?.doubleValue ?? 0
fputs("canvas screen TL \(x),\(y) \(w)x\(h) dpr=\(obj["dpr"] ?? 0)\n", stderr)
if w < 100 || h < 100 { fputs("canvas too small\n", stderr); exit(4) }

// Artboard is 1280x900 of a 1560x940 canvas (panel on the right, strip on top).
// Points in CSS relative to the canvas element, converted to screen top-left.
func scr(_ cssX: Double, _ cssY: Double) -> CGPoint {
  return cgPoint(topLeftX: x + cssX, topLeftY: y + cssY)
}

// Layers start around (24,24) in the artboard, below the 40px strip.
// Default first layer Calendar is near 24,24 with width ~390*k.
let strip: Double = 40
// Approximate first layer top-left and SE corner (idle placement).
let L0: (Double, Double) = (24, 24 + strip)
let L0se: (Double, Double) = (24 + 390, 24 + 200 + strip)
// Scale: drag SE corner out
drag(from: scr(L0se.0, L0se.1), to: scr(L0se.0 + 80, L0se.1 + 50))
// Rotate: just outside NE corner
let ne = (L0se.0, L0.1)
drag(from: scr(ne.0 + 16, ne.1 - 16), to: scr(ne.0 + 70, ne.1 + 10))
// Perspective: Cmd+Opt+Shift on a corner
var flags = CGEventFlags([.maskCommand, .maskAlternate, .maskShift])
drag(from: scr(L0se.0, L0se.1), to: scr(L0se.0 + 40, L0se.1 - 60), flags: flags)
// Click a couple of layer rows in the panel (x ~ 1400 in the 1560 canvas)
click(scr(1400, 80))
click(scr(1400, 112))
click(scr(1400, 80))
// Reorder chevron (up) around x=60 in panel = 1280+60
click(scr(1280 + 60, 90))
// Select first layer again and scale
click(scr(1400, 56))
drag(from: scr(24, 24 + strip), to: scr(10, 10 + strip))
fputs("clicker done\n", stderr)
