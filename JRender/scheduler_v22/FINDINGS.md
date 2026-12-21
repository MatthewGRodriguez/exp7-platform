# v22 first-stage actual results

## Bottom line
The architecture now continues generating native whole-scenario microbatches and resumes beyond the former total pool ceiling. That is NOT a demonstrated native JFactor quality breakthrough: initial heldouts had ZERO native incumbent improvements; favorable objectives came from the explicit external constructor. Selected Timefold and v22 both failed the tight128 family at1s/5s. Both reached feasible1000-task wide-window schedules and equal objectives; v22 improved disruption displacement over frozenv20/Timefold in this limited corpus. No universal win/completeness/optimality claim and no UI candidate promotion.

Synthetic M3/512MiB, actual original native Best + real Timefold2.8 Community. Selected DLA was chosen on separate observed training, not heldout outcomes. No Enterprise/highest-possible-quality claim. 120 measured initial runs, 20 discarded warmups; 3seeds/cell, medians/ranges only, not crediblep95. Hard-invalid complete outputs and incomplete outputs are not feasible solutions. Both-no-valid is unranked, NOT a quality tie.

## Paired v22 result across24 initial case/budget/seeds
{"timefold-dla": {"both-no-valid": 6, "tie": 12, "win": 6}, "timefold-joint-la": {"both-no-valid": 6, "tie": 12, "win": 6}, "timefold-joint-tabu": {"both-no-valid": 6, "tie": 12, "win": 6}, "v20": {"both-no-valid": 6, "tie": 6, "win": 12}}

v22 feasible 18/24; native-certified 15/24; runs with actual native improvement 0/24. Score recomputation mismatches: 0.

