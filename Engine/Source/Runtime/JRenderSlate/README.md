# JRenderSlate (Exp7 fork, not part of Epic's Unreal Engine)

This engine is an independently maintained fork of Unreal Engine, not maintained by Epic Games.

Exp7's Expense board, live inside a Slate window on Mac. The shipped page's own code runs in macOS's JavaScriptCore; the JRender
core (native static library) does hit testing, hover, scrolling and geometry; Slate's custom draw hook draws it with Metal.

- `Private/SJRenderBoard`: the widget. Slate mouse, wheel and key events in; a new snapshot to the render thread when something changed.
- `Private/JRenderScript`: the JavaScriptCore context and its calls to the native core.
- `Private/JRenderElement`, `Engine/Shaders/Private/JRenderDL.usf`: the draw hook and its shaders.
- `Web/board.js`: the few browser globals the page reads, and the board. `Web/fixture.js`: made-up data. Nothing is saved.
- Read at run time: `exp7-platform/exp7-platform-lean.html`. Linked: `Engine/Source/ThirdParty/JRender/lib/Mac/libjrender.a`, built from
  exp7-jrender `rust/runtime` with `cargo rustc --release --lib --crate-type staticlib --target aarch64-apple-darwin`.

Engine files changed: `Launch.Build.cs` (builds this module on Mac) and `LaunchLoop.cpp` (loads it before global shaders are set up).

Open it with `-JRenderBoard` or the console command `JRender.Board`. `-JRenderBoardTest=<folder>` drives it with Slate events and quits.

The engine around this module is Unreal Engine, under the Unreal Engine End User License Agreement in `LICENSE.txt` at the repository root.
