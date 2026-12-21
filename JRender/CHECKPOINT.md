## M7 (2026-11-02) faster geometry + lighter decoder model
- Geometry (runtime): flatten without per-sample allocations (same ops, same order), pattern fill reuses tile chips per tile,
  precomputed winding signs, ping-pong clip buffers, per-cell skip of clip edges that cannot cull. Buffers bit-identical
  (hash of all host buffers at 1024x570.5@2, 800x446@2, 390x700@3, 1280x800@1 unchanged).
- Renderer wasm now opt-level s (tools/build_runtime.sh; run it before build_dist). jsc --useJIT=0: init 189->54 ms, resize 589->179 ms.
- JRP model: 9 -> 7 contexts (orders 5, 8 dropped), tables stored xor 1<<31 so init is memory.fill. Ratio: -0.07% 1x,
  -0.2% scene 10x/50x, +0.07%/+0.38% wasm 10x/50x. Decode sum no-JIT ~-15%.
- Chunk policy by size (CAP 2 MiB raw per chunk, <=4 chunks of >=24 KB, ratio guard max(1%, 1 KB)); reproduces {2:2, 8:4}.
- Workers: up to 6 (hardwareConcurrency-1). Test page v4.
- Pixel: 0 px vs M3 at 1280x800. jrender_ios 3924c828 124853 B; jrtest_ios 0174738e 135988 B.

## M6 (2026-11-02) first-frame stage breakdown
- ?t (or window.__jrs) enables performance.now marks: text spawn decode compile instantiate device scene shader layout0 layout upload pipelines submit gpu_done presented. No cost without it.
- Pipelines via createRenderPipelineAsync, overlap layout; draw/tick gated on P.
## M6 (2026-11-02) first-frame stage breakdown
- ?t (or window.__jrs) enables performance.now marks: text spawn decode compile instantiate device scene shader layout0 layout upload pipelines submit gpu_done presented. No cost without it.
- Pipelines via createRenderPipelineAsync, overlap layout; draw/tick gated on P.
- Test page v3: heavy probes (single-thread compare, SAB, DS, Worker, WebGPU probe) moved after first frame. v2's 5065 ms TTFF included ~3.1 s of harness single-thread compare.
- Pixel: 0 px vs M3 at 1280x800. jrender_ios cdf49dbc 123041 B; jrtest_ios d1a06c1b 134171 B.
- Next lever: tessellation (jr_resize ~555 ms no-JIT on box) in Rust hot loops.

# CHECKPOINT: JRender M5 decode speed + memory budget (Nov 2, 2026, CST)

## Why decode was ~50x slower on Matthew's Mac (Safari, data: URL)
- Reproduced on the box with JavaScriptCore (jsvu build 325431):
  - JIT on: 7 wasm streams 90 ms, scene 73 ms.
# CHECKPOINT: JRender M5 decode speed + memory budget (Nov 2, 2026, CST)

## Why decode was ~50x slower on Matthew's Mac (Safari, data: URL)
- Reproduced on the box with JavaScriptCore (jsvu build 325431):
  - JIT on: 7 wasm streams 90 ms, scene 73 ms.
  - Only `--useJIT=0` (interpreter) gives his numbers: wasm 2346 ms, scene 1639 ms.
  - Disabling tier-up/OSR alone does not; the decoder is called once per stream already (no per-byte boundary calls, tables are memory.fill, no JS table init).
- So that WebContent process ran wasm without a JIT. Likely causes, unverified: Lockdown Mode, or memory pressure (his Mac: 8 GB, 6.7 GB swap used).
- Fixed cost in the interpreter: about 50 ms per unpack (model init).

## Changes (all lossless, pixel-identical: 0 px vs M3 at 1280x800 in the sandbox route)
- **Parallel decode.** The scene is split into 4 chunks and the ops stream into 2, each packed independently (+0.5 KB total). The 12 chunks are decoded in up to 4 blob Workers, one call per chunk, with ArrayBuffer transfer, largest first. Single-thread fallback if a worker fails or there is no reply in 8 s.
  - Interpreter estimate: about 4.4 s single thread becomes about 1.2 s wall on 4 workers.
