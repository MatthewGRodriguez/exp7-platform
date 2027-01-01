// The platform in WebKit under the Shortcuts app's rule: no script in a frame that loads something (WFWebViewController, macOS 27.3).
//   swiftc -O webkit.swift -o webkit && ./webkit page.html 'first script' seconds 'second script'
// Nothing is shown: its window is off the screen and clear, there only so that the page's clocks run. It prints what the second script gives.
import WebKit
class D: NSObject, WKNavigationDelegate {
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, preferences p: WKWebpagePreferences, decisionHandler h: @escaping (WKNavigationActionPolicy, WKWebpagePreferences) -> Void) {
    p.allowsContentJavaScript = a.targetFrame?.isMainFrame ?? false; h(.allow, p) }
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let args = CommandLine.arguments, url = URL(fileURLWithPath: args[1]), d = D(), w = WKWebView(frame: NSRect(x: 0, y: 0, width: 402, height: 874))
let off = NSWindow(contentRect: NSRect(x: -9000, y: -9000, width: 402, height: 874), styleMask: [.borderless], backing: .buffered, defer: false)
off.alphaValue = 0; off.ignoresMouseEvents = true; off.contentView = w
let occ = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
if w.responds(to: occ) { unsafeBitCast(w.method(for: occ), to: (@convention(c) (AnyObject, Selector, Bool) -> Void).self)(w, occ, false) }
off.orderBack(nil); let awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "test")
w.navigationDelegate = d; w.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
  w.evaluateJavaScript(args[2] + ";0") { _, e in if let e = e { print("first script: \(e)") }
    DispatchQueue.main.asyncAfter(deadline: .now() + Double(args[3])!) {
      w.evaluateJavaScript(args[4]) { r, e in print(r ?? "none", e.map { "\($0)" } ?? "")
        if args.count > 5 { w.takeSnapshot(with: nil) { i, _ in if let t = i?.tiffRepresentation, let b = NSBitmapImageRep(data: t), let g = b.representation(using: .png, properties: [:]) { try? g.write(to: URL(fileURLWithPath: args[5])) }; exit(0) } } else { exit(0) } } } } }
app.run()
