# UE6 test: JRender inside UE's own canvas

Matthew's ask (Dec 20): JRender should draw inside UE6's canvas, one renderer path, not laid over it. This folder is the first
test of that, on his Mac. It is a test, not a product, and it changes nothing in the lean or the release.

- `Exp7UETest/`: a minimal UE C++ project with one plugin, `Exp7JRender`.
  - `SExp7View` is a Slate widget. On the game thread it drives JRender's native Rust runtime through the same `jrd_*` calls
    the browser host makes on the wasm, and copies each changed frame.
  - `FExp7DLElement` is a custom Slate element (`ICustomSlateElement`). Its render-thread pass draws that frame into Slate's own
    output texture, inside the widget's rect, in Slate's paint order.
  - `Shaders/Private/Exp7JRenderDL.usf` is `rust/runtime/src/dl.wgsl` written as UE HLSL; UE compiles it for Metal (and,
    later, WGSL through Tint for the web platform).
  - Editor: Window > Exp7 view, or the console command `Exp7.OpenView`.
- `fixtures/composer-setup-390.dl`: the composer's opening screen at 390 px, the draw list JRViews loads, captured from the
  1.8.196 lean by `tools/capture_view.mjs`. Made-up content only.
- `native_check/`: loads that draw list into the runtime natively (no wasm) and dumps what a host draws. On Linux x86_64
  the vertices, group table, uniform and draw ranges are byte-identical to the shipped wasm's.
- `tools/setup_mac.sh <UE6 folder>`: builds the runtime as a Mac static library, copies fonts and the view into the plugin,
  and builds the editor target.

Rules kept: strict fail and carry on (a view whose files, fonts or draw list fail draws nothing, says why once in the log,
and the editor carries on; the plugin is Mac-only by its allow list, so other platforms don't build it, rather than building
it without JRender); bound driven (the widget asks for the view's width); art stays JRender's.

Unreal EULA: this project builds against Matthew's local UE6 fork, which is under the Unreal Engine EULA (`LICENSE.md` at the
fork's root). This folder holds only our own code and calls UE's public APIs; no engine code is copied here.

Known limits of this first test: no 4x MSAA yet (the browser draws with 4x MSAA, so edges look rougher); the scene's height
is the widget's, so only the top of the view shows; hover is wired, taps and text fields are not.
