# v26 checkpoint — real simulation speedup, failed joint-generator upgrade

## Decision
Do NOT promote v26 generator. Accepted v20 HTML and all previous versions remain unchanged. Useful result: frame-local readiness witness index speeds original native simulation with exact tested parity. Pairing it with frozen generation (cache-only) beats frozenv25 in6/20 matched cells, ties14, loses0. The new unscreened joint-move policy regresses: it suppresses broad reconstruction while cheaper alternatives remain available. More improvement events do NOT imply better final quality.

## What changed / ownership
Original JFactor_exp6.js SHA c65acb90525ad8f502d785d0dc3b90dc319be0d16dbbb56b194d9023e246b87a unchanged. Original Best/SimulatedBest and actual ready identities/Joy transactions/global lex remain in use. New adapter only indexes append-only simulated readiness membership and still calls original Validate for every probe, including ALL live resource checks. No resource feasibility/score caching or arbitrary-graph quotient change. DESIGN gives scoped proof and generic-custom-object boundary.

External generator adds unscreened alternative/start and optional descendant propagation proposals. Native original Best selects globally validated whole calendars from each8-resident batch. Dynamic resumable generation has no fixed lifetime candidate ceiling, but trajectory remains restricted/incomplete; no exhaustive/optimal/unrestricted-calendar or GPU claim. Constructor is frozenv25 for everyarm, explicitly external. Model/score callbacks contain no hidden search. Finite-pool ordinal encoding/global resource compiler unchanged fromv25.

## Pure native fixed-calendar profile (NOT search quality / whole app)
Five alternating measured off/on pairs, after two discarded pairs per128/384/1000 input. Same ONE live-constructor calendar, original native paths, independently valid results. All21paired calls match objective and outer/nested/probe counts (PROFILE_PARITY_CHECK.json).

|Tasks/family|Indexoff median|Indexon median|Action Validate calls each|Nested each|
|--|--:|--:|--:|--:|
|128tight|20.492ms|6.653ms|17,822|2|
|384branch|100.051ms|32.141ms|86,730|2|
|1000tight|6,885.025ms|322.018ms|1,047,552|2|

1000 case is21.38x lower CPU wall time for THIS one-calendar simulation, not21x fewer probes or a framework scheduling win. Readiness scanning cost falls; probe count unchanged and still quadratic-scale. This is NOT a general affected-resource incremental simulation cache.

## Actual matched final-source results
Frozen before new braided160 holdout outcomes; no runtime tuning afterwards. Five families: observedtight128, branch384, disruptedcross128, observedtight scaled1000; NEW braided160 conditional/prerequisite/maintenance/pin replan family. That fixture's explicit old rank2 schedule is previous-intent data given openly to ALL solvers, not a hidden witness. It is now observed, not future heldout.

Everyarm reruns frozenv25 constructor LIVE; valid-seed assignment equality asserted, constructor SOLVE cost deducted from nominal allowance. Actual real Timefold2.8 Community DLA (previous separate-training selection) and fixed rareRR/LA unchanged byte-for-byte, incremental scores independently recomputed. No hindsight winner/paid features. One search thread,512MiB heaps, M3 sequential rotating order,500ms discarded arm/case warmups.

|Stage|v26 vs frozenv25 W/T/L|vs DLA W/T/L|vs RR W/T/L|Final validity|
|--|--:|--:|--:|--:|
|5families,1/5s,2seeds (20cells)|1/11/8|2/6/12|2/6/12|120/120 across6arms|
|tight128+1000,continuous30s,2seeds (4cells)|0/0/4|0/0/4|0/0/4|16/16 across4arms|
|tight128,1s,10seeds (10cells)|2/0/8|0/0/10|0/0/10|50/50 across5arms|

Do not combine overlapping replication/cell counts as independent datasets. Constructor-only: v26 wins10/ties10 in main20;9wins/1tie in10seed replication. Main cache-only vsDLA5wins/7ties/8losses; vsRR6/6/8. All loss vectors and costs in SUMMARY.json, no cases discarded. All186 measured solver rows independently valid, no measured error/OOM/timeout. One of43 discarded warmups failed bootstrap: tight1000, nominalDLA arm, seed98,500ms; constructor consumed502.49ms, JVM NOT invoked. This is NOT a Timefold failure/infeasibility proof; preserved raw. Other42 warmups valid.

