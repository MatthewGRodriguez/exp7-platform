# v25 findings — joint feasibility construction, not native superiority

Final source frozen before heldout runs; original JFactor algorithm and v24 adapter byte-exact. Actual M3/Node24.13.0/JVM22/Timefold2.8 Community,512MiB heaps, one search thread, sequential alternating runs. Accepted v20 unchanged; module-only, no UI/GPU claim.

## Main answer
The bootstrap bottleneck is fixed on observed tight128 and its1000task scale. This is an EXTERNAL general alternative/start constructor, not JFactor generating a solution. Original non-atomic Best subsequently selects genuinely better externally generated calendars on128tasks. At1000tasks, Best adds ZERO quality over construction in30s. Most importantly, giving Timefold the SAME live constructed seed reverses the tight128 comparison: DLA reaches valid rank40 versus native56. We are NOT better combinatorially than competent seeded Timefold yet.

## Method and fairness
Unchanged greedy/valid-previous warmstart is tried first. New parallel scheduling chooses ready task/option/start jointly with scarce-resource opportunity-cost guidance; work-cut allocation/latest-start fallback is retained. Guidance is not the lex score. All accepted scores use unchanged exact [rank,prefmiss,changed,displacement] contract. Seed sources and native selections are separately audited. No dataset-ID checks, hidden witness, optimizer in scoring callback or original algorithm change. Dynamic generation resumes beyond a fixed lifetime pool; only resident microbatches are bounded8. This is still restricted heuristic search, not complete/unrestricted calendar search.

Timefold DLA was selected on prior separate seven-profile training; fixed jointTabu and rare Ruin/Recreate arms are also actual JVM runs on ALL7cases. No hindsight per-case portfolio. Community is not universally highest quality; Enterprise untested. New3holdout generators/input hashes frozen before outcomes; only tiny training and observed tight128 used to develop constructor. Existing named heldout-* cases are observed. Additional1000case scales the observed tight family, not a new structural holdout. Ten-seed replication is observed replication, not newly unseen.

## All comparison counts
Feasibility first, then exact lex for valid outputs. Both-no-valid is NOT a tie or solver infeasibility proof.

| Batch | v25 against | Wins | Ties | Losses | Both no valid |
|---|---|---:|---:|---:|---:|
|bench|constructor|5|19|0|4|
|bench|timefold-dla|12|12|0|4|
|bench|v24|5|19|0|4|
|strong|timefold-joint-tabu|6|6|0|2|
|strong|timefold-ruin-la|5|6|1|2|
|replication|constructor|9|11|0|0|
|replication|timefold-dla|10|10|0|0|
|replication|v24|10|10|0|0|
|long|constructor|4|0|0|0|
|long|v24|3|0|1|0|
|long|timefold-dla|4|0|0|0|
|scale|constructor|0|2|0|0|
|scale|v24|2|0|0|0|
|scale|timefold-dla|2|0|0|0|
|shared|timefold-dla|1|1|2|0|
|shared|timefold-ruin-la|1|1|2|0|

Primary1/5s:112measured+28warmups; strong5s:42+21; replication1s:80+8. Long:16final outputs with1/5/15/30s native checkpoints,6warmups. Tight1000:8final outputs,3warmups. Shared seed:12measured+6warmups, each with separately rerun/charged live constructor. Resume checkpoints are not independent instances. No p95 inferred from two-seed cells.

Primary feasibility: v25/constructor24of28, v24 20of28, DLA16of28. Strong: v25 12of14, jointTabu8of14, RR9of14. No OOM/runtime errors occurred. All invalid/unscheduled outputs retained.

## Feasibility and genuine native contribution
Tight128 first valid:10/10 in replication; valid-run first-feasible p50=11.798ms, empirical nearest-rank p95=17.354ms (n10, descriptive only). Constructor-only p50=8.958ms/p95=18.667ms. V24 and cold DLA found0/10 valid on that same1s target. Native improves9of10 tight128 seeded outcomes; construction-only rank58–64 versus v25 rank56–61 (preference vectors also recorded). No claim of full lex optimum.

