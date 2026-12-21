# Every final-source comparison (no discarded losses)

Vectors minimize [rank regret, preference misses, changed appointments, displacement minutes]. All same live seed hashes matched. Observed old families remain training/observed; only two v29 structural families were newly frozen before outcomes. One deployable Timefold cohort-dla-2 selected globally before outcomes; DLA/RR retained, not a hindsight portfolio.

|phase|family|budget ms|seed|common constructor|v28|v29|DLA|RR|trained cohort-DLA2|
|---|---|---:|---:|---|---|---|---|---|---|
|heldout|heldout-tight-128|1000|0|[64,83,0,0]|[54,88,0,0]|[54,84,0,0]|[40,83,0,0]|[50,87,0,0]|[46,84,0,0]|
|heldout|v25-observed-tight-family-scaled-1000|1000|0|[474,658,0,0]|[474,658,0,0]|[474,658,0,0]|[469,660,0,0]|[469,661,0,0]|[457,657,0,0]|
|heldout|v27-maintenance-forkjoin-160|1000|0|[320,107,0,0]|[311,105,124,7890]|[311,105,138,8730]|[181,87,128,3240]|[217,113,113,2700]|[210,94,127,3750]|
|heldout|v29-holdout-exclusive-return144|1000|0|[72,72,0,0]|[72,72,0,0]|[72,72,0,0]|[72,72,0,0]|[72,72,0,0]|[58,65,93,11430]|
|heldout|v29-holdout-compensating-transfer120|1000|0|[80,40,0,0]|[0,40,60,1800]|[1,39,61,1800]|[0,40,60,1800]|[27,33,55,1710]|[1,39,75,2910]|
|heldout|heldout-tight-128|5000|0|[64,83,0,0]|[42,88,0,0]|[54,81,0,0]|[40,79,0,0]|[46,84,0,0]|[40,79,0,0]|
|heldout|v25-observed-tight-family-scaled-1000|5000|0|[474,658,0,0]|[472,665,0,0]|[472,665,0,0]|[397,657,0,0]|[439,661,0,0]|[440,642,0,0]|
|heldout|v27-maintenance-forkjoin-160|5000|0|[320,107,0,0]|[288,105,72,3150]|[294,105,53,1950]|[181,85,116,2250]|[191,114,105,1620]|[183,93,123,3180]|
|heldout|v29-holdout-exclusive-return144|5000|0|[72,72,0,0]|[72,72,0,0]|[72,72,0,0]|[72,72,0,0]|[72,72,0,0]|[52,66,76,5730]|
|heldout|v29-holdout-compensating-transfer120|5000|0|[80,40,0,0]|[0,40,60,1800]|[1,39,61,1800]|[0,40,60,1800]|[0,40,69,2580]|[1,39,60,1830]|
|long|heldout-tight-128|30000|0|[64,83,0,0]|[40,89,0,0]|[46,84,0,0]|[40,79,0,0]|[42,86,0,0]|[40,79,0,0]|
|long|v25-observed-tight-family-scaled-1000|30000|0|[474,658,0,0]|[467,665,0,0]|[453,665,0,0]|[296,662,0,0]|[390,653,0,0]|[376,639,0,0]|
|long|v28-dualgate-cohort-chain96|30000|0|[60,42,0,0]|[51,41,63,2160]|[58,40,14,480]|[60,42,0,0]|[60,42,0,0]|[55,37,65,4620]|
|long|v25-observed-tight-family-scaled-1000|30000|1|[476,663,0,0]|[458,669,0,0]|[450,662,0,0]|[288,635,0,0]|[397,672,0,0]|[383,652,0,0]|
|long|v28-dualgate-cohort-chain96|30000|1|[60,42,0,0]|[51,41,63,2160]|[58,40,16,600]|[60,42,0,0]|[60,42,0,0]|[55,37,35,1200]|
|long|heldout-tight-128|30000|1|[62,86,0,0]|[42,84,0,0]|[46,81,0,0]|[40,85,0,0]|[40,80,0,0]|[40,75,0,0]|

## All failures/limits
All80measured rows neutral-valid by cutoff; final40warmups had4UNKNOWN bootstrap results on tight1000 at500ms (v29 and RR, once each short/long phase), no exception/infeasibility proof. Training warmup failures and notification/cleanup overruns are retained in SUMMARY. Full raw curves/events/seeds/objectives in each *-results.json/*-raw.jsonl; full native call receipts in *-native-audit.jsonl. No OOM/process timeout in completed measured stages.
