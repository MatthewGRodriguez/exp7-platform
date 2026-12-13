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