At30s tight128: constructor[64,83,0,0]→native[56,81,0,0] (seed0), constructor[62,86,0,0]→native[56,76,0,0] (seed1). Native added3/7 improvement events respectively. These are original Best selecting external reconstruction proposals, not its own construction algorithm.

Tight1000: feasible2of2, native first-feasible450.6/446.6ms; final[474,658,0,0] and[476,663,0,0]. Construction-only reaches IDENTICAL quality. Its standalone30s allocation spends longer in the initial greedy attempt, so first-feasible1324.5/1295.9ms; this latency difference is budget allocation, not a different solution. Frozen v24/cold DLA remain no-valid after30s (DLA invalid vectors[272,665,0,0]). Large optimality unknown.

Tight1000 native work:67generated proposal attempts (not necessarily distinct),8outer Best starts,2completed,6interrupted,2compiler exits beforeBest;52nested simulations;9,727,916validation probes;12feasible full-scenario evaluations including repeats;ZERO added quality. No broad connected speedup claim. Strict-twin adapter unchanged; these chains have no quotient gain.

## Strongest important control: SAME live seed
Frozen Timefold Plan prepopulates previous variables even if globally invalid; its CH then skips these assignments. That initialization can handicap disruption repair. Baseline remains untouched. Therefore a separate observed diagnostic reruns constructor LIVE before every solver row, verifies equal assignments across arms, charges construction against5s, and gives both algorithms the same feasible start. No precomputed witness; objective/constraints/moves unchanged.

| tight128 seed | initial | native v25 | DLA | rare RR |
|---|---|---|---|---|
|0|[64,83,0,0]|[56,82,0,0]|[40,79,0,0]|[46,84,0,0]|
|1|[62,86,0,0]|[56,86,0,0]|[40,85,0,0]|[46,82,0,0]|

All12shared results independently valid; seed assignments exactly equal. DLA40 attains the separately derived necessary primary-rank lower bound40; full lex optimum NOT established. This is clear Timefold superiority in quality after equal construction, not native superiority inferred from cold-bootstrap failures. On shared disrupted128, native wins one seed by retaining one additional appointment, ties the other; both Timefold arms tie the seed there.

## Every measured loss

- strong/timefold-ruin-la: v25-unseen-disrupted-cross-128 seed1 budget5000ms: v25[0, 86, 123, 24570] vs opponent[0, 86, 114, 24570].
- long/v24: v25-unseen-disrupted-cross-128 seed1 budget30000ms: v25[0, 86, 122, 24570] vs opponent[0, 86, 120, 24570].
- shared/timefold-dla: heldout-tight-128 seed0 budget5000ms: v25[56, 82, 0, 0] vs opponent[40, 79, 0, 0].
- shared/timefold-dla: heldout-tight-128 seed1 budget5000ms: v25[56, 86, 0, 0] vs opponent[40, 85, 0, 0].
- shared/timefold-ruin-la: heldout-tight-128 seed0 budget5000ms: v25[56, 82, 0, 0] vs opponent[46, 84, 0, 0].
- shared/timefold-ruin-la: heldout-tight-128 seed1 budget5000ms: v25[56, 86, 0, 0] vs opponent[46, 82, 0, 0].

## Exact audit and correctness
1,899checks pass:358new (36exhaustive models:28feasible/8infeasible;56valid constructor returns; pins/picks/identity/selected conditional-cycle branch; cancel/stale/JSONresume), plus1541retained native/oracle/resource/rollback/twin/real-Timefold score checks. Every benchmark output checked by separate neutral implementation; every Timefold score recomputed and mapped. Full stream, not ring256, independently reconciles exact completed/interrupted native calls.

