# Scheduler v28 findings — 2026-11-07 (America/Chicago, CST)

Research module only; no promotion. Module SHA256 **45bc49aab455044bbb0a76ec7f01b96e38e1eb64448f9c20e1e118dfe93efc16**. Original JFactor engine, indexed adapter, and actual Timefold Java model/move/configuration/classes are byte-exact with v27 (TIMEFOLD_CONFIG_PARITY.json). New work is EXTERNAL upstream conditional/cohort choice and start/resource proposal generation, selected by ORIGINAL non-atomic Best. Not unrestricted native combinatorial superiority.

## Result
Useful conditional-coordination improvement, NOT a general Timefold win or regression-free successor.

|Final-source set|vs frozen v27 W/T/L|vs index-only W/T/L|vs tuned DLA W/T/L|vs strong RR W/T/L|
|---|---|---|---|---|
|7families,1/5s,seed0 (14cells)|7/7/0|6/5/3|3/3/8|5/3/6|
|3families,30s,2seeds (6cells)|4/1/1|6/0/0|0/0/6|1/0/5|
|tight128,1s,10seeds|6/1/3|10/0/0|0/0/10|4/0/6|

All150measured outputs valid and independently certified/encoded/published BEFORE pipeline cutoff; all30candidate/opponent live-seed hashes matched. Four500ms warmup bootstrap failures (v27+DLA tight1000 in main/long) remain UNKNOWN and are retained; 201/205 total warm+measured outputs valid. Zero hidden infeasibility claims, timeouts/OOM/errors in measured matrix. ALL_COMPARISONS.md and SUMMARY.json include EVERY loss/full objective vector. Aggregate counts (not independent population inference): v27 17W9T4L, index22W5T3L, DLA3W3T24L, RR10W3T17L. All configs frozen before new heldout outcomes, no hindsight per-case portfolio.

## New structural family and attribution
Dualgate/cohort-chain96: two potentially higher-cost selected prerequisite gates, five downstream beneficiaries, joins, four-block connected clusters, intermittent resource availability, pins, and explicit old appointments shared with ALL arms. Data/generator freeze cf5223d54acd0617bdff309a5197012dc540e1f9a9c3ab65f2a86d616dec7fb6 at11:37:56 CST before outcomes. Other six datasets are observed, despite historical filenames containing heldout/unseen. Source/generator/versions preserved, no post-outcome tuning.

New family at1s: seed/v27/index/DLA/RR [60,42,0,0] vs v28 [51,41,65,2490]. At5s v28 [51,41,64,2250], other arms still[60,42,0,0]. Rank priority correctly permits more changed appointments/displacement. This is a domain-informed external coordinated-proposal + real Best selection gain, NOT original-engine discovery of unrestricted scenarios. No30s/multiseed conclusion on this family. Timefold did NOT receive the new external cohort generator; its serious prior-trained DLA/rareRR moves/configs are unchanged, not a proof this is its best possible domain model or Community universally highest. Enterprise untested.

Across30v28cells: 26improve common constructor,4retain it. 473eligible real native-selected incumbent events, 136from the new external-upstream origin; deciding components {'rank': 233, 'preference': 10, 'displacement': 54, 'movements': 176}. Multiple incumbent events may occur within ONE original Best call. These are not473independent solved cases. Constructor quality ablation is explicit seedObjective (no optimization); full anytime curves/candidate provenance are in parent audit.events and native streams. New generation is greedy/incomplete, capped64rounds/affected tasks per proposal; dynamic total cursor is resumable with no fixed total candidate ceiling. Failed/cyclic/pinned/oscillating proposals return UNKNOWN, never model infeasible.

## Long results — limits remain large
Tight12830s seed0: seed[64,83,0,0], index[56,81,0,0], v27[46,84,0,0], v28[40,89,0,0], DLA[40,79,0,0], RR[42,86,0,0]. v28 reaches rank40 but LOSES to DLA on preference. Seed1 v28[42,84,0,0] vsDLA[40,85,0,0]/RR[40,80,0,0].

Tight100030s seed0: seed474/index467/v27453/v28453 vsDLA292/RR386 (rank). Seed1: seed476/index470/v27457/v28458 vsDLA288/RR394. Thus v28 also regresses against v27 by rank1 on this large case. Maintenance16030s: v28rank237/238 vs v27255/258 and index301/304, but DLA181/184 and RR180/180. NO large-scale combinatorial superiority claim.

Ten-seed tight1281s rank medians/ranges: {'cache-only': {'n': 10, 'median': 58.0, 'range': [56, 59]}, 'timefold-dla': {'n': 10, 'median': 40.0, 'range': [40, 42]}, 'timefold-ruin-la': {'n': 10, 'median': 48.5, 'range': [48, 52]}, 'v27': {'n': 10, 'median': 53.0, 'range': [48, 58]}, 'v28': {'n': 10, 'median': 50.5, 'range': [44, 56]}}. Native still loses ALL10 to DLA; v27 regressions at seeds1(rank56vs48),3(54vs50),7(53vs52). Two long seeds do not support p95/inference across large families. Targeted1s distributions only are ten-sample results; no across-scale universal tails.

