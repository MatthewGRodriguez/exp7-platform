# Scheduler v20 — adaptive restricted JFactor calendar experiment

Parent: guarded v19.1 `a51f24100b7ebb0d769974e3fa88535d34df7038`. v18, v19, their raw results, and accepted v13 are unchanged. Only this new scoped directory is added. The original JEditor `JFactor_exp6.js` is read-only and copied verbatim into `provenance/`; its SHA is recorded in FREEZE.json. The benchmark objective, data and Timefold configurations are unchanged.

## What is original, and what is new
- Original: non-atomic `JGroup.Best`, nested `SimulatedBest`, atomic rollback, actual `JAction.Validate`/`Joy` consumption, identity `jreq`, fake-polymorphic scoring and insertion tie handling. Instrumentation subclasses delegate to originals. No original engine algorithm is rewritten.
- New adapter compiler: fixed complete calendars become smaller native circuits. One actual winner token prevents calendars mixing; each task still consumes an exclusive choice token. Selected identity prerequisites are actual action references; AND uses native readiness-token production/consumption. All unary predicates compile into one actual 0/1 gate.
- Resource compression is valid ONLY for a fixed full calendar and positive/integer demand: sweep its interval endpoints, compute aggregate load on each constant-load segment, then share a capacity Joy between segments with identical load. A native JAction consumes that aggregate demand; no external `load <= capacity` prefilter decides capacity feasibility. `inspect` exposes cut-to-interval certificates and native remaining capacities. Each original resource slot projects to the capacity minus its actual load. These are private scratch resource circuits, NOT a reusable live appointment ledger. Changing a placement requires recompilation.
- New external proposal heuristic: round-robin ref changes, conditional-key reconciliation, event-endpoint greedy retiming and pair moves. It is deliberately OUTSIDE all native score callbacks. It is neither exhaustive nor itself original JFactor search. Pure objective filtering retains only strict possible improvements to the v18 incumbent; hard-invalid proposals still reach native Best.
- Global lex scoring is the existing exact pool ordinal obtained from actually completed placement leaves; no fake independent-task rank claim. The original engine jointly validates/commits whole-calendar transactions in the offered pool, NOT unrestricted joint placement generation.
- Adaptive job: reserve at most45ms/14% for proposal/native work, use the remainder for unchanged v18 (shipping30k cap), retain independently validated v18 incumbent if native work fails/times out/cannot improve. A frozen-v18 global-bound proof skips native work with explicit **0Best**. Every result reports `baselineRetained`, `jfactorContribution`, seed work, generator work, native counters and native receipt. No quiet fallback or invented acceleration.

## Reproduce on authorized Mac
From `/Users/user-rodri/Home/Dev/JRender/scheduler_v20`:
```
python3 build_candidate.py
node engine-tests.mjs
node parity-tests.mjs
node broader-tests.mjs
node conformance.mjs
node oracle-timefold.mjs
node run_regressions.mjs
node test_entry.mjs ./worker-tests.mjs
node benchmark-guarded.mjs
```
Despite its inherited filename, **benchmark-guarded.mjs is the current full five-way benchmark**: frozen v18 / frozen v19.1 / v20 / actual Timefold2.8 LA / actual Timefold2.8 stronger joint Tabu. `benchmark.mjs` is an unused copied historical v19 harness; do not use it for v20. Current harness loads frozen v19 through a separate process and uses the unchanged v18 compiled official Timefold classes/dependency jars. Java22.0.2, Node24.13.0, AppleM3 8CPU/8GiB. Node/JVM heaps capped512MiB; JVM ActiveProcessorCount2, no parallel moves. Solvers run sequentially with alternating order,80 discarded exact-workload warmups,10 repeats per profile. 100/400/500/2000ms main6 and400ms heldout2 =1300 measured outputs. Solve-specific circuit/proposal construction and v18 seed work count against solve wall budget; actual overruns retained. Input cloning/adapter model build is separately recorded as buildMs; warm request RPC includes build/serialization/I/O, not the shared post-result neutral validation. Cold startup and shared neutral-validation runtime were not remeasured. Validation is independent in neutral.mjs. No witnesses enter solvers. Dataset/hash/objective remain frozen. Native callbacks count completed global scores, not vector-encoding/generator prepasses; those additional passes and seed work are separately disclosed. Time-to-first fields need provenance: v18/Timefold record internal detection, v19 records native callback, v20 records publication after the frozen seed returns. For v20 the earlier internal seed detection remains in receipt.seedStats.firstFeasibleMs. Do not rank these mixed observability fields as if identical.

The new candidate is `exp7-demo-jfactor-calendar-v20-candidate.html`, not promoted. All old v18 embedded scripts except the narrow final Planner receipt remain byte-exact; `payload-proof.json` records correspondence. Native views, geometry, motion, original scoring, proposal authority and CRDT code are untouched. Browser production Worker remains required; missing Worker is explicit UNKNOWN, not fallback.

## Scope and limitations
Only synthetic app calendar data, no personal calendar writes. CPU command recorder + exact native core wasm are NOT GPU verification. No browser operation was performed. Rendering/manual checks: transparent host over a colored page;15 tabs; long labels/inputs/focus; native method receipt; preview/apply/replan; selection/risk colors under parallax/reduced motion. Remaining work: broaden placement search beyond this heuristic pool, prove useful contributions on more families, parallel-independent cold process startup and browser/GPU measurements. No claim of winning all categories or of general unrestricted JFactor speedup.
