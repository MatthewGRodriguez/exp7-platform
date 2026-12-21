# v24 actual findings

Original engine unchanged; adapter compiles strict selected-DAG structural twins with actual quotient native jreq/ready edges; no arbitrary graph collapse. DESIGN.md states proof/boundaries. Dynamic generator proposes UNSCREENED moves; actual original Best/SimulatedBest chooses globally under native identity/interval-Joy transactions. Pool-restricted per batch, dynamically resumed with no total cap, NOT unrestricted/complete search.

Initial measured 160 runs; two seeds/cell, not crediblep95. Paired v24 comparisons: {"constructor": {"both-no-valid": 4, "tie": 16, "win": 12}, "v23": {"both-no-valid": 4, "tie": 16, "win": 10, "loss": 2}, "timefold-dla": {"both-no-valid": 4, "tie": 12, "win": 7, "loss": 9}, "timefold-joint-tabu": {"both-no-valid": 4, "tie": 12, "win": 12, "loss": 4}}

| family | budget ms | method | valid | objectives (seeds0/1) | median solve ms | median RPC ms | max overrun ms | native improvements | fully-completed gain lower bound |
|---|---:|---|---:|---|---:|---:|---:|---|---|
|heldout-tight-128|1000|constructor|0/2|[None, None]|1004.383|1006.094|4.71|[0, 0]|[0, 0]|
|heldout-tight-128|1000|v23|0/2|[None, None]|1003.993|1005.007|5.48|[0, 0]|[0, 0]|
|heldout-tight-128|1000|v24|0/2|[None, None]|1005.212|1006.202|5.81|[0, 0]|[0, 0]|
|heldout-tight-128|1000|timefold-dla|0/2|[None, None]|1002.883|1012.433|2.93|[0, 0]|[0, 0]|
|heldout-tight-128|1000|timefold-joint-tabu|0/2|[None, None]|1002.384|1010.038|2.68|[0, 0]|[0, 0]|
|heldout-branch-384|1000|v23|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|1008.374|1011.774|8.48|[0, 0]|[0, 0]|
|heldout-branch-384|1000|v24|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|1008.253|1011.285|8.99|[0, 0]|[0, 0]|
|heldout-branch-384|1000|timefold-dla|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|1012.216|1028.972|14.57|[0, 0]|[0, 0]|
|heldout-branch-384|1000|timefold-joint-tabu|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|1009.039|1022.09|9.27|[0, 0]|[0, 0]|
|heldout-branch-384|1000|constructor|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|14.224|18.034|0.00|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|v24|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|1004.546|1012.275|5.78|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|timefold-dla|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|1023.27|1053.074|24.68|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|timefold-joint-tabu|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|1033.765|1063.531|44.35|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|constructor|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|39.309|45.749|0.00|[0, 0]|[0, 0]|
|heldout-capacity-1000|1000|v23|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|1004.2|1011.394|4.74|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|timefold-dla|2/2|[[0, 10, 374, 224010], [0, 10, 374, 389160]]|1013.103|1040.155|15.14|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|timefold-joint-tabu|2/2|[[0, 229, 155, 45090], [0, 239, 145, 41820]]|1015.025|1054.197|17.81|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|constructor|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|18.373|23.684|0.00|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|v23|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|1004.686|1007.927|5.15|[0, 0]|[0, 0]|
|heldout-disruption-384|1000|v24|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|1004.908|1007.607|5.01|[0, 0]|[0, 0]|
|new-duration-exchange-192|1000|timefold-joint-tabu|2/2|[[0, 0, 176, 381750], [0, 0, 176, 375900]]|1009.613|1033.893|11.03|[0, 0]|[0, 0]|
|new-duration-exchange-192|1000|constructor|2/2|[[0, 0, 185, 356580], [0, 0, 185, 356580]]|7.733|9.179|0.00|[0, 0]|[0, 0]|
|new-duration-exchange-192|1000|v23|2/2|[[0, 0, 185, 354000], [0, 0, 185, 354660]]|1003.97|1005.555|4.39|[44, 38]|[42, 36]|
|new-duration-exchange-192|1000|v24|2/2|[[0, 0, 184, 362280], [0, 0, 184, 362160]]|1006.288|1007.691|8.85|[38, 41]|[34, 39]|
|new-duration-exchange-192|1000|timefold-dla|2/2|[[0, 0, 180, 315240], [0, 0, 180, 312810]]|1009.938|1029.902|12.19|[0, 0]|[0, 0]|
|new-release-branches-240|1000|constructor|2/2|[[0, 0, 225, 251280], [0, 0, 225, 251280]]|8.081|9.746|0.00|[0, 0]|[0, 0]|
|new-release-branches-240|1000|v23|2/2|[[0, 0, 225, 251190], [0, 0, 225, 251070]]|1005.294|1006.75|5.30|[2, 3]|[1, 2]|
|new-release-branches-240|1000|v24|2/2|[[0, 0, 225, 251130], [0, 0, 225, 251190]]|1005.668|1007.16|6.20|[2, 2]|[2, 2]|
|new-release-branches-240|1000|timefold-dla|2/2|[[0, 0, 209, 300120], [0, 0, 210, 308040]]|1009.252|1027.54|9.89|[0, 0]|[0, 0]|
|new-release-branches-240|1000|timefold-joint-tabu|0/2|[None, None]|1008.821|1026.932|9.19|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|1000|v23|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|1007.984|1010.375|8.75|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|1000|v24|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|1007.135|1009.798|7.97|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|1000|timefold-dla|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|1009.904|1026.881|11.79|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|1000|timefold-joint-tabu|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|1008.404|1023.379|8.84|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|1000|constructor|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|15.42|19.363|0.00|[0, 0]|[0, 0]|
|new-maintenance-routing-256|1000|v24|2/2|[[0, 0, 240, 587580], [0, 0, 241, 584370]]|1004.576|1006.874|5.85|[20, 18]|[16, 17]|
|new-maintenance-routing-256|1000|timefold-dla|2/2|[[0, 0, 244, 511500], [0, 0, 245, 506820]]|1013.745|1042.662|18.66|[0, 0]|[0, 0]|
|new-maintenance-routing-256|1000|timefold-joint-tabu|0/2|[None, None]|1008.639|1028.113|9.05|[0, 0]|[0, 0]|
|new-maintenance-routing-256|1000|constructor|2/2|[[0, 0, 246, 538890], [0, 0, 246, 538890]]|14.534|16.531|0.00|[0, 0]|[0, 0]|
|new-maintenance-routing-256|1000|v23|2/2|[[0, 0, 246, 538080], [0, 0, 246, 538110]]|1004.878|1006.9|5.01|[17, 13]|[14, 12]|
|heldout-tight-128|5000|constructor|0/2|[None, None]|5003.736|5004.78|4.34|[0, 0]|[0, 0]|
|heldout-tight-128|5000|v23|0/2|[None, None]|5003.829|5004.768|3.87|[0, 0]|[0, 0]|
|heldout-tight-128|5000|v24|0/2|[None, None]|5004.607|5005.951|4.63|[0, 0]|[0, 0]|
|heldout-tight-128|5000|timefold-dla|0/2|[None, None]|5002.897|5012.373|3.82|[0, 0]|[0, 0]|
|heldout-tight-128|5000|timefold-joint-tabu|0/2|[None, None]|5002.021|5007.22|2.05|[0, 0]|[0, 0]|
|heldout-branch-384|5000|v23|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|5009.987|5013.377|12.44|[0, 0]|[0, 0]|
|heldout-branch-384|5000|v24|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|5008.472|5011.294|9.34|[0, 0]|[0, 0]|
|heldout-branch-384|5000|timefold-dla|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|5010.901|5024.941|10.97|[0, 0]|[0, 0]|
|heldout-branch-384|5000|timefold-joint-tabu|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|5009.198|5022.459|9.94|[0, 0]|[0, 0]|
|heldout-branch-384|5000|constructor|2/2|[[0, 256, 0, 0], [0, 256, 0, 0]]|11.379|14.317|0.00|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|v24|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|5005.621|5013.589|6.18|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|timefold-dla|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|5030.791|5060.297|34.91|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|timefold-joint-tabu|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|5023.845|5052.005|25.29|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|constructor|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|54.707|62.15|0.00|[0, 0]|[0, 0]|
|heldout-capacity-1000|5000|v23|2/2|[[0, 666, 0, 0], [0, 666, 0, 0]]|5004.854|5011.876|5.46|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|timefold-dla|2/2|[[0, 10, 374, 74040], [0, 10, 374, 73470]]|5010.196|5031.968|11.37|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|timefold-joint-tabu|2/2|[[0, 10, 374, 30810], [0, 10, 374, 29520]]|5009.712|5028.755|10.19|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|constructor|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|13.507|16.724|0.00|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|v23|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|5008.489|5012.317|12.09|[0, 0]|[0, 0]|
|heldout-disruption-384|5000|v24|2/2|[[0, 10, 374, 13260], [0, 10, 374, 13260]]|5004.212|5006.889|4.54|[0, 0]|[0, 0]|
|new-duration-exchange-192|5000|timefold-joint-tabu|2/2|[[0, 0, 176, 380280], [0, 0, 176, 371100]]|5010.974|5026.744|14.30|[0, 0]|[0, 0]|
|new-duration-exchange-192|5000|constructor|2/2|[[0, 0, 185, 356580], [0, 0, 185, 356580]]|7.554|9.832|0.00|[0, 0]|[0, 0]|
|new-duration-exchange-192|5000|v23|2/2|[[0, 0, 185, 345000], [0, 0, 183, 345600]]|5004.147|5007.022|4.24|[196, 190]|[187, 185]|
|new-duration-exchange-192|5000|v24|2/2|[[0, 0, 184, 356670], [0, 0, 184, 355200]]|5004.73|5006.738|4.73|[151, 166]|[139, 161]|
|new-duration-exchange-192|5000|timefold-dla|2/2|[[0, 0, 180, 290190], [0, 0, 180, 281790]]|5010.471|5036.405|13.85|[0, 0]|[0, 0]|
|new-release-branches-240|5000|constructor|2/2|[[0, 0, 225, 251280], [0, 0, 225, 251280]]|6.913|8.503|0.00|[0, 0]|[0, 0]|
|new-release-branches-240|5000|v23|2/2|[[0, 0, 225, 250410], [0, 0, 225, 250410]]|5005.336|5006.803|5.73|[11, 15]|[10, 13]|
|new-release-branches-240|5000|v24|2/2|[[0, 0, 223, 255240], [0, 0, 224, 255360]]|5005.398|5006.869|5.93|[13, 13]|[13, 13]|
|new-release-branches-240|5000|timefold-dla|2/2|[[0, 0, 207, 233160], [0, 0, 207, 222000]]|5008.822|5027.285|9.04|[0, 0]|[0, 0]|
|new-release-branches-240|5000|timefold-joint-tabu|0/2|[None, None]|5008.917|5026.881|9.47|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|5000|v23|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|5007.565|5010.878|8.04|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|5000|v24|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|5011.457|5013.928|12.34|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|5000|timefold-dla|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|5014.473|5033.377|17.13|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|5000|timefold-joint-tabu|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|5008.112|5036.159|8.71|[0, 0]|[0, 0]|
|new-dense-forkjoin-320|5000|constructor|2/2|[[0, 0, 0, 0], [0, 0, 0, 0]]|16.607|19.819|0.00|[0, 0]|[0, 0]|
|new-maintenance-routing-256|5000|v24|2/2|[[0, 0, 240, 574650], [0, 0, 237, 567060]]|5004.132|5006.509|5.70|[70, 81]|[61, 74]|
|new-maintenance-routing-256|5000|timefold-dla|2/2|[[0, 0, 236, 430140], [0, 0, 245, 432060]]|5009.986|5033.672|12.09|[0, 0]|[0, 0]|
|new-maintenance-routing-256|5000|timefold-joint-tabu|2/2|[[0, 8, 228, 447720], [0, 6, 228, 465420]]|5008.335|5025.701|9.21|[0, 0]|[0, 0]|
|new-maintenance-routing-256|5000|constructor|2/2|[[0, 0, 246, 538890], [0, 0, 246, 538890]]|15.141|17.661|0.00|[0, 0]|[0, 0]|
|new-maintenance-routing-256|5000|v23|2/2|[[0, 0, 246, 536070], [0, 0, 246, 535380]]|5005.741|5007.645|6.58|[59, 71]|[56, 63]|

