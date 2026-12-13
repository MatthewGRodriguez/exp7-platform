# Runtime performance baseline and runtime upgrade measurements

Evidence labels follow [EVIDENCE.md](./EVIDENCE.md). Every number here is **[MEAS]** for the machine and runtime named with it, and nothing else. None of it is Safari, Mac or iPhone evidence; those verdicts are **[USER-HW]** and only Matthew gives them.

## How it is measured (1.8.177, phase 0)

`Exp7Perf` (the `exp7-perf` block, before `jfactor`) holds lightweight timing probes. They are **off** unless `Exp7Perf.enable()` is called or the page address carries `perf=1`; off, a probe is one property read and the timed function runs unchanged (exp7-jrender `tests/layer-perf.mjs` checks the same ops, layout, draw-list bytes and JFEngine scores on and off).

| Probe | Where | What it times |
|---|---|---|
| `lang.stringify`, `lang.encode`, `lang.wasm`, `lang.decode`, `lang.parse` | `circuit-lang` `call()` | the five laps of one Exp7Lang call across the JS/WASM boundary; `lang.wasm` is `circuit_run` (JSON parse in Rust, circuit parse and check, evaluation, JSON write) |
| `jf.scoreSync` | `exp7-rank` | one JFEngine batch (pure scoring) |
| `screens.parts`, `screens.lay` | `design-screens` | `Exp7Screens.parts` and `lay` |
| `screens.home`, `screens.screen` | `journal-views` | Budget's whole Home and screen layouts |
| `jrdl.full`, `jrdl.diff` | `jrviews` | a whole JRDL draw list, and a patch between two layouts |
| `gpu.present` | `JRender.Renderer.prototype.present`, hooked by `enable()` | command encoding and `queue.submit`, CPU side only; GPU execution time is not visible here |

`eval.js` (JAtlasEval) is not probed inside: the same text runs in a Blob worker and in Node where `Exp7Perf` is absent. Its cost is part of the views runtime pass, which phase 1 bounds.

Benches (exp7-jrender): `node tests/bench.mjs --reps 30` (Node, the lean's real wasm, no DOM, no GPU) and `tools/bench/chrome-bench.mjs` (headless Chrome, SwiftShader WebGPU, the test page). Raw results: exp7-jrender `provenance/bench/`.

## Baseline, 1.8.177 (= 1.8.176 plus probes) [MEAS]

Machine: box, Intel Xeon x8 (virtualised), Node v24.22.3; Chrome 157.0.8103.78 headless with SwiftShader (a CPU WebGPU; the page is **[MOCK]** as visual evidence). Medians, 30 runs unless noted.

| Flow | Median | p95 |
|---|---:|---:|
| A. Budget Home: 35 taps that stay on the screen, each tap + layout + draw lists, then one NewCost save | 479 ms | 541 ms |
| A. one tap (tap + layout + draw lists) | 6.76 ms | 9.78 ms |
| A. save NewCost through Budget's circuit (Exp7Lang), small atlas | 12.63 ms | 14.42 ms |
| A. save NewCost, 2,000-item atlas | 16.77 ms | 18.38 ms |
| A. of which: Budget's circuit (80,915 B) parsed and checked alone | 11.77 ms | 11.95 ms |
| A. probes, small atlas: `lang.wasm` 12.06 ms, `lang.stringify` 0.30 ms, encode + decode + parse 0.09 ms | | |
| B. composer free-box edit: move one section 10 px, lay Home out again, encode every view | 7.60 ms | 9.69 ms |
| C. one Exp7Lang score of a 1,000-iteration loop | 367 us | 664 us |
| C. 1,000 alternatives, one Exp7Lang call each (whole batch, 7 runs) | 52.3 ms | 54.7 ms |
| C. one JFEngine batch of 1,000 alternatives (Exp7Rank.jfactorRows) | 73.8 us | 268 us |
| `gpu.present`, headless Chrome, 120 presents (performance.now clamped to 100 us there) | 0.2 ms | 0.4 ms |

What it says: the JS/WASM boundary itself (JSON and TextEncoder/TextDecoder) is about 0.4 ms of a 12.6 ms save; **11.8 ms is Exp7Lang parsing and checking Budget's whole circuit again on every call**. Layout (`Exp7Screens.lay`) dominates a tap. The 1,000-alternative batch is boundary-bound (47 us of wasm per call, most of it re-parsing the circuit).

Phase 3 results are added below by the phase 3 PR.