- native-audit.jsonl: {'nativeEvents': 12, 'completedGains': 10, 'calls': 575, 'outer': 564, 'completed': 552, 'interrupted': 12, 'preBestInterrupted': 11}; deciding components {'rank': 10, 'changedAppointments': 1, 'preference': 1}.
- long-native-audit.jsonl: {'nativeEvents': 13, 'completedGains': 12, 'calls': 1907, 'outer': 1905, 'completed': 1892, 'interrupted': 13, 'preBestInterrupted': 2}; deciding components {'rank': 6, 'preference': 4, 'changedAppointments': 3}.
- strong-native-audit.jsonl: {'nativeEvents': 8, 'completedGains': 7, 'calls': 476, 'outer': 469, 'completed': 465, 'interrupted': 4, 'preBestInterrupted': 7}; deciding components {'rank': 6, 'changedAppointments': 1, 'preference': 1}.
- replication-native-audit.jsonl: {'nativeEvents': 19, 'completedGains': 17, 'calls': 293, 'outer': 290, 'completed': 273, 'interrupted': 17, 'preBestInterrupted': 3}; deciding components {'rank': 14, 'preference': 5}.
- scale-native-audit.jsonl: {'nativeEvents': 0, 'completedGains': 0, 'calls': 10, 'outer': 8, 'completed': 2, 'interrupted': 6, 'preBestInterrupted': 2}; deciding components {}.
- shared-native-audit.jsonl: {'nativeEvents': 8, 'completedGains': 7, 'calls': 299, 'outer': 299, 'completed': 295, 'interrupted': 4, 'preBestInterrupted': 0}; deciding components {'rank': 6, 'changedAppointments': 1, 'preference': 1}.

TOTAL measured audit: {'nativeEvents': 60, 'completedGains': 53, 'calls': 3560, 'outer': 3535, 'completed': 3479, 'interrupted': 56, 'preBestInterrupted': 25}.60native improvement events =54external joint-reconstruction selections +6unscreened interval exchanges;42rank,12preference,6appointment-count improvements.53completed improving outer calls are distinct from60event improvements. No displacement-only event claimed.

## Diagnostics and limits
New cross-window160 is independently PROVEN infeasible by aggregate minimum machine work9600resource-min >6900available before latest deadlines. It remains in every broad matrix. Solvers still return invalid/UNKNOWN, not proofs. Tight128 is now constructively feasible; rank40 necessary bound was never an infeasibility proof.

SUPPORTED_SUBSET.json verifies positive integer quantities in every measured input (absence meanszero). A source audit found pre-existing shippingv17 vs frozenneutral/Timefold disagreement on availability for PRESENT zero-quantity fields. Those are outside this measuredsubset; no cases removed. Canonical alignment is a future correctness task, not a scoring relaxation here.

Timing includes generation/construction/native simulation/audit writes; modelbuild, cold startup, RPC and independent post-validation remain separate. Actual overruns retained (30s native resumed sum is not normalized to30000ms).512MiB is heap limit, not RSS cap;1Hz RSS sampled across cases/processes, no per-arm memory superiority or thermal/affinity guarantee.

No Worker/UI integration, functional preview/apply/replan demo, newHTML, GPU proof or promotion. Original engine and strict-twin adapter remain byte-exact. All owned processes are terminated, ENVIRONMENT.json records PID checks.

## Next bottleneck
Native connected simulation repeats millions of checks for very few evaluated calendars at1000tasks. Need semantic-preserving incremental/affected-neighborhood simulation and more effective lower-rank option+start moves; current constructor diversity reaches feasible but poor rank. Avoid wasting reconstructions on already rank-minimal appointment repairs (one regression vs v24). Retest against SAME live-seed Timefold, not only cold initialization. Broader holds and source-contract zero-demand alignment remain.

Evidence: SUMMARY.json, AUDIT_REPORT.json, *_FREEZE.json, all *-raw.jsonl / *-results.json / actual JVM logs and source/scripts. REVISION.json and SOURCE_SHA256.json added after scoped local sourcecommit.
