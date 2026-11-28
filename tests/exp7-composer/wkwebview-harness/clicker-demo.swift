// Bot-driven demo (label in QA / on the video): select Calendar, Board,
// Plan, and Income in turn; scale, rotate, then move. Not Matthew's pointer.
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
  sleepMs(300)
}

func click(_ p: CGPoint) {
  moveTo(p); sleepMs(160)
  CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
  sleepMs(50)
  CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
  sleepMs(300)
}

func mark(_ s: String) {
  try? s.write(toFile: "/tmp/exp7-demo-phase.txt", atomically: true, encoding: String.Encoding.utf8)
  fputs("phase \(s)\n", stderr)
}

func loadJSON(_ path: String) -> [String: Any]? {
  guard let data = try? Data(contentsOf: URL(fileURLWithPath: path)),
        let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
  return obj
}

guard CommandLine.arguments.count >= 2 else {
  fputs("usage: exp7-clicker-demo <canvas.json>\n", stderr)
  exit(2)
}
let canvasPath = CommandLine.arguments[1]
let layersPath = (canvasPath as NSString).deletingLastPathComponent + "/layers.json"

var canvas: [String: Any]?
var layersObj: [String: Any]?
for _ in 0..<90 {
  canvas = loadJSON(canvasPath)
  layersObj = loadJSON(layersPath)
  let w = (canvas?["cssW"] as? NSNumber)?.doubleValue ?? 0
  let y = (canvas?["cssY"] as? NSNumber)?.doubleValue ?? -9999
  let n = (layersObj?["layers"] as? [Any])?.count ?? 0
  if w > 100 && y >= 0 && n >= 4 { break }
  sleepMs(1000)
}
guard let canvas, let layersObj, let layerList = layersObj["layers"] as? [[String: Any]] else {
  fputs("no canvas/layers json\n", stderr)
  exit(3)
}
let x = (canvas["screenTopLeftX"] as? NSNumber)?.doubleValue ?? 0
let y = (canvas["screenTopLeftY"] as? NSNumber)?.doubleValue ?? 0
let w = (canvas["screenW"] as? NSNumber)?.doubleValue ?? 0
let h = (canvas["screenH"] as? NSNumber)?.doubleValue ?? 0
fputs("canvas screen TL \(x),\(y) \(w)x\(h) layers=\(layerList.count)\n", stderr)
if w < 100 || h < 100 { fputs("canvas too small\n", stderr); exit(4) }

func scr(_ cssX: Double, _ cssY: Double) -> CGPoint {
  return CGPoint(x: x + cssX, y: y + cssY)
}

func quad(_ L: [String: Any]) -> [[Double]]? {
  guard let q = L["q"] as? [Any], q.count == 4 else { return nil }
  var out: [[Double]] = []
  for c in q {
    guard let p = c as? [Any], p.count >= 2,
          let a = (p[0] as? NSNumber)?.doubleValue ?? (p[0] as? Double),
          let b = (p[1] as? NSNumber)?.doubleValue ?? (p[1] as? Double) else { return nil }
    out.append([a, b])
  }
  return out
}

func layerNamed(_ name: String) -> [String: Any]? {
  layerList.first { ($0["name"] as? String) == name }
}

let strip: Double = 40
// Layers panel: 8 rows reversed, row height 32, first row y=40.
// Calendar i=0 last row; Board i=1; Plan i=2; Income i=5.
func panelRow(_ layerIndex: Int) -> Double {
  let k = (8 - 1) - layerIndex
  return 40 + Double(k) * 32 + 16
}
let panelX: Double = 1280 + 140

func selectLayer(_ name: String, index: Int) {
  click(scr(panelX, panelRow(index)))
  mark(name)
  sleepMs(900)
}

fputs("bot-driven demo: Calendar scale, Board rotate, Plan move, Income select\n", stderr)
try? FileManager.default.removeItem(atPath: "/tmp/exp7-demo-phase.txt")

selectLayer("calendar", index: 0)
if let L = layerNamed("Calendar"), let q = quad(L) {
  let se = (q[2][0], q[2][1] + strip)
  drag(from: scr(se.0, se.1), to: scr(se.0 + 24, se.1 + 16))
  sleepMs(500)
}

selectLayer("board", index: 1)
if let L = layerNamed("Board"), let q = quad(L) {
  let ne = (q[1][0], q[1][1] + strip)
  drag(from: scr(ne.0 + 12, ne.1 - 12), to: scr(ne.0 + 12 + 40, ne.1 - 12 + 30))
  sleepMs(500)
}

selectLayer("plan", index: 2)
if let L = layerNamed("Plan"), let q = quad(L) {
  let midL = (q[0][0] + 4, (q[0][1] + q[3][1]) / 2 + strip)
  drag(from: scr(midL.0, midL.1), to: scr(midL.0 + 60, midL.1 + 28))
  sleepMs(500)
}

selectLayer("income", index: 5)
sleepMs(800)
mark("done")
fputs("clicker-demo done\n", stderr)
