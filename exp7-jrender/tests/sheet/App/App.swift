// The platform in a sheet on an iPhone, as the Shortcuts app shows it: how far a drag moves the sheet, and what the page says of itself.
// run.sh builds and runs it in the simulator, with nothing shown.
import UIKit
import WebKit
@main class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(_ a: UIApplication, configurationForConnecting s: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration { let c = UISceneConfiguration(name: nil, sessionRole: s.role); c.delegateClass = SD.self; return c }
}
class SD: UIResponder, UIWindowSceneDelegate { var window: UIWindow?
  func scene(_ s: UIScene, willConnectTo x: UISceneSession, options: UIScene.ConnectionOptions) { window = UIWindow(windowScene: s as! UIWindowScene); window!.rootViewController = Host(); window!.makeKeyAndVisible() } }
class Host: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, preferences p: WKWebpagePreferences, decisionHandler h: @escaping (WKNavigationActionPolicy, WKWebpagePreferences) -> Void) { p.allowsContentJavaScript = a.targetFrame?.isMainFrame ?? false; h(.allow, p) }
  let sheet = UIViewController(); var web: WKWebView!; var link: CADisplayLink!; var rest: CGFloat = -1; var most: CGFloat = 0; var said: [String] = []; var up = false
  let out = URL(fileURLWithPath: ProcessInfo.processInfo.environment["OUT"] ?? "/tmp/none.txt")
  func write() { try? "moved \(Int(most)) \(up && sheet.presentingViewController == nil ? "CLOSED" : "open") | \(said.joined(separator: " "))".write(to: out, atomically: true, encoding: .utf8) }
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) { said = ["\(m.body)"]; write() }
  override func viewDidAppear(_ x: Bool) { super.viewDidAppear(x); if up { return }
    view.backgroundColor = .systemGray
    let c = WKWebViewConfiguration(); c.userContentController.add(self, name: "say"); web = WKWebView(frame: .zero, configuration: c); web.isInspectable = true
    sheet.view = web; let nav = UINavigationController(rootViewController: sheet); sheet.title = "Test"; nav.modalPresentationStyle = .pageSheet
    let e = ProcessInfo.processInfo.environment, b = Bundle.main; web.navigationDelegate = self
    c.userContentController.addUserScript(WKUserScript(source: "const CASE=\"\(e["CASE"]!)\";" + (try! String(contentsOf: b.url(forResource: "platform", withExtension: "js")!, encoding: .utf8)), injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let u = b.url(forResource: e["LEAN"]!, withExtension: "html")!; web.loadFileURL(u, allowingReadAccessTo: u.deletingLastPathComponent())
    present(nav, animated: false) { self.up = true; DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.link = CADisplayLink(target: self, selector: #selector(self.tick)); self.link.add(to: .main, forMode: .common) } } }
  @objc func tick() { guard let v = sheet.navigationController?.view, let w = v.window, let l = v.layer.presentation() else { write(); return }
    let y = l.convert(CGPoint.zero, to: w.layer.presentation() ?? w.layer).y; if rest < 0 { rest = y }; if y - rest > most { most = y - rest; write() } }
}