## Same-input36task dense selected-DAG twin native compilation ablation
{"old": {"medianMs": 164.624, "probes": 120009}, "new": {"medianMs": 1.406, "probes": 204}}
Four identical calendar candidates per mode, sixalternatingrepeats; medians exclude2warmups (4samples). Exact objective/tie/transaction parity. CPU whole adapter call, not GPU. Probe counts actual Validate calls, not estimated. General connected-task graphs retain original actions and need not see this speedup.

## Provenance/counter caveat
Native improvements are better valid incumbents found through original simulation, NOT constructor updates. v24completedBestImprovements is EXACT original outerBestCompleted receipts; legacyv23 columns remain conservative count-1/count-4 lowerbounds. Full stream audit independently checks counters and all native origins, not ring256. These runs do not cancel and all calls share segment deadline; only finalcall/segment can interrupt. Curve is last256events; cumulative first-feasible comes from ORIGINAL1s segment, not clipped last curve. Generation counts attempts/repeats/failed rebuilds; evaluatedScenarios counts repeated native feasible evaluations, not distinct coverage. resident8 does not mean only8task objects allocated.

##30s actual cumulative-resume comparisons
{"constructor": {"win": 6}, "v23": {"win": 6}, "timefold-dla": {"loss": 4, "win": 2}}

