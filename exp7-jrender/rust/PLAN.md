# JRender plan (as of Nov 2, 2026)

## Research findings (sources checked Nov 2, 2026)

### WASI 0.3
- **Status:** WASI 0.3 is stable, with native component-model async (`async func`, `stream`, `future`). Release dates:
  - 0.3.0: June 11, 2026
  - 0.3.1: Aug 11
  - 0.3.2: Oct 13
  - 0.3.3 is planned for Dec 8
  - Sources: https://wasi.dev/roadmap, https://wasi.dev/releases/wasi-p3, https://github.com/WebAssembly/WASI/releases
- **Wasmtime:** 46 and later run WASI 0.3 by default. Versions 43–45 only run the rc snapshots, and the WIT versions must match (https://component-model.bytecodealliance.org/running-components/wasmtime.html).
- **jco:**
  - `jco transpile` maps 0.3 imports to `@bytecodealliance/preview3-shim` (https://bytecodealliance.github.io/jco/wasi/preview3-shim.html).
  - An independent audit (Sep 2026) found the browser build of preview3-shim is mostly stubs, with only random implemented. jco's async output also has a hard dependency on JSPI (https://tangled.org/jauntywunderkind.bsky.social/zhakram/blob/main/doc/research/p3-frontier.solmax.md).
- **Browsers:** no browser runs WASI or components natively. "WASI 0.3 in a browser" today means jco transpiling the component into a core module plus generated JS glue plus the shim, and that needs JSPI.
  - JSPI shipped in Chrome 137 (https://v8.dev/blog/jspi). It is not in Safari.
- **What this means for us:**
  - The renderer needs no WASI interfaces: no filesystem, sockets or HTTP. Time and input come from the host.
  - Going through WASI 0.3 or jco in the browser would add generated JS and a JSPI dependency, and it would break Safari, in exchange for nothing we use.
- **Decision:** ship a plain core wasm module with a tiny, stable C-like ABI (see format/JRB.md).
  - Keep the same ABI expressible as a WIT world (`jrender:scene`) so that the native toolchain can build it as a wasip3 component. That covers the compiler-in-wasm, Wasmtime tests and server-side thumbnails.
  - Revisit when a browser ships components natively. No browser has announced this.

### WebGPU from Wasm without JS
- **Not possible today.** WebGPU is a JS/IDL API, and Wasm can only reach it through imported JS functions.
- **Existing options:**
  - Emscripten / emdawnwebgpu and wasm_webgpu are 1:1 JS shims (https://github.com/juj/wasm_webgpu).
  - Wasmer's webgpu bridge also needs JSPI (https://github.com/wasmerio/webgpu).
- **Minimum glue we chose:** Wasm owns everything (scene, tessellation, paints, the WGSL source, state and timing) and exposes plain buffers. JS does only the following:
  1. instantiates the module
  2. creates the device, pipeline and buffers
  3. copies the dirty buffers Wasm reports
  4. issues 1–2 draws
  5. forwards pointer, resize and reduced-motion events
  6. calls requestAnimationFrame only while Wasm says it is animating
- **Size:** 35 non-blank JS lines (web/index.html). The scene, interaction and animation logic in JS is zero lines.
- **Why not wgpu-in-wasm:** it would bring a 300–600 KB wasm-bindgen glue layer for the same submit calls.

### Browsers on Matthew's Mac (macOS 27.2, arm64)
- **Chrome 156:** WebGPU is on by default on macOS (since 113). JSPI is available.
- **Safari 27.2:** WebGPU is enabled by default (since Safari 26: https://webkit.org/blog/17333/webkit-features-in-safari-26-0/, gpuweb implementation-status wiki). No JSPI, which is one more reason to avoid jco-async in the browser.
- **Both browsers should run `dist/jrender.html` as is.** It uses only WebGPU core, `DecompressionStream` (Safari 16.4 and later) and `atob`.
  - This was not yet opened on the Mac, because `open -a` is not allowed. Next step: Matthew double-clicks the file.

### Toolchain recommendation
- **Use Rust stable with `wasm32-unknown-unknown`,** hand-written `extern "C"` exports, no wasm-bindgen and no wgpu.
  - Box: rustc 1.99.1 via rustup, with the wasm32-unknown-unknown and wasm32-wasip2 targets installed.
  - The runtime is 60,145 B raw / 21.5 KB brotli. M1 target is 30 KB or less: `#![no_std]` plus a bump allocator, and `wasm-opt -Oz`.
- **Use `wasm32-wasip2` + wit-bindgen** only for native and component builds of the same crate, such as compiler-in-wasm or Wasmtime golden tests.
- **Zig** (wasm32-freestanding) gives smaller binaries but we'd lose Rust's test tooling and the wit-bindgen path.
- **C via clang** would also work. Neither Zig nor C is worth the switch now.

## Milestones
- **M0, done (this commit):**
  - JRB v0 spec
  - Python compiler (room.svg + parts.svg + states.json)
  - Rust runtime: parse, curve flattening, ear clipping, pattern expansion with cell and band clipping, gradients in WGSL, analytic soft shadow, cubic-bezier timing, state machine, hit-testing, reduced motion, zero-work idle
  - one-file dist
  - headless WebGPU screenshots and a pixel comparison against Chrome's SVG raster
- **M1, fidelity and size:**
  - Fill rule:
    - stencil-then-cover for nonzero/evenodd with holes and self-intersection (v0 ear clipping is simple polygons only)
    - non-convex clip paths (v0 is convex only)
  - Gradients: dither, and banding QA at 2x.
  - Text: glyph paths compiled into JRB, so labels have no font dependency.
  - Size:
    - per-path Q and palette indices
    - no_std runtime and wasm-opt
    - target: room dist 20 KB or less gzipped
- **M2, interaction:**
  - multiple subjects bound to node ids, and path hit regions
  - keyboard focus via a hidden focus proxy, the one unavoidable DOM element, for a11y
  - drag, drop-pending and invalid states
  - TIMELINE tracks (finite, never a looping shine)
- **M3, pipeline:** jrbc becomes pipeline2 stage `11_jrb`, with golden-image QA against stage 07 and a perf budget.

## Mac setup (needed only to rebuild the runtime on the Mac; not done, waiting for your OK)
This is about 250 MB in `~/.rustup` and `~/.cargo`, user-level, and needs no sudo. Type:
```
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --target wasm32-unknown-unknown
```
