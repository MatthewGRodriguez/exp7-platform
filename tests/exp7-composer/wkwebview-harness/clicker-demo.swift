// Bot-driven demo (label in QA / on the video): select Calendar, scale a
// corner, rotate, select Board, move it. Not Matthew's pointer use.
import AppKit
import Foundation

func sleepMs(_ ms: UInt32) { usleep(ms * 1000) }

func moveTo(_ p: CGPoint) {
  let ev = CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: p, mouseButton: .left)
  ev?.post(tap: .cghidEventTap)
}

func drag(from: CGPoint, to: CGPoint, steps: Int = 16) {
  moveTo(from); sleepMs(200)
  let down = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: from, mouseButton: .left)
  down?.post(tap: .cghidEventTap)
  sleepMs(80)
  for i in 1...steps {
    let t = Double(i) / Double(steps)
    let p = CGPoint(x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t)
    let ev = CGEvent(mouseEventSource: nil, mouseType: .leftMouseDragged, mouseCursorPosition: p, mouseButton: .left)
    ev?.post(tap: .cghidEventTap)
    sleepMs(30)
  }
  let up = CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: to, mouseButton: .left)
  up?.post(tap: .cghidEventTap)
  sleepMs(400)
}

func click(_ p: CGPoint) {
  moveTo(p); sleepMs(160)
  CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
  sleepMs(50)
  CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
  sleepMs(400)
}

guard CommandLine.arguments.count >= 2 else {
  fputs("usage: exp7-clicker-demo <canvas.json>\n", stderr)
  exit(2)
}
let url = URL(fileURLWithPath: CommandLine.arguments[1])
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

func scr(_ cssX: Double, _ cssY: Double) -> CGPoint {
  return CGPoint(x: x + cssX, y: y + cssY)
}

let strip: Double = 40
// Calendar mild pose after applySourceRect + reset: ~[24,24]..[213.35,444]
let calL: Double = 24
let calT: Double = 24
let calR: Double = 213.35
let calB: Double = 444
// Layers panel: 8 rows, paint order reversed, row height 32, first row y=40.
// Calendar i=0 is the last row; Board i=1 is the second-to-last.
let panelX: Double = 1280 + 140
let boardRowY: Double = 40 + 6 * 32 + 16
let calRowY: Double = 40 + 7 * 32 + 16

fputs("bot-driven demo: select Calendar, scale SE, rotate, select Board, move\n", stderr)
click(scr(panelX, calRowY))
sleepMs(500)
// Scale SE corner out a little (proportional). SE drag (30, 20)
// keeps aspect; new size is about 202 x 441, NE at (24+202, 24).
drag(from: scr(calR, calB + strip), to: scr(calR + 30, calB + strip + 20))
sleepMs(500)
// Rotate from just outside the new NE (12 px out, inside rotOut=24).
let neX = calL + 202
let neY = calT + strip
drag(from: scr(neX + 12, neY - 12), to: scr(neX + 12 + 50, neY - 12 + 40))
sleepMs(500)
click(scr(panelX, boardRowY))
sleepMs(500)
// Board starts at x=338,y=24. Drag the left-edge move band.
drag(from: scr(338 + 4, 24 + 50 + strip), to: scr(338 + 4 + 70, 24 + 50 + strip + 30))
fputs("clicker-demo done\n", stderr)
