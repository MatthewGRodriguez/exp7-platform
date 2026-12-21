# v23 actual findings

Original engine unchanged; adapter compiles only selected dependency-isolated constant-score task leaves. DESIGN.md states proof/boundaries. Dynamic generator proposes UNSCREENED moves; actual original Best/SimulatedBest chooses globally under native identity/interval-Joy transactions. Pool-restricted per batch, dynamically resumed with no total cap, NOT unrestricted/complete search.

Initial measured 120 runs; two seeds/cell, not crediblep95. Paired v23 comparisons: {"constructor": {"both-no-valid": 4, "tie": 12, "win": 8}, "v22": {"both-no-valid": 4, "tie": 12, "win": 7, "loss": 1}, "timefold-dla": {"both-no-valid": 4, "tie": 8, "win": 4, "loss": 8}, "timefold-joint-tabu": {"both-no-valid": 4, "tie": 8, "win": 8, "loss": 4}}

| family | budget ms | method | valid | objectives (seeds0/1) | median solve ms | median RPC ms | max overrun ms | native improvements | fully-completed gain lower bound |
|---|---:|---|---:|---|---:|---:|---:|---|---|
|heldout-tight-128|1000|constructor|0/2|[None, None]|1000.752|1001.583|1.43|[0, 0]|[0, 0]|
|heldout-tight-128|1000|v22|0/2|[None, None]|1001.332|1002.267|1.41|[0, 0]|[0, 0]|
|heldout-tight-128|1000|v23|0/2|[None, None]|1001.281|1002.05|1.36|[0, 0]|[0, 0]|
|heldout-tight-128|1000|timefold-dla|0/2|[None, None]|1002.283|1008.775|2.69|[0, 0]|[0, 0]|
|heldout-tight-128|1000|timefold-joint-tabu|0/2|[None, None]|1002.965|1009.046|3.90|[0, 0]|[0, 0]|
|heldout-branch-384|1000|v22|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|1005.23|1007.967|5.52|[0, 0]|[0, 0]|
|heldout-branch-384|1000|v23|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|1004.48|1007.607|5.41|[0, 0]|[0, 0]|
|heldout-branch-384|1000|timefold-dla|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|1010.489|1026.543|10.74|[0, 0]|[0, 0]|
|heldout-branch-384|1000|timefold-joint-tabu|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|1009.565|1024.508|9.88|[0, 0]|[0, 0]|
|heldout-branch-384|1000|constructor|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|8.586|10.715|0.00|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|v23|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|1007.93|1014.345|15.12|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|timefold-dla|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|1022.354|1054.338|22.73|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|timefold-joint-tabu|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|1023.78|1054.491|24.19|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|constructor|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|40.104|45.095|0.00|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|v22|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|1006.069|1011.032|6.59|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|timefold-dla|2/2|[[0, 10, 374, 222330], [0, 10, 374, 236880]]|1011.18|1034.3|11.36|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|timefold-joint-tabu|2/2|[[0, 229, 155, 45090], [0, 229, 155, 43380]]|1009.474|1029.718|9.56|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|constructor|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|7.426|9.613|0.00|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|v22|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|1002.272|1004.45|3.06|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|v23|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|1002.024|1004.241|2.57|[0, 0]|[0, 0]|
|new-duration-exchange-192|1000|timefold-joint-tabu|2/2|[[0, 0, 176, 381750], [0, 0, 176, 375780]]|1007.146|1024.214|7.95|[0, 0]|[0, 0]|
|new-duration-exchange-192|1000|constructor|2/2|[[0, 0, 185, 356580], [0, 0, 185, 356580]]|4.721|5.795|0.00|[0, 0]|[0, 0]|
|new-duration-exchange-192|1000|v22|2/2|[[0, 0, 185, 356580], [0, 0, 185, 356580]]|1003.926|1005.115|7.83|[0, 0]|[0, 0]|
|new-duration-exchange-192|1000|v23|2/2|[[0, 0, 185, 354120], [0, 0, 185, 354240]]|1001.73|1002.811|1.91|[43, 43]|[41, 41]|
|new-duration-exchange-192|1000|timefold-dla|2/2|[[0, 0, 180, 315240], [0, 0, 180, 314820]]|1017.21|1035.522|26.58|[0, 0]|[0, 0]|
|new-release-branches-240|1000|constructor|2/2|[[0, 0, 225, 251280], [0, 0, 225, 251280]]|4.462|5.762|0.00|[0, 0]|[0, 0]|
|new-release-branches-240|1000|v22|2/2|[[0, 0, 225, 251280], [0, 0, 225, 251280]]|1001.813|1003.041|2.40|[0, 0]|[0, 0]|
|new-release-branches-240|1000|v23|2/2|[[0, 0, 225, 251190], [0, 0, 225, 251070]]|1006.246|1012.316|10.92|[2, 3]|[1, 2]|
|new-release-branches-240|1000|timefold-dla|2/2|[[0, 0, 209, 326700], [0, 0, 210, 309870]]|1013.336|1068.589|16.13|[0, 0]|[0, 0]|
|new-release-branches-240|1000|timefold-joint-tabu|0/2|[None, None]|1009.14|1030.427|9.47|[0, 0]|[0, 0]|
|heldout-tight-128|5000|constructor|0/2|[None, None]|5001.383|5002.462|1.42|[0, 0]|[0, 0]|
|heldout-tight-128|5000|v22|0/2|[None, None]|5001.348|5003.349|1.37|[0, 0]|[0, 0]|
|heldout-tight-128|5000|v23|0/2|[None, None]|5000.938|5001.837|1.46|[0, 0]|[0, 0]|
|heldout-tight-128|5000|timefold-dla|0/2|[None, None]|5004.563|5020.703|5.28|[0, 0]|[0, 0]|
|heldout-tight-128|5000|timefold-joint-tabu|0/2|[None, None]|5003.191|5009.841|3.21|[0, 0]|[0, 0]|
|heldout-branch-384|5000|v22|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|5004.834|5010.078|5.45|[0, 0]|[0, 0]|
|heldout-branch-384|5000|v23|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|5004.683|5007.416|4.76|[0, 0]|[0, 0]|
|heldout-branch-384|5000|timefold-dla|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|5015.735|5038.304|22.14|[0, 0]|[0, 0]|
|heldout-branch-384|5000|timefold-joint-tabu|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|5010.776|5025.35|11.05|[0, 0]|[0, 0]|
|heldout-branch-384|5000|constructor|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|12.473|14.966|0.00|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|v23|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|5002.326|5010.199|2.43|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|timefold-dla|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|5034.862|5069.46|47.39|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|timefold-joint-tabu|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|5028.889|5077.558|33.23|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|constructor|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|87.172|99.446|0.00|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|v22|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|5008.237|5016.051|12.32|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|timefold-dla|2/2|[[0, 10, 374, 75840], [0, 10, 374, 75840]]|5020.447|5061.872|27.76|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|timefold-joint-tabu|2/2|[[0, 10, 374, 30810], [0, 10, 374, 29520]]|5010.843|5032.735|12.45|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|constructor|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|17.992|20.958|0.00|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|v22|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|5002.326|5005.308|2.96|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|v23|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|5006.059|5008.71|9.34|[0, 0]|[0, 0]|
|new-duration-exchange-192|5000|timefold-joint-tabu|2/2|[[0, 0, 176, 380280], [0, 0, 176, 372060]]|5013.977|5041.026|19.37|[0, 0]|[0, 0]|
|new-duration-exchange-192|5000|constructor|2/2|[[0, 0, 185, 356580], [0, 0, 185, 356580]]|9.764|12.063|0.00|[0, 0]|[0, 0]|
|new-duration-exchange-192|5000|v22|2/2|[[0, 0, 184, 356460], [0, 0, 185, 356580]]|5003.096|5004.869|4.06|[1, 0]|[0, 0]|
|new-duration-exchange-192|5000|v23|2/2|[[0, 0, 185, 345180], [0, 0, 183, 346020]]|5001.668|5004.577|1.72|[194, 184]|[185, 179]|
|new-duration-exchange-192|5000|timefold-dla|2/2|[[0, 0, 180, 290280], [0, 0, 180, 281790]]|5016.506|5047.27|18.10|[0, 0]|[0, 0]|
|new-release-branches-240|5000|constructor|2/2|[[0, 0, 225, 251280], [0, 0, 225, 251280]]|8.243|9.84|0.00|[0, 0]|[0, 0]|
|new-release-branches-240|5000|v22|2/2|[[0, 0, 225, 251280], [0, 0, 225, 251280]]|5001.775|5003.413|1.83|[0, 0]|[0, 0]|
|new-release-branches-240|5000|v23|2/2|[[0, 0, 225, 250530], [0, 0, 225, 250470]]|5001.842|5003.494|2.09|[10, 13]|[9, 11]|
|new-release-branches-240|5000|timefold-dla|2/2|[[0, 0, 207, 234480], [0, 0, 207, 223170]]|5018.653|5056.109|21.52|[0, 0]|[0, 0]|
|new-release-branches-240|5000|timefold-joint-tabu|0/2|[None, None]|5010.479|5038.869|11.30|[0, 0]|[0, 0]|

