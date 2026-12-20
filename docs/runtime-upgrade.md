# Runtime upgrade (1.8.177, then 1.8.181 to 1.8.186)

Matthew's request of 2026-12-13: measure first, then one computation engine (Exp7Lang), a three-tier execution model, a
resident binary atlas with a binary storage codec, then repo hygiene. Evidence labels follow [EVIDENCE.md](./EVIDENCE.md).
Every phase was its own PR, stacked on the one before. On landing on `main`, after main's own 1.8.178 to 1.8.180, the stack's 1.8.178 to 1.8.182 were renumbered 1.8.181 to 1.8.185 ([version-lineage.md](./version-lineage.md), "Renumbering the runtime-upgrade stack"); records written before that keep the old numbers. Nothing here is Safari or Mac evidence unless marked; nothing here is Safari or Mac evidence ([USER-HW] is Matthew's to give).

## Phase 0, 1.8.177: probes and baseline

See [perf-baseline.md](./perf-baseline.md).

## Phase 1, 1.8.181: one computation engine

What moved onto Exp7Lang, and what did not:

| Piece | Before | 1.8.181 |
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

## Phase 2, 1.8.182: three execution tiers (Exp7Exec)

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

## Phase 3, 1.8.183: resident circuit and atlas, binary columns, binary codec

| Piece | 1.8.183 |
|---|---|
| Resident circuit | circuit-wasm gains `open`: it parses, links and checks a circuit once per instance and keeps it in linear memory under a handle. `score` and `fire` now send `score_open` / `fire_open` with only the handle, the call and the atlas. The circuit text is no longer re-parsed and re-checked on every call; phase 0 found that was 11.8 of a 12.6 ms Budget save. Handles are looked up by the circuit object, or by its text, parts, list and libs, so reloading the same circuit shares one handle. The language keeps at most 64 handles and closes the one used longest ago; a request for a closed handle (`HANDLE`) reopens it once. A fresh instance after a trap starts with no handles. Answers are byte-identical to the full request (Rust tests, and Budget's real circuit in exp7-jrender `tests/layer-resident.mjs`). |
| Resident atlas | `Exp7Lang.resident(c, atlas)` keeps an Atlas in circuit-wasm with the circuit, read once; requests that pass no atlas use it. `score`/`fire` from the hosts still pass their atlas each call, because the hosts change it between calls, and a score or fire with no atlas still fails as before. |
| TypedArray columns | `Exp7Lang.scoreRows(c, name, names, cols[, atlas])`: one `score_cols` request whose input columns are copied into circuit-wasm memory as one `Float64Array` (`circuit_cols`). The values come back through a `Float64Array` view (`circuit_vals`). A row that fails is NaN and listed alone. `Exp7Exec` tier 1 and its workers now score batches this way. Because tier 1 got about 9x faster, `SMALL` (the batch size where the worker pool takes over) is now 2,048 [MEAS]. |
| `<decides>` undo | Not changed. The evaluator's undo is already a bump-style log: one `Vec` of (slot, old value) with a mark per open failure context, truncated back to the mark on failure. A separate arena would not remove any allocation that shows up in the bench: a 1,000-step score takes 0.39 ms, the same as before. [OPEN] if a real circuit shows otherwise. |
| Binary codec | New `exp7-codec` block (`Exp7Codec.encode(schema, entries)` / `decode(bytes, schema)`). Layout: "E7C1", a u16-length schema tag, then u32-length-prefixed entries. Values are tagged: null, false, true, float64, int64, a big int of any size, UTF-8 text, list, record. There is no 2^53 ceiling and no 2^63 one. Each entry is read alone: an entry that is cut short, has an unknown tag or bytes left over, or holds non-UTF-8 text is skipped and recorded (`DATA_MISSING`, `codec:SCHEMA`), and the entries after it still read. A file with another schema, or one that isn't this codec, fails alone. **Not wired in:** IndexedDB and bsSeal `atlas.sealed` still store what they stored. Switching them changes how Matthew's saved data is kept, so it is [OPEN], his call (opt-in, with a JSON fallback read). Authored files in exp7-app-data stay JSON. |
| Ints across JSON | Still capped at 2^53 at the circuit-wasm JSON boundary (`NUMBER`). The codec is storage-only. |

Before and after: see [perf-baseline.md](./perf-baseline.md), "Phase 3 re-run".

## Phase 4, 1.8.184: hygiene, provenance, viewer hardening, app-data audit

| Piece | 1.8.184 |
|---|---|
| WASM size labels | The `jr-asset-sizes` block still said 208,675 / 22,193 / 22,173 B (core wasm and the two fonts), from an older build. The core is **302,784 B** (sha256 `7df86ff6fb781a1dc69b63f2f94d6efa6954ae6fd8427db3d3de5e581a3753f0`). The block now reads 302,784 / 37,534 / 37,438 [MEAS], and so does the exp7-jrender `src/jrender.js` header. `tools/build_manifest.py --check` compares these labels with the bytes and fails if they drift. |
| Build provenance | [build-manifest.json](./build-manifest.json) lists every embedded block of the lean: its key, size, SHA-256 and where it comes from. The 8 blocks built from exp7-jrender (`src/`, `rust/web/`) name their file and the exp7-jrender commit, and are checked byte-for-byte. Blocks authored in this repo are marked `authored-in-lean`. It is made by exp7-jrender `tools/build_manifest.py --out`. exp7-jrender's `provenance/manifest.json` (`tools/extract.py`) is regenerated against this lean, and the testpage layer passes against it. |
| Viewer 403/429 | `launcher/exp7-viewer.html` 1.8.184: each tip is looked up at most every 3 minutes (cached in the viewer's IndexedDB). A 403 or 429 records GitHub's `x-ratelimit-reset` (or 60 s) and makes no more API calls until then. While rate-limited it uses the last tip it saw, and failing that, launches the cached verified platform and says so; it never launches unverified bytes. The content's tip is handed to the platform as `sha`, so the platform skips its own tip lookup. The platform's `viewerTip` names a 403/429 as a rate limit instead of a bare status. Tested with a stand-in fetch and IndexedDB in exp7-jrender `tests/layer-viewer.mjs` [MOCK]. WebKit and Shortcuts are [USER-HW]. |
| exp7-app-data audit | exp7-jrender `tools/audit-app-data.mjs` reads a checkout of exp7-app-data and checks each file against the schema this lean reads. It is diagnostic only: it writes nothing and migrates nothing. Run against `a4fc63e` [MEAS]: 21 rows, 18 ok, 3 info, 0 warnings, 0 errors. The info rows: `views/view1.json` is the older `exp7-view/3` (still read), and `README.md` and `packs/christmasPartyFloorPlan.svg` have no schema to check. |
| Docs | [README.md](./README.md), [architecture.md](./architecture.md) and [requirements-vs-main.md](./requirements-vs-main.md) now pin `main` at 1.8.176 (`7284cfc`) and point at this stack. The 1.8.3 text is kept as history. |


## Follow-up, 1.8.185: kept atlas, Exp7Lower demo, shared GPU device, host jobs, E7C1 opt-in (replaced by E7C2 in 1.8.186)

Built stacked on phase 4 (`upgrade/phase4-hygiene`, PRs #209 / #107; follow-up PRs #210 / #108). Lands on `main` with phases 1 to 4 through `upgrade/land-stack-on-main`, merged with main's 1.8.178 to 1.8.180 (language 15 kept; the stack's built-ins are additive).

| Piece | 1.8.185 |
|---|---|
| Kept atlas (step 1) | circuit-wasm keeps a host's atlas: `atlas_patch` (set, delta, add, remove, drop, put; at most 4,096 ops; what does not fit is listed, never applied in part), `atlas_get`, and `"keep":true` on fire_open / score_open / score_cols moves the request's atlas in without a copy. `Exp7Lang.keep(c, atlas)` sends the atlas whole once, then only ops (fire applies each op in its `tx.stage`, so a rolled-back context patches nothing) and puts of changed paths. Budget's page reports each save with `Exp7Journal.budgetSynced(W, paths)` (taken only when `rev` moved by exactly one); the composer puts the views it changes in place. Out of step is CIRCUIT_FAILED (`circuit:keep:NAME`) and the next call sends the atlas whole. An atlas with no `rev` is sent whole every time, as before. Reads no longer clone the atlas (peek). |
| Demo (step 2.1) | apppkg scores with `Exp7Lower` (column form `lowc_NAME` through `Exp7Exec.scoreColumnsSync`, tier 1; `scoreColumns` is the async route, tier 2 from SMALL 2,048). Column form = map form = scoreColumns on every score of 300 random graphs and on a 3,000 batch. The composer has no alternative-scoring code of its own ([OPEN]: which scoring was meant). |
| JFEngine GPU (step 2.2) | WebGPU runs on JRender's device (`JRViews.gc().dev`, `JFExp6GPU.initWith`); no device of its own at load; no JRender device (not booted, no WebGPU, lost) means webgpu unavailable and wasm-simd answers, the reason in `tried` and `JFEngine.gpuInfo()`. `scoreGpuAsync` with no device rejects instead of answering with the CPU. |
| Host jobs (step 2.3) | `HostFloats(Job)` / `HostInts(Job)` in a `<suspends>` function await page work by replay: circuit-wasm runs on its own clock, a job with no answer fails its task (PENDING) and is named in `needs`; `Exp7Lang.scoreAsync` / `proposeAsync` do the jobs (`Exp7Exec.jobs`: scoreColumns tier 2, bits / life tier 3) and resend with the answers (at most 8 rounds, then CIRCUIT_FAILED). A failed job is a HOST fault of the task awaiting it, recorded alone. |
| E7C1 (step 3; replaced by E7C2 in 1.8.186) | `Exp7Codec.stored`: opt-in in 1.8.185; 1.8.186 always writes E7C2 instead (see "1.8.186: E7C2 is the stored form" below). Budget's IndexedDB `atlasState` / `state` and bsSeal's plaintext are written as E7C1 here; 1.8.186 writes E7C2 and still reads E7C1. Every reader sniffs the magic and otherwise takes what was stored; nothing is converted on reading. A record whose E7C1 does not read whole is an error (Budget does not open on part of its atlas). Authored exp7-app-data files stay JSON. Null-origin viewer: localStorage refused, so off. |

### Measurements [MEAS]

Node v24.22.3, Xeon x8 (tests/bench.mjs, 20 reps, medians):

| | 1.8.184 | 1.8.185 |
|---|---|---|
| NewCost, 2,000 items, accepted, atlas sent whole | 6.115 ms | 4.549 ms |
| NewCost, 2,000 items, kept atlas: save / budgetSynced | n/a | 1.162 ms / 0.196 ms |
| NewCost, 2,000 items, refused (calendar past 1,000; the phase 3 "5.56 ms" timed this refusal) | 5.964 ms | 4.265 ms |
| NewCost, small atlas | 0.648 ms | 0.630 ms |
| Tap / flow / composer edit / 1,000 alternatives | 6.91 / 491 / 8.65 / 11.8 ms | 6.94 / 502 / 9.47 / 12.5 ms (noise) |

Headless Chrome on the box (SwiftShader; tools/bench/chrome-exec.mjs, 25 reps): 2,000-item save sent whole 5.7 ms (1.8.184) to 4.4 ms (1.8.185), kept 1.2 ms + budgetSynced 0.2 ms; host job awaiting a 10,000-row tier 2 batch 14.9 ms; E7C1 through IndexedDB for a 2,000-item record 50.6 ms against 9.3 ms structured clone (why it was opt-in; 1.8.186 replaced it with E7C2, below). GPU numbers there are [MOCK].

### [USER-HW] to run

[user-hw-1.8.186.md](./user-hw-1.8.186.md): `docs/tools/user-hw-1.8.186.js` (paste into the console) and `docs/tools/user-hw-1.8.186.html` (a page that runs it, and the viewer 403/429 check, in Safari, Chrome and the Shortcuts data: view). GPU_MIN stays 16,384 until the Metal sweep comes back.

## 1.8.186: E7C2 is the stored form, and it is not optional

Matthew, 2026-12-13, after 1.8.185 had landed on `main` with E7C1 behind an opt-in: "let's not make the compact optional." 1.8.185 merged at 6:08 PM CST, four minutes before that message, so this is a new release, 1.8.186, and 1.8.185 on `main` is not changed. The first 1.8.186 build made E7C1 the default; it was slower and larger than what it replaced. Matthew, 6:47 PM: "Maybe we continue to improve the binary so it's actually better than the json". 1.8.186 (still unmerged, so it was amended rather than a new release made) now writes **E7C2**, a new format. E7C1 is still read.

| Piece | 1.8.186 |
|---|---|
| Write | `Exp7Codec.stored.pack` and `body` always give E7C2. There is no flag (`on`, `optIn`, `force`, `FLAG` are gone) and no opt-out. Written as E7C2: Budget's `atlasState` and `state` (the shell's `budgetKv` and Budget's page `idbPut`) and bsSeal's plaintext `atlas.sealed` (`bsPush`). Authored files in exp7-app-data stay JSON. |
| Read | By magic: E7C2, then E7C1 (1.8.185's opt-in and the first 1.8.186 build), else the record as it was stored (structured clone, JSON text). Results say `form: 'E7C2' \| 'E7C1' \| 'legacy'`. Reading converts nothing and no pass rewrites old records: a record becomes E7C2 when the app next saves it in the ordinary way. |
| Failure | Strict fail and carry on, with no fallback to JSON or to an older form. A value E7C2 has no tag for (function, symbol, undefined, Date, Map, a hole in a list, nesting past 64) or a record that is not a plain object is FAIL, recorded (`DATA_MISSING`, `codec:exp7-store/NAME`). That save rejects with an error naming it ("could not be written as E7C2 (recorded)"), and the stored record stays as it was. A stored record whose bytes do not read whole is recorded, and Budget does not open on part of its atlas. |
| Tests | exp7-jrender `tests/layer-codec.mjs` (43 checks): exact round trips (BigInt past 2^53 kept as BigInt, -0, NaN, lone surrogates, empty keys and texts, `__proto__` as an own key without touching prototypes), identical bytes on re-encode, rows whose field kinds change, a 90-key map, a seeded fuzz (400 values and 60 tables), legacy / JSON / E7C1 records read and then saved as E7C2 through the real `budgetKv` on a fake IndexedDB, damaged bytes, and every unencodable value rejecting loudly. |

### Profile first: why E7C1 was slow and large (2,000 items, 232,705 B)

- **Bytes.** Every record repeated its keys, each with a u32 length: 46% of the file (48,068 B of key lengths and 58,980 B of key UTF-8). Every int took 8 bytes (32,024 B), every value carried a 1-byte tag (12,930 B), and texts and lists had u32 lengths and counts (19,640 B and 16,064 B).
- **Write time.** A `TextEncoder.encode` call per string, a BigInt per int, a plain-object check per value, and then pack decoded its own bytes again to check them, which doubled the cost. In Node: encode 13.3 ms + read-back 5.8 ms, so pack took 18.2 ms.
- **Read time.** A `TextDecoder` call per string and `getBigInt64` per number.

### E7C2: the design and why

- **One text table, decoded once.** All texts (keys and string values) go in one blob after the header, with their UTF-16 lengths. Reading takes one `TextDecoder` pass and slices the result. Writing copies ASCII byte by byte into a reused buffer and uses `encodeInto` only for non-ASCII. A string with a lone surrogate switches the blob to UTF-16LE, so it stays exact. A repeated text is a varint back-reference. A field whose texts rarely repeat (fewer than 1 in 4 after 32) stops being looked up, so unique names cost no Map work.
- **Shapes, not keys.** Records with the same keys in the same order share a shape (its key indexes are stored once). The first record of a shape sets a kind per key (number, text-or-null, nested shape, any). Later matching records are written typed: no tags, numbers as zigzag varints (int32) or a marker plus f64, texts as references. A record that does not match rewinds and is written generically. After repeated misses the typed shape relearns (up to 4 times) or turns off.
- **Varints everywhere.** Lengths, counts, ints and references are varints: most take 1 byte instead of 4 or 8.
- **No read-back on pack.** Exactness is held by the round-trip tests and the fuzz, not by decoding every save. The header goes into its own small buffer and is not copied around the body. The result is one exact-size Uint8Array.
- **Fast reads.** After 4 uses, a shape gets a compiled record maker (`new Function` with JSON-quoted keys). Shapes with a `__proto__` key are left out, and if `new Function` is refused by a CSP, the plain path is used instead. Every entry still reads on its own.
- **WebKit only.** It uses only TextEncoder/TextDecoder (`encodeInto`), typed arrays, Map and `new Function`, which all exist in Safari and WKWebView. It uses no CompressionStream, no wasm, and nothing Chrome-only. GPU_MIN is untouched.

### Before and after [MEAS]

Headless Chrome 157 (SwiftShader), box Xeon x8, real IndexedDB, the same realistic atlas, median of 15 runs per value. Each cell gives the medians of three separate runs (`tools/bench/codec-cost.mjs`; provenance `provenance/bench/e7c2-1.8.186-run{1,2,3}.json` in exp7-jrender).

| | structured clone (1.8.185 default) | JSON text | E7C1 as first shipped in 1.8.186 (pack reads back) | E7C1 without read-back | **E7C2 (1.8.186)** |
|---|---|---|---|---|---|
| 2,000 items, write (encode + put, to commit) | 1.6 / 1.6 / 2.1 ms | 1.4 / 1.4 / 1.6 | 29.3 / 29.5 / 30.7 | 23.2 / 25.6 / 27.3 | **1.9 / 1.9 / 1.9** (pack 1.0) |
| 2,000 items, load (get, then decode) | 1.7 / 1.9 / 2.9 ms | 1.2 / 1.3 / 1.3 | 5.7 / 5.9 / 6.4 | | **0.9 / 1.0 / 1.0** (unpack 0.5 to 0.6) |
| 2,000 items, stored bytes | 171,853 (V8 serialized) | 178,989 | 232,705 | 232,705 | **54,849** |
| 10,000 items, write | 8.6 / 8.6 / 9.0 ms | 7.7 / 8.4 / 9.4 | 140.7 / 143.3 / 153.6 | 107.8 / 121.6 / 122.3 | **7.0 / 7.0 / 7.1** |
| 10,000 items, load | 8.4 / 8.5 / 9.2 ms | 6.0 / 6.7 / 8.2 | 39.3 / 41.4 / 42.6 | | **3.0 / 3.1 / 3.3** |
| 10,000 items, stored bytes | 827,853 | 864,319 | 1,120,705 | 1,120,705 | **244,757** |

| atlas.sealed (AES-GCM, gzip when smaller) | JSON plaintext (the baseline) | E7C1 plaintext | **E7C2 plaintext** |
|---|---|---|---|
| 2,000: seal / restore | 2.7 to 3.4 / 1.7 to 1.8 ms | 20.5 to 26 / 6 to 7.5 | **2.7 to 3.4 / 1.1 to 1.4** |
| 2,000: sealed bytes | 21,242 | 21,525 | **18,858** |
| 10,000: seal / restore | 14.4 to 20 / 7.3 to 12.4 ms | 121 to 130 / 39 to 48 | **14.1 to 14.7 / 3.8 to 5.0** |
| 10,000: sealed bytes | 91,164 | 94,150 | **67,527** |

What this shows, honestly:

- **E7C2 beats the structured clone and JSON on load and bytes at both sizes, and on write at 10,000 items.** It stores about 3.1 to 3.4 times fewer bytes than V8's serialized form, loads about 2 to 3 times faster, and seals smaller and restores faster than JSON. Seal time is about equal.
- **The 2,000-item write is not a clear win.** E7C2 took 1.9 ms in every run. The structured clone took 1.6 to 2.1 ms and JSON 1.4 to 1.6 ms. Encoding is about 1.0 ms of that and the IndexedDB put and commit about 0.9 ms. On a clean page with nothing else running, E7C2's write measured 1.6 ms against 1.8 ms for the structured clone (pack 0.7 ms, `put` 0.2 ms against 1.2 to 1.3 ms for the clone's `put`). Inside the testpage, where the bench runs beside the rendering lean, pack is about 1.0 ms and the edge is gone. Closing that gap reliably would need the encoder to run as native or wasm code (V8's serializer is C++). Stated plainly: at 2,000 items E7C2 writes about as fast as the clone, slightly slower in this bench, and is not faster.
- After a load, the data is the same (deep equal, BigInt kept) and the runtime path gives the same answers in about the same time: NewCost 4.8 against 5.0 ms (same ops), 1,000 alternatives 3.7 against 4.1 ms (same scores), a 2,000-row score 4.1 against 4.2 ms (same scores).
- Safari and the Mac: [USER-HW] (docs/user-hw-1.8.186.md, step 0 and the `codec` field). Nothing above is Safari.

### Plan: JAtlasEval reactive nodes on a read-only Atlas (not built)

The ten node kinds (item, joy, math, condition, view, days, accumulate, formula, walk, sum) only read. Lowered, each becomes a `<reads>` (or `<computes>`) function, never `<transacts>`, so the multi-writer rule (only the owning circuit writes its parts) is untouched.

1. **The contract.** A reactive graph gets a read-only Atlas view: `items[id].values[field]` (item), `joys[id]` (joy), `components[id].items` and view state `views[id]` (view: selection, range, the date in view), and the calendar keys (days). The view state is the circuit's own declared part read as `<reads>`; nothing a node returns is written back. Its input is a typed record the host builds: `{ now: string (date), range: {from, to}, sel: ?string }`.
2. **Lowering.** item, joy and view are reads (a missing one fails the node with `<decides>`, DATA_MISSING at the host, as Exp7Lower does now); math and formula are expressions; condition is `if`; days is a `for` over the range keys; accumulate and sum are `for` folds; walk is a bounded `for` over the item graph (bound = item count, as the step bound already enforces).
3. **Reactivity.** The host keeps which paths each node read (circuit-wasm can list them per call: a small addition beside `atlas_patch`) and re-runs a node only when a patch touches one of them; with the kept atlas this costs one `score_open` with no atlas.
4. **Tests for that PR.** For every node kind, the lowered value equals JAtlasEval's on made-up atlases; a write in a lowered node is refused at load (EFFECT); a missing read fails only that node.

## 1.8.200: an app's own data as E7C2, on a kept atlas

Matthew, 2026-12-20 (his brief, step 2): the apps made in the composer are now the platform's main runtime while Budget and the
Exp7 demo are paused, yet they still stored plain records and sent their whole atlas on every press and every draw.

- **Stored as E7C2.** `userAppKeep` writes the app's record (`exp7-app-ID-v1` and, while a change is tried, `exp7-app-ID-try-v1`,
  key `atlas`) with `Exp7Codec.stored.pack("userapp", …)`, always, as Budget's records have been since 1.8.186. A record E7C2
  cannot hold (a function, a value that is not a record) is not written: DATA_MISSING (`codec:exp7-store/userapp`), the press
  is rolled back and says why, and the database keeps what it had.
- **Read by its magic.** `userAppAtlas` reads E7C2, E7C1, or the plain record 1.8.191 to 1.8.199 kept, as it is. Nothing is
  converted on reading; a plain record becomes E7C2 at the app's next save. A coded record that does not read whole (an entry
  with an unknown tag, bytes cut short) is not the app's data: it says why, recorded, and none of it is used.
- **Integers past 2^53.** E7C2 keeps them exactly (as BigInts), but the circuit language takes its atlas as JSON, so a record
  holding one is refused as the app's data, naming where (`… holds a whole number past 2^53 at count, which its circuit cannot
  take`). Nothing throws. The circuit itself never writes one: its numbers come back as JSON numbers.
- **[OPEN] No checksum.** E7C2 has no checksum, so a byte flipped inside a stored number reads back as another number with nothing
  recorded (a test shows it). A damaged tag or a cut is caught; a damaged value is not.
- **A kept atlas.** `userAppKept` makes one `Exp7Lang.keep(circuit, atlas)` per atlas read and circuit (the app's own, or the one
  being tried). A press proposes on it (`K.propose`); once the new data is kept on this computer, the kept copy adopts it with the
  same ops (`K.adopt`, new in 1.8.200), so it stays in step without the atlas being sent again. The parts score their facts on it
  (`Exp7Composer.appOn` and `Exp7Screens.facts` take a kept atlas in place of a circuit). The guard: a kept atlas answers only for
  the very atlas it keeps (`Exp7Screens.facts` fails, recorded, for any other, even an equal copy), and a press whose save lands
  after the app was opened again (`UA.rev` moved) takes nothing.
- **Host jobs.** `K.scoreAsync` and `K.proposeAsync` (new) answer as `Exp7Lang.scoreAsync` and `proposeAsync` do, round by round,
  but send the atlas whole at most once and then only the call and the answers so far. `hostRounds` now gives each round its own
  copy of the request. Apps made in the composer do not run `<suspends>` handlers yet, so nothing in the shell calls them.

### Measured [MEAS] (Node 22 on the box, made-up cash atlas, mean of 30 runs)

| Things | JSON bytes | E7C2 bytes | pack ms | unpack ms | score, whole / kept ms | propose, whole / kept ms |
|---:|---:|---:|---:|---:|---:|---:|
| 20 | 732 | 426 | 0.062 | 0.037 | 0.089 / 0.043 | 0.145 / 0.117 |
| 200 | 7,592 | 4,049 | 0.271 | 0.068 | 0.456 / 0.198 | 0.849 / 0.655 |
| 2,000 | 79,792 | 43,850 | 1.474 | 0.394 | 3.508 / 1.870 | 7.443 / 5.830 |

In Chrome 159 on Matthew's Mac (median of 15; the timer's step is 0.1 ms) [MEAS]: 200 things pack 0.1 ms, unpack 0.1 ms, score whole
0.3 ms against kept 0.1 ms; 2,000 things pack 0.2 ms, unpack 0.2 ms, score whole 1.5 ms against kept 0.8 ms. A made-up app there
(a Field on the band, three presses of a Button on its own layer) sent its atlas whole once in 13 calls, and its record was
stored as E7C2 bytes.

The kept atlas sent the atlas whole once in every run. A press gains less than a draw here because this app's handler sets the
whole list (`set Atlas.things = …`), so its answer carries the whole list back. Safari and the Mac: [USER-HW]
(`docs/user-hw-1.8.200.md`).

### A sealed backup of each app, in the atlas repo (1.8.200)

Matthew's brief, 2026-12-20, step 2: an app made in the composer lost its data when the browser's storage was cleared, and had
none on another computer. Each app of the person's own (not Budget, whose backup is unchanged) now has a sealed backup in their
atlas repo, `exp7-app-v1/apps/ID/atlas.sealed.json`:

- **What is sealed.** E7C2 `exp7-app-backup/1` (`format`, `app`, `savedAt`, `device`, `shell`, `atlas`), gzip-compressed when
  smaller, AES-GCM, as Budget's `bsSeal`. The header (`exp7-sealed/2`, `app: "userapp:ID"`, key id, cipher, iv, `z`) is bound
  into the authenticated data, so one app's backup never opens as another's, even renamed.
- **The key.** One key for all the person's apps, kept in its own database (`exp7-apps-sync-v1`), never in Budget's. It is made
  only when the repo has no backup of the app. Another computer takes it as a key code (`exp7-apps-key-1.KEY.ID6`, Copy key code
  on one that has it); a computer that already has a key does not take a different code.
- **When.** After each change kept on this computer (not while a change is tried), one at a time, naming the file it replaces
  (its sha). When the app opens, the backup is checked: the same as the last one pushed says when; none says nothing.
- **Nothing is taken on its own.** A backup that changed elsewhere (409 or 422), or differs when the app opens, is not replaced
  and nothing is pushed until the person chooses **Restore its backup** (this computer's data is put aside as
  `atlas.beforeRestore`, then the backup's is kept and the app opens again) or **Replace the backup** (this computer's data goes
  over it). On a computer with no data for the app, a backup is offered with Restore. A backup with an integer past 2^53, one
  that does not read whole, or another app's, is refused, saying why.
- **Tested [MOCK]** on the shell's own text with a stand-in GitHub and IndexedDB (exp7-jrender `tests/layer-composer.mjs`). Real
  GitHub, Safari and another computer: [USER-HW] (`docs/user-hw-1.8.200.md`).

## 1.8.201: the paused apps out of the lean, changes the size of the change, and 2^53 at write time

Matthew's brief, 2026-12-20 ("Paused blocks out", then his fuller brief, steps 2 and 3; step 1 waits on his device results).

- **The paused apps' code is out of the lean.** 4,188,146 B to 2,604,223 B (-37.8%): the paused packages and Budget's own scripts
  and data are in `exp7-platform/exp7-paused-apps.json`, read only when a paused app or a Budget copy or instance in the composer
  opens, with no launcher change. The bytes, how it is read, the trace and the load and boot times are in
  [payload-audit-1.8.201.md](./payload-audit-1.8.201.md).
- **Changes the size of the change.** The composer's prompt asks for maps changed one entry at a time, or lists changed with `+=`
  and `-=`, never a whole collection set again for one change, so `Exp7Lang.keep`'s ops stay the size of the change
  ([circuit-language.md](./circuit-language.md), "Changes the size of the change"): one change to 2,000 entries is 71 B of ops and
  0.06 ms as a map entry, against 59,824 B and 6.97 ms as the whole list set again [MEAS].
- **Whole numbers past 2^53: the guard stays, and is enforced at write time too (decided).** `exp7-app-backup/1` does not take
  BigInts. The circuit already never writes one (an int past 2^53 - 1 written to the Atlas is a `NUMBER` fault, the Atlas kept),
  and from 1.8.201 `userAppKeep` refuses a record holding one (`DATA_MISSING`, naming where; the stored record stays) and `ubSeal`
  refuses to seal one, saying why. So a local E7C2 save never holds data its circuit and its backup refuse. Matching E7C2's BigInts
  in backups was not chosen: the circuit takes its atlas as JSON and could not read them back. Tested [MOCK] in exp7-jrender
  `tests/layer-composer.mjs`.

