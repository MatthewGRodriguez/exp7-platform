// WKWebView harness for the official in-document composer.
// Acceptance host is Shortcuts: HTML is shown as a document string (data: URL
// or loadHTMLString), origin typically "null", not file://. This harness
// mimics that. It must not Connect or take over an existing bridge WebSocket.
import AppKit
import WebKit
import Foundation

func logLine(_ s: String, outURL: URL) {
  let line = s + "\n"
  FileHandle.standardError.write(Data(line.utf8))
  let logURL = outURL.deletingLastPathComponent().appendingPathComponent("harness.log")
  if !FileManager.default.fileExists(atPath: logURL.path) {
    FileManager.default.createFile(atPath: logURL.path, contents: nil)
  }
  if let h = try? FileHandle(forWritingTo: logURL) {
    defer { try? h.close() }
    _ = try? h.seekToEnd()
    try? h.write(contentsOf: Data(line.utf8))
  }
}

final class Harness: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
  let loadMode: String
  let html: String?
  let pageURL: URL?
  let accessDir: URL?
  let outURL: URL
  let timeout: TimeInterval
  let holdAfter: TimeInterval
  var window: NSWindow!
  var webView: WKWebView!
  var done = false
  var proofDone = false
  var polls = 0
  var lastJS = ""
  var navError: String?
  var loadHref = ""

  init(loadMode: String, html: String?, pageURL: URL?, accessDir: URL?, outURL: URL, timeout: TimeInterval, holdAfter: TimeInterval) {
    self.loadMode = loadMode
    self.html = html
    self.pageURL = pageURL
    self.accessDir = accessDir
    self.outURL = outURL
    self.timeout = timeout
    self.holdAfter = holdAfter
  }

  func log(_ s: String) { logLine(s, outURL: outURL) }

  func applicationDidFinishLaunching(_ notification: Notification) { start() }

  func start() {
    if webView != nil { return }
    let config = WKWebViewConfiguration()
    let prefs = config.preferences
    prefs.javaScriptCanOpenWindowsAutomatically = false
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
    window.title = "exp7 WKWebView harness (Shortcuts-like, no Connect)"
    window.contentView = view
    window.isReleasedWhenClosed = false
    window.level = .floating
    window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
    window.setFrame(NSRect(x: 10, y: 40, width: 1680, height: 1040), display: true)
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
    self.window = window

    if loadMode == "data" || loadMode == "html-string", let html = html {
      // Inject a proof flag so autorun can run without a query string
      // (data: and loadHTMLString have no ?composer-proof=1).
      var injected = html
      let flag = "<script>window.__EXP7_COMPOSER_PROOF__=1;</script>"
      if let range = injected.range(of: "<head>") {
        injected.replaceSubrange(range, with: "<head>" + flag)
      } else {
        injected = flag + injected
      }
      // Also patch older HTML that only looks at location.search.
      injected = injected.replacingOccurrences(
        of: "if (q.get(\"composer-proof\") === \"1\" || q.get(\"proof\") === \"1\") {",
        with: "if (q.get(\"composer-proof\") === \"1\" || q.get(\"proof\") === \"1\" || window.__EXP7_COMPOSER_PROOF__ === 1) {"
      )
      if loadMode == "data" {
        let b64 = Data(injected.utf8).base64EncodedString()
        let url = URL(string: "data:text/html;charset=utf-8;base64," + b64)!
        loadHref = "data:text/html;charset=utf-8;base64,(\(b64.count) chars)"
        log("harness loading data: HTML (\(injected.utf8.count) B, base64 \(b64.count) chars)")
        view.load(URLRequest(url: url))
      } else {
        loadHref = "loadHTMLString baseURL=nil"
        log("harness loading loadHTMLString (\(injected.utf8.count) B), baseURL=nil")
        view.loadHTMLString(injected, baseURL: nil)
      }
    } else if let pageURL = pageURL {
      loadHref = pageURL.absoluteString
      log("harness loading file \(pageURL.absoluteString)")
      if let accessDir = accessDir {
        view.loadFileURL(pageURL, allowingReadAccessTo: accessDir)
        if let query = URLComponents(url: pageURL, resolvingAgainstBaseURL: false)?.query, !query.isEmpty {
          DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
            view.load(URLRequest(url: pageURL))
          }
        }
      }
    }

    Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] t in
      guard let self = self, !self.done else { t.invalidate(); return }
      self.polls += 1
      self.webView.evaluateJavaScript(
        """
        (function(){
          var r = window.__hostComposerProof || null;
          var ls = null;
          try { localStorage.setItem('exp7.harness','1'); ls = localStorage.getItem('exp7.harness'); } catch (e) { ls = 'error:' + (e.message || e); }
          var mount = document.getElementById('plComposerMount');
          var c = document.getElementById('c');
          if (!c) {
            var m = document.getElementById('plComposerMount');
            c = m && m.shadowRoot && (m.shadowRoot.getElementById('c') || m.shadowRoot.querySelector('canvas'));
          }
          if (c && c.scrollIntoView) { try { c.style.scrollMarginTop = '0px'; c.style.scrollMarginLeft = '0px'; c.scrollIntoView({block:'start', inline:'start'}); } catch (e) {} } else if (mount && mount.scrollIntoView) try { mount.scrollIntoView({block:'start', inline:'start'}); } catch (e) {}
          var cr = c && c.getBoundingClientRect();
          var boxes = null;
          try {
            var C = window.__composer;
            if (!C && c && c.getRootNode) {
              var rn = c.getRootNode();
              C = (rn.defaultView && rn.defaultView.__composer) || (rn.host && rn.host.ownerDocument && rn.host.ownerDocument.defaultView && rn.host.ownerDocument.defaultView.__composer);
            }
            if (C && C.layers) boxes = C.layers.map(function(L, i) {
              return { i: i, comp: L.comp, name: L.name, q: L.q, pivot: L.pivot, w: L.w, h: L.h };
            });
          } catch (e) { boxes = null; }
          return JSON.stringify({
            canvas: cr && { x: cr.x, y: cr.y, w: cr.width, h: cr.height, dpr: devicePixelRatio },
            layers: boxes,
            title: document.title,
            href: String(location.href).slice(0, 180),
            origin: String(location.origin),
            protocol: String(location.protocol),
            search: String(location.search),
            hostproof: document.body && document.body.dataset.hostproof,
            localStorage: ls,
            rec: r && { token: r.token, status: r.status, passed: r.proof && r.proof.passed, failed: r.proof && r.proof.failed, ms: r.proof && r.proof.ms, embedMode: r.embedMode || (r.proof && r.proof.embedMode), error: r.error, loadNote: r.loadNote },
            results: (r && r.proof && r.proof.results) ? r.proof.results.map(function(x){ var d = ''; try { d = x.pass ? '' : JSON.stringify(x.d).slice(0, 600); } catch (e) { d = 'unserializable'; } return { name: x.name, pass: !!x.pass, d: d }; }) : null,
            connected: !!(window.bridge && window.bridge.connected),
            embedMode: (mount && mount.dataset.embedMode) || null,
            ready: !!(document.body && document.body.dataset && document.body.dataset.ready)
          });
        })()
        """
      ) { result, err in
        if let err = err { self.lastJS = "js-error: \(err.localizedDescription)"; return }
        let s = result as? String ?? ""
        self.lastJS = s
        if let data = s.data(using: .utf8),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let c = obj["canvas"] as? [String: Any],
           let win = self.window {
          let x = (c["x"] as? NSNumber)?.doubleValue ?? 0
          let y = (c["y"] as? NSNumber)?.doubleValue ?? 0
          let w = (c["w"] as? NSNumber)?.doubleValue ?? 0
          let h = (c["h"] as? NSNumber)?.doubleValue ?? 0
          let dpr = (c["dpr"] as? NSNumber)?.doubleValue ?? 1
          let flipped = self.webView.isFlipped
          let vh = self.webView.bounds.height
          let cocoaY = flipped ? y : (vh - y - h)
          let rect = NSRect(x: x, y: cocoaY, width: w, height: h)
          let inWin = self.webView.convert(rect, to: nil)
          let screen = win.convertToScreen(inWin)
          let rec: [String: Any] = [
            "cssX": x, "cssY": y, "cssW": w, "cssH": h, "dpr": dpr,
            "viewFlipped": flipped, "viewH": vh,
            "screenX": screen.origin.x, "screenY": screen.origin.y,
            "screenW": screen.size.width, "screenH": screen.size.height,
            "screenTopLeftX": screen.origin.x,
            "screenTopLeftY": win.screen.map { $0.frame.maxY - screen.origin.y - screen.size.height } ?? screen.origin.y
          ]
          if let data = try? JSONSerialization.data(withJSONObject: rec, options: [.prettyPrinted]) {
            try? data.write(to: self.outURL.deletingLastPathComponent().appendingPathComponent("canvas.json"))
          }
          if let layers = obj["layers"] {
            var rec2 = rec
            rec2["layers"] = layers
            if let data2 = try? JSONSerialization.data(withJSONObject: rec2, options: [.prettyPrinted]) {
              try? data2.write(to: self.outURL.deletingLastPathComponent().appendingPathComponent("layers.json"))
            }
          }
        }
        if !self.proofDone && (s.contains("\"status\":\"pass\"") || s.contains("\"status\":\"fail\"") || s.contains("hostproof-done") || s.contains("hostproof-fail")) {
          self.proofDone = true
          self.log("proof reached: \(s)")
          if self.holdAfter <= 0 {
            self.finish(js: s, reason: "js-state")
          } else {
            self.log("holding window \(self.holdAfter)s for cursor / recording")
            DispatchQueue.main.asyncAfter(deadline: .now() + self.holdAfter) {
              self.finish(js: self.lastJS, reason: "js-state-held")
            }
          }
        }
      }
      if Date().timeIntervalSinceReferenceDate - startRef > self.timeout {
        self.finish(js: self.lastJS, reason: "timeout")
      }
    }
  }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    navError = error.localizedDescription
    log("nav fail \(error)")
  }
  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    navError = error.localizedDescription
    log("nav provisional fail \(error)")
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    log("nav finish \(webView.url?.absoluteString.prefix(120) ?? "")")
  }

  func finish(js: String, reason: String) {
    if done { return }
    done = true
    var rec: [String: Any] = [
      "reason": reason,
      "loadMode": loadMode,
      "loadHref": loadHref,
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
    log("harness done reason=\(reason) js=\(js)")
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
      NSApp.terminate(nil)
    }
  }
}

