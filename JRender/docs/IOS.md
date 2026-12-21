# JRender on iOS Shortcuts (M4)

## Files (dist/, built by tools/build_dist.py; mirrored in /workspace/td/jrender/out/m4 on the box)
- `jrender_ios.html`: the real build. Printable ASCII + LF only, classic script, no eval/Function/document.write/Worker/blob/storage/fetch.
- `jrender_ios.html.b64`: the same file as base64 on one line.
- `jrtest_ios.html` / `jrtest_ios.html.b64`: device test. It runs the probes, then 3.5 s of the real scene, then shows a large report with Copy/Share/Hide buttons and a text box.
- Base64 checks, all decoding to the same sha256:
  - `base64 -w0`
  - 76-column wrapped
  - CRLF-wrapped
  - URL-safe without padding
  - Node `btoa`/`atob` and `Buffer`
  - browser `atob` plus `crypto.subtle`
- The payloads are basE91 (91-char alphabet without `<`, `\`, `&`). The decoder skips every other char, so line breaks or CRs added by any tool are harmless.

## What the sources say
- **Quick Look runs no JavaScript:** iOS Quick Look shows HTML/CSS but runs no JavaScript (tested on iOS 26.3: https://convika.com/guides/open-html-file-on-iphone/).
  - Since iOS 14, Show Web Page / Show Result do not run locally made HTML (https://www.reddit.com/r/shortcuts/comments/midddc/ , https://www.reddit.com/r/shortcuts/comments/iuaqnn/).
  - The working route is URL `data:text/html;base64,...` plus Open URLs, which opens Safari.
- **Navigation:** Safari 14+ blocks *page-initiated* top-level navigation to data: URLs, but allows direct, user/app navigation (Apple engineer: https://developer.apple.com/forums/thread/650034 ; https://caniuse.com/mdn-http_data-url_top_level_navigation_blocked). Open URLs from Shortcuts is direct navigation.
- **iOS 17+:** an un-encoded data: URL breaks on `#`, so use base64 (https://talk.automators.fm/t/tip-running-javascript-in-shortcuts-ios-macos/16575). The same source puts the Shortcuts memory cap at about 200 MB.
- **Size:** WebKit caps URLs at 64 MB (`maximumURLSize = 0x04000000`, https://github.com/WebKit/WebKit/blob/main/Source/WebCore/page/SecurityOrigin.cpp). data: URLs load in-process on Cocoa, so the 2 MB IPC URL limit does not apply (https://github.com/WebKit/WebKit/pull/70224). Our 155-167 K chars are far below both.
- **WebGPU:** ships on by default in Safari 26 for iOS/iPadOS/macOS (https://webkit.org/blog/17333/webkit-features-in-safari-26-0/ , https://developer.apple.com/documentation/safari-release-notes/safari-26-release-notes.md).
  - WebGPU is secure-context only.
  - **WebKit does not treat a top-level data: document as a secure context** (https://bugs.webkit.org/show_bug.cgi?id=250418 , https://github.com/WebKit/WebKit/pull/8556). Chrome agrees: tested here, `isSecureContext` false and `navigator.gpu` undefined.
  - So the data: URL route very likely decodes fine but has no WebGPU. The device test settles it.

## Box results (headless Chrome 156)
| context | origin / secure | wasm + our decoder | WebGPU | scene renders | resize |
|---|---|---|---|---|---|
| top-level `data:text/html;base64` (also CRLF) | null / false | PASS (all 8 payloads, bytes exact) | FAIL (no navigator.gpu) | no, clear on-page message | n/a |
| sandbox="allow-scripts" srcdoc in a secure parent | null / true | PASS | PASS (render + compute) | PASS, 0 px vs M3 at 1280x800 | PASS (canvas 800x446 native px) |
| http | secure | PASS | PASS | PASS | PASS |

Worker from a blob URL works in all three. OffscreenCanvas WebGPU in a worker works only over http. SharedArrayBuffer is absent in all three, because there is no cross-origin isolation.

## Shortcut A: data URL in Safari (fully offline, no hosting)
1. Save `jrtest_ios.html.b64` (or `jrender_ios.html.b64`) to iCloud Drive > Shortcuts.
2. New shortcut, actions in order:
   1. **Get File** (Service: iCloud Drive, File Path: `jrtest_ios.html.b64`, Error If Not Found on)
   2. **Get Text from Input**
   3. **Text**: `data:text/html;base64,` followed by the Text variable from step 2 (no spaces or line breaks)
   4. **URL** (input: Text)
   5. **Open URLs**

Pasting the base64 straight into a Text action also works in principle (155-167 K chars), but huge Text fields in the editor are slow. Step 1 avoids that. The Text size limit is unverified.

## Shortcut B: fallback without the data URL
1. **Get File** `jrtest_ios.html.b64`
2. **Base64 Encode**, set to Mode: Decode
3. **Set Name**: `jrtest.html`
4. **Save File** to iCloud Drive

On a Mac, open the saved file in Safari (a file:// page counts as secure there, so WebGPU should work). Use File > Open, or run `open -a Safari` yourself if you like (the agent never does). On iPhone, Files can only Quick Look it (no JS). Opening it in an app with a real browser view is the only on-device fallback.