## Same-input1000task native compilation ablation
{"old": {"medianMs": 1314.045, "probes": 4534561}, "new": {"medianMs": 6.629, "probes": 100}}
Eight identical calendar candidates per mode, sixalternatingrepeats; medians exclude2warmups (4samples). Exact objective/tie/transaction parity. CPU whole adapter call, not GPU. Probe counts actual Validate calls, not estimated. General connected-task graphs retain original actions and need not see this speedup.

## Provenance/counter caveat
Native improvements are better valid incumbents found through original simulation, NOT external seed updates. `completedBestImprovements` prototype counter can include final budget-interrupted call; table uses max(0,count-1) per fresh run as conservative completed-originalBest lower bound. For four resumed segments use count-4. These runs do not cancel and all calls share segment deadline; only finalcall/segment can interrupt. Curve is last256events; cumulative first-feasible comes from ORIGINAL1s segment, not clipped last curve. Generation counts attempts/repeats/failed rebuilds; evaluatedScenarios counts repeated native feasible evaluations, not distinct coverage. resident8 does not mean only8task objects allocated.

##30s actual cumulative-resume comparisons
{"constructor": {"tie": 4, "win": 2}, "v22": {"tie": 4, "win": 2}, "timefold-dla": {"win": 2, "tie": 2, "loss": 2}}

