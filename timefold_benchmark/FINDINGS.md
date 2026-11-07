# Actual Timefold benchmark — mixed result, not a general Exp7 win

Real Timefold Community2.8.0 JVM solver versus byte-frozen v17 scheduler, same Apple M3/8GiB. Java22.0.2/Node24.13.0,512MiB heap caps, single-threaded algorithms, sequential alternating trials. **560 measured runs,10 per group**, plus discarded warmups, independent oracles, score-contract tests and six fresh-process starts. No app/candidate changes or external calendar writes.

## Main findings
At the actual UI400ms budget/30,000-node cap, both solve the original13-task demo and its duration-change replan10/10, with the same objective `[13,0,0,0]`. Median solve400.4ms Exp7 vs401.6ms Timefold on the fresh demo; this is essentially equal at a fixed budget, not evidence one computes intrinsically faster.

| Scenario / budget | Exp7 valid complete | Timefold valid complete | Median feasible objective: Exp7 / Timefold |
|---|---:|---:|---|
| Real13,400ms |10/10|10/10|[13,0,0,0] / [13,0,0,0]|
| Real13 replan,400ms |10/10|10/10|[13,0,0,0] / [13,0,0,0]|
| Generated24 fresh,2000ms |0/10|0/10|none / none|
| Generated48 fresh,2000ms |10/10|0/10|[11,5,0,0] / none|
| Generated24 replan,400ms |0/10|9/10|none / [10,4,18,16230]|
| Generated48 replan,400ms |0/10|10/10|none / [26,6,32,35700]|
| Generated48 replan,2000ms |10/10|10/10|[10,5,43,40140] / [16,5,39,33930]|

At2000ms these rows apply to BOTH Exp7 shipping-node-cap and higher-node-cap matched-wall configuration. At400ms Exp7 uses shipping settings. Objective is lower lexicographically: ordinal rank regret, pref misses, changed old starts/choices, displacement minutes. These are model-defined tradeoffs, not summed JFactor contributions or proven large-instance optima. Rank-first can deliberately cause substantial calendar churn: the displayed tuples make that visible.

**Timefold is materially stronger on the400ms larger replans here; Exp7 finds better/feasible results on some2000ms cases. Neither solves the24-task fresh case within2s, despite an independently validated feasible witness. Current v17 is not generally “better than Timefold,” and neither baseline establishes production daily-planner readiness.** Both get identical previous slots and pins. Timefold initializes variables from those previous slots; v17 receives the same previous fields but searches anew and only prefers them locally. This is a real shipping-v17 repair limitation, not additional information given to Timefold.

## Runtime, startup, limits
- Larger replans400ms median/p95:24tasks Exp7400.3/400.5ms vs Timefold401.8/404.3ms;48tasks400.7/401.2 vs403.8/404.8ms. Feasibility differs as above; fast incomplete output is not a solution.
-48tasks fresh2000ms: Exp7 matched-wall2000.6/2000.9ms, Timefold2004.3/2007.1ms. Returned Timefold hard-negative assignments are counted invalid, not calendars; Exp7 missing tasks are UNKNOWN, not proven infeasible.
- Cold real13 process launch-through-exit median: Node499.9ms, JVM909.1ms (3 each, not a p95 claim). Cold model/factory build median0.1ms vs181.8ms; cold solve457.7ms vs536.8ms. Includes CLI startup/IO/shutdown; not browser boot or pure kernel speed. Node can stop at its node cap, Java generally spends the full budget. See raw cold samples and actual overruns.
- Empirical p95 uses nearest-rank across10samples, therefore sample maximum; no confidence bound. Raw model/build/solve/IPC/validation/heap samples and overruns preserved. No CPU affinity/exclusive laptop isolation, no equal total-RSS claim; same hardware and bounded runtime heaps, GC/JIT/background-core limitations documented.

## Validation and important Timefold-baseline caveat
872 main score/validator checks,30 adversarial score-contract checks. Primary tiny2–5-task oracle comparisons all matched. Separately, actual Timefold built-in exhaustive search with FULL_ASSERT matched the independent optimum on all5 tiny adversarial fixtures; it is correctness-only, NOT the timed competitor. The real timed competitor is idiomatic Constraint Streams + FIRST_FIT construction + LATE_ACCEPTANCE local search, with2 genuine option/start variables and incremental resource/dependency scoring.
The500ms heuristic missed the2-task joint-duration and conditional-gate adversarial optimum, although forced optimum scoring and official exhaustive search both verify the mapping. Diagnostic composite/start-swap/canonical-value attempts did not repair that pilot; all were reverted and original executable bytes verified. We did NOT present these misses as Timefold framework incorrectness, hide invalid scores, or select a winning tuned configuration. This is one specific baseline, not the strongest possible Timefold model/neighborhood; external review/tuning may materially change results. No universal superiority conclusion.

See RESULTS.md/full SUMMARY.json for every100/400/500/2000ms group; METHODOLOGY.md for exact constraints/configuration/fairness and reproduction. Source/datasets/raw outputs/runtime and dependency hashes are included. All results synthetic; renderer/UI/GPU were outside measured solver trials. Accepted v13 and all candidates remain unchanged.