## Simulation/work and resource costs
Full streamed audit is independently reconstructed and matches exact source counters: {'nativeEvents': 473, 'completedGains': 369, 'interruptedGains': 1, 'calls': 3907, 'outer': 3895, 'completed': 3879, 'interrupted': 16, 'preBestInterrupted': 12}. Offered scenarios 31201, completed feasible scenario evaluations 15564 (may include duplicate calendars), nested simulations 61831, probes 305382960, global objective calls 15564. Maximum resident microbatch8, no total pool ceiling, no distinct-space coverage/completeness estimate. Native select wall time sums 109.588s across232s of nominal candidate pipeline budgets; compilation/transaction work remains a major bottleneck. Broad reconstruction retains airtime (main1676,long5344,replication673 attempts); NOT starved. Original engine/source unchanged, no new simulation speedup claim. Aggregate readiness-counter NaN initialization fixed, previous full streamed audit already authoritative.

1Hz sampled peak RSS across phases: native345216KiB, JVM310912KiB, controller220496KiB (persistent-service lifetime samples, NOT precise perarm peak). Heaps512MiB, one search thread perengine, same M3, sequential alternating arms, no affinity/thermal guarantee. Exact snapshot/request sizes, server build/solve/heap and raw work retained. No GPU claim.

## Deadline fairness / overruns
Strict start BEFORE full model JSON encoding: common LIVE seed, model/IPC/build/snapshot, generation/solve, independent validation and encoded public checkpoint included; min800ms/80% common seed allowance and same task-scaled finish guard. Both full optimizer requests include full model. Eligible public snapshot must complete pre-cutoff; discarded late packets retained. Warm process startup separately recorded, NOT cold CLI/JVM speed claim. Public startPipeline().publication is independent of .finished cleanup; .published.checkpoint available immediately after certificate. Caller objects read-only. Manual cancellation kills OWN services; re-create them.

All30v28API notifications and cleanups finished before nominal cutoffs in this sample; NOT hard-real-time guarantee. Across other measured arms max notification overrun1.869ms, cleanup3.018ms; exact values/perarm/late packets in SUMMARY. Mock blocking-validator tests and actual pending-IPC cancels retained. Late child improvements receive NO quality credit. No workflow/UI overhead improvement claim.

## Correctness and preservation
2229retained original/adapter/identity/conditional/resource/largelex/rollback/reentry/resume/constructor/JVM-oracle checks;125repack;15deadline;3prior actualcancel;190new checks across6tiny exhaustive models (2proved infeasible),6actual JVM score-parity cases;140frozen-v27 default-repack parity checks;4actual-v28 cancellation scenarios including valid-incumbent retention and immediate largeIPC kill. All pass;2706counted checks plus quantity entrypoint boundary probes and205post-run validations. New tiny tests cover higher-cost parent+beneficiary trap, sibling conflicts, obsolete-key branch replacement, feasible unselected conditional cycle vs forced cycle, incompatible pinned parent. No original engine semantic changes. Quantity subset remains POSITIVE present int32/nonnegative int32capacity, absencezero; unsupported zero/fraction/overflow inputs rejected at production Node/controller/JVM; canonical zero-availability contract unresolved, diagnostic/raw primitives intentionally unchanged. Accepted v20/demo/v13backup hashes reverified unchanged, no GUI rerun/integration.

## Exact continuation / outstanding
1. Retain v28 as research only. Improve large native simulation/probe efficiency with semantic/rollback proof, not a score wrapper.
2. Investigate preserving unrestricted competitor-option freedom on unconditional tight cases; new locked coherent mode changes trajectory and can regress. Do NOT tune on the new heldout results; use separate training.
3. Fairly train comparable upstream/cohort domain moves for Timefold and native, freeze then test NEW structural holdouts; repeat30s conditional-family and additional1000seeds. Current DLA remains substantially stronger at scale.
4. Greedy coherence/64task limits/pinned-descendant conservatism can miss feasible/improving proposals. No large optimum or infeasibility proof. Zeroquantity canonical contract, cold-process matrix, native UI/worker integration and GPU verification unresolved.

All benchmark/test processes complete; PROCESS_STATE.json verifies owned service PIDs absent. Runtime/data/config FREEZE26files unchanged. REVISION.json/source manifest/source archive identify exact final source commit and artifact; no accepted-main promotion, remote/publish or unrelated CRDT work.

### Measured input scope
- heldout-tight-128: 128tasks; 0prior appointments, 0tasks with selected/permanent prerequisites.
- heldout-branch-384: 384tasks; 0prior appointments, 336tasks with selected/permanent prerequisites.
- v25-unseen-disrupted-cross-128: 128tasks; 128prior appointments, 0tasks with selected/permanent prerequisites.
- v25-observed-tight-family-scaled-1000: 1000tasks; 0prior appointments, 0tasks with selected/permanent prerequisites.
- v26-unseen-braided-160: 160tasks; 160prior appointments, 153tasks with selected/permanent prerequisites.
- v27-maintenance-forkjoin-160: 160tasks; 160prior appointments, 120tasks with selected/permanent prerequisites.
- v28-dualgate-cohort-chain96: 96tasks; 96prior appointments, 93tasks with selected/permanent prerequisites.
