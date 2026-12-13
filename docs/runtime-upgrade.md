# Runtime upgrade (1.8.177 onward)

Matthew's request of 2026-12-13: measure first, then one computation engine (Exp7Lang), a three-tier execution model, a
resident binary atlas with a binary storage codec, then repo hygiene. Evidence labels follow [EVIDENCE.md](./EVIDENCE.md).
Every phase is its own PR, stacked; nothing here is Safari or Mac evidence ([USER-HW] is Matthew's to give).

## Phase 0, 1.8.177: probes and baseline

See [perf-baseline.md](./perf-baseline.md).

## Phase 1, 1.8.178: one computation engine

What moved onto Exp7Lang, and what did not:

| Piece | Before | 1.8.178 |
|---|---|---|
| JBlueprint score graphs (`jbp`: the demo's node editor, and the v0 circuit's `score NAME = expr`, which `Exp7Circuit.toBlueprint` turns into a graph) | evaluated by JBlueprint's own JS evaluator | **`Exp7Lower.blueprint`** (new `exp7-lower` block) compiles the graph to Exp7 circuit language source: one `<computes><decides>` function per node and a `Score` function; **`Exp7Lower.scorer`** runs it in circuit-wasm, jfactor rows going to JFEngine as one batch. Same score as JBlueprint for every item, NaN where it gives NaN ([MEAS], 300 random graphs, 1,800 scores, exp7-jrender `tests/layer-lower.mjs`). |
| JBlueprint.compile's evaluator | the only path | still there, unchanged, and still what the demo calls. Switching the demo's score to `Exp7Lower` needs the demo package (`apppkg`) repacked and checked in the demo; **[OPEN]**, Matthew's call. |
| Views runtime passes (`runtime-factory` over `JAtlasEval`) | a pass whose writes dirty blueprints again ran the next pass on `setTimeout(0)`, **no cap** | **bounded**: at most `maxChain` (64) passes in a row from one outside change; past that the loop stops, recorded once (`CIRCUIT_FAILED`, `views.runtime:passes`, the dirty blueprints and cycles in the detail), and the next outside change starts a new chain. The views host now hands `Exp7Fail` to the runtime's window so this is recorded. |
| Multi-writer conflicts | JAtlasEval: sets in fixed order (blueprint order, node id), last wins, conflict listed; Exp7Lang: one owner per atlas part, a `set` on a part a circuit does not own refused at load (`OWNER`), handlers in file order, each its own failure context | unchanged on both sides, and kept explicit: lowered scores are `<computes>` (they own and write nothing), so no new writer appears. Lowering JAtlasEval's reactive node types (item, joy, math, condition, view, days, formula, walk, sum, accumulate) to `<transacts><decides>` handlers is **not done** [OPEN]: they write view state Exp7Lang has no part for. |
| Legacy v0 `Exp7Circuit` rules (`on EVENT: ops`) | a proposal, "not wired into the runtime" | unchanged; nothing runs them. Its scores reach Exp7Lang through the graph lowering above. |
| Bitwise / bit-vector work | none | Exp7Lang built-ins `BitAnd`, `BitOr`, `BitXor`, `BitNot`, `PopCount` and the failable `ShiftLeft[]`, `ShiftRight[]` (keeps the sign), `ShiftRightLogical[]` (count outside 0..63 fails, `SHIFT`). |

**Language version stays 14.** An app record must name the running language exactly, with no upgrade path, so bumping it would
keep every one of Matthew's saved language-14 apps out. The built-ins are an addition: every circuit that loaded before loads
and runs the same. A circuit that declared its own function with one of the new names would now clash; the phase 4 audit tool
lists any such app. If Matthew prefers a version bump, that is a one-line change plus re-saving his apps [OPEN].

An int inside a circuit is 64 bits; an int given back across the JSON boundary is still held to 2^53 (phase 3's binary codec is
where that ceiling goes away for storage).

## Phase 2, 1.8.179: three execution tiers (Exp7Exec)

New `exp7-exec` block (`window.Exp7Exec`), plus one change to the JRender host (`Renderer.prepass`, packed from exp7-jrender
`src/jrender.js`).

| Tier | Runs | What goes there | Falls back to |
|---|---|---|---|
| 1, main thread | circuit-wasm (Exp7Lang), JFEngine WASM SIMD | every `<transacts>`/`<decides>` handler and event, in order; any score batch under `SMALL` (256) items; anything general | (none: this is the floor) |
| 2, Worker pool | one circuit-wasm instance per worker (the compiled module posted to it), up to 4 workers | score batches of one `<computes>` function from 256 items (`Exp7Exec.scoreColumns`): the columns go as `Float64Array` slices moved with `postMessage(msg, [buffers])` (Transferable; no SharedArrayBuffer, so no cross-origin isolation needed) and come back the same way | tier 1 when `new Worker` is refused or missing (reason in `tiers()[2].why`, recorded once as `exec:worker`); a worker that breaks mid-batch is dropped and its unfinished part runs on tier 1 |
| 3, WebGPU compute | JRender's own `GPUDevice` (`JRViews.gc().dev`; no second device) | uniform bulk bit-vector kernels only: `Exp7Exec.bits` (and, or, xor, andnot, popcount over `Uint32Array` words) from `GPU_MIN` (16,384) words, and `Exp7Exec.life`, a bit-packed cellular automaton kept on the GPU whose step is encoded into JRender's frame command encoder before the render pass (`sim.attach(renderer)`); nothing is read back per frame, `sim.read()` is the one explicit readback | tier 1, same answers, when JRender has no GPU (or the device is lost); a kernel that fails validation runs that job on tier 1, recorded as `exec:gpu` |

No Atlas logic goes to the GPU: tier 3 takes only the fixed WGSL kernels above, never circuit code. JFEngine keeps its own
worker pool and GPU path (`jf-engine`, `jfactor`), unchanged; it creates its own device, so moving it onto JRender's is [OPEN].

Not done in this phase [OPEN]: `<suspends>` Exp7Lang functions awaiting a tier 2 or 3 job from inside a circuit (the
language's runtime is synchronous; jobs are started from JS hosts); routing `Exp7Lower`'s batch scores and the composer's
alternatives through `scoreColumns` by default (both still call tier 1 directly).

Measured (exp7-jrender `tools/bench/chrome-exec.mjs`, headless Chrome 157 on the box, SwiftShader; [MEAS] for that machine
only, GPU numbers [MOCK] as evidence of any real GPU; Safari, Shortcuts and the Mac are [USER-HW]):

| Job | Tier 1 | Routed | Same answers |
|---|---|---|---|
| 64-item score batch | 10.7 ms | tier 1 | yes |
| 1,000-item score batch | 56.9 ms | tier 2, 17.8 ms | yes |
| 10,000-item score batch | 338.3 ms | tier 2, 96.9 ms | yes |
| xor, 2^20 words | 26.1 ms | tier 3, 151.7 ms (SwiftShader is a CPU) | yes |
| popcount, 2^20 words | 28.8 ms | tier 3, 111 ms | yes |
| Life 256x256, 60 frames attached to the test page's renderer | (CPU 60 steps 79.9 ms) | tier 3: 60 steps through `prepass`, **0 mapAsync during the frames**, one read equal to the CPU's | yes |

On SwiftShader the GPU tier is slower than tier 1 because the "GPU" is the same CPU; whether `GPU_MIN` is right on a real GPU
(Matthew's Mac) is [USER-HW]. In a data: URL page (origin null, the viewer's case) **Chrome allowed** `new Worker(blob:)` (tier 2
ran, same scores) and had no `navigator.gpu` (tier 3 off, tier 1 used); the refused-Worker path is checked with a stand-in
that throws SecurityError (exp7-jrender `tests/layer-exec.mjs`, [MOCK]). What WebKit does in Shortcuts' data: viewer is
[USER-HW].

## Phase 3, 1.8.180: resident circuit and atlas, binary columns, binary codec

| Piece | 1.8.180 |
|---|---|
| Resident circuit | circuit-wasm gains `open`: it parses, links and checks a circuit once per instance and keeps it in linear memory under a handle. `score` and `fire` now send `score_open` / `fire_open` with only the handle, the call and the atlas. The circuit text is no longer re-parsed and re-checked on every call; phase 0 found that was 11.8 of a 12.6 ms Budget save. Handles are looked up by the circuit object, or by its text, parts, list and libs, so reloading the same circuit shares one handle. The language keeps at most 64 handles and closes the one used longest ago; a request for a closed handle (`HANDLE`) reopens it once. A fresh instance after a trap starts with no handles. Answers are byte-identical to the full request (Rust tests, and Budget's real circuit in exp7-jrender `tests/layer-resident.mjs`). |
| Resident atlas | `Exp7Lang.resident(c, atlas)` keeps an Atlas in circuit-wasm with the circuit, read once; requests that pass no atlas use it. `score`/`fire` from the hosts still pass their atlas each call, because the hosts change it between calls, and a score or fire with no atlas still fails as before. |
| TypedArray columns | `Exp7Lang.scoreRows(c, name, names, cols[, atlas])`: one `score_cols` request whose input columns are copied into circuit-wasm memory as one `Float64Array` (`circuit_cols`). The values come back through a `Float64Array` view (`circuit_vals`). A row that fails is NaN and listed alone. `Exp7Exec` tier 1 and its workers now score batches this way. Because tier 1 got about 9x faster, `SMALL` (the batch size where the worker pool takes over) is now 2,048 [MEAS]. |
| `<decides>` undo | Not changed. The evaluator's undo is already a bump-style log: one `Vec` of (slot, old value) with a mark per open failure context, truncated back to the mark on failure. A separate arena would not remove any allocation that shows up in the bench: a 1,000-step score takes 0.39 ms, the same as before. [OPEN] if a real circuit shows otherwise. |
| Binary codec | New `exp7-codec` block (`Exp7Codec.encode(schema, entries)` / `decode(bytes, schema)`). Layout: "E7C1", a u16-length schema tag, then u32-length-prefixed entries. Values are tagged: null, false, true, float64, int64, a big int of any size, UTF-8 text, list, record. There is no 2^53 ceiling and no 2^63 one. Each entry is read alone: an entry that is cut short, has an unknown tag or bytes left over, or holds non-UTF-8 text is skipped and recorded (`DATA_MISSING`, `codec:SCHEMA`), and the entries after it still read. A file with another schema, or one that isn't this codec, fails alone. **Not wired in:** IndexedDB and bsSeal `atlas.sealed` still store what they stored. Switching them changes how Matthew's saved data is kept, so it is [OPEN], his call (opt-in, with a JSON fallback read). Authored files in exp7-app-data stay JSON. |
| Ints across JSON | Still capped at 2^53 at the circuit-wasm JSON boundary (`NUMBER`). The codec is storage-only. |

Before and after: see [perf-baseline.md](./perf-baseline.md), "Phase 3 re-run".

## Phase 4, 1.8.181: hygiene, provenance, viewer hardening, app-data audit

| Piece | 1.8.181 |
|---|---|
| WASM size labels | The `jr-asset-sizes` block still said 208,675 / 22,193 / 22,173 B (core wasm and the two fonts), from an older build. The core is **302,784 B** (sha256 `7df86ff6fb781a1dc69b63f2f94d6efa6954ae6fd8427db3d3de5e581a3753f0`). The block now reads 302,784 / 37,534 / 37,438 [MEAS], and so does the exp7-jrender `src/jrender.js` header. `tools/build_manifest.py --check` compares these labels with the bytes and fails if they drift. |
| Build provenance | [build-manifest.json](./build-manifest.json) lists every embedded block of the lean: its key, size, SHA-256 and where it comes from. The 8 blocks built from exp7-jrender (`src/`, `rust/web/`) name their file and the exp7-jrender commit, and are checked byte-for-byte. Blocks authored in this repo are marked `authored-in-lean`. It is made by exp7-jrender `tools/build_manifest.py --out`. exp7-jrender's `provenance/manifest.json` (`tools/extract.py`) is regenerated against this lean, and the testpage layer passes against it. |
| Viewer 403/429 | `launcher/exp7-viewer.html` 1.8.181: each tip is looked up at most every 3 minutes (cached in the viewer's IndexedDB). A 403 or 429 records GitHub's `x-ratelimit-reset` (or 60 s) and makes no more API calls until then. While rate-limited it uses the last tip it saw, and failing that, launches the cached verified platform and says so; it never launches unverified bytes. The content's tip is handed to the platform as `sha`, so the platform skips its own tip lookup. The platform's `viewerTip` names a 403/429 as a rate limit instead of a bare status. Tested with a stand-in fetch and IndexedDB in exp7-jrender `tests/layer-viewer.mjs` [MOCK]. WebKit and Shortcuts are [USER-HW]. |
| exp7-app-data audit | exp7-jrender `tools/audit-app-data.mjs` reads a checkout of exp7-app-data and checks each file against the schema this lean reads. It is diagnostic only: it writes nothing and migrates nothing. Run against `a4fc63e` [MEAS]: 21 rows, 18 ok, 3 info, 0 warnings, 0 errors. The info rows: `views/view1.json` is the older `exp7-view/3` (still read), and `README.md` and `packs/christmasPartyFloorPlan.svg` have no schema to check. |
| Docs | [README.md](./README.md), [architecture.md](./architecture.md) and [requirements-vs-main.md](./requirements-vs-main.md) now pin `main` at 1.8.176 (`7284cfc`) and point at this stack. The 1.8.3 text is kept as history. |
