# Scheduler v29 research — no promotion

Authoritative Mac /Users/user-rodri/Home/Dev/JRender/scheduler_v29, base8f333249a744af95f5e5e4bf54ed8456659c78c3. Accepted v20 HTML/backups unchanged. Read FINDINGS, DESIGN, SELECTION, FREEZE, SUMMARY, AUDIT_REPORT, CHECKPOINT. Actual original JFactor_exp6.js and indexed whole-calendar adapter unchanged; no UI/native-view integration or GPU performance claim.

Native: unlock non-coordinated competitor choices while preserving coordinated incoming-key identities; eliminate ONLY byte-identical full placement scenarios within a microbatch, retaining first origin and actual original Best on remaining scenarios. No score/feasibility computation in hash filter, no total pool ceiling, resident generation batch8. Dynamic cursor/RNG/incumbent snapshots resumable, revision fingerprint enforced. Completed original-engine selection parity and rollback checked. Search still greedy/incomplete/restricted; no unrestricted combinatorial superiority or infeasibility proof.

Timefold: real2.8.0 Community lazy coordinated choice/start/resource custom move, automatic undo via public MutableSolutionView; FULL_ASSERT and MoveTester. See TIMEFOLD_RESEARCH for official current guidance and Enterprise boundaries. Old DLA/RR retained. Six configs and nativev28/v29 fairly trained on prior observed inputs before new outcomes; ONE globally deployable profile selected by predeclared pairwise lex tournament. Cohort2% selection probability is not2%CPU. No paid Multistage API, no percase hindsight portfolio or universally-highest claim.

## Deadline API
```
const c=startPipeline(immutableModel,variant,totalMs,seed,nodeService,javaService);
// c.published.checkpoint: immediately available after independent neutral validation,
// exact objective recomputation and JSON snapshot encoding, BEFORE cutoff.
const reply=await c.publication; // independent reply/cutoff
const audit=await c.finished;   // later termination/recompute/IPC drain
// c.cancel() publishes cached incumbent and kills OWN services; recreate afterwards.
```
pipeline() convenience awaits cleanup and is NOT deadline reply API. Warm services ready outside each request, startup measured separately, NOT cold CLI speed claim. Full model JSON encoding, IPC/decode/modelbuild, live common construction, seed transfer, generation/solve, neutral validation/snapshot encoding inside one total budget. Same seed allowance min(800ms,.8*total) and reserve max(8ms,.04*N+5ms), same M3/one search thread/512MiB heaps/controller and sequential alternating order. Seed hashes recorded; late improvements/validation completions discarded. Actual API notification and cleanup overruns separately retained, no hard-real-time claim. RSS1Hz approximate service lifetime, no affinity/thermal guarantee. Inputs and exposed checkpoint are caller-read-only. No UI live edit integration.

## Reproduce (overwrites evidence; use a separate copy)
Existing Mac Node24.13/JVM22 and original JEditor vendor path; jars ../scheduler_v18/target/dependency/*. No remote/clone/publish performed. Package contains original engine provenance and frozen old modules; original version names retained intentionally.
```
javac -cp '../scheduler_v18/target/dependency/*' -d target/classes src/bench/*.java
java -Xmx512m -XX:ActiveProcessorCount=2 -cp 'target/classes:../scheduler_v18/target/dependency/*' bench.CohortMoveTests
node cohort-full-assert.mjs
node engine-tests.mjs && node parity-tests.mjs && node compact-tests.mjs
node anytime-tests.mjs && node twin-tests.mjs && node construction-tests.mjs
node index-parity-tests.mjs && node timefold-oracles.mjs && node repack-tests.mjs
node upstream-tests.mjs && node dedupe-freedom-tests.mjs
node deadline-tests.mjs && node boundary-entry-tests.mjs
node real-cancel-tests.mjs && node real-cancel-v28-tests.mjs && node real-cancel-v29-tests.mjs
# Training exact ORIGINAL seven observed datasets, before generating new holdouts:
cp training-comparison-data.json comparison-data.json
node --max-old-space-size=512 --v8-pool-size=1 strict-run.mjs train
node --max-old-space-size=512 --v8-pool-size=1 strict-run.mjs train-long
python3 select-config.py
# Actual delivered configuration/final data already frozen; replay without reselection:
cp final-comparison-data.json comparison-data.json
node --max-old-space-size=512 --v8-pool-size=1 bench-run.mjs heldout
node --max-old-space-size=512 --v8-pool-size=1 bench-run.mjs long
node postverify.mjs && python3 audit-report.py && python3 report-v29.py
```
Sequential only, never run CPU tests alongside measured solvers. Test-only move-test-data includes prior observed live constructor assignments to exercise large graph moves/undo; they are NEVER supplied as benchmark solver witnesses. Every measured arm constructs its seed LIVE. New heldout input previous appointments are explicit common user-intent data. Prior fixture names containing heldout/unseen are now observed/training, NOT fresh evidence.

Production subset: nonnegative int32 capacities and POSITIVE present int32 quantities (absencezero); Node/controller/JVM reject unsupported values. Canonicalzero availability contract unresolved; diagnostic scoreOnly/raw adapter primitives retain legacy behavior. No silent subset expansion. All source/evidence hashes, full streamed exact calls and all losses retained; historical ring256 curve is display only, full audit independent. See PRELIMINARY_TEST_FAILURES and TRAINING_ACCOUNTING_NOTE for setup/counter caveats.
