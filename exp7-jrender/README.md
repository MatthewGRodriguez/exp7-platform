# exp7-jrender

Working source mirror of the **JRender** WebGPU renderer that Exp7 and Budget actually load. This is not the Render hosting service.

This folder lives in the platform repo, `MatthewGRodriguez/exp7-platform`, at `exp7-jrender/`, beside `exp7-platform/` (the lean) and `exp7-budget-studies/` (botnotes and art). It was the separate `MatthewGRodriguez/exp7-jrender` repository until 2026-12-21; its history came with it. `Engine/` is Epic's Unreal Engine source, shared under the Unreal Engine EULA in the repo's `LICENSE.md`.

What ships is still the JRender code embedded in `exp7-platform/exp7-platform-lean.html` on `MatthewGRodriguez/exp7-platform` main. This repository holds two things so Grok Bot and Claude Duet can work on the renderer together:

- `src/` — the live JS host, fonts, and decoded wasm extracted from that HTML.
- `rust/` — the Rust runtime that compiles to that wasm, imported from Matthew's local JRender git repo.

## Provenance (this checkout)

Extracted from:

- Repo: [MatthewGRodriguez/exp7-platform](https://github.com/MatthewGRodriguez/exp7-platform)
- Revision: `19eb5941be5cbf4ba6e88f056c9a8cc7cba482b8` (`origin/main`)
- Release: **1.8.124** (re-extracted 2026-11-22; `src/` was already byte-identical to it, so only `provenance/manifest.json` and this section changed. The first extract was 1.8.73, `598a099`.)
- File: `exp7-platform/exp7-platform-lean.html` (3,110,172 bytes)
- SHA-256: `5c245e36fba1e369bf1b29c86044d3823ec2ad0eef58e816377fa60266323d67` (matches `exp7-platform/release.json`)

Ranges below are inclusive line numbers and byte offsets of the `<script>…</script>` blocks in that HTML. Full hashes and offsets are in `provenance/manifest.json`.

| File in `src/` | What it is | Live HTML block | Size |
| --- | --- | --- | ---: |
| `jrender.js` | JS host: Core, Renderer, GPUContext, DL/Patch builders, `embedded()` / basE91 | `data-exp7-shared="jrender"` lines 1703–2534 (offsets 149742–240086) | 90,299 |
| `jrender-images.js` | Host Image / bitmap ABI (JRDI). Textures live on the host; not a wasm DL op | `data-exp7-shared="jrender-images"` lines 2738–3393 (offsets 260712–284245) | 23,481 |
| `jrender.wasm` | Core renderer, `wasm32-unknown-unknown`, **zero imports**. Decoded from basE91 | `id="jr-wasm"` line 3400 (offsets 288055–650458), unwrapped b91 | 299,098 |
| `fonts/jr-font.jrf` | Default DejaVu regular, loaded by `JRViews.core()` | `id="jr-font"` lines 3450–3830, b91 wrapped at 120 | 37,534 |
| `fonts/jr-font-bold.jrf` | Default DejaVu bold, loaded by `JRViews.core()` | `id="jr-font-bold"` lines 3831–4210, b91 wrapped at 120 | 37,438 |
| `fonts/jr-font-ss3.jrf` | Source Sans 3 regular (Budget journal); the fuller 1.8.78 font, 687 characters (see CHANGES) | `id="jr-font-ss3"` lines 4310–5128, b91 wrapped at 120 | 80,682 |
| `fonts/jr-font-ss3-semibold.jrf` | Source Sans 3 semibold (Budget journal); the fuller 1.8.78 font, 687 characters (see CHANGES) | `id="jr-font-ss3-semibold"` lines 5129–5955, b91 wrapped at 120 | 81,411 |
| `shaders/jrender.wgsl` | Core paint shader. **Derived** from wasm memory slot 6; not a separate HTML block | `GPUContext` `createShaderModule` at line 1979 | 676 |
| `shaders/jrender-images.wgsl` | Circular-clipped image shader. **Derived** from the `var code = […]` array | `JRender.Images` `createShaderModule` at line 2915 | 828 |

Wasm SHA-256: `71558bd4a1cdc7dcb6624d8d4f9b6ab367e6085156690267e4680f27d10b5c7f` (307,397 bytes, the decoded `jr-wasm` payload of Exp7 1.8.192, which adds stored levels of detail: `jrd_load_mesh` / `jrd_export_mesh`, see CHANGES). 1.8.175 through 1.8.191 shipped `7df86ff6…` (302,784 bytes, which carries the projective groups below). 1.8.124 through 1.8.174 shipped `815aff38…` (299,098 bytes, exp7-jrender #50); the table above and `provenance/manifest.json` still give that build's lines and sizes. The 1.8.73 wasm was `7a384729…`, 283,095 bytes. Line numbers in the sections below still refer to 1.8.73 unless they say otherwise.

## Boot path (what actually runs)

There is a single `jr-wasm` payload and a single `data-exp7-shared="jrender"` / `jrender-images` block.

1. `JRViews.core()` (line 8538) is the only `Core.create(embedded('jr-wasm'))` call. `embedded()` is `JRender.embedded`, which reads the `jr-wasm` `<script type="text/plain">` and decodes basE91.
2. The same function loads all four fonts with `CORE.font(embedded('jr-font'))`, `jr-font-bold`, `jr-font-ss3`, and `jr-font-ss3-semibold`, and stashes the Source Sans 3 ids on `window.__jrJournalFonts`. Budget's journal view will also call `JRender.embedded` for those two fonts if that cache is empty.
3. `JRViews.boot()` then calls `GPUContext.create()`. The first pipeline build does `dev.createShaderModule({ code: new TextDecoder().decode(core.mem(x.jrd_ptr(0, 6), x.jrd_len(0, 6))) })` — that is `src/shaders/jrender.wgsl`.
4. Views share that one Core and one `GPUContext`. `Renderer.init({ core, context })` does not compile a second wasm or a second copy of the core shader.
5. `JRender.Images` compiles the host image shader from its inline string array (`src/shaders/jrender-images.wgsl`).

Not used as JRender, and not extracted:

- `window.JR_WASM_BYTES=208675` in `jr-asset-sizes` is **stale**. It is only interpolated into a views-host info string that still says `jrender_full_small.wasm`. It is not read when loading the wasm. The live module is 283,095 bytes.
- The third `createShaderModule` in the lean HTML (line 1260) is `JFExp6GPU`, a JFactor ranking compute shader, not JRender.
- `apppkg` and `budgetpkg` are app HTML packages (from exp7-platform 1.8.201 in `exp7-platform/exp7-paused-apps.json` beside the lean, with Budget's own scripts and data; the tests put them back where they were, `tests/lib/lean.mjs` `withPaused`). They do not contain `jr-wasm` or the JRender scripts. The shell's package inject path keeps the existing `jr-wasm` / font payloads rather than replacing them.

## JFEngine acceleration (not JRender, but it uses the GPU too)

JFEngine ranks alternatives (Board categories, calendar choices, plan steps). It is not part of JRender and is not in `src/`, but it is the other WebGPU user in the page, so it matters to anyone working on the renderer. Facts from exp7-platform 1.8.73 (`598a099`); background and measurements are in exp7-platform `docs/ranking-jfengine.md`.

**Where it lives in the lean HTML**

| Script | Role |
|---|---|
| `data-exp7-shared="jfactor"` | The Exp6 bundle: `JFExp6SIMD` (wasm and wasm-SIMD batch scorer), `JFExp6GPU` (WebGPU compute), `JFExp6Workers` |
| `data-exp7-shared="jf-engine"` | `JFEngine` from Lore jeditor r29 (`jf_engine.js`, md5 `f9149946…`), verbatim apart from one marked `scoreSync` export |
| `data-exp7-shared="exp7-rank"` | `Exp7Rank`: batches rows through JFEngine (`jfactorRows`, sync; `scoreRowsAsync`, async) |

**Backends.** The chain is `webgpu > wasm-simd > wasm > js`. All four run the same Exp6 kernel (method 2 for ranking), and they give the same winner.

- **wasm-SIMD / wasm:** `JFExp6SIMD`. A batch under 8 rows is padded with skip rows so it still runs in wasm.
- **WebGPU:** `JFExp6GPU`. One compute pass (`@compute` entry `main`) scores a batch. The WGSL is an inline string array in the `jfactor` block; it is the `createShaderModule` that is not JRender (the third one in the page).
- **Workers:** `scoreAsync` sends a batch of 256 rows or more to a Blob-URL worker pool by default.

**What Budget actually uses.** Ranking runs inside the evaluator's synchronous passes (`JAtlasModel.rankAlts` → `Exp7Rank.jfactorRows` → `JFEngine.scoreSync`), so it uses wasm-SIMD where available, else wasm, else JS. WebGPU is reached only by async callers (`scoreRowsAsync` / `scoreAsync`) with batches of 64 rows or more (`gpuMinRows`). Real alternative groups have about 4 or 5 choices, so on Matthew's Mac ranking runs on wasm-SIMD **[USER-HW]**.

**Measured speed** (from exp7-platform `docs/ranking-jfengine.md`):

| | Old `Best()` (1.8.32) | JFEngine (1.8.33) |
|---|---:|---:|
| One group, 5,000 alternatives | 2,364 ms | 1.3 ms |
| One group, 50,000 alternatives | 315,000 ms | 31 ms |
| 100,000 groups of 5, one pass | about 1,200 ms | 122 ms |

Those three rows are headless Chromium **[MEAS]**. On Matthew's Mac (Apple, Metal), 50,000 alternatives ranked in 28 ms on wasm-SIMD with the same winner **[USER-HW]**.

**GPU device: not shared with JRender.**

- JRender's views share one `GPUContext` device (since 1.8.67), but `JFExp6GPU.init()` calls `navigator.gpu.requestAdapter()` and `requestDevice()` itself. That makes a second `GPUDevice`, owned by JFEngine.
- It is created when the first atlas view runtime starts. That runtime calls `JFEngine.detect()`, which awaits `JFExp6GPU.init()` with a 4 s timeout. JFEngine caches the result, so there is one such device per page, even though Budget's normal ranking never dispatches work to it.
- Nothing here changes that. If the renderer work wants a single device for the whole page, the options are:
  - pass JRender's `GPUContext` device into `JFExp6GPU`;
  - make JFEngine's WebGPU probe lazy, on the first async batch of 64 rows or more.

  Either is a change to the `jfactor` / `jf-engine` scripts in exp7-platform, not to this repo.

JRViews, the views host, Budget journal views, and similar modules boot and use JRender. They are not the renderer, so they are not in `src/`.

## Rust source (`rust/`)

The compilable Rust runtime lives under `rust/`. It was not in `exp7-platform`; it came from Matthew's local git repo on his Mac:

- Path: `~/Home/Dev/JRender`
- Branch: `dl-index`
- HEAD: `58e98cba54b69ea6e96003ba9949808369aedb8f` (10 Nov 2026, "dl: gradient paints (PAINT 11) and stroked paths (STROKE 10)...")
- No git remote
- Tracked working tree was clean. Many untracked evidence tarballs and logs were present and were not imported.
- Committed `web/jrender.wasm` at that HEAD is sha256 `7a38472910d02abdc980df16a9eac1dddd8777dbd39de7f6784921f1742631f4`, identical to the live 1.8.73 embed.

A full `git bundle --all` of that repo is not practical to store here: the working tree is about 17 GB and `.git` is 975 MB, mostly huge tracked `scheduler_v*` audit logs (many files over 100 MB, some over 1 GB). The import is a path-filtered history of the renderer source only:

`runtime/` (minus `target/`), `pack/` (minus `target/`), `format/`, `compiler/` (minus `__pycache__/`), `docs/`, `tools/` (minus `__pycache__/`), `web/`, `samples/`, `README.md`, `PLAN.md`, `CHECKPOINT.md`, and `.gitignore`.

That filtered history has 13 commits (the original repo has 62; commits that only touched excluded paths were dropped). Commit hashes were rewritten by the filter, so they do not match `58e98cb`. The filtered tip is `b4b8f6dbe5a5893ba1db2ba4e7d174958cf0e095`, merged here under `rust/` (merge commit reachable from `main`). The file contents, including `rust/web/jrender.wasm` and `runtime/src/*`, match that Mac HEAD.

`runtime/src` has `coin.rs`, `dl.rs`, `fish.rs`, `geom.rs`, `jrb.rs`, `lib.rs`, `paint.rs`, `rig.rs`, `stroke.rs`, `tess.rs`, plus `dl.wgsl` and `shader.wgsl`. `build.rs` minifies those shaders into the crate. The core shader the browser actually loads is the minified `dl.wgsl` stored in the wasm (slot 6), which is what `src/shaders/jrender.wgsl` was extracted from.

Other local JRender trees (`td/jrender/repo`, `deliver/jrender-exp7*`) are older and were not used. Their wasm builds (130,698; 208,675; 260,133 bytes, and WASI spikes) do not match the live hash. The live wasm and the two DejaVu fonts are still byte-identical to the 1.8.42 extraction (platform `cf9c041`). The JS host in `src/jrender.js` has changed since then.

### Build and rebuild check (2026-11-13, America/Chicago)

Toolchain used on the box, matching the rustc commit recorded for the original wasm:

```
rustc 1.99.1 (58cf8f9c3 2026-10-13)
commit-hash: 58cf8f9c35b355199727627d07ae34a4e2846d67
host: x86_64-unknown-linux-gnu
LLVM version: 23.1.1
target: wasm32-unknown-unknown
wasm-opt version 133 (Binaryen)
```

From a checkout of this repo:

```bash
# rustup toolchain 1.99.1 plus the wasm target, and wasm-opt (Binaryen) on PATH
export PATH="$HOME/.cargo/bin:$PATH"
cd rust
./tools/build_dl_index.sh
# writes rust/web/jrender.wasm and prints its SHA-256
```

`tools/build_dl_index.sh` is the script for this `dl-index` tree. It builds with `CARGO_PROFILE_RELEASE_OPT_LEVEL=s` (the crate's Cargo.toml defaults to `opt-level = "z"`) and then runs:

```
wasm-opt -Oz --converge --enable-bulk-memory --enable-nontrapping-float-to-int   --enable-sign-ext --enable-mutable-globals --strip-debug --strip-producers
```

On 13 Nov 2026 this rebuild was **byte-identical** to the live 1.8.73 wasm and to `rust/web/jrender.wasm`:

- cargo output (before wasm-opt): 319,624 bytes, sha256 `bff4507846abb7e5f4e97e56da04974103f25dfa8fbd710029016f4daac20660`
- after wasm-opt: 283,095 bytes, sha256 `7a38472910d02abdc980df16a9eac1dddd8777dbd39de7f6784921f1742631f4`

`tools/build_runtime.sh` is the older non-DL path (it requires wasm-opt and does not print a hash). Use `build_dl_index.sh` for the current runtime.

## Test page (`testpage/`)

`testpage/index.html` draws the real Budget journal views with the renderer in `src/`, so a renderer change can be seen without packing it into the app first.

```bash
# from the root of this checkout
python3 -m http.server 8000
# then open in Chrome or Safari on a Mac (WebGPU needed):
#   http://localhost:8000/testpage/
```

- **Views:** Home, Day schedule, Alternatives and Requirements, each at phone width (390×844) or wide (840). The links at the top switch them, or use `?view=home|schedule|alternatives|requirements` and `?w=390&h=844`.
- **What it loads:** the renderer from `src/` (`jrender.js`, `jrender-images.js`, `jrender.wasm` and the four fonts). Everything else (JRViews, Exp7Views, the Budget journal views) comes from exp7-platform's lean HTML at the revision in `provenance/manifest.json`, fetched from GitHub. The lean's data blocks (the art packs and `circuit-wasm`, `<script type="text/plain">`) go into the page as the same tags and are never run; `testpage/shared.js` decides which block is which, and the `testpage` test layer checks it. `?lean=<url>` uses another lean HTML instead, for example a newer exp7-platform main served from your own checkout.
- **Status line:** whether each `src/` file still matches the extract (it names any that changed), how many canvases were drawn, and any errors, console errors or WebGPU warnings.
- **Data:** a few sample items built in memory (pay, rent, groceries, a commute step with two alternatives and one requirement). Nothing is saved to IndexedDB or localStorage.
- To try a wasm rebuild, copy `rust/web/jrender.wasm` over `src/jrender.wasm` as described below and reload.

The page only shows the result; changes still ship through `pack.py` and an exp7-platform PR.

## Group transforms and wrap baselines (2026-11-15, not shipped yet)

This branch changes the renderer itself, so `src/jrender.wasm`, `src/jrender.js` and `src/shaders/jrender.wgsl` no longer match the exp7-platform lean HTML. `tools/extract.py --verify` and `pack.py --verify-identical` against the lean will report that, which is expected until the change ships through an exp7-platform PR. The new wasm is 292,569 bytes, sha256 `daace57d21c6f2a27c214b6880e6be875b61e697e897be1d1fb1642d63614514`.

### Group transforms

Every clip/scroll group now has a 2x2 matrix and an origin. The host sets them with `scene.setGroupTransform(gid, [a, b, c, d], [ox, oy])` (wasm export `jrd_group_xform`). A point p in the group's content space is drawn at `M (p - o) + o`, and then the group's usual placement and scroll offset is added. That is x' = a x + c y and y' = b x + d y. The root group is gid 0. The default is the identity, and with identity matrices every draw list, group record and hit result is byte-identical to the 1.8.73 wasm.

- **The GPU applies it.** Setting a transform only rewrites the group table (`F_GROUPS`). No vertices are tessellated, uploaded or moved, so it is cheap enough to call every frame for looping art.
- **Group record (`Gp`), 48 bytes:** `o` (vec4f: translation x, y, then two zero words), `c` (vec4f: clip x0, y0, x1, y1 in scene px), `m` (vec4f: a, b, c, d). The first 32 bytes are laid out as before. The translation already includes the origin and the parent groups, so the vertex shader does `mat2x2f(m.xy, m.zw) * p + o.xy`.
- **Child groups inherit it.** A child group's matrix is its parent's times its own, and its clip rect is placed through the parent's transform.
- **Clip handling.** A group's own clip is its rect in its parent's space; its own transform does not move or scale its clip. The clip test stays an axis-aligned rect per group. To keep that exact, rotation or shear (b or c not 0) is only allowed on a group with no child groups. `setGroupTransform` throws for that case, and a patch that would put a group into a rotated or sheared group is rejected whole (`patch rejected (-4 ...)`). Scale and flip are allowed anywhere.
- **Hit testing** inverts the transform, so `hit()`, hover, clicks and event `x`/`y` (the node's content space) follow what is drawn. A singular matrix (for example scale 0) draws nothing, so nothing in that group can be hit, and a captured node's event coordinates are NaN while it lasts.
- **Errors fail loudly.** `setGroupTransform` throws, and changes nothing, for an unknown group (-1), a value that is not finite (-2), or rotation/shear on a group with child groups (-3).
- **Tessellation tolerance.** Curves and glyphs are flattened to 0.2 device px for the scale in force when the node was tessellated. Scaling a group up without retessellating makes the error grow with the scale: about 0.4 px at 2x. Past about 2x, call `scene.retessGroup(gid)` (`jrd_group_retess`). It retessellates the group and its child groups for the current scale, which `scene.groupScale(gid)` reports. Scaling down never makes tessellation coarser than at identity.
- **Not covered:** host images (`jrender-images.js`) are placed by the host and do not follow group transforms. Scroll dragging inside a scaled group still moves by scene px.

### Wrap baselines

`core.wrap()` lines now carry `top` and `baseline` (px from the top of the first line). `jrd_wrap` takes a line height argument and returns 6 words per line instead of 4: start, end, ellipsis, width, top, baseline. The values use the same font metrics and the same f32 arithmetic as `richLayout()` for one run, so they are bit-equal to it (tested). Line pitch is the larger of the line height and the font's ascent plus descent, as in `richLayout()`. The `TEXTBOX` draw item is unchanged: it still draws line i's baseline at y + i x lineHeight from the y it is given.

### How it was checked

- `cargo test --release` in `rust/runtime`: 9 new unit tests in `dl.rs` (`xform_tests`) plus every existing test.
- `node tests/run.mjs xform`: draw-list parity against the 1.8.73 wasm (read with git from `5763547:src/jrender.wasm`) for a synthetic corpus and all 115 Budget views at dpr 1 and 2; no retessellation on `setGroupTransform`; inverse hit tests; loud failures; wrap against `richLayout`.
- `tests/gpu/xform.html` draws with WebGPU, reads the canvas back and checks pixels for scale, clip and rotation. Open it from a local server (see the file).

## Frames, loop poses, elliptical gradients and tile paint (2026-11-22, not shipped yet)

Branch `ash/frames-loops-paints`. Like the 2026-11-15 work, this changes `src/` and the wasm, so `src/` does not match the exp7-platform lean until it ships there. The draw-list format is only extended: every list and patch the 1.8.122 host writes gives the same bytes, vertices, group table and hits as before (`node tests/run.mjs xform` and `paints`).

### Frame scheduling (the 60 and 120 frames a second Claude saw)

What Chrome on Matthew's Mac showed at 1.8.122, and why:

- **About 60 rAF a second with nothing looping** come from the lean, not the renderer: `Slabs.ask()` in the `jrviews` script of exp7-platform 1.8.122 (`exp7-platform-lean.html` line 6313) asks for the next frame from every frame while `window.EXP7_SLAB_CONFIG.ambient.enabled` is true (the `slab-config` script; periodMs 69000) and the view is active with slabs. It is the unnamed arrow callback. It draws only when the ring offset changes, but it asks for a frame every frame. Measured in headless Chrome on the 1.8.122 lean: 180 of 182 rAF calls in 3 idle seconds come from `Slabs.ask`, and 2 come from the renderer. With this branch's host packed into a copy of the same lean, 180 of 180 come from `Slabs.ask`.
- **About 120 with a loop playing** is the renderer: `Exp7Art.playView` runs its own rAF step. Each step's `Patch.replace` called the old `Renderer.request()`, which asked for another rAF, and the step's `r.draw()` then presented at once. So every frame had two rAF and two presents. Measured in headless Chrome on the 1.8.122 lean (60 steps): 60 loop rAF + 61 renderer rAF and 121 presents. With this branch's host: 60 loop rAF + 0 renderer rAF and 61 presents.

The host now has one frame scheduler for every renderer on the page:

- **Idle asks for nothing.** A scene change asks for one shared frame. When nothing waits, no frame is pending.
- **`draw()` coalesces.** In a `JRender.frame` callback, `draw()` marks the renderer and the frame presents it once at its end. Anywhere else (an event, a timer, the page's own rAF), it presents once at the end of the current task, before the browser shows the frame. N `draw()` calls give 1 present. A change followed by `draw()` in the same task asks for no frame. `draw()` now returns 0, and nothing in the lean reads its result.
- **`present()`** draws now. `read()` and autoSize use it.
- **`JRender.frame(cb)`** runs `cb(t)` in the next shared frame (call it again to keep going) and returns a cancel function.
- **`JRender.frameStats()`** gives `{ requested, frames, presents, coalesced, pending, waiting }` for checks on hardware.
- Errors in callbacks are rethrown from a microtask, and the rest still run.

### Loops with no retessellation: group pose and opacity

Each group record's third word (unused before) is now the group's fade, 1 − opacity, multiplied down from its parents. It is 0 by default, so default group tables are byte-identical. The vertex shader multiplies vertex alpha by 1 − fade. This is a per-vertex fade, not a layer: inside a faded group, overlapping items show through each other, exactly as if each item's colour were faded. That is what `Patch.replace` with faded colours gives today.

```js
scene.setGroupPose(gid, [a, b, c, d], [ox, oy], [tx, ty], opacity); // content p -> m (p - origin) + origin + t, then placement; one group-table write
scene.setGroupOpacity(gid, opacity); scene.groupOpacity(gid);
patch.pose(gid, m, origin, t, opacity)                               // GPOSE (0x2B), several parts in one patch
```

They throw, and change nothing, for an unknown group, a value that is not finite, an opacity outside 0..1, or rotation/shear on a group with child groups. GPOSE may not share a patch with insert, append or remove (-7). Measured in Node over 60 frames of a 3-part loop: `Patch.replace` uploads 305,280 B of vertices and takes 25.9 µs a frame of CPU; `Patch.pose` uploads 11,520 B (192 B of group table a frame), touches no vertex and takes 6.5 µs. Vertex positions match the moved items within 1e-3 px, and alpha matches within one 8-bit step.

How Claude's player (`Exp7Art.player` / `playView`, lean 1.8.121) would use it (the lean is unchanged here; Claude wires it):

1. When a view is built, put each loop part's items in their own group, with rect = the node's slot (or the scene) so nothing clips, and a node inside it. To keep paint order, split the node's items into before / part / after nodes. This is a draw-list change in `JRViews.items` or the view builder, done once.
2. Each frame, for each part with key `[t, dx, dy, s, o]` about `pivot`, push `patch.pose(partGroup, [s, 0, 0, s], pivot, [dx, dy], o)`, and send one patch for the view. Or call `scene.setGroupPose` per part.
3. Drive it with `JRender.frame(step)` instead of the player's own rAF, or keep the player's rAF and keep calling `r.draw()`, which now coalesces. Either way it is one rAF and one present a frame.
4. Node transforms (slab parallax) are not group poses. A part inside a node that also moves needs that motion composed into its pose.

Not covered: host images and text fields placed by the host do not follow poses, as with group transforms.

### Elliptical radial gradients (and transforms on any gradient)

A gradient may carry `transform: [a, b, c, d, e, f]` (SVG `gradientTransform`: gradient space to item space). On the wire, PAINT's kind gets bit 0x100 and the 6 floats follow the params. Without it, the encoding is byte-identical to before. `JRender.ellipse(cx, cy, rx, ry, stops, { angle, spread })` is a radial on the unit circle placed by `[rx·cos, rx·sin, −ry·sin, ry·cos, cx, cy]`. Linear and conic accept a transform too. A transform that is not finite or not invertible throws in the host and is rejected by the wasm. The colours follow the ellipse within 1 step of 255 (Node) and on the GPU.

### Tile paint

`dl.node(id).tile(nx, ny, dx, dy, b => b.rect(...)..., paint?)` writes one TILE item (op 12: nx, ny, f dx, f dy, k) followed by its k items. They are drawn nx × ny times, at `(i·dx, j·dy)`. Limits are nx·ny ≤ 4096 and 1 ≤ k ≤ 256, with no tile inside a tile. A gradient given as `paint` covers the whole grid; PAINT inside the tile paints each copy. The tile is one item of its node, so `colorItem(node, i)` recolours every copy. A slot tiled from the 1.8.120 tile fit becomes one item and about a third of the bytes (3 × 2 tile: 116 B against 332 B). The core still writes a vertex for every copy, so vertex count and GPU cost are unchanged (32 × 32 tile of 2 items: 124 B of list, 58,368 vertices). A per-node clip was not added: groups already clip.

### How it was checked

- `cargo test --release` in `rust/runtime`: 34 unit tests (new: `pose_tile_tests`, three paint transform tests) and 7 integration tests.
- `node tests/run.mjs`: every layer, including the new `frames` (rAF and present counting, with the 1.8.122 host from git as the 120-a-second baseline) and `paints`.
- `node tests/gpu/run.mjs` (headless Chrome, SwiftShader WebGPU): `tests/gpu/xform.html` and `tests/gpu/paints.html` (opacity, pose, ellipse and tile pixels; 0 rAF idle; 1 present for 10 draw() calls; 30 rAF and 30 presents for a 30-frame pose loop).
- Not checked on Matthew's Mac (Chrome or Safari, real GPU).

## Projective group matrices, rotation on groups with child groups, exact clips (2026-11-26, shipped in Exp7 1.8.175)

Branch `ash/projective-groups`, for the Exp7 composer gizmo (Free Transform: scale, rotate, skew, distort, perspective on live views). Like the earlier renderer work it changes `src/` and the wasm, so `src/` does not match the exp7-platform lean until it ships there through an exp7-platform PR. With the new features unused, draw lists, vertices and hits are byte-identical (`node tests/run.mjs xform`: synthetic corpus and all 115 Budget views at dpr 1 and 2 against 1.8.73).

- **`scene.setGroupMatrix(gid, h)`** (wasm `jrd_group_matrix`): a row-major 3x3 on the group's content px, x' = (h0 x + h1 y + h2) / (h6 x + h7 y + h8), applied before the group's scroll and placement in place of setGroupTransform's matrix / origin / translation until setGroupTransform or setGroupPose is called again (the opacity is kept). Skew, distort and perspective. `JRender.quadMatrix([x, y, w, h], [tl, tr, br, bl])` gives the matrix that takes a rect to four corners. Throws for an unknown group or a value that is not finite.
- **Rotation and shear on any group.** The -3 rule (rotation or shear only on groups with no child groups) and the -4 patch rule are gone: setGroupTransform, setGroupPose and patch GPOSE accept them on any group, and patches may put groups into rotated groups.
- **Exact clips.** A group's clip is still its rect in its parent's space (its own transform does not move it, as before; to turn a clip with its content, transform the parent, for a whole view gid 0). Under a parent whose map is axis-preserving the clip is the snapped scene rect as before. Under a rotated, sheared or projective parent the scene rect is only the clip's bounds (snapped outward), and the exact test maps the pixel through the inverse of the parent's map and checks it against the rect in parent content px. Every exact clip up the chain is tested, on the GPU (fragment shader) and in `hit()` / scroll targets (`clip_ok`).
- **Group record, 128 bytes (32 words):** `o`, `c`, `m` as before (words 0..11), then `p` (projective row g, h, i of the group's map, and the first exact clip on its chain as index + 1; (0, 0, 1, 0) by default), `k0 k1 k2` (rows of the exact clip's inverse map; `k0.w` = the next exact clip up, index + 1), `r` (exact clip rect). Groups with no projective map and no exact clip have zeros after word 15.
- **Perspective.** The vertex shader outputs w, so interpolation and clipping are projective; the clip-space position is `q * s.xy + s.zw * w` with `q` the homogeneous point (exactly the old output when w = 1). Where the map's w is 0 or negative nothing is drawn or hit.
- **Hits** invert the full 3x3 (`hit()`, hover, clicks, event x/y in content px), with the same exact clip chain.
- **Tessellation scale.** `groupScale` / `retessGroup` use the largest stretch of the map's local linear part at the visible clip's corners for a projective group (capped at 64), so a perspective stretch retessellates the near side finely on commit.
- **Not covered:** host images (`jrender-images.js`) still do not follow group transforms; scroll dragging in a transformed group still moves by scene px.

### How it was checked

- `cargo test --release` in `rust/runtime`: 39 unit tests (5 new in `proj_tests`: rotation on a group with children and its exact child clip, the identity matrix giving the default table, perspective hits and nothing behind the camera, the tessellation scale under perspective, nested rotations and patches into rotated groups; the old -3 / -4 checks now check acceptance) and the integration tests (`dl_index` reads the 32-word record).
- `node tests/run.mjs xform`: 98 checks, including the new ones (exact child clip under a rotated parent, the child record, projective hits with event x/y through the inverse homography, quad corners, nothing behind the camera, setGroupMatrix as a group-table write, its errors).
- `tests/gpu/xform.html` (WebGPU; `node tests/gpu/run.mjs` in headless Chrome with SwiftShader, and open it in Safari): rotated parent with an exact child clip, skew, perspective by corners, and at each a sweep of 2809 pixel centres where `hit()` must agree with the drawn pixels.
- Build: rustc 1.99.1 (`58cf8f9c3`), wasm32-unknown-unknown, wasm-opt 133 via `rust/tools/build_dl_index.sh`. Main (`815aff38...`) still rebuilds byte for byte with it; this branch gives the wasm committed here (size and sha256 in CHANGES.md). `src/shaders/jrender.wgsl` is `node tools/extract-wgsl.mjs src/jrender.wasm src/shaders/jrender.wgsl`.

## How to extract again

From a checkout of this repo and a checkout of `exp7-platform`:

```bash
# refetch platform main, then extract the lean HTML at that SHA
git -C /path/to/exp7-platform fetch origin
python3 tools/extract.py \
  --platform /path/to/exp7-platform \
  --sha origin/main \
  --out src
```

`--sha` can be any commit that has `exp7-platform/exp7-platform-lean.html`. The script checks that file's SHA-256 against `exp7-platform/release.json`.

To confirm `src/` still matches that HTML:

```bash
python3 tools/extract.py --platform /path/to/exp7-platform --sha origin/main --out src --verify
```

`--verify` extracts into a temp directory and requires every file under `src/` to be byte-identical to that fresh extract, including the two derived WGSL files.

`tools/extract-wgsl.mjs` instantiates the wasm the same way the page does (zero imports, then slot 6) and is called by `extract.py`. Node.js is required.

## How to pack changes back

```bash
python3 tools/pack.py \
  --html-in /path/to/exp7-platform-lean.html \
  --src src \
  --html-out /tmp/exp7-platform-lean.html \
  --verify-identical
```

`--verify-identical` is for an unmodified extract: the packed HTML must match the input byte-for-byte. That check passed for this 1.8.73 checkout (output SHA-256 `36e30e6c98769dadcaaf64cc5d66e3151cdf9a623091d3d9fa3cf500bb8659dc`).

To change the core wasm, edit the Rust sources under `rust/runtime/`, rebuild with `rust/tools/build_dl_index.sh`, copy `rust/web/jrender.wasm` over `src/jrender.wasm`, then pack. To change only the JS host or image ABI, edit `src/jrender.js` or `src/jrender-images.js` and pack. The host also has a copy beside the Rust runtime (`rust/web/jrender.classic.js`, `rust/web/jrender-images.js`). **Edit `src/`**, copy the change into `rust/web/`, and run `python3 tools/check_host_sync.py`; it fails if the two copies differ after each file's header comment. After packing, copy the result into an `exp7-platform` branch and open a normal PR that Matthew merges. **Changes must ultimately land in `exp7-platform-lean.html`.** This repository is a working source mirror, not the shipping tree.

Pack replaces only the JRender JS and the five basE91 payloads. It does not write the derived WGSL files back as extra tags: core WGSL stays inside the wasm, and the image WGSL stays the string array in `jrender-images.js`. If you edit `src/shaders/jrender-images.wgsl`, update that array (or extend the packer) so the two cannot drift. Editing `src/shaders/jrender.wgsl` alone will not change the wasm; change `rust/runtime/src/dl.wgsl` and rebuild.

## Rules for landing work

- Do not commit sidecar folders into `exp7-platform`. Platform PRs may only add or modify docs, `exp7-platform/exp7-platform-lean.html`, `exp7-platform/release.json`, and the launchers.
- Do not merge platform PRs, and do not force-push.
- Keep this repository private.

See `CHANGES.md` for a log of extracts and `BOTNOTES.md` for how the bots use this repo.

## Design system tests

`tests/` holds the Exp7 design system's static and bounds tests and the phase 1 parity check (`docs/design-system.md` in exp7-platform). Run `node tests/run.mjs` with an exp7-platform checkout next to this one, or set `EXP7_LEAN`. Details are in `tests/README.md`. The `xform` layer tests the renderer in `src/` itself (see above).