- **Memory.**
  - Source text nodes are removed after decoding.
  - Packed copies, chunk outputs and decoded payloads are dropped as handed over (un() keeps no reference).
  - Workers are terminated after decode.
  - Workers are capped at 4: each decoder holds 11.5 MB of tables, so the transient peak is about 46.6 MB.
  - Wasm memories now have explicit maxima: renderer 512 pages (high-water 93-94 pages, 5.9 MB), decoder 256 pages (high-water 184 pages).
- **GPU.**
  - stencil8 replaces depth24plus-stencil8: depth was never used, so this saves 12 B/px. MSAA is 20 B/px instead of 36.
  - Uploads go through a pool of at most 2 idle mapped staging buffers instead of queue.writeBuffer.
  - Render pass descriptors are reused every frame.
  - Pixel cap = the physical screen pixels (lossless by definition), and never above the texture limit or 16.7 MP.
  - GPU bytes are tracked in `window.__jrm`.
- **Test page v2.** Adds per-chunk decode ms, worker vs single-thread decode (byte-identical check), time to first frame, a decode peak estimate, JS heap, wasm pages and GPU bytes.

## Box numbers
- Chrome decode wall, workers x4 vs single thread:

| run | workers x4 | single thread |
|---|---|---|
| 1x | 76 ms | 166 ms |
| 4x CPU throttle | 81 ms | 629 ms |
| 6x CPU throttle | 103 ms | 1003 ms |
| liftoff-only, 6x | 126 ms | 1744 ms |

  CDP throttle applies to the main thread only.
- 5 min soak (400 random resizes/DPR 1-3/hover/clicks, 10 hide/show):
  - JS heap 0.82 -> 0.91 MB
  - wasm flat at 5.81 MB
  - MSAA flat at 17.4 MB at 1280x713 (31.3 MB before)
  - tracked GPU peak 94 MB (577 MB before at DPR 3)
  - renderer RSS 143 -> 154 MB, flattening
- Works with a 16 MB JS heap cap.

## Mac finding (read-only)
- Safari WebContent processes each hold about 1-1.2 GB of "WebKit Malloc"; the jrtest tab (pid 2038) holds 1051 MB.
- Our wasm is 86 MB total in that tab. ControlCenter is at 1.25 GB.
- Upload staging was the main per-frame native allocation we control (now pooled). Whether WebKit's malloc growth stops needs his re-run plus `footprint <pid>`.

## Open
- Re-run jrtest_ios v2 on the Mac and an iPhone.
- 800x600 after a live resize still differs by 47,274 px from a fresh 800x600 load (unchanged since M4).
# CHECKPOINT: JRender M4 iOS Shortcuts build + device test (Nov 2, 2026, CST)

## Done
- `dist/jrender_ios.html` (116,228 B, base64 154,972 chars): printable ASCII + LF only, classic script, basE91 payloads (decoder skips whitespace and CR), glue as plain JS (no eval). The normal dist is unchanged (sha deb3960a...).
- `dist/jrtest_ios.html` (124,977 B, base64 166,636 chars): device test with a big on-screen report and Copy/Share. It probes context, wasm, our decoder on the real payloads, SAB/COI, DecompressionStream, blob Worker, OffscreenCanvas WebGPU in a Worker, WebGPU device/render/compute, then real-scene frame interval and CPU med/p95, refresh/throttle, native-px canvas, reduced motion, hidden-tab pause.
- Base64 roundtrip is byte-identical every way: -w0, 76-wrap, CRLF, URL-safe, Node btoa/atob, browser atob + sha256.
- Box results: data: URL top-level = opaque + NOT secure, so no WebGPU (decoder fine, clear message). Sandboxed srcdoc in a secure parent = full render, 0 px vs M3 at 1280x800. Sources and the Shortcut steps are in docs/IOS.md.