| family | budget | method | feasible | valid objective vectors (seed0/1/2) | median solve ms | median RPC ms | max solve overrun ms |
|---|---:|---|---:|---|---:|---:|---:|
|heldout-tight-128|1000|v20|0/3|[None, None, None]|852.88|853.84|0.00|
|heldout-tight-128|1000|v22-selected|0/3|[None, None, None]|1001.23|1001.97|1.30|
|heldout-tight-128|1000|timefold-dla|0/3|[None, None, None]|1002.18|1008.15|2.45|
|heldout-tight-128|1000|timefold-joint-tabu|0/3|[None, None, None]|1002.16|1007.95|2.62|
|heldout-tight-128|1000|timefold-joint-la|0/3|[None, None, None]|1002.46|1008.31|2.69|
|heldout-branch-384|1000|v22-selected|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|1003.52|1006.02|4.50|
|heldout-branch-384|1000|timefold-dla|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|1009.52|1023.36|9.61|
|heldout-branch-384|1000|timefold-joint-tabu|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|1008.98|1022.08|9.36|
|heldout-branch-384|1000|timefold-joint-la|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|1009.33|1023.65|9.87|
|heldout-branch-384|1000|v20|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|990.25|992.37|0.00|
|heldout-capacity-1000|1000|timefold-dla|3/3|[[0, 666, 0, 0], [0, 666, 0, 0], [0, 666, 0, 0]]|1022.04|1052.53|23.04|
|heldout-capacity-1000|1000|timefold-joint-tabu|3/3|[[0, 666, 0, 0], [0, 666, 0, 0], [0, 666, 0, 0]]|1022.88|1053.09|42.59|
|heldout-capacity-1000|1000|timefold-joint-la|3/3|[[0, 666, 0, 0], [0, 666, 0, 0], [0, 666, 0, 0]]|1023.05|1052.51|24.68|
|heldout-capacity-1000|1000|v20|0/3|[None, None, None]|957.73|962.57|0.00|
|heldout-capacity-1000|1000|v22-selected|3/3|[[0, 666, 0, 0], [0, 666, 0, 0], [0, 666, 0, 0]]|1006.66|1011.54|7.06|
|heldout-disruption-384|1000|timefold-joint-tabu|3/3|[[0, 234, 150, 44370], [0, 228, 156, 43800], [0, 230, 154, 51000]]|1011.92|1031.64|13.27|
|heldout-disruption-384|1000|timefold-joint-la|3/3|[[0, 50, 371, 554010], [0, 55, 372, 564960], [0, 52, 373, 595230]]|1010.08|1030.58|10.88|
|heldout-disruption-384|1000|v20|3/3|[[0, 10, 374, 177540], [0, 10, 374, 177540], [0, 10, 374, 177540]]|990.2|992.75|0.00|
|heldout-disruption-384|1000|v22-selected|3/3|[[0, 10, 374, 13260], [0, 10, 374, 13260], [0, 10, 374, 13260]]|1003.16|1005.23|12.61|
|heldout-disruption-384|1000|timefold-dla|3/3|[[0, 10, 374, 221670], [0, 10, 374, 226680], [0, 10, 374, 223110]]|1010.94|1034.42|11.44|
|heldout-tight-128|5000|v20|0/3|[None, None, None]|868.27|869.21|0.00|
|heldout-tight-128|5000|v22-selected|0/3|[None, None, None]|5001.22|5002.02|1.35|
|heldout-tight-128|5000|timefold-dla|0/3|[None, None, None]|5002.5|5008.35|10.57|
|heldout-tight-128|5000|timefold-joint-tabu|0/3|[None, None, None]|5003.04|5009.42|3.22|
|heldout-tight-128|5000|timefold-joint-la|0/3|[None, None, None]|5001.98|5008.02|2.85|
|heldout-branch-384|5000|v22-selected|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|5004.52|5007.77|5.21|
|heldout-branch-384|5000|timefold-dla|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|5014.32|5033.87|19.77|
|heldout-branch-384|5000|timefold-joint-tabu|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|5011.41|5027.85|12.41|
|heldout-branch-384|5000|timefold-joint-la|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|5009.83|5022.52|11.06|
|heldout-branch-384|5000|v20|3/3|[[0, 256, 0, 0], [0, 256, 0, 0], [0, 256, 0, 0]]|4990.2|4993.19|0.00|
|heldout-capacity-1000|5000|timefold-dla|3/3|[[0, 666, 0, 0], [0, 666, 0, 0], [0, 666, 0, 0]]|5023.8|5057.13|52.72|
|heldout-capacity-1000|5000|timefold-joint-tabu|3/3|[[0, 666, 0, 0], [0, 666, 0, 0], [0, 666, 0, 0]]|5022.95|5051.73|24.73|
|heldout-capacity-1000|5000|timefold-joint-la|3/3|[[0, 666, 0, 0], [0, 666, 0, 0], [0, 666, 0, 0]]|5022.99|5051.09|23.86|
|heldout-capacity-1000|5000|v20|0/3|[None, None, None]|4960.4|4967.94|0.00|
|heldout-capacity-1000|5000|v22-selected|3/3|[[0, 666, 0, 0], [0, 666, 0, 0], [0, 666, 0, 0]]|5004.24|5009.68|5.04|
|heldout-disruption-384|5000|timefold-joint-tabu|3/3|[[0, 10, 374, 30810], [0, 10, 374, 29520], [0, 10, 374, 28830]]|5018.52|5053.85|19.96|
|heldout-disruption-384|5000|timefold-joint-la|3/3|[[0, 10, 374, 278790], [0, 10, 374, 259890], [0, 10, 374, 250920]]|5010.4|5035.38|25.16|
|heldout-disruption-384|5000|v20|3/3|[[0, 10, 374, 177540], [0, 10, 374, 177540], [0, 10, 374, 177540]]|4990.24|4995.66|0.00|
|heldout-disruption-384|5000|v22-selected|3/3|[[0, 10, 374, 13260], [0, 10, 374, 13260], [0, 10, 374, 13260]]|5002.78|5005.0|3.90|
|heldout-disruption-384|5000|timefold-dla|3/3|[[0, 10, 374, 75840], [0, 10, 374, 74250], [0, 10, 374, 76530]]|5016.41|5046.26|21.09|

## Native work (24 initial v22 runs)
{
  "generated": {
    "min": 0,
    "median": 27.5,
    "max": 224,
    "sum": 1115
  },
  "constructionAttempts": {
    "min": 6,
    "median": 27.5,
    "max": 1375,
    "sum": 5504
  },
  "outerBestCalls": {
    "min": 0,
    "median": 3.0,
    "max": 28,
    "sum": 131
  },
  "nestedSimulatedBestCalls": {
    "min": 0,
    "median": 36.0,
    "max": 441,
    "sum": 1914
  },
  "actionValidateCalls": {
    "min": 0,
    "median": 2556389.5,
    "max": 15339457,
    "sum": 112975907
  },
  "globalObjectiveCalls": {
    "min": 0,
    "median": 8.0,
    "max": 137,
    "sum": 571
  },
  "nativeImprovements": {
    "min": 0,
    "median": 0.0,
    "max": 0,
    "sum": 0
  },
  "seedImprovements": {
    "min": 0,
    "median": 0.0,
    "max": 0,
    "sum": 0
  }
}

Stats are cumulative actual native work, not one-call marketing; generator checks/objective ordinal prepasses are separate and not included in native probe counters. Native certification can merely certify/retain an external constructive incumbent, not improve it. Finite domain, bounded resident batch8, no total candidate ceiling; trajectory is still heuristic, not complete.