| family | seed | method | valid | objective | solve ms | RPC ms | native gains | completed gain lower bound |
|---|---:|---|---|---|---:|---:|---:|---:|
|heldout-disruption-384|0|constructor|True|[0, 10, 374, 13260]|7.59|10.11|0|0|
|heldout-disruption-384|0|v22|True|[0, 10, 374, 13260]|30009.81|30025.03|0|0|
|heldout-disruption-384|0|v23|True|[0, 10, 374, 13260]|30010.94|30026.93|0|0|
|heldout-disruption-384|0|timefold-dla|True|[0, 10, 374, 29010]|30023.94|30074.45|0|0|
|heldout-capacity-1000|0|constructor|True|[0, 666, 0, 0]|58.43|67.18|0|0|
|heldout-capacity-1000|0|v22|True|[0, 666, 0, 0]|30026.79|30059.70|0|0|
|heldout-capacity-1000|0|v23|True|[0, 666, 0, 0]|30008.09|30041.83|0|0|
|heldout-capacity-1000|0|timefold-dla|True|[0, 666, 0, 0]|30053.40|30097.46|0|0|
|new-duration-exchange-192|0|constructor|True|[0, 0, 185, 356580]|13.73|16.09|0|0|
|new-duration-exchange-192|0|v22|True|[0, 0, 184, 356460]|30007.96|30015.52|1|0|
|new-duration-exchange-192|0|v23|True|[0, 0, 180, 304440]|30004.92|30014.27|904|867|
|new-duration-exchange-192|0|timefold-dla|True|[0, 0, 180, 288270]|30025.48|30083.02|0|0|
|heldout-disruption-384|1|timefold-dla|True|[0, 10, 374, 27510]|30014.68|30046.00|0|0|
|heldout-disruption-384|1|v23|True|[0, 10, 374, 13260]|30007.68|30023.12|0|0|
|heldout-disruption-384|1|v22|True|[0, 10, 374, 13260]|30008.48|30023.82|0|0|
|heldout-disruption-384|1|constructor|True|[0, 10, 374, 13260]|13.28|15.44|0|0|
|heldout-capacity-1000|1|timefold-dla|True|[0, 666, 0, 0]|30048.78|30091.52|0|0|
|heldout-capacity-1000|1|v23|True|[0, 666, 0, 0]|30008.99|30047.24|0|0|
|heldout-capacity-1000|1|v22|True|[0, 666, 0, 0]|30026.18|30063.17|0|0|
|heldout-capacity-1000|1|constructor|True|[0, 666, 0, 0]|63.94|69.10|0|0|
|new-duration-exchange-192|1|timefold-dla|True|[0, 0, 180, 279930]|30019.95|30058.61|0|0|
|new-duration-exchange-192|1|v23|True|[0, 0, 182, 305760]|30005.15|30015.42|883|855|
|new-duration-exchange-192|1|v22|True|[0, 0, 185, 356580]|30007.59|30014.37|0|0|
|new-duration-exchange-192|1|constructor|True|[0, 0, 185, 356580]|5.13|6.12|0|0|

Both Exp7 versions resume1+4+10+15seconds; prior work charged. Timefold runs continuous30s. Constructor may return early; it does not spend budget pretending to search. All actual overrun, curve and failure data retained. Approx1Hz RSS in longresults is process-wide across cases, not true percasepeak.

