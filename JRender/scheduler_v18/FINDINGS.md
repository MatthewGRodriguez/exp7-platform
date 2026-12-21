# v18 checkpoint — Nov7 2026 02:05 CST

Real incumbent-preserving repair, resource-competition propagation/anchoring, short-duration construction, neighborhood improvement and admissible branch-and-bound implemented. Separate v18 candidate, original24 scripts/JGroup/core-wasm untouched. Accepted v13 NOT replaced.

1040 measured matched solves +48 discarded workload warmups on Apple M3/8GiB, Node24.13.0, actual Timefold2.8.0/JVM22.0.2. Six original fresh/replan profiles100/400/500/2000ms, two new heldout30/60-task profiles400ms,10seeds/group. Same objective/constraints,30000-node shipping cap both JS versions. Original LA and stronger joint-neighborhood entity Tabu both ran. Full raw outputs, build/solve/first-incumbent/overrun times, score recomputations and independent neutral validation retained.

Complete feasible outputs out of260 per variant: {"v17": 100, "v18": 260, "timefold-original-LA": 152, "timefold-tabu-joint": 160}.

|400ms scenario|v18 valid/10; median lex score|Timefold LA|Timefold stronger Tabu|
|---|---|---|---|
|Real13|10; [13,0,0,0]|10; same|10; same|
|24 fresh|10; [6,4,0,0]|0|0|
|48 fresh|10; [10,5,0,0]|0|0|
|24 replan|10; [9,4,15,17280]|8; [10,3,19,16560]|10; [11,4,13,6540]|
|48 replan|10; [10,5,32,44040]|10; [25,4,44,45630]|10; [23,6,17,17310]|
|Heldout30/60|10/10; [17,5,0,0]/[24,9,0,0]|0/0|0/0|

Real13 solver median1.04ms fresh/0.48ms replan and proves objective bound. Giving the SAME valid bound to actual stronger Timefold with matched workload warmup allows it to finish4.36ms/2.03ms, rather than misleadingly attributing its full400ms termination to language speed. Separate control, not substituted matrix.

## Not every category won
Across260 matched pairs, v18 vs original Timefold:173 quality/feasibility wins,80ties,7losses; vs stronger Timefold:178wins,80ties,2losses. All losses24-task replan, exact seeds/tuples in PAIRWISE.json. Against v17:180wins,80ties,0quality/feasibility losses. These are repeated dataset/budget/seed outputs, NOT independent scenarios or universal superiority. V17 first13-task incumbent0.24ms vs v18 0.67ms. On48-replan v18 moved32 vs v17 43 appointments, but lower-priority displacement44040 vs40140 is worse: correct lex tradeoff, not all-axis victory. Larger cases NOT optimal-proven;30000node cap often ends before2seconds. No exhaustive Timefold tuning study, controlled peak-memory or cold-start superiority claim.

Solver gains are NOT UI gains: exact embedded app CPU preview136.8ms, explicit52-operation apply363.9ms, changed-duration replan191.9ms. Original atlas/ranking/rebuild controller overhead remains. No GPU/browser pixel/interaction/performance verification.

## JFactor lead actually investigated, integration still partial
Authoritative JEditor JFactor_exp6.js matches embedded source after known inline header/whitespace. One actual original outer Best with32/128/256 offered leaves performs21/228/855 nested SimulatedBest and64/852/3320 objective calls. Largest semantic fixture22.67ms; simulation preserved live capacities and real commits conserved resources. Non-atomic branches drain several siblings; exclusivity not automatic. Ordinary Best does not automatically GPU/SIMD batch. This is semantic evidence, NOT calendar head-to-head.

**v18 scheduler calls0 JFactor Best.** It consumes original engine ranks, not a counterfeit port. Faithful whole-calendar mapping still needs explicit choice tokens, atomic transactional interval/resource Joy/Relation consumption, conditional identity prerequisites and exact global lex semantics. No CSP hidden in fake cost wrapper. Next stage should build/prove that actual blueprint, improve the retained24-replan losses, and profile/cache original app ranking/partial apply overhead. No need for a user design clarification.

## Tests and evidence
38 new conformance checks (9 tiny exhaustive-oracle families, immutable inputs, true resource competitor repair, hard pin/unaffected anchor, zero-budget incumbent retention, cancellation, cycle unknown). Exact payload:54planner/CRDT checks each default/allowed/missing-matchMedia;145experimental;147motion;76slab;14original native regressions; all7runs passed with all15tab preflight. Actual stronger Timefold FULL_ASSERT5tiny solves +5oracle score validations passed without corruption/mapping mismatch. All24preexisting embedded scripts byte-exact; v18 module matches benchmark-frozen source. Initial --eval/CommonJS and supplemental assertion syntax harness failures corrected only in harness; logs retained. A transient wrong-working-directory root ignore edit was immediately restored byte-exact; only scheduler_v18 is committed.

Remaining: faithful whole-calendar JFactor integration,7/2Timefold seed losses, app latency, broader resource-zero adapter normalization (not exercised; positive demands only), peak-memory/cold benchmarks, real GPU/browser QA. README.md gives exact desktop handoff. Old evidence/main untouched; no publish/push or new repo/remotes.