| family | seed | method | valid | objective | solve ms | RPC ms | native gains | completed gain lower bound |
|---|---:|---|---|---|---:|---:|---:|---:|
|new-duration-exchange-192|0|constructor|True|[0, 0, 185, 356580]|6.89|8.44|0|0|
|new-duration-exchange-192|0|v23|True|[0, 0, 182, 304110]|30021.48|30033.34|924|896|
|new-duration-exchange-192|0|v24|True|[0, 0, 180, 328410]|30023.80|30035.12|885|835|
|new-duration-exchange-192|0|timefold-dla|True|[0, 0, 180, 288270]|30031.47|30077.28|0|0|
|new-release-branches-240|0|constructor|True|[0, 0, 225, 251280]|133.99|157.69|0|0|
|new-release-branches-240|0|v23|True|[0, 0, 225, 248340]|30037.86|30064.48|46|42|
|new-release-branches-240|0|v24|True|[0, 0, 222, 251460]|30020.74|30034.22|60|60|
|new-release-branches-240|0|timefold-dla|True|[0, 0, 207, 216570]|30036.60|30110.93|0|0|
|new-maintenance-routing-256|0|constructor|True|[0, 0, 246, 538890]|31.92|44.73|0|0|
|new-maintenance-routing-256|0|v23|True|[0, 0, 245, 524880]|30021.47|30035.41|281|269|
|new-maintenance-routing-256|0|v24|True|[0, 0, 239, 553320]|30020.84|30033.04|312|292|
|new-maintenance-routing-256|0|timefold-dla|True|[0, 0, 236, 420060]|30040.67|30110.51|0|0|
|new-duration-exchange-192|1|timefold-dla|True|[0, 0, 180, 279930]|30015.87|30065.46|0|0|
|new-duration-exchange-192|1|v24|True|[0, 0, 179, 335520]|30025.51|30060.96|813|776|
|new-duration-exchange-192|1|v23|True|[0, 0, 182, 306180]|30019.44|30034.47|853|821|
|new-duration-exchange-192|1|constructor|True|[0, 0, 185, 356580]|8.63|10.11|0|0|
|new-release-branches-240|1|timefold-dla|True|[0, 0, 207, 215250]|30024.52|30087.53|0|0|
|new-release-branches-240|1|v24|True|[0, 0, 224, 253200]|30023.17|30041.94|54|54|
|new-release-branches-240|1|v23|True|[0, 0, 225, 248610]|30021.45|30031.23|47|42|
|new-release-branches-240|1|constructor|True|[0, 0, 225, 251280]|8.31|9.87|0|0|
|new-maintenance-routing-256|1|timefold-dla|True|[0, 0, 245, 426570]|30023.23|30073.64|0|0|
|new-maintenance-routing-256|1|v24|True|[0, 0, 240, 543450]|30026.06|30039.68|283|270|
|new-maintenance-routing-256|1|v23|True|[0, 0, 246, 524130]|30020.07|30033.54|288|276|
|new-maintenance-routing-256|1|constructor|True|[0, 0, 246, 538890]|14.78|16.69|0|0|

