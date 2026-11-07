# v32: native fixed-root supports, fair eligibility and auditable matched budgets

GOAL NOT MET. This opt-in native mechanism is not unrestricted original-JFactor superiority, and no promotion. Read CONTRACT.md for explicit semantic/counter/budget limits.

Final exact-source: 64 measured cells +52 warmups;9OBSERVED families1sseed0;128/1000/connected1605sseed0;tight1000 FOUR30s seeds0..3. Prototype pre-audit-fix 116measured cells includes two-seed ablation and FOUR30s seeds with strong RR; NOT merged with final-source numbers. All configs frozen, no new unseen holdout claim, all failures/losses kept.

## Final valid identical-live-seed W/T/L
- v31: {'W': 9, 'T': 3, 'L': 4}; excluded common feasibility failures 0; per-family breakdown in SUMMARY.
- v32-coverage: {'L': 4, 'T': 3, 'W': 2}; excluded common feasibility failures 0; per-family breakdown in SUMMARY.
- timefold-cohort-dla-2: {'L': 7, 'T': 1, 'W': 8}; excluded common feasibility failures 0; per-family breakdown in SUMMARY.
- timefold-dla: {'L': 6, 'W': 1}; excluded common feasibility failures 0; per-family breakdown in SUMMARY.
- timefold-ruin-la: {}; excluded common feasibility failures 0; per-family breakdown in SUMMARY.

Public native improvements beyond common constructor: 13/16 cells, deciding components {'rank': 12, 'changedAppointments': 1}. Actual native work `{'workspaceBestStarted': 66755, 'workspaceBestCompleted': 66755, 'workspaceBestInterrupted': 0, 'workspaceProbes': 1558031, 'generatedWorkspaceFactors': 1100305, 'selectedWorkspaceFactors': 66755, 'rootSeeds': 17185, 'rootTasksVisited': 18470, 'calendarAttempts': 5574, 'outerStarted': 5574, 'outerCompleted': 5574, 'outerInterrupted': 0, 'nativeImprovedGoals': 683, 'fixedRootCandidatesPruned': 9971, 'provenUnsupportedRoots': 3038, 'truncatedTaskChoices': 86}`; full/support domain work `{'assessments': 1340472, 'assessedValid': 19686, 'assessedInvalid': 1320786, 'assessmentsInterrupted': 0, 'binarySupportChecks': 10191787, 'supportBuildStarted': 207275, 'supportBuildCompleted': 207275, 'supportBuildInterrupted': 0, 'supportCacheHits': 93126, 'supportCandidatesPruned': 3400015}`. Do not count a filtered root-support check as free or call final-valid-only results a legal-proposal breakthrough. All wall/encoding/build/validation costs charged.

## FOUR final30s tight1000 repeats (full vectors in ALL_COMPARISONS)
- seed0 v31: [388, 649, 0, 0], live [474, 658, 0, 0], first native gain 7012.8137910000005ms.
- seed0 v32: [383, 638, 0, 0], live [474, 658, 0, 0], first native gain 5649.359666ms.
- seed0 timefold-cohort-dla-2: [385, 655, 0, 0], live [474, 658, 0, 0], first native gain Nonems.
- seed0 timefold-dla: [298, 658, 0, 0], live [474, 658, 0, 0], first native gain Nonems.
- seed1 v32: [387, 652, 0, 0], live [476, 663, 0, 0], first native gain 6296.348666999998ms.
- seed1 timefold-cohort-dla-2: [388, 651, 0, 0], live [476, 663, 0, 0], first native gain Nonems.
- seed1 timefold-dla: [296, 649, 0, 0], live [476, 663, 0, 0], first native gain Nonems.
- seed1 v31: [394, 658, 0, 0], live [476, 663, 0, 0], first native gain 7463.470000000001ms.
- seed2 timefold-cohort-dla-2: [395, 665, 0, 0], live [476, 663, 0, 0], first native gain Nonems.
- seed2 timefold-dla: [298, 657, 0, 0], live [476, 663, 0, 0], first native gain Nonems.
- seed2 v31: [388, 670, 0, 0], live [476, 663, 0, 0], first native gain 7343.101791999943ms.
- seed2 v32: [396, 668, 0, 0], live [476, 663, 0, 0], first native gain 6975.390374999959ms.
- seed3 timefold-dla: [303, 649, 0, 0], live [480, 669, 0, 0], first native gain Nonems.
- seed3 v31: [396, 659, 0, 0], live [480, 669, 0, 0], first native gain 7012.646750000073ms.
- seed3 v32: [386, 662, 0, 0], live [480, 669, 0, 0], first native gain 7966.963959000073ms.
- seed3 timefold-cohort-dla-2: [389, 670, 0, 0], live [480, 669, 0, 0], first native gain Nonems.