let startRef = Date().timeIntervalSinceReferenceDate
let args = CommandLine.arguments
// usage: exp7-wkwebview-harness [--data|--html-string] <html-or-url> <out.json> [timeout] [hold-after]
var loadMode = "file"
var i = 1
if i < args.count && (args[i] == "--data" || args[i] == "--html-string" || args[i] == "--file") {
  loadMode = String(args[i].dropFirst(2)) // "data" / "html-string" / "file"
  if args[i] == "--html-string" { loadMode = "html-string" }
  i += 1
}
guard i + 1 < args.count else {
  fputs("usage: exp7-wkwebview-harness [--data|--html-string|--file] <html-path-or-url> <out.json> [timeout-seconds] [hold-after-seconds]\n", stderr)
  exit(2)
}
let raw = args[i]
let outURL = URL(fileURLWithPath: args[i + 1])
let timeout = TimeInterval((i + 2 < args.count) ? (Double(args[i + 2]) ?? 180) : 180)
let holdAfter = TimeInterval((i + 3 < args.count) ? (Double(args[i + 3]) ?? 0) : 0)

var html: String? = nil
var pageURL: URL? = nil
var accessDir: URL? = nil
if loadMode == "data" || loadMode == "html-string" {
  let url = raw.hasPrefix("file:") ? URL(string: raw)! : URL(fileURLWithPath: raw)
  html = try? String(contentsOf: url, encoding: .utf8)
  if html == nil {
    fputs("could not read HTML at \(raw)\n", stderr)
    exit(2)
  }
} else {
  if raw.hasPrefix("file:") || raw.hasPrefix("http") {
    pageURL = URL(string: raw)!
  } else {
    pageURL = URL(fileURLWithPath: raw)
  }
  accessDir = pageURL?.deletingLastPathComponent()
}

logLine("harness start mode=\(loadMode) hold=\(holdAfter)", outURL: outURL)
let app = NSApplication.shared
app.setActivationPolicy(.regular)
let harness = Harness(loadMode: loadMode, html: html, pageURL: pageURL, accessDir: accessDir, outURL: outURL, timeout: timeout, holdAfter: holdAfter)
app.delegate = harness
harness.start()
if #available(macOS 14.0, *) { app.activate() } else { app.activate(ignoringOtherApps: true) }
DispatchQueue.main.asyncAfter(deadline: .now() + timeout + 2) {
  if !harness.done { harness.finish(js: harness.lastJS, reason: "dispatch-timeout") }
}
app.run()