## Open / decisions
- The data: URL route has no secure context in WebKit (bug 250418), so WebGPU will very likely be missing. Options: (a) a hosted https copy (needs Matthew's OK), (b) a WebGL2 fallback renderer (new work; must be proven pixel-equal), (c) a third-party WKWebView app (e.g. Scriptable loadHTML with an https baseURL).
- Unverified until Matthew runs jrtest on hardware: iPhone WebGPU in each route, Text-action size limits, Low Power Mode throttling.
- Not done: a pixel compare after a live 1280->800 resize; the sandbox capture differed from a fresh 800x600 load by 47,274 px and the matching resized-M3 capture was interrupted.

---

# CHECKPOINT: JRender M3 (Nov 2, 2026, CST)

## Done (lossless; 0 px vs M2)
- No gzip anywhere: dist/jrender.html is raw-judged. Plain bootstrap ~1.4 KB + stage0 JRP decoder; 9 JRP payloads (glue JS, wasm rest, 6 wasm code streams split by kind, scene). The wasm split is byte-exact (checked in node at build).
- Size: M2 109,025 B -> M3 103,884 B raw (fast profile, default). Small profile (JRP_PROFILE=small, 3,855 B stage0): 99,622 B. For reference only, a server could still gzip/brotli it: M3 gz9 90,700 / br11 88,321 (M2 92,829 / 90,264).
- wasm 40,570 -> 38,060 B coded; glue JS 6,467 -> 2,533 B; scene 41,448 (byte-plane filter tested: worse).
- Scaling canvas: CSS letterboxes to the scene aspect, backing store at native device px, wasm re-lays out (jr_resize). New: a resolution media query listener re-fits on DPR change (zoom or moving to another monitor) with no CSS resize. ResizeObserver = at most one reconfigure per frame.
- Verified at 800x600, 1280x800, 1920x1080, 1280x800@2x, 600x1000 portrait, 390x844@3x: 0 px vs M2, backing == css*dpr, hover hit grid identical (8/240 cells). DPR switch 1->2 re-fits to 2560 px.
- 19/19 frames 0 px; native buffer dump byte-identical; count test fixed (room 47,381 tris = 758,096 B of records).
- Startup first submit median (headless SwiftShader): M2 205.1 ms, M3 210.5 ms.

## Open / decisions
- Letterbox (default, keeps the room's framing) vs fill/crop.
- fast vs small decoder profile.

---

# CHECKPOINT: JRender M2 (Nov 2, 2026, CST)

## Done (all lossless; output pixel-identical to M1)
- Fish at original size 0.3*min(W,1.6H) clamped 60-320, idle wiggle forever, coin loop kept; reduced motion = still pose, rAF stops (0 after settle).
- Storage-driven vertex generation (no vertex buffers), static GPU mem 9.3 MB -> 1.13 MB @dpr1.
- JRP coder (pack/): lpaq-style bitwise context mixing, 9 ctx + match model, 2 mixers + APM, integer-only so the encoder and the wasm decoder agree bit for bit. no_std stage0 decoder wasm 7,585 B (O3).
- dist: b7 text embedding (7 bits/char), stage0 -> unpack wasm + scene, WebAssembly.compile overlapped with the scene unpack.
- runtime: shader minified at build (5,680 -> 3,339 B), pattern-clip culls + skip throwaway 1x1 room build (init 119 -> 13 ms native), small size-class allocator instead of dlmalloc. wasm 111,359 -> 105,821 B.
- Sizes: dist 138,403 B (gz 103,474) -> 109,025 B (gz 92,829). wasm 51,813 gz -> 40,570 JRP; scene 48,378 gz -> 41,448 JRP.
- Proof: 19/19 frames 0 px diff vs b0 (repo web and packed dist); native buffer dump (4 sizes + 240 frames, 4.9 MB) byte-identical to baseline.
- Startup (headless SwiftShader, first submit median): M1 185.9 ms, M2 186.7 ms. JS heap 2 MB -> 0.8 MB.
- Rejected: names->string table (worse), control-point predictors (worse), room instancing (FMA risk), libm sin/cos kept for bit identity.

## Open / decisions
- stage0 at opt "s" = 3,855 B (dist 104,763 B) but startup +30 ms; kept O3.
- Reduced-motion settle is ~4.5 s of sim time (about 22 s wall time on headless SwiftShader).

---

# CHECKPOINT: JRender M1 (Nov 2, 2026, about 5:45 AM CST)

M1 = option B: the coin loop and the swim-fish, rendered by JRender (JRB + Rust/wasm + WebGPU), in one dist file.

## Done
- **dist/jrender.html** (one file, works offline): room + button + coin (top-right) + fish, one top light.
  - total 138,403 B (gzip-9 103,474)
  - wasm 111,355 raw / 51,754 gz / 69,008 b64 (opt-level z + LTO + strip + wasm-opt -Oz; was 135,892 at opt-level s)
  - scene.jrbx 81,412 raw / 47,268 gz / 63,024 b64 (room 6,762, coin 24,388, fish 50,243)
  - html + JS shell 6,371 B; 51 JS lines (was 35 in M0)
  - test hooks (?dbg, ?manual) are stripped from dist by build_dist.py
- **JRB v1** (format/JRB.md updated): open subpaths, 8 LAYERS, 5 TIMELINE, 9 DATA, JRBX bundle.
  - JRB sections, coin: paths 23,048, paints 106, layers 136, timeline 950, data 118.
  - JRB sections, fish: paths 32,467, paints 666, layers 5,083, data 11,998.
- **Runtime**: rig.rs (layer rigs, tessellation incl. strokes with round joins/caps), coin.rs (projective rotY loop, CSS keyframe timing, hover tilt), fish.rs (full swim-fish port: idle/follow/arrive/turn, 3D turn keys, blink, turn shadow), stencil-then-cover fills and strokes, post-premultiply IGN dither on gradients and soft shadows.
- **JS glue added in M1**: explicit bind group layout, 5 pipelines (wind/mark/nz/eo/direct), the draw-list loop, a visibility handler. No logic in JS.
- **Fidelity**
  - Coin vs coin_loop.gif (192 frames, sub-pixel aligned, 70 px disc mask): MAE 13.1/255 raw, 5.6 after a 1 px blur; mean colour within 1-3 levels; timing matches frame for frame (motion frames 2..16 best-match gif frames 2..16). The residual is GIF palette dithering + AA edges (the gif differs from itself frame to frame by 1.5).
  - Fish vs original swim-fish.js (same seed, size, pointer script, 1/60 s steps): fish-pixel MAE 1.8-2.6, silhouette IoU 0.99+ through idle, chase, arrive and the whole 3D turn; after the turn the positions drift 1-3 px (f32 vs f64), shapes still identical (MAE 1.9-2.9 once re-aligned).
- **Motion rules**: reduced motion = still rest pose, 0 rAF calls once settled (measured); hidden tab = paused. Not reduced: the coin loop keeps rAF running (it is an 8 s loop by design). Fish idle fades its idle wiggle after 2 s and sleeps (deliberate deviation from the original, which wiggles forever).
- Hover the button: the fish swims above it and looks at it (out/fish_hover_button.png).
- cargo test: m1 simulation passes (follow, arrive, idle, 3 turns; reduced sleeps).

## Deviations to know
- Fish size = clamp(0.13 * min(W, 1.8H), 48, 320) px; original fit was 0.3 * min(W, 1.6H) clamped 60..320 (smaller here so it shares the room).
- All stroke joins render round.
- Layer names are strings at runtime in v1.
- Static vertex buffer is about 8 MB (256,782 verts x 32 B) at 1280 px; most is the fish/coin fine detail.

## Open
- Not yet viewed in Safari / Chrome on the Mac by Matthew.
- Possible size work: index layer names, smaller vertex format (16 B for non-stroke verts), quantised DATA.

## Outputs (box: /workspace/td/jrender/out)
coin_compare_sheet.png, coin_diff.json, coin_frames/, coin_loop_jrender.gif, fish_compare_sheet.png, fish_diff.json, fish_cmp/, fish_chase.gif, fish_hover_button.png, dist_normal.png, dist_reduced.png, wall_dither_stretched.png

---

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
