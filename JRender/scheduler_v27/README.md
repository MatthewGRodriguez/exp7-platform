# Scheduler v27 research checkpoint (module/protocol only)

Authoritative source Mac /Users/user-rodri/Home/Dev/JRender/scheduler_v27, base a0133c6dac46a9e4d5159484f023bc8d8c8a340d. Accepted v20/demo/backups unchanged; no promotion. Original JFactor_exp6.js unchanged. Runtime baseline is FROZEN v25 generation + proven v26 readiness index, NOT failed v26 generator. Read FINDINGS, DESIGN, FREEZE, SUMMARY and CHECKPOINT.

## Public deadline contract — do not await cleanup to get the schedule
```
const c = startPipeline(immutableModel, variant, milliseconds, seed, nodeService, javaService);
// c.published.checkpoint: latest independently validated, exact-score-recomputed,
// JSON-encoded snapshot, accessible immediately when certified (caller-read-only).
const reply = await c.publication; // independent cutoff/early-response promise
const audit = await c.finished;   // later cooperative termination, recompute, IPC drain
// c.cancel(): publishes current incumbent immediately and hard-stops OWN services;
// re-create services after explicit manual cancellation.
```
The convenience pipeline() wrapper awaits finished for tests; it is NOT the deadline response API. Benchmark uses startPipeline/publication and separately awaits cleanup before starting any opponent. Public input/returned-state objects are caller-read-only; immutable-model-per-request contract, no UI live-generation integration in this stage.

Timing starts BEFORE full model JSON encoding. BOTH seed and optimizer requests transport full model; encoding, child decoding/model construction, live construction, snapshot transfer, actual solving/generation, independent neutral validation and encoded checkpoint publication occur inside one common budget. Everyarm reruns identical frozen constructor LIVE; seed SHA equality recorded. Constructor has min(800ms,80%total) stage allowance, included in total; no known witness or precomputed solver seed. Same validation/finish reserve max(8ms,0.04*taskcount+5ms) for both engines. Late candidate/validation completions cannot replace pre-cutoff checkpoint; no feasible by cutoff=UNKNOWN, not infeasible. Partial results remain valid incumbent.

Logical cutoff eligibility is strict. Node/macOS is NOT hard-real-time: actual API timer/promise response and cooperative child cleanup can overrun. Report BOTH, never call nominal deadline an actual response guarantee. Already-published valid checkpoint remains externally accessible even when final response/cleanup is delayed. Manual cancellation kills warm service processes and discards worker-local state; deadline cancellation instead uses original native cancellation/finally and JVM terminateEarly watchdog, keeping warm services. Mock blocking-validator and actual pending-IPC cancel tests retained.

Warm persistent services initialize outside the per-request pipeline; ready/startup timings separately recorded. This is NOT a cold CLI end-to-end or JVM-startup algorithm comparison. Full source/logs include actual Timefold2.8 Community DLA and rareRR fixed prior-selected config; constraints/moves/factory source parity proof TIMEFOLD_CONFIG_PARITY.json. No Enterprise/universal-highest claim.

## Reproduce (preserve evidence before commands; logs/results overwrite/append)
Existing local Node24.13/JVM22/M3, original JEditor vendor path; jars ../scheduler_v18/target/dependency/*.
```
node engine-tests.mjs
node parity-tests.mjs
node compact-tests.mjs
node anytime-tests.mjs
node twin-tests.mjs
node construction-tests.mjs
node index-parity-tests.mjs
node timefold-oracles.mjs
node repack-tests.mjs
node deadline-tests.mjs
node boundary-entry-tests.mjs
node real-cancel-tests.mjs
node --max-old-space-size=512 --v8-pool-size=1 strict-run.mjs pilot
node --max-old-space-size=512 --v8-pool-size=1 strict-run.mjs matched
node --max-old-space-size=512 --v8-pool-size=1 strict-run.mjs long
node postverify.mjs
python3 audit-report.py
python3 report-v27.py
# deferred: strict-run.mjs replication (10seeds), second30s seed/fullmatrix.
```
Sequential only, no concurrent tests/solvers. One search thread perengine,512MiB heaps plus shared512MiB controller, same M3; JVM ActiveProcessorCount2/NodeV8pool1, no OS affinity or thermal guarantee. 1Hz RSS approximate, not true perarm peaks. All failures/raw loss vectors retained. No p95 inference from2seed cells.

Production common subset: nonnegative int32 capacities and POSITIVE int32 quantities when field present (absent=zero). Node public run/protocol, controller and JVM solve reject unsupported values. Actual JVM diagnostic scoreOnly retains original scoring to reproduce existing zero-outside-availability disagreement; low-level original compiler primitives retain legacy semantics. Canonical zero contract NOT reconciled; unsupported inputs are never silently compared.

Six fixtures: five observed v26 families plus maintenance/forkjoin160 model hash-frozen before first outcome. No generator/objective/config tuning after initial freeze. Timing/publication/IPC correctness fixes after preliminary partial runs are disclosed; those runs archived in prototype folders, NOT final-source measurements. Do not call final-protocol experiment pristine blind heldout. New family's explicit old rank2 schedule is user-intent data shared with everyarm, not hidden witness.

No HTML/Worker/native-view integration, no UI/GPU performance claim, no remote/publication. Source aliases retain original version names where implementation is frozen; artifact version is v27.
