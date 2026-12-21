# v37 checkpoint

# v37 findings — globally trained exact semantic-work dispatch

Goal not established from finite tests; no promotion/universalclaim. Preserve strongestv33 alongside this opt-in representation candidate. Originalengine/v30/v32/v33/v34/v36unchanged, v35forcedwalk not used.

## Causal hypothesis and training
Original lightweightoverlay is cheaper on small editsets; persistent branch reuse helps longer composed edits. One GLOBAL rule: actualeditcardinality<=4 => originaloverlay, otherwise v36branch. NO familyID/outcome/witness/score feature. This changes representation ONLY, not proposal/priority/root/temporal/nativeBest topology or score semantics. Not a solverportfolio: exactly one equivalent backend executes per assessment.

Five observed instances (two conditionalvariants, not five independent families), seven configurations/rotated2trials64warm400calls. Global selectedthreshold4 traininggeomean ratio 0.7854905268247968. Trainingcriteria chronology disclosed in protocol; not prospective training preregistration. Independent observed newRNG19/three trials80warm1000calls gate ratios {'heldout-tight-128': 0.8939080843533793, 'v25-observed-tight-family-scaled-1000': 0.9654057337934923, 'v33-preregistered-conditional-expander96-730021': 0.6210098698759258}, geometric ratio 0.8122700005884728. Passed substantial10%reduction/no>10%regression gate BEFORE first fresh solving. Warmcost excludes initialization/warm80; strictbenchmark charges it all. No threshold changes after new outcomes.

## Strict quality results
156 measured/89 warmups, 0 measured failures/0 warmup failures. Runtimeerrors never qualitywins; commonbootstrapfailures separate. Everyloss/vector/anytime/latepacket/memory/work retained in SUMMARY/ALL_COMPARISONS/raw.
- vs v36-branch: 8/24/0 W/T/L
- vs v33-burst: 12/16/4 W/T/L
- vs timefold-dla: 13/2/17 W/T/L
- vs timefold-cohort-dla-2: 16/0/12 W/T/L

Scope-stratified (all historicalsets observed; only four FRESH_FREEZE structures new):
```json
{
  "v36-branch": {
    "OBSERVED": {
      "T": 14,
      "W": 6
    },
    "FROZEN_STRUCTURAL": {
      "T": 10,
      "W": 2
    }
  },
  "v33-burst": {
    "OBSERVED": {
      "T": 13,
      "W": 3,
      "L": 4
    },
    "FROZEN_STRUCTURAL": {
      "T": 3,
      "W": 9
    }
  },
  "timefold-dla": {
    "OBSERVED": {
      "L": 14,
      "W": 4,
      "T": 2
    },
    "FROZEN_STRUCTURAL": {
      "W": 9,
      "L": 3
    }
  },
  "timefold-cohort-dla-2": {
    "OBSERVED": {
      "L": 8,
      "W": 8
    },
    "FROZEN_STRUCTURAL": {
      "W": 8,
      "L": 4
    }
  }
}
```
Budget-stratified: {"v36-branch": {"1000": {"T": 18, "W": 4}, "5000": {"W": 1, "T": 5}, "30000": {"W": 3, "T": 1}}, "v33-burst": {"1000": {"T": 12, "W": 8, "L": 2}, "5000": {"T": 2, "W": 4}, "30000": {"L": 2, "T": 2}}, "timefold-dla": {"1000": {"L": 12, "W": 8, "T": 2}, "5000": {"W": 5, "L": 1}, "30000": {"L": 4}}, "timefold-cohort-dla-2": {"1000": {"L": 10, "W": 12}, "5000": {"W": 4, "L": 2}}}

## Four long1000 paired liveconstructor cases
|seed|arm|seed vector|eligible vector|first native ms|actual final|
|---:|---|---|---|---:|---|
|0|v33-burst|[474, 658, 0, 0]|[310, 627, 0, 0]|1944.4052920000008|[310, 627, 0, 0]|
|0|v36-branch|[474, 658, 0, 0]|[312, 634, 0, 0]|2131.6851669999996|[312, 634, 0, 0]|
|0|v37-dispatch|[474, 658, 0, 0]|[310, 629, 0, 0]|1975.7805829999925|[310, 629, 0, 0]|
|0|timefold-dla|[474, 658, 0, 0]|[294, 662, 0, 0]|None|[294, 662, 0, 0]|
|1|v36-branch|[476, 663, 0, 0]|[332, 617, 0, 0]|2869.7682919999934|[332, 617, 0, 0]|
|1|v37-dispatch|[476, 663, 0, 0]|[324, 614, 0, 0]|2681.052125999995|[324, 614, 0, 0]|
|1|timefold-dla|[476, 663, 0, 0]|[290, 643, 0, 0]|None|[290, 643, 0, 0]|
|1|v33-burst|[476, 663, 0, 0]|[324, 614, 0, 0]|2607.6817919999885|[324, 614, 0, 0]|
|2|v37-dispatch|[476, 663, 0, 0]|[320, 637, 0, 0]|2120.882082999975|[320, 637, 0, 0]|
|2|timefold-dla|[476, 663, 0, 0]|[299, 656, 0, 0]|None|[299, 656, 0, 0]|
|2|v33-burst|[476, 663, 0, 0]|[310, 634, 0, 0]|2151.923833000008|[310, 634, 0, 0]|
|2|v36-branch|[476, 663, 0, 0]|[320, 637, 0, 0]|2063.38958300004|[320, 637, 0, 0]|
|3|timefold-dla|[480, 669, 0, 0]|[298, 661, 0, 0]|None|[298, 661, 0, 0]|
|3|v33-burst|[480, 669, 0, 0]|[315, 626, 0, 0]|1708.042958999984|[315, 626, 0, 0]|
|3|v36-branch|[480, 669, 0, 0]|[320, 628, 0, 0]|1733.2044169999426|[320, 628, 0, 0]|
|3|v37-dispatch|[480, 669, 0, 0]|[315, 626, 0, 0]|1677.435083999997|[315, 626, 0, 0]|