### Important concrete losses / native attribution
* tight1000: v26 ZERO native improvements at1/5/30s for bothseeds. At30s seed0 [474,658,0,0] vs frozenv25 [472,665,0,0], DLA [292,657,0,0], RR [386,653,0,0]. Seed1 v26 [476,663,0,0], v25 [476,662,0,0], DLA [288,635,0,0], RR [394,671,0,0]. Cache-only gets two actual native improvements across its5s1000 rows, but still far behindTimefold.
* tight12830s v26 [56,84,0,0] bothseeds; DLA [40,79,0,0]/[40,85,0,0].10seed1s v26 rank54–62 vs DLA40–42; RR48–52. No universal superiority.
* New braided1605s v26 rank280/287 versus v25/cache-only15 and DLA15. New generator replaces reconstruction modes0–6 whenever lower-rank/preferred alternatives exist; small local improvements starve broad reconstruction. This is a policy failure, not lack of native readiness speed.
* Two main wins vsDLA/RR are disruptionseed0 at1/5s: same rank/pref, moved122 vs123. These are native-selected retention improvements, not constructor wins. Most larger native event counts are small steps on otherwise much worse trajectories.

## Full native accounting (v26 measured rows, all3stages)
30,679 generated proposals (not distinct/complete domain coverage);33,445 offered batch members INCLUDING retained/duplicates;11,338 feasible objective evaluations.4,182adapter invocations:4,176outerBest entered,4,151completed,25interrupted inBest,6interrupted preBest.64,015nestedSimulatedBest and484,320,336ActionValidate probes; no marketing 'onecall' work claim.

257native-selected improvement events,146completed improvement calls and4interrupted improvement calls (onecall may yield multiple events). Deciding components:113rank,25preference,60changedAppointments,59displacement. Candidate origins:111jointchoice/start+40withpropagation;92retention eviction; remaining14exchange/placement/cohort moves. These are real native selections of EXTERNALLY GENERATED calendars, not proof native generated/ searched entire combinatorial space. AUDIT_REPORT independently reconstructs338request receipts, exact completed/interrupted/event counters and pervariant work from full fsynced streams, not ring256. No audit gaps.

## Correctness / scope / overhead limits
* 2,229checks pass: retained1,899 +330new indexed/off/debug parity checks across30chain/star/randommulti-parent/conditional/invalid-overlap cases, pins/ref/capacity invalidation/cancel/reentry. Tiny construction oracles36models incl8proveninfeasible;56actualTimefold score-oracle mappings. Original/custom dispatch, identity/resource/rollback and JSONresume suites retained. Successful native scratch commits are compared to ORIGINAL scratch, not wrongly assumed zero; initial new test's wrong zero-write assertion was corrected, no implementation change for it.
* Actual JVM boundary reproduces existing PRESENTzero-quantity availability disagreement: shippingv17 accepts while neutral+Timefold reject. Explicit common measured subset present quantities POSITIVE integers (absentzero), checked before runs; no matrixcase removed/constraints weakened. Generic module API remains permissive: do NOT claim full zero-field contract reconciliation. SUPPORTED_SUBSET/BOUNDARY_REPORT document boundary.
* Strict total-RPC deadline NOT enforced. Constructor SOLVE +generation/compilation/native audit or JVMsolve costs charged to same nominal1/5/30s; modelbuild/transport/neutral/JVMrecheck separate. Native measured solver overrun max12.50ms; DLA33.06ms; wholeRPC overrun max48.69ms native/95.69msDLA. Follow-up strict end-to-end harness needed before claiming equal TOTAL wall budgets or latency superiority. Common seed modelbuild/transport also outside allowance, explicit limitation, not hidden.
* Ten-seed tight1281s native solve p50/p95(nearest-rank)=1004.87/1006.39ms, DLA1002.82/1020.98ms; descriptive n10, no tail inference from2seed broad cells. Native common-seed certificate upperbound p50=10.69ms (actual comparable constructor delivery includes build/transport). Java firstFeasible is optimizer-local; raw curves require adding commonseed cost/alignment, not naked crossclock comparison. Raw curves preserved; no time-to-best superiority claim.
* Sampled1Hz peakRSS across phases: Node362,656KiB/JVM278,272KiB, not perarm true peaks or physical memory cap. Both runtimes initialized idle while alternate arm runs; no thermal/affinity or startup/browser claim.
* No HTML/Worker/native-view integration or fresh14view UI regression run in this module-only stage. Accepted v20 andv13backup byte-exact. GPU unverified. Source/engine/frozen baseline/opponent hashes verified; no original JEditor/world changes.

## Precise next work
Keep practical acceptedv20; cache-only is the promising ablation, NOT a promoted UI upgrade. Preserve cheap readiness projection, restore fair broad reconstruction opportunity instead of suppressing it, and design genuinely coupled multi-alternative/resource repacking proposals with native ownership still explicit. Freeze NEW holdouts before observing those changes; currentbraid nowtraining. Distinguish trajectory/quality improvements from event counts. General affected-resource cache remains unimplemented and needs arbitrary-graph transactional invalidation proof. First tighten harness to charge commonseed modelbuild/IPC plus solver build/neutral costs under a real end-to-end deadline. Rebenchmark unchangedDLA/RR with same live seeds, retain all failures, then UI only if integration is sound. No runtime/harness/opponent/validator/data changes after heldout freeze in thisstage; reporting/docs/profile-parity helpers were completed afterwards.
