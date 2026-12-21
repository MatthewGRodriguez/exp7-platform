# v36 checkpoint

# v36 findings — exact native branch workspace representation

Goal not established; no universal/native-vs-Timefold victory and no demo promotion. Globally frozen candidatev36-branch, not per-family hindsight. Originalengine/v30/v32/v33/v34 unchanged, rejectedv35walk not reused. Production source frozen at 2026-11-07T16:17:54.192666 CST.

## Measured results
124 measured, 70 warmups; 0 measured failures, 0 warmup failures. Full vectors, anytime/checkpoint times, work, memory, discarded late packets and all losses: SUMMARY/ALL_COMPARISONS/raw JSONL. All families OBSERVED.

- vs v36-cells: 11/11/0 W/T/L
- vs v33-burst: 3/13/6 W/T/L
- vs v34: 10/0/8 W/T/L
- vs timefold-dla: 4/2/16 W/T/L
- vs timefold-cohort-dla-2: 9/0/9 W/T/L

By budget (W/T/L; denominators differ because long omitsv34/cohort):
```json
{
  "1000": {
    "v36-cells": {
      "T": 10,
      "W": 4
    },
    "v33-burst": {
      "T": 10,
      "W": 2,
      "L": 2
    },
    "v34": {
      "W": 8,
      "L": 6
    },
    "timefold-dla": {
      "L": 10,
      "W": 2,
      "T": 2
    },
    "timefold-cohort-dla-2": {
      "L": 7,
      "W": 7
    }
  },
  "5000": {
    "v36-cells": {
      "W": 3,
      "T": 1
    },
    "v33-burst": {
      "W": 1,
      "T": 3
    },
    "v34": {
      "W": 2,
      "L": 2
    },
    "timefold-dla": {
      "W": 2,
      "L": 2
    },
    "timefold-cohort-dla-2": {
      "W": 2,
      "L": 2
    }
  },
  "30000": {
    "v36-cells": {
      "W": 4
    },
    "v33-burst": {
      "L": 4
    },
    "v34": {},
    "timefold-dla": {
      "L": 4
    },
    "timefold-cohort-dla-2": {}
  }
}
```

## Four long1000tasks paired constructor cases
|seed|arm|seed vector|eligible vector|first native gain ms|first solver gain ms|actual final|
|---:|---|---|---|---:|---:|---|
|0|v33-burst|[474, 658, 0, 0]|[308, 626, 0, 0]|1984.487376|1984.487376|[308, 626, 0, 0]|
|0|v36-cells|[474, 658, 0, 0]|[318, 637, 0, 0]|2295.1020420000023|2295.1020420000023|[318, 637, 0, 0]|
|0|v36-branch|[474, 658, 0, 0]|[312, 634, 0, 0]|2127.8431250000067|2127.8431250000067|[312, 634, 0, 0]|
|0|timefold-dla|[474, 658, 0, 0]|[298, 660, 0, 0]|None|2007.0820000000094|[298, 660, 0, 0]|
|1|v36-cells|[476, 663, 0, 0]|[342, 626, 0, 0]|3399.876124999995|3399.876124999995|[342, 626, 0, 0]|
|1|v36-branch|[476, 663, 0, 0]|[336, 620, 0, 0]|2871.1726250000065|2871.1726250000065|[336, 620, 0, 0]|
|1|timefold-dla|[476, 663, 0, 0]|[291, 644, 0, 0]|None|1507.8123750000086|[291, 644, 0, 0]|
|1|v33-burst|[476, 663, 0, 0]|[324, 612, 0, 0]|2663.6047909999907|2663.6047909999907|[324, 612, 0, 0]|
|2|v36-branch|[476, 663, 0, 0]|[320, 637, 0, 0]|2057.4402489999775|2057.4402489999775|[320, 637, 0, 0]|
|2|timefold-dla|[476, 663, 0, 0]|[295, 652, 0, 0]|None|1444.5450409999467|[295, 652, 0, 0]|
|2|v33-burst|[476, 663, 0, 0]|[310, 634, 0, 0]|1922.8562909999746|1922.8562909999746|[310, 634, 0, 0]|
|2|v36-cells|[476, 663, 0, 0]|[328, 640, 0, 0]|2160.6471669999883|2160.6471669999883|[328, 640, 0, 0]|
|3|timefold-dla|[480, 669, 0, 0]|[304, 665, 0, 0]|None|1567.5085000000545|[304, 665, 0, 0]|
|3|v33-burst|[480, 669, 0, 0]|[318, 627, 0, 0]|1813.6530840000487|1813.6530840000487|[318, 627, 0, 0]|
|3|v36-cells|[480, 669, 0, 0]|[336, 639, 0, 0]|2040.7026250000345|2040.7026250000345|[336, 639, 0, 0]|
|3|v36-branch|[480, 669, 0, 0]|[330, 637, 0, 0]|1893.9968339999905|1893.9968339999905|[330, 637, 0, 0]|