Both Exp7 versions resume1+4+10+15seconds; prior work charged. Timefold runs continuous30s. Constructor may return early; it does not spend budget pretending to search. All actual overrun, curve and failure data retained. Approx1Hz RSS in longresults is process-wide across cases, not true percasepeak.

## Final interpretation / all remaining losses
-160initialmeasurements+40discardedwarmups,32matchedv24comparisons. vsconstructor12wins16ties4bothunknown; vsv23 10wins16ties2LOSSES4bothunknown; vsDLA7wins12ties9LOSSES4bothunknown; vsjointTabu12wins12ties4LOSSES4bothunknown. Bothunknown NOT qualityties. Full per-cell vectors/timers/failures above/raw. No post-outcome tuning.
-30s6replancomparisons: v24 beats constructor AND frozenv23 in ALL6; vsactualDLA2wins/4LOSSES. All24finaloutputs neutralvalid.192seed0 moved185constructor→182v23→180v24 but DLA180haslowerdistance288270vs328410 (LOSS).192seed1 v24moved179 vsDLA180 (WIN), despite335520vs279930distance: unchanged lex priority deliberately respected.240DLA207moves vsour222/224 (2LOSSES).256seed0 DLA236vsour239 (LOSS); seed1our240vsDLA245 (WIN). No universalupgrade/superiority claim.
- Full independently reconciled audit: initial615native improving events,571EXACT fully-completed originalBest calls with better incumbents,31events decided by changedAppointments and584bydistance. Origins25newretention-eviction,487intervalexchange,30cohortshift,54gridstep,19previous/window. Long2407nativeevents/2287exactcompletedimprovingBestcalls;27changedAppointments/2380distance. Origins18retention-eviction,1758exchange,259cohort,344gridstep,25previous/window,2EXTERNALreconstruction(mode6),1oldunscreenedswap(mode4). Those2reconstructioncandidates explicitly NOT attributed to newretention or constructor-only native invention. Zero bootstrapseedupdates. Best selects these proposals; it does not generate their algorithm.
- Audit fullstreams cover120initialnative-server requests and60longrequests(inclwarmups), no ring256loss. Exact newcounters reconcile originalBestcompletion vsinterruptedcompiler and originalBest. Initial3131nativeadaptercalls:3116outerBeststarted,3108finished,8interruptedBest,15interruptedcompiler. Long9519calls:9510outerstarted,9496finished,14interruptedBest,9interruptedcompiler. Raw per-call metadata/before-after/origins retained. fsync perrequest, no crossprocesssessionprotocol/powerlosslastrequest guarantee. JSONsnapshotrestart test confirms firstfeasible timestamp survives display-ring loss.
- Connected equivalence profile36tasks/6layers×6twins,4samecalendars:120009→204nativeValidate; finalmedian164.624→1.406ms (initial167.135→1.327ms preserved),4measuredsamples after2warmups.20REAL quotientjreqedges across4calendars; strict twin identity classes, not eraseddependencyoracle. Only favorable structural twins; arbitrarychains/no twins retain original cost. Large320uncompressed10sprobe timeout is kept, not falsely counted completedparity/optimality. Actual large320benchmark separately validates outputs; constructoralready supplies bound-optimalzero objective so no native-qualityclaim there.
- Tight128 necessary bound:4disjointmachinejobsets,each32×60unit-min=1920 vs2×810=1620capacity beforelatestdeadline. >=5machinefreeoption2/taskset,20totalchoices withrank>=40. This diagnoses global option coordination needed; NOT infeasibility/optimality proof. Exp7bootstrapneverfindscompletecalendar, so ZERO Bestcalls there. ActualTimefold reachesrank40 but remainshardinvalid(typically4precedenceviolations); logs show REAL local-search execution, not just setup. AllfailurestimeoutUNKNOWN.
- Newmaintenance256 preferred-route formula makes allpreferredroutesGPU; datasettests thatbottleneck/maintenance and alternative-preftradeoffs, NOT comprehensivebalancedrouting. Newdense320 family observedcompilerstress, not unseenqualityholdout. Onlymaintenance256 was genuinelynewfamilybeforeoutcomes. Scope/corpus/twoseeds limit inference; no crediblep95, no highestpossibleTimefold/Enterpriseclaim.
- Longactualcumulativev24~30020.7–30026.1ms, v23~30019.4–30037.9ms, DLA~30015.9–30040.7ms; fullbuild/RPC/coldstartup distinction inREADME/raw. AllauditI/Ocharged. ApproxprocessRSS Node310832KiB/JVM220960KiB sharedacrosscases/variants, not truepercasepeak/memorywinner;512MiBheapcaps notRSSlimit. No crash/OOM or contractmapping failure.
-1541finalchecks pass:57nativeoracle/rollback+948priorresourceparity+13resume+268priorbundle/cancel+199newtwin/selectedkeys/retention/exactaudit/JSONrestart+56actualTimefoldscoreoraclemappings. OriginalJFactorSHA c65acb90525ad8f502d785d0dc3b90dc319be0d16dbbb56b194d9023e246b87a unchanged, runtime/data/harnessfreezes verified. No newHTML/Worker/UI/GPU regression claims; acceptedv20 unchanged.
- Remaining: true joint construction/globalalternative coordination for tight128; retention resource-rotation neighborhoods beyond appendtail and boundeddescendant propagation; targetpriority includes previousref as well as start (fullobjective already correct); arbitraryconnectedgraph simulation, stronger/opponentcustomneighborhood training on now-observedcorpus then NEWheldouts, more repeats/scales, snapshot/audit session/crashprotocol and Worker/proposal/apply integration. No promotion.