## Bottom line / all losses / continuation
- Meaningful native contribution now exists:8initialruns improve constructor,492actual native improving events, ALL492receipts present and explicitly UNSCREENED adjacent interval exchanges (no external reconstruction/constructor candidate gains). ZERO seedupdates. Conservative469fully-completed originalBest calls returned improved incumbents across those8runs. This proves actual native selection/evaluation contribution, not that original Best itself generates these new neighborhoods or searches the complete calendar space.
-120initialmeasurements,30discardedwarmups; v23/constructor/v22/DLA each20/24neutralvalid, jointTabu16/24. Tight128allmethods4unknown/no-valid outcomes each; jointTabu additionallyfailsnewrelease240fourtimes. No timeout called infeasible-proven. No score-mapping failures, crash or OOM observed. All counterexample/invalid/partial outputs retained raw.
- v23 vsv22initial7wins/12ties/1LOSS/4both-no-valid. vsDLA4wins/8ties/8LOSSES/4both-no-valid. vsjointTabu8wins/8ties/4LOSSES/4both-no-valid. DLA wins BOTH newfamilies, mostly by fewer moved appointments; lower displacement cannot overrule lex movedcount. v22beatsv23one5s192case [0,0,184,356460] vs[0,0,185,345180]. No objective change, skipped case or post-heldout tuning.
-30s6comparisons: v23 vsv22/constructor2wins4ties; vsDLA2wins2ties2LOSSES.192seed0 constructor[0,0,185,356580]→native[0,0,180,304440], seed1→[0,0,182,305760]. Native904/883improving callbacks, conservative867/855completed-call lower bounds. DLA[0,0,180,288270]/[0,0,180,279930] STILL wins. Long last256receipt ring limits complete provenance retention; cumulative counts true, last256andearliersegments available, not full unbounded audit.
-30s1000seed0: frozenv22 168attempts/21outerBest/295nested/89,428,177probes/94actualnativeobjectivecalls; v23 2,692attempts/368outer/5,880nested/230,618probes/1,301objectivecalls, residentmax8. Same feasible objective[0,666,0,0]. Throughput gain includes both cheaper compiled simulation AND changed proposal mix, not all attributed to representation. Same-input isolated microbenchmark independently separates compilation:4,534,561→100probes; finalwarm4samplemedian1314.045→6.629ms, initialindependentrun1280.785→6.567ms preserved. Not a universal198×JFactor/GPU claim. Connectedbranch384 retains most identityleaves and stays expensive.
- Report-only separable unary relaxations in RELAXATION_BOUNDS.json never enter solvers. Each task's lex-localminimum over its unary finite domain summed is an optimistic lex bound (translation-invariant additive order). Neutral-valid branch384[0,256,0,0] and1000[0,666,0,0] match these bounds: BOTH methods attain objectiveoptimum for these easier fixtures, so there is no quality headroom there. This does NOT prove calendar-space enumeration/completeness or difficult1000-task dominance. Disruptionbound[0,10,374,660] remains far below actual13260: room unresolved. No tight128 infeasibility proof.
- All24longfinaloutputs neutralvalid; actual cumulativev23solve30,004.9–30,010.9ms, v22~30,007.6–30,026.8ms, DLA~30,014.7–30,053.4ms. Build/RPC/score-rechecks raw, cold startup/common postvalidation separate. Constructorreturns~5–64ms onthese3cases, not artificialbudgetburn. Warmups9 at250ms. Two seeds only, no crediblep95.
- Approx1HzprocessRSS Node382,016KiB/JVM242,240KiB, shared across bothExp7modes/cases, NOT per-version/per-case truepeak or memorywin.512MiBheapcaps notRSSlimits. One search thread, sequential alternating, noOSaffinity/thermalguarantee.
- Finaltests:57actualnative/oracle +948resource/identityparity +13resume +268newbundle/explicitoldchoiceprojection/24adversarialcancel/largeprofile/tinyexactgain +56realTimefoldseven-profile scoremappings =1342checks pass. OriginalJFactorvendorSHA c65acb90525ad8f502d785d0dc3b90dc319be0d16dbbb56b194d9023e246b87a unchanged. Source/data/harness/freezes verified. No UI/GPU suite claim for this unintegrated research module.
- Next: higher-priority movedcount recovery via multi-step resource/choice augmenting neighborhoods, efficient connected-dependency simulation, exact per-call receipt counters and durablefullaudit; train BOTH against observednewfamilies then freeze NEWholdouts, diagnose tight128feasibility, integrateWorker/controller onlyafter soundness. EnterpriseTimefold, largerdiverse1000qualitytradeoffs, UIintegration andGPUremainuntested. No promotion or universalwin claim.
