# v22 stage1: resumable dynamic native-Best research, not a promoted planner

Accepted main is now v20 (`f26730740137cc020ff545f8401375bb7aa86a97f89f597ab0bb1fa081235014`). v13 backup and v18–v21/source/raw evidence are preserved. This stage adds only scheduler_v22 in the authoritative Mac repository. No new HTML/UI candidate is claimed: worker/controller/native-renderer integration is still pending; original accepted UI, geometry, motion and GPU alpha are untouched. GPU visuals remain unverified.

## What changed
`anytime.js` is a new explicit hybrid trajectory, NOT another initial96calendar pool:
- External greedy/randomized bootstrap uses actual duration/windows/pins/selected requirements/resource constraints. A failed construction attempt is UNKNOWN, not infeasible or termination; retries are resumable until wall/cancel.
- Dynamic joint-ref reconstruction, random time changes, prior-time projection and swaps generate fresh whole scenarios from a changing valid current state. Native Best selects among each resident microbatch. Worse-than-global-best valid current states are allowed so search can cross local barriers; a separately validated best incumbent is never discarded.
- `JGroup.Best`/`SimulatedBest`, atomic rollback, identity prerequisites and actual interval capacity-Joy circuits are ORIGINAL. `jfactor-calendar.js` is byte-exact acceptedv20. No CSP in score callbacks and no engine algorithm rewrite. External constructive seed can be returned before native certification and is explicitly labelled NOT JFactor. Counters distinguish native work/gains/certification.
- No production total candidate/iteration ceiling. Resident microbatch is bounded for memory; cursor is BigInt serialized string; model domain is still finite/discretized. This heuristic can repeat states and is NOT complete/unrestricted enumeration, nor an optimality proof. `maxBatchesForTest` is only a deterministic unit-test stop, not used in benchmarks.
- Snapshot stores SHA256 model/revision fingerprint, RNG/cursor, current/global-best, objective, counters, accumulated solve cost and last256improvement events. Resume validates score/constraints and rejects stale/tampered state. Cancellation preserves valid best and native rollback. It does not checkpoint inside constructor/SimulatedBest; interrupted candidate work is retried/replaced. Input must remain immutable during each call. No live atlas/history/replica writes.
- Quality callbacks/rings record actual improvements, not fresh-run interpolations. Constructor/generator/fingerprint/nativeBest/independent internal validation cost counts in Exp7 solve wall. Pure seed and pool ordinal prepasses are not falsely counted as native objective calls. Detailed placement-check counts aren't instrumented; native counts and wall work are reported.

## Stronger actual Timefold, not a marketing “highest”
See RESEARCH.md, official current Maven metadata2.8.0 and edition limits. New `bench.HighQuality` uses real2.8 JVM Solver, original idiomatic constraint streams/objective and actual joint moves. Seven configs: jointTabu, jointLA, saltedLA, strategicTabu, rare Ruin/Recreate, previewDLA, FirstFitDecreasing+LA. Seven Exp7 batch/reset configs trained at equal individual1s budgets on the SAME observed3cases×2seeds. Case-wise Borda feasibility/lex points select ONE global config per implementation before heldouts, tie-break errors/mean RPC/name. Not a per-case hindsight portfolio. Actual final training selected DLA and batch8/reset0. Training is small; best among these tested Community settings is not universally highest-quality Timefold. Enterprise nearby/multithreaded/partitioned/multistage/performance features were not available/tested; no license/signup/purchase.

Preliminary training failures (premature bootstrap termination, corrected before heldouts) and intermediate reruns are retained under preliminary-/bootstrap- prefixes. Final training has84measured+42discarded warmups. Heldouts were never used to retune. The source/config/data/generator freezes identify exact final versions.

## Scaling/measurement plan
Frozen heldouts:128tight chain/deadline,384conditional layered branching/AND,1000wide-window cumulative capacity,384disruption replan. Declared synthetic rank ordinals, same for all solvers, not claims to atlas-derived criteria. No hidden witnesses; previous slots are legitimate shared inputs only. Existing v21 cases are observed training, not fresh holdouts.

Initial matched heldouts:1s/5s,3repeats, v20 / selectedExp7 / selectedTimefold / jointTabu / jointLA. Actual 120measurements+20warmups. Same M3,512MiB heap caps, sequential alternating order; one search thread, JVMmoveThreadsNONE/ActiveProcessorCount2, NodeV8pool1. No OS CPU affinity or identical VM housekeeping-thread CPU guarantee. Input/model build, solver factory, warm RPC and score-recheck costs are separate; cold startup/common neutral postvalidation are not part of solve budgets and must not be claimed included.

Supplemental plan frozen before examining heldout quality:384replan and1000fresh,2seeds; Exp7 resumes1+4+10+15s against one continuous30s selected-Timefold run. Cumulative actual solve/RPC and prior seed costs retained; not four free fresh searches.1Hz sampled process RSS is approximate/lifetime-shared, not true per-case peak RSS. Only medians/ranges for3seeds (or raw2seed long runs), no crediblep95 claim. Every error, invalid/partial solution, budget overrun and loss must remain in raw evidence; timeout is not infeasibility proof.

## Reproduce on authorized Mac
```
javac -cp '../scheduler_v18/target/dependency/*' -d target/classes src/bench/HighQuality.java
node engine-tests.mjs
node parity-tests.mjs
node anytime-tests.mjs
node timefold-oracles.mjs
node timefold-search-oracles.mjs # 22/24 short-budget goals reached; preserved diagnostic failures
node experiment.mjs training
python3 select.py
python3 generate-scale.py
node experiment.mjs heldout
node long-run.mjs
python3 report.py
```
Training reruns need fresh output folders if preserving original evidence. Selected configs/data/source hashes already frozen; do not regenerate/overwrite them to tune heldout results. Original engine is loaded read-only from JEditor/vendor on this Mac. Only ordinary public Community jars from existing scoped v18 dependency installation are used. No new repositories/remotes, source publication, credentials, external messages, personal calendar writes, ports or browser automation.

## Deliberately unfinished
No UI/Worker integration candidate yet; full old UI suites weren't rerun because their payloads weren't edited. New source has native/transactional/resume/oracle tests, not GPU proof. Larger corpus, stronger Timefold modeling/scoring/custom-move profiling, Enterprise comparisons, more seeds/tail stats, construction partial-state resume and objective-aware incremental native representations remain research. No all-category/combinatorial superiority claim follows from this first stage.

## Delivery/provenance
`FINDINGS.md`/`SUMMARY.json` report the completed120initial measurements plus four30s head-to-head pairs. Source/data freeze verification is recorded. Provenance copies of original readonlyJFactor and frozenv20modules plus ordinary Mavenpom/dependencySHA lock are included for audit; benchmark scripts deliberately resolve the authoritative existing Mac repo paths. Archive is source/evidence, not a standalone dependency bundle; Maven jars remain in existingv18dependency installation. No binaries falsely claimed new original engines. REVISION.json identifies local-only sourcecommit and archive manifest.