Fourconstructor seeds, nativeRNG0aliases1; NOT four independent native RNGstreams. No aggregatepadding with easycells; all scopes/budgets/families separated. StrongactualDLA primary/cohortDLA2secondary; RR/coldCLI/Enterprise/GPU untested thisstage. No global/universal superiority claim.

## Correctness and native work
42007 exact fixedcall unique original/v36branch/dispatch trace, full orderedcertificates/decisions/objective/nativecommit/alllogicalcounter assertions; 6087 fork/sibling/fulloracle/clone/foreign/cancel/reentry/JSON assertions; 153 exhaustive tinychecks including infeasible;30000fork boundedcache/GCdiagnostic; actualpostcommitcancel regression. Retained6961native/1349large-scalar, actualJVM45+28 observed plus 56 newstructural score/FULL_ASSERT checks (0 skippedmodels explicitlyreported). No new originalengine semantics.

ALL 729207 selected privateframes independently replayed (warmups included), ALL 7599 actual publictransactions full independentoracle, 2906660 checks; 1106 full privateevent-sweep checkpoints. NOT full recomputation of every internal candidate. All dispatcher preflight/overlay/branch/completed/interrupted/error ledgers validated, successful and failed assessments charged. Nativepublicgains only actual independentvalid calendar commits; ancestry and constructor gains are not nativecausal gains.

Measured dispatch counters: {'started': 5028323, 'completed': 5028302, 'interrupted': 21, 'errors': 0, 'overlayStarted': 2854285, 'overlayCompleted': 2854280, 'branchStarted': 2174034, 'branchCompleted': 2174022, 'featureReads': 5028319}. Work/publicgain/invalidreason breakdown in SUMMARY. Runtime audit charged, offline forensic proof separate. Branch counter records only branchbackend, dispatch counter BOTH; do not inflate Best progress with domaincalls.

## Deadline and remaining limits
Same valid actualLIVEprefix once/case, identical actualcost charged eacharm; per-arm encodingIPCbuildsolvefullindependentvalidationpublicJSON charged, publiclyeligible beforecutoff, no latequalitycredit. Warmpersistentstartup separate, NOT repeated physicalcoldpipeline. MaxAPInotificationoverrun 4.587583999993512ms, cleanup 156.3801669999666ms; no hardRT. Standalone returntail/transport stillrequires caller actualwall/chargedPrefixMs; administrativeJSONresume overrun charged. Supported positive-presentint32quantitysubset; canonicalzero unresolved/rejected. Complete unmodified checkpoints/readonlynonthrowing observers/plaincanonicaldata are prototype preconditions; malformed history counters not exhaustively validated. All normal produced JSONrestart histories are cumulative.

Preparation failures preserved: missing localprovenance fixture in largeparity restored byteexact and rerun; preliminary duplicate-dispatch cost/trace controls preserved then replaced with unique3backend experiments BEFOREfreshoutcomes. No benchmarkfailure or loss discarded.

Source SHA256 327da492aa0c84fb0de7235cd4c26fa512e537ac3118b1b55a8d308a117ccdfb; runner 9d2dadb0f52dc48d899609b77bb9c27b206e22d78beab3a98451a313a3048fcf. FREEZE pins exact runtime source/Timefold classes+jars. SOURCE_MANIFEST/REVISION exactartifact/localcommit, FINAL_PROVENANCE process/reference checks; acceptedv20/backups unchanged. Reproduce REPRODUCE_DISPATCH/CONTRACT_DISPATCH.

Read RESEARCH_QUEUE for next bounded stage. Parent continues under t1674u/t1675u/t1676u, no routine/newnextapproval. No orphanjobs; no browser/GPU/ports/remotes/paidresources/UI/promotion.

## Separate offline coverage diagnosis (no production policy change)
63472/249573 selected frames (25.43%) have root implicated in the independently reconstructed FIRST gate/precedence certificate, while rawrepair excludes root. 97739 have multiple certificates; 83016 mixed kinds. 13831 have root in SOME capacity conflict when capacityfirst; not necessarily firstcapacityslot. These are opportunities, NOT causal lost-gain proof: other rootagendas may rebuild the same paths. No hidden proposals/optimizer/policy change used. See COVERAGE_DIAGNOSIS and complete frame replay.

Observed long1000 remains unresolved: dispatch rank310/324/320/315 vs strongv33 310/324/310/315 and actualDLA294/290/299/298. All four DLA losses retained; no aggregatevictory from freshshortwins. Fournewstructural heldouts: vsDLA9W0T3L/12; limited4templates/1and5swindows, not robust large-scale generalization or new30sheldouts.

Additional supported boundary audit14checks passed: cardinality4/5 crossings, actualcommitstale invalidation, repeatedJSONcumulative counters, productionthreshold mismatch rejected. Known unsupported malformed-history test reproduces accepted missingdispatcherhistory and erased counters; must harden before production/promotion. All measured checkpoints are complete producer-generated snapshots; no measuredledger invalidated. Original and exact4 legacy57+57 rerun passed.
