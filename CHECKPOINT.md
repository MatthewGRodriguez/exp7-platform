# CHECKPOINT: JRender M0 (Nov 2, 2026, about 5:10 AM CST)

## Done
- **Research:** see PLAN.md. Decision: core wasm (Rust, wasm32-unknown-unknown) with a C-like ABI, not WASI 0.3 or jco in the browser.
- **compiler/jrbc.py:** handles room.svg and parts.svg plus states.json.
  - room: 6,762 B (gz 3,335 / br 2,825) against SVG 9,961 (3,323 / 2,824)
  - slab: 1,133 B (524 / 512) against 2,620 (820 / 673)
- **runtime/ (Rust):** a 60,104 B wasm. `cargo test` passes: room static geometry is 28,011 triangles, and the scene goes idle with zero work after the animation settles.
- **web/index.html:** 35 JS lines of glue. **dist/jrender.html** is one self-contained file:
  - total 41,646 B (gz 30,772)
  - embedded wasm: 60,104 raw, 24,701 gz, 32,936 b64
  - embedded JRB: 6,762 raw, 3,335 gz, 4,448 b64
  - html + JS shell: 4,262
  - It works from file://.
- **Headless Chrome 156 WebGPU (SwiftShader) on the box** works with flags `--enable-unsafe-webgpu --enable-features=Vulkan --use-vulkan=swiftshader --use-angle=swiftshader --enable-unsafe-swiftshader`.
  - Without `--use-vulkan` the canvas is not composited into screenshots.
- **Pixel comparison against Chrome's own SVG raster** (1440x802, button excluded): mean |dRGB| is 2.58 overall.
  - The wall is 0.27.
  - The floor is 10.6: the chip pattern is the same, but subpixel chip edges differ. Chrome resamples a pattern tile, while we emit exact geometry with 4x MSAA.
- **Interaction:** hover, press and release all animate; cursor changes to a pointer over the button.
  - In reduced motion the button does not move, and the shadow carries the state.
  - rAF calls while idle, settled and after leave: 0 in every mode.

## Open
- Mac Rust is not installed (waiting for approval; the command is in PLAN.md).
- dist has not been opened in Safari or Chrome on the Mac yet.
- M1 list is in PLAN.md.

## Paths
- Box: `/workspace/td/jrender/repo` (rustup is in `~/.cargo`, puppeteer-core in `/workspace/td/jrender/tools`)
- Mac: `/Users/user-rodri/Home/Dev/JRender`