Native RNG0aliases1; these are four common constructor seeds, not four independent native RNGstreams. Do not game an aggregate with short easy cells. DLA is primary accessible trained opponent; cohortDLA2secondary. RR/coldCLI/Enterprise/GPU not rerun or proven.

## Causal representation result
42007 exact fixed-call trace/orderedcertificate/objective/transaction/ALLlogicalcounter parity checks, 6087 independent fork/sibling/fullcalendar/clone/foreign/reentry/cancel/JSON checks,16budget/actualtimer checks,30000fork GC retention; tiny exhaustive 153 checks. Original6961native+1349large-scalar and domains/temporal/conditional/private/oracles retained; original57+exact4 57compatibility, actualJVM45+28+28 includingDLA/cohort FULL_ASSERT. See stdout/reports for exact non-additive suite accounting.

Fixed1000Best-call isolated3trial medians (ms):
- heldout-tight-128: {'reference': 436.77, 'cells': 509.66, 'branch': 467.36}
- v25-observed-tight-family-scaled-1000: {'reference': 462.98, 'cells': 722.36, 'branch': 559.1}
- v33-preregistered-conditional-expander96-730021: {'reference': 4362.47, 'cells': 4778.57, 'branch': 2625.56}
Branch-relative reuse improves over same compiled/base-relative cells, but still slower than strongest reference on tight128/1000. Conditional reduction is real SAME-WORK, not unrestricted combinatorial superiority. Earlier pre-lazy timings were contended with tests and are marked diagnostic. No algorithm, score or acceptance-policy change: same v33 root/repair/raw/temporal topology, genuine original non-atomic nativeBest; new persistent/compiled/lazycertificate representation only. Constructor gains remain common external prefix. Nativepublic improvements only actual independently valid calendar commits; ancestry not causal proof.

## Exact provenance, verification and boundaries
565113 ALL selected private frames independently reconstructed, 4270 ALL actual public transactions fulloracle replay (warmups included), 2091011 checks; 893 full event-sweep private checkpoints. This is NOT independent full recomputation of every internal candidate: every selected frame incremental independent replay, first3/every1000 full sweep; all private domain attempts have exact counters. All completed/interrupted nativeBest/outer/probe/domain/representation ledgers validated. Runtime audit cost charged; offline forensic replay separate.

Memory diagnostic: [{'k': 4999, 'heapUsed': 7044872, 'residentCells': 128}, {'k': 14999, 'heapUsed': 7059896, 'residentCells': 128}, {'k': 29999, 'heapUsed': 7062504, 'residentCells': 128}]. Compiled FIFO8192cache bound, weak frame owners/no parent chains; all model-scaled unary indexes separate; no hard RSS guarantee. Sampled RSS and per-cell heaps in SUMMARY.

Strict same live commonprefix generated once/case, same actual cost charged eacharm; arm encoding/IPC/build/solve/independent result validation/publicJSON beforecutoff. Late quality discarded. Warm service startup reported separately, not repeated physical cold pipeline. Max API overrun 4.05058299999655ms; cleanup 9.018125000002328ms; no hard-real-time claim. Standalone activeMs still excludes finalreturntail/externaltransport; caller actualwall/chargedPrefixMs required. Administrative JSONresume overrun charged, not zero-time safe. Unsupported zero/nonpositive quantities rejected at both production entrypoints; canonicalzero unresolved.

Preparation failures retained: initial test compared normalized context assignment byte-order to unnormalized seed (test assertion fixed); JVMretained fixture path missing twice, corrected with minimal provenance-stamped historical seed fixtures. No benchmark result silently removed. All final test reports specify actual outcomes.

Native branch SHA256 aa80cfa19a3f95c57425e4f7d47b5b3e2fa477e1530b72905bf04c9a5eecdb14; runner a317e034b844c36e7ce60023ed9c1da13c098425b52c37946c9a99507ea18a52. FREEZE pins all production/Timefold sources/classes/jars; FINAL_PROVENANCE pins immutable references/process cleanup. Localcommit in REVISION. Reproduction REPRODUCE.md. Next hypotheses ARCHITECTURE_NEXT/RESEARCH_QUEUE; keep strongest frozenv33, not newest by assumption.

No UI/promotion/publishing/paidresources/remotes. Existing authoritative Mac-only source exception preserved. Acceptedv20 and backups unchanged. All owned jobs/services checked absent in FINAL_PROVENANCE. Parent continues autonomously.

Additional audit preparation correction: warmup requests with zero merged nodes have an absent dynamic maxResidentSeen field. The old verifier treated undefined<=2048 as false; final verifier uses zero for absent high-water fields. Original65/2048bounds and all scheduling constraints unchanged. Initial failure report/stdout retained.

Measured primary branch work: 170417 completed actual native workspaceBest, 4456891 native workspace probes, 23721 completed nativecalendar outer calls; 3685855 completed representation assessments/16 interrupted, 97.20315464448392%invalid, 962 actual public native gains (published eligible packets separately counted). All costs include unsuccessful assessments; private frames are not public gains.
