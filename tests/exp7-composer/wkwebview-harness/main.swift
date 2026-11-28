// Minimal WKWebView harness to prove the official in-document composer path
// on a real WKWebView (Shortcuts is the acceptance host). Loads a file://
// workflow page with ?composer-proof=1 only — it must not Connect or take
// over an existing bridge WebSocket.
import AppKit
import WebKit
import Foundation

final class Harness: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
  let pageURL: URL
  let accessDir: URL
  let outURL: URL
  let timeout: TimeInterval
  var window: NSWindow!
  var webView: WKWebView!
  var done = false
  var polls = 0
  var lastJS = ""
  var navError: String?

  init(pageURL: URL, accessDir: URL, outURL: URL, timeout: TimeInterval) {
    self.pageURL = pageURL
    self.accessDir = accessDir
    self.outURL = outURL
    self.timeout = timeout
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    start()
  }

  func start() {
    if webView != nil { return }

    let config = WKWebViewConfiguration()
    let prefs = config.preferences
    prefs.javaScriptCanOpenWindowsAutomatically = false
    // Only set documented / widely-used file-access keys. Undefined KVC keys throw
    // NSUnknownKeyException and abort the harness (WebGPU is not toggled this way).
    prefs.setValue(true, forKey: "allowFileAccessFromFileURLs")
    config.setValue(true, forKey: "allowUniversalAccessFromFileURLs")
    if #available(macOS 13.0, *) {
      let page = WKWebpagePreferences()
      page.allowsContentJavaScript = true
      config.defaultWebpagePreferences = page
    }

    let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1600, height: 1100), configuration: config)
    view.navigationDelegate = self
    view.uiDelegate = self
    self.webView = view

    let window = NSWindow(
      contentRect: NSRect(x: 40, y: 40, width: 1600, height: 1100),
      styleMask: [.titled, .closable, .resizable, .miniaturizable],
      backing: .buffered,
      defer: false
    )
    window.title = "exp7 WKWebView harness (no Connect)"
    window.contentView = view
    window.isReleasedWhenClosed = false
    window.level = .normal
    window.orderFront(nil)
    self.window = window

    logLine("harness loading \(pageURL.absoluteString)")
    // Grant directory read access, then load the file URL *with* the query
    // (loadFileURL strips query, which would skip ?composer-proof=1).
    view.loadFileURL(pageURL, allowingReadAccessTo: accessDir)
    if let query = URLComponents(url: pageURL, resolvingAgainstBaseURL: false)?.query, !query.isEmpty {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
        view.load(URLRequest(url: self.pageURL))
      }
    }

    Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] t in
      guard let self = self, !self.done else { t.invalidate(); return }
      self.polls += 1
      self.webView.evaluateJavaScript(
        """
        (function(){
          var r = window.__hostComposerProof || null;
          return JSON.stringify({
            title: document.title,
            href: String(location.href),
            search: String(location.search),
            hostproof: document.body && document.body.dataset.hostproof,
            rec: r && { token: r.token, status: r.status, passed: r.proof && r.proof.passed, failed: r.proof && r.proof.failed, ms: r.proof && r.proof.ms, embedMode: r.embedMode || (r.proof && r.proof.embedMode), error: r.error, loadNote: r.loadNote },
            connected: !!(window.bridge && window.bridge.connected),
            embedMode: (document.getElementById('plComposerMount') && document.getElementById('plComposerMount').dataset.embedMode) || null
          });
        })()
        """
      ) { result, err in
        if let err = err { self.lastJS = "js-error: \(err.localizedDescription)"; return }
        let s = result as? String ?? ""
        self.lastJS = s
        if s.contains("\"status\":\"pass\"") || s.contains("\"status\":\"fail\"") || s.contains("hostproof-done") || s.contains("hostproof-fail") {
          self.finish(js: s, reason: "js-state")
        }
      }
      if Date().timeIntervalSinceReferenceDate - startRef > self.timeout {
        self.finish(js: self.lastJS, reason: "timeout")
      }
    }
  }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    navError = error.localizedDescription
    logLine("nav fail \(error)")
  }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    navError = error.localizedDescription
    logLine("nav provisional fail \(error)")
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    logLine("nav finish \(webView.url?.absoluteString ?? "")")
  }

  func finish(js: String, reason: String) {
    if done { return }
    done = true
    var rec: [String: Any] = [
      "reason": reason,
      "href": pageURL.absoluteString,
      "polls": polls,
      "js": js,
      "navError": navError as Any,
      "at": ISO8601DateFormatter().string(from: Date())
    ]
    if let data = js.data(using: .utf8),
       let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
      rec["parsed"] = obj
    }
    if let data = try? JSONSerialization.data(withJSONObject: rec, options: [.prettyPrinted, .sortedKeys]) {
      try? data.write(to: outURL)
    }
    logLine("harness done reason=\(reason) js=\(js)")
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
      NSApp.terminate(nil)
    }
  }
}

let startRef = Date().timeIntervalSinceReferenceDate
let args = CommandLine.arguments
guard args.count >= 3 else {
  fputs("usage: exp7-wkwebview-harness <file-url-or-path> <out.json> [timeout-seconds]\n", stderr)
  exit(2)
}
let raw = args[1]
let pageURL: URL
if raw.hasPrefix("file:") || raw.hasPrefix("http") {
  pageURL = URL(string: raw)!
} else {
  pageURL = URL(fileURLWithPath: raw)
}
let outURL = URL(fileURLWithPath: args[2])
let timeout = TimeInterval(args.count > 3 ? (Double(args[3]) ?? 180) : 180)
let accessDir = pageURL.deletingLastPathComponent()

func logLine(_ s: String) {
  let line = s + "\n"
  FileHandle.standardError.write(Data(line.utf8))
  let logURL = outURL.deletingLastPathComponent().appendingPathComponent("harness.log")
  if !FileManager.default.fileExists(atPath: logURL.path) {
    FileManager.default.createFile(atPath: logURL.path, contents: nil)
  }
  if let h = try? FileHandle(forWritingTo: logURL) {
    defer { try? h.close() }
    try? h.seekToEnd()
    try? h.write(contentsOf: Data(line.utf8))
  }
}

logLine("harness start page=\(pageURL.absoluteString)")
let app = NSApplication.shared
app.setActivationPolicy(.regular)
let harness = Harness(pageURL: pageURL, accessDir: accessDir, outURL: outURL, timeout: timeout)
app.delegate = harness
harness.start()
if #available(macOS 14.0, *) {
  app.activate()
} else {
  app.activate(ignoringOtherApps: true)
}
// Independent timeout in case the run loop is idle.
DispatchQueue.main.asyncAfter(deadline: .now() + timeout + 2) {
  if !harness.done { harness.finish(js: harness.lastJS, reason: "dispatch-timeout") }
}
app.run()
