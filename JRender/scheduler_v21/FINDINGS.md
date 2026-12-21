# v21 findings — November7 2026, CST

## Decision: keep v20; v21 is experimental, not a replacement
The short-budget allocation hypothesis **failed**. Giving frozen v18 the whole100ms starves useful native refinement: v21 loses20/80 short-budget comparisons to v20 and wins only2. A100ms loss to v18 also remains. Do not promote this candidate. Original v18/v20 and accepted v13 remain unchanged.

There is a real narrower gain: native Best improves displacement in15rolling-family runs, but Timefold is substantially better on that family. Broader unseen testing disproves any across-the-board win claim.

## Exact matched evidence
**1,700 final-source measured outputs +120 discarded exact-workload warmups**, same AppleM3 8CPU/8GiB, Node24.13.0 / Java22.0.2,512MiB heap caps, sequential alternating order. Existing6main at100/400/500/2000ms10repeats; existing2heldouts at400ms10repeats;4new structural families atall4budgets5repeats. Source/data/generator frozen before outcomes, no subsequent tuning. Same hard constraints and lex `[rank regret,pref misses,moved count,displacement minutes]`; every output independently validated and objective/Timefold score cross-checked.

Counts below are feasibility-first, then unchanged lex quality, NOT timing wins:
| Opponent | v21 wins | ties | v21 losses | Feasible /340 |
|---|---:|---:|---:|---:|
| Frozen v18 |88|247|5|340|
| Frozen v20 |25|271|44|340|
| Actual Timefold2.8 LA |190|120|30|232|
| Actual Timefold2.8 jointTabu |189|120|31|238|

**v21 is340/340 feasible.** Not finding feasibility under budget is not proof the instance is infeasible. All individual losses, scores, timings and overruns remain in RESULTS.md, SUMMARY.json and raw JSON.

### Previously unseen families — all five methods80/80 feasible
Not trip reseeds:16-task cumulative parallel chains;12-task fragmented resource availability/deadlines;20-task conditional-key diamonds/AND merges;16-task pinned rolling replan/tied-rank preferences.
| Opponent | v21 wins | quality ties | v21 losses |
|---|---:|---:|---:|
|v18|20|60|0|
|v20|15|61|4|
|Timefold LA|14|40|26|
|Timefold jointTabu|10|40|30|

Timefold's new-family wins are genuine quality wins, not initialization/validator failures. JointTabu wins all20rolling comparisons and10parallel-family comparisons. On400ms rolling, median observed tuple is:
- v18/v20 `[0,3,13,780]`
- v21 `[0,3,13,480]` — genuine native displacement improvement, still limited
- Timefold jointTabu `[0,3,13,60]` — clearly better
On parallel2000ms, v21 often ties rank-regret8 but loses preference quality (pref misses11–12 versus lower Timefold values). No full-family optimality claim.

### Short budgets — not fixed
At100ms (80comparisons): versus v18 **2W/77T/1L**; versus v20 **2W/58T/20L**. Existing generated24 median quality regresses from v20 `[5,4,0,0]` to v21 `[6,4,0,0]`; generated24-replan from v20 `[9,4,12,13980]` to v21 `[12,4,12,13980]`. Full seed budget is therefore not the right practical policy, despite removing the explicit reserve. The remaining v18 loss is generated24-replan seed6: v21 rank-regret12 vs9. Timing/JIT variability also prevents identical full-budget seed outcomes being guaranteed.

## Actual native contribution and unchanged semantics
- Compact adapter is byte-exact v20; original JFactor engine SHA unchanged. No original algorithm/fake-polymorphism/rollback change; no CSP in scoring callback.
- New external proposal stage offers previous-intent, previous-time, preference/key and pair-start swaps; <=24%generation slice, remaining rank/key/retime heuristic preserved. It remains an explicitly restricted external pool, not unrestricted JFactor calendar search.
-340outputs:163invoke actual Best,177zeroBest;87strictly improve their own validated seed,253retain it. Improvements' first deciding component:72rank-regret,15displacement; **none preference or moved-count**. Preference mechanism passes native fixtures but timed preference-quality objective remains unfinished.
-163outerBest,9,112nested simulations,1,310,979action probes. Pool limit96; exact generation/seed/objective-prepass work remains separately disclosed. OneBest is not one evaluation or GPU acceleration.
- Real13 still explicitly uses frozen-v18 global-proof bypass, not a JFactor gain. At400ms medians v18/v20/v21=0.535/1.161/0.593ms; these tiny differences are not universal latency proof.

## Time and budget limits
Actual maximum overrun across measured runs: v18 +1.40ms; v20 +5.51ms; v21 +3.10ms; Timefold LA +32.35ms; jointTabu +16.14ms. All retained, not normalized away. Per-profile median/p95 solve, model build, RPC and recorded first-incumbent fields are in SUMMARY. Nearest-rank p95 is the maximum at10existing /5unseen samples. Seeds control Timefold RNG; deterministic Exp7 variants are repeated under wall cutoffs, not independently randomized algorithms. First-incumbent fields have differing publication provenance (README); cold startup and common postvalidation runtime were not remeasured. Reported heap snapshots are not peak RSS or proof of memory superiority.

## Correctness / app
57native/oracle,948old/new parity/state-projection,14broader/preference/swap/allocation-policy,37family-structure/micro-oracle,38frozen-v18 conformance checks pass. Actual Timefold FULL_ASSERT maps13oracle fixtures correctly. All7legacy suites pass (planner/CRDT55 each default/allowed/missing API; experimental145; motion147; slab76; original14), plus13exact-worker/native-UI checks. Actual preview→proposal Apply→constraint replan remains functional/read-only until Apply. CPU app probe:251ms preview,464ms Apply,312ms replan; single probes, not a controlled app performance comparison.

GPU pixels/browser contrast/IME unverified. Accepted main and prior candidates are not promoted/overwritten. No external calendar, message, source publication, unrelated JEditor/world/sync changes.

## Next research boundary
Keep practical v20. Treat these four families as observed research data from now on, not fresh holdouts. Future allocation needs bounded useful native time rather than full-seed starvation, and repair needs multi-step/global preference/displacement neighborhoods (single/pair reverts plateau at480 versus feasible60). Calibrate only on disclosed training data, then freeze genuinely new heldout families and rerun unchanged opponents. No claim of universal victory.