## Supplemental continuous30s vs resumed1+4+10+15s (2seeds)
| family | seed | method | valid | objective | total solve ms | total RPC ms | first feasible ms |
|---|---:|---|---|---|---:|---:|---:|
|heldout-disruption-384|0|v22-resumed|True|[0, 10, 374, 13260]|30019.87|30036.86|9.671125000000302|
|heldout-disruption-384|0|timefold-dla|True|[0, 10, 374, 28890]|30022.80|30070.71|64.476333|
|heldout-capacity-1000|0|v22-resumed|True|[0, 666, 0, 0]|30027.81|30064.65|34.74725000000035|
|heldout-capacity-1000|0|timefold-dla|True|[0, 666, 0, 0]|30043.81|30084.80|606.603458|
|heldout-disruption-384|1|timefold-dla|True|[0, 10, 374, 27660]|30016.08|30055.14|34.694959|
|heldout-disruption-384|1|v22-resumed|True|[0, 10, 374, 13260]|30012.49|30042.73|32.15587499999674|
|heldout-capacity-1000|1|timefold-dla|True|[0, 666, 0, 0]|30049.94|30088.85|622.961833|
|heldout-capacity-1000|1|v22-resumed|True|[0, 666, 0, 0]|30020.92|30058.63|34.463458000012906|

Long raw snapshots/curves are actual improvement events, not interpolations. Prior segments charged cumulatively; approximate1Hz process RSS in long-results is NOT per-case true peak. Training/preliminary developmental failures retained; no heldout tuning.

## Interpretation / failures / precise next checkpoint
- Initial v22 vsselectedDLA:6wins,12validqualityties,6both-no-valid (NOT ties). vsfrozenv20:12wins,6validties,6both-no-valid. DLA/jointLA/jointTabu each18/24valid; v20is12/24. All128tight outcomes unknown/no valid plan, NOT proven infeasible. All real score recomputations match.
- At30s cumulative:384disruption v22 [0,10,374,13260] bothseeds vsDLA [0,10,374,28890]/[0,10,374,27660].1000fresh bothmethods [0,666,0,0] bothseeds. All8finaloutputs independently valid. Exp7 actually30,012–30,028ms solve, Timefold30,016–30,050ms. RPC/model-build/score-recheck costs remain raw, not normalized away.
- ZERO native incumbent improvements in all four30s sessions too. Constructor provides incumbent quality; original Best certifies/explores without improving it. Disruption1,352/1,320generated (167/165outerBest),1000sessions176/180(22outerBest each),84–95million action probes/session. Architecture milestone, NOT evidence JFactor out-searches Timefold. Generator coverage/native simulation hot paths remain principal work.
- Supplemental first-feasible: v22disruption9.7/32.2ms,1000fresh34.7/34.5ms (constructor-derived); DLA64.5/34.7ms and606.6/623.0ms. No tail-statistical claim from two seeds.
-1Hz sampled process RSS: Node354,336KiB, JVM305,968KiB, shared processes across cases, not per-case true peak or memory-superiority claim.512MiBheapcap is not RSS cap. No crash/OOM observed.
- Correctness:57native,948representationparity,12anytime/resume/adversarial checks pass.56actualTimefold seven-profile oracle score mappings pass. Additional actual tiny-search diagnostics22/24reach neutral oracle optimum at200ms;2produce no valid plan (DLA/jointLA calendar-oracle-0), all24score recomputations match. FULL_ASSERT cold/short diagnostics are not controlled performance comparisons; failures retained in timefold-search-oracle-report.json; wrapperexit1 is unmet search goal, NOT score-mapping assertion failure. One infeasible exhaustive fixture excluded from feasible-search success.
- Only fournewfamilies,3repeats1s/5s,2at30s;1000wide-window case choices all favorrank0. NOT evidence difficult1000-task combinatorial superiority or real-user workload representativeness. Ranks declared synthetic ordinals, not falsely live-atlas derived.
- No newHTML candidate: resumableWorker/controller preview/apply/cancel/staleUI integration, fulllegacyUI/CPU suites and GPUreview pending. Acceptedv20main/v13backup remain exact. Delivered CLI/module is research artifact, not promoted daily planner.
- Next bounded stage: diagnose tight128 feasibility independently (timeout not proof); improve conditional/pref/displacement reconstruction on observed training; profile native transaction/action simulation for parity-safe reuse; strengthen Timefold custommoves/unarydomainfiltering and train both on larger diverse corpus; freeze NEWheldouts. No heldout retuning here.