Native hypothesis ablation: final full versus coverage-only {'validSameSeedWLT': {'L': 4, 'T': 3, 'W': 2}, 'commonFeasibilityFailuresExcluded': 0, 'perFamily': {'heldout-tight-128': {'L': 1}, 'heldout-branch-384': {'T': 1}, 'v25-unseen-disrupted-cross-128': {'L': 1}, 'v25-observed-tight-family-scaled-1000': {'T': 1}, 'v26-unseen-braided-160': {'L': 1}, 'v27-maintenance-forkjoin-160': {'T': 1}, 'v28-dualgate-cohort-chain96': {'W': 1}, 'v29-holdout-exclusive-return144': {'W': 1}, 'v29-holdout-compensating-transfer120': {'L': 1}}}; prototype {'validSameSeedWLT': {'L': 6, 'T': 6, 'W': 6}, 'commonFeasibilityFailuresExcluded': 0, 'perFamily': {'heldout-tight-128': {'L': 2}, 'heldout-branch-384': {'T': 2}, 'v25-unseen-disrupted-cross-128': {'L': 2}, 'v25-observed-tight-family-scaled-1000': {'T': 2}, 'v26-unseen-braided-160': {'W': 2}, 'v27-maintenance-forkjoin-160': {'T': 2}, 'v28-dualgate-cohort-chain96': {'W': 2}, 'v29-holdout-exclusive-return144': {'W': 2}, 'v29-holdout-compensating-transfer120': {'L': 2}}}. Different revisions explicitly separated. Binary support is sound but quality effect is mixed; strong actual DLA is essential opponent, not just globally selected cohort-DLA2. Community accessible not proven highest globally; Enterprise untested.

Failures final 0, warmup 0; prototype failures separately retained. API notification overrun max 1.387ms, cleanup 4.930ms. Public-before-charged-cutoff only; no hard-real-time guarantee. Actual shared prefix generated once per case and cost reused/charged all arms, NOT physically rerun per arm or cold CLI speed claim. MATCHED_VERIFY checks constructor count, hashes and cost equality; POSTVERIFY checks independent full native transaction replay and receipts.

## Correctness / honest limitations
Retained6961native(3tiny infeasible),1349large/scalar,57original+57experimental legacy,45actualJVMscore parity;196+374+384domain/large/identity boundaries. New239independent binary-support/coverage/JSONbudget checks;21three-way/collective-resource/cancel/stale/nonempty-restart checks;14matched deadline/cancel boundary checks. Additional final eligibility/caller-budget, real-commit trace, post-commit cancellation audit, full replay and actual service cancellation reports retained.

Reproduced cancellation AFTER native commit but BEFORE post-commit reindex completed:1actual transaction/0streamed in prior pattern. Fixed by discarding stale frontier and deferring reindex; final1actual/1streamed. Frozenv31 not changed. Later exploration eligibility deliberately corrected too, so do not call whole new algorithm trace-equivalent to prototype.

Cumulative resume includes native/domain counters and actual rebuild cost; caller overhead explicitly charged by direct API. Tiny/exhausted module budgets may incur administrative rebuild overrun but NO additional Best; see RESUME_COST. Transport/global multi-request deadline remains caller responsibility. Hard-killed in-flight counters unknowable beyond durable audit. Static model-sized memory plus bounded native agenda/cache; no total finite candidate cap. Unsupported zero quantities remain rejected/unresolved.

Original/reference/v30 core/exact lex engine byte-unchanged. Acceptedv20/backups unchanged. GPU unverified. No UI/promotion/publish/paid resources. Next hypotheses in ARCHITECTURE_NEXT.

## Critical measured falsification / scale gap
Binary support did NOT solve coupled search: 98.531% full private assessments invalid, plus10,191,787 separately charged binary support checks. Final support-versus-coverage-only2W3T4L, so retain eligibility/accounting/audit improvements separately; do NOT auto-enable support as unqualified upgrade. Final strongest DLA1W0T6L; four30s native ranks383/387/396/386 versus actual DLA298/296/298/303. Selected cohortDLA2 long ranks385/388/395/389: native3W0T1L but much weaker than DLA here. Aggregate selected8W1T7L is NOT goal achieved, not a broad replicated superiority claim.
Native first-gain ms final fourlong5649/6296/6975/7967 versusv317013/7463/7343/7013; mixed, fourth seed worse. All16final native cells include13beyond-bootstrap improvements (12rank,1changed appointments). See exact receipts, not inferred counts.
Constructor-only reference is the common live bootstrap objective, constructor limited min(5000ms,80%total), NOT a separately run full30s constructor ablation. All common seed costs charged. No native quality win from constructor failure; all final arms valid, no measured/warmup failure.
