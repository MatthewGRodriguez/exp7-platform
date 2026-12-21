# Scheduler v28 — upstream conditional-choice research (module only)

Authoritative Mac local source: /Users/user-rodri/Home/Dev/JRender/scheduler_v28. Base d342e02d67562fd0ad581fcba65e990ec1b7f708. Accepted v20 HTML and prior artifacts unchanged, no promotion. Read FINDINGS.md, DESIGN.md, FREEZE.json, SUMMARY.json, AUDIT_REPORT.json and CHECKPOINT.md.

## Representation and attribution
Original JEditor JFactor_exp6.js and indexed whole-calendar adapter remain byte-exact. New EXTERNAL greedy prerequisite/cohort choice + start/resource repacking generates scenarios, NOT a new original-engine optimizer and never a scoring callback. Original non-atomic Best transactionally compares globally coupled whole calendars within each supplied microbatch. This remains a restricted heuristic trajectory, not unrestricted complete combinatorial search or a proof of superiority. No fixed TOTAL candidate ceiling; resumable cursor/RNG/incumbents, bounded resident batch (server8; module default4), local coherence/affected-size limits (64). Failed proposals and no feasible result mean UNKNOWN, never infeasibility except separately exhaustive tiny oracles.

Mode4 now coordinates changed parent keys, resolves sibling branch conflicts and gathers cheaper beneficiaries; modes2/3 retain v27 downstream repack; broad reconstruction modes0/1/5/6 unchanged. Aggregate readiness-counter initialization fixed (prior null/NaN totals); full streamed work audit remains authoritative and includes late/cleanup work. Constructor seed, external generation and Best selection must not be conflated.

## Strict public pipeline API
```
const c = startPipeline(immutableModel, variant, milliseconds, seed, nodeService, javaService);
// c.published.checkpoint: independently validated, exact-score-recomputed,
// JSON-encoded incumbent, available immediately after certification.
const reply = await c.publication; // deadline/early reply, independent of cleanup
const audit = await c.finished;    // later termination/recompute/IPC drain
// c.cancel() publishes incumbent and kills OWN services; re-create after manual cancel.
```
The pipeline() convenience wrapper awaits cleanup and is NOT the deadline response API. Immutable input/returned-state objects are caller-read-only; no UI live-edit integration. Start is BEFORE full model encoding. Both arms pay full model encoding/transport/decode/build, LIVE common constructor, snapshot transfer, generation/solve, neutral validation and checkpoint encoding. Common constructor allowance min(800ms,80%total), charged inside budget; common finish reserve max(8ms,.04*taskcount+5ms). Every arm reconstructs the seed LIVE; exact SHA matching/mismatches reported. No precomputed solver seeds. Only checkpoints published before cutoff receive quality credit; late improvements discarded. Actual notification and cleanup overruns reported separately, NOT a hard-real-time OS guarantee.

Warm persistent-service initialization outside perrequest windows is separately recorded; NOT cold CLI/JVM startup algorithm timing. One search thread/engine,512MiB heaps plus512MiB controller, JVM ActiveProcessorCount2 and Node V8 pool1, alternating sequential order on same M3; no OS affinity/thermal guarantee. RSS1Hz approximate across service lifetime, not precise perarm peak. Real Timefold2.8 Community DLA and strong rareRR prior-selected configurations/Java model/classes unchanged; no new tuning on heldouts, Enterprise untested, not universally highest Timefold.

## Evidence plan
Seven1/5s families x one seed x5arms; tight128/tight1000/maintenance16030s x TWO seeds x5arms; targeted tight1281s x TEN seeds x5arms. The six prior sets are observed. New dualgate/cohort-chain96 family and deterministic generator are hash-frozen before outcomes; common explicit prior appointments are user-intent input to EVERY arm, not hidden witnesses. Ten-seed distributions apply ONLY to targeted1s tight128, not all scales/30s. All failures/losses retained. Common seed objective is constructor-only quality ablation; index-only native and frozenv27 are separately timed arms.

## Reproduce (commands overwrite evidence; copy it first)
Existing Mac Node24.13/JVM22/M3 and ../scheduler_v18/target/dependency/* jars, original JEditor vendor path.
```
node engine-tests.mjs && node parity-tests.mjs && node compact-tests.mjs
node anytime-tests.mjs && node twin-tests.mjs && node construction-tests.mjs
node index-parity-tests.mjs && node timefold-oracles.mjs && node repack-tests.mjs
node upstream-tests.mjs && node deadline-tests.mjs && node boundary-entry-tests.mjs
node real-cancel-tests.mjs
node --max-old-space-size=512 --v8-pool-size=1 strict-run.mjs matched
node --max-old-space-size=512 --v8-pool-size=1 strict-run.mjs long
node --max-old-space-size=512 --v8-pool-size=1 strict-run.mjs replication
node postverify.mjs && python3 audit-report.py && python3 report-v28.py
```
Sequential only, never run tests/solvers concurrently. Exact final-source freeze and source archive/manifest are included. Recreate original jars locally; no remote/clone/publication performed here. Production common subset: nonnegative int32 capacity and POSITIVE present int32 quantities (absence zero). Unsupported values rejected by public Node/controller/JVM solve. Diagnostic scoreOnly/low-level original adapter retain legacy semantics for zero-quantity discrepancy reproduction; canonical zero availability contract unresolved, no silent subset expansion.

No new HTML/Worker/native-view integration, UI/GPU performance proof, remote/publish or unrelated CRDT work. Original aliases retain historical version names for frozen implementation files. Artifact version v28.
