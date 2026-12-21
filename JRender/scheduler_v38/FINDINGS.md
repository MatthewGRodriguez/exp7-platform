# v38 FINDINGS — no upgrade / goal NOT met

Checkpoint 2026-11-07T17:29:11.155153 CST

## Correctness first
Frozenv37 missing-dispatch-history counterreset reproduced. NEW opt-in hardened module rejects missing/negative/fractional/nonfinite/unsafe/inconsistent histories (ledger/mirror/domain consistency), optional externally trusted minima, producerJSON/cumulative/cancellation preserved.71history checks;42007fixedwork exacttrace/decision/counter parity;625new continuation/oracle/JSON checks. Retained native6961/large-scalar1349/original57+exact57/actualJVM45 plus additional suites and new actualJVM/FULL_ASSERT in TEST_RECEIPTS/rawstdout. Coherent forgedhistory authentication NOT claimed; metadata caveat explicit. Positive-present int32quantitysubset, zero unresolved/rejected.

## New native policy, not representation-only
Root/latercertificateagenda/joint separately frozen, <=4localoffers, original raw+temporal retained; original real non-atomic Best selection/simulation/composition and native transactional publicexact4commit unchanged. No optimizerinscore/externalwholecalendar callednative. Anchoredbranch jointtrap reaches oracle, but global rootinjection control results [('hardened-global-control', [1, 0, 0, 0], True), ('root-global', [1, 0, 0, 0], True)]. Otherrootagendas can reconstruct; no globalcompleteness claim.

Training observed singlepass vs hardened: root3W5L,agenda1W2T5L,joint1W7L,no-project1W2T5L /8. All40trainingruns preserved. NO deployment improvement selected. Fournew structuralheldouts frozen before anyconstruction/solving. Longseed3 added BEFORE longwarmup/outcomes due0/1 nativealias; old/newharness hashes pinned; runtime/flags/inputs unchanged. Fourrepetitions/three nativeRNGstreams, all0/1 retained.

## Strict matched results
146measured /68warmup, failures measured0/warmup0. Root comparisons {"v38-agenda": {"W": 7, "L": 9, "T": 6}, "v38-joint": {"W": 6, "L": 9, "T": 3}, "v37-dispatch": {"W": 5, "L": 14, "T": 3}, "v33-burst": {"W": 5, "L": 14, "T": 3}, "timefold-dla": {"L": 12, "W": 8, "T": 2}, "timefold-cohort-dla-2": {"L": 10, "W": 5, "T": 3}}. Different denominator for cohort/joint because no longarm. Allvectors/anytime/work/failures in ALL_COMPARISONS/SUMMARY/raw, no free best-of/percaseopponent.

|30s tight1000 seed|root|agenda|frozenv37|v33burst|actualDLA|
|---|---|---|---|---|---|
|0|[322, 625, 0, 0]|[341, 631, 0, 0]|[310, 629, 0, 0]|[310, 628, 0, 0]|[298, 660, 0, 0]|
|1|[312, 643, 0, 0]|[335, 632, 0, 0]|[324, 614, 0, 0]|[324, 614, 0, 0]|[293, 647, 0, 0]|
|2|[338, 635, 0, 0]|[332, 648, 0, 0]|[310, 634, 0, 0]|[308, 632, 0, 0]|[299, 663, 0, 0]|
|3|[337, 637, 0, 0]|[338, 641, 0, 0]|[315, 626, 0, 0]|[316, 627, 0, 0]|[303, 660, 0, 0]|

ALL researcharms versus strongnative/actualTF, byscope:
```json
{
  "v38-root vs v37-dispatch": {
    "OBSERVED1000ms": {
      "W": 4,
      "L": 5,
      "T": 1
    },
    "FRESH5s": {
      "L": 6,
      "T": 2
    },
    "OBSERVED30000ms": {
      "L": 3,
      "W": 1
    }
  },
  "v38-root vs v33-burst": {
    "OBSERVED1000ms": {
      "W": 4,
      "L": 5,
      "T": 1
    },
    "FRESH5s": {
      "L": 6,
      "T": 2
    },
    "OBSERVED30000ms": {
      "L": 3,
      "W": 1
    }
  },
  "v38-root vs timefold-dla": {
    "OBSERVED1000ms": {
      "L": 8,
      "W": 2
    },
    "FRESH5s": {
      "W": 6,
      "T": 2
    },
    "OBSERVED30000ms": {
      "L": 4
    }
  },
  "v38-root vs timefold-cohort-dla-2": {
    "OBSERVED1000ms": {
      "L": 5,
      "W": 5
    },
    "FRESH5s": {
      "T": 3,
      "L": 5
    }
  },
  "v38-agenda vs v37-dispatch": {
    "OBSERVED1000ms": {
      "L": 6,
      "T": 2,
      "W": 2
    },
    "FRESH5s": {
      "L": 4,
      "T": 2,
      "W": 2
    },
    "OBSERVED30000ms": {
      "L": 4
    }
  },
  "v38-agenda vs v33-burst": {
    "OBSERVED1000ms": {
      "L": 6,
      "T": 2,
      "W": 2
    },
    "FRESH5s": {
      "L": 4,
      "T": 2,
      "W": 2
    },
    "OBSERVED30000ms": {
      "L": 4
    }
  },
  "v38-agenda vs timefold-dla": {
    "OBSERVED1000ms": {
      "L": 8,
      "W": 2
    },
    "FRESH5s": {
      "W": 6,
      "T": 2
    },
    "OBSERVED30000ms": {
      "L": 4
    }
  },
  "v38-agenda vs timefold-cohort-dla-2": {
    "OBSERVED1000ms": {
      "L": 6,
      "W": 4
    },
    "FRESH5s": {
      "W": 2,
      "T": 2,
      "L": 4
    }
  },
  "v38-joint vs v37-dispatch": {
    "OBSERVED1000ms": {
      "W": 5,
      "L": 3,
      "T": 2
    },
    "FRESH5s": {
      "L": 6,
      "T": 2
    }
  },
  "v38-joint vs v33-burst": {
    "OBSERVED1000ms": {
      "W": 4,
      "L": 4,
      "T": 2
    },
    "FRESH5s": {
      "L": 6,
      "T": 2
    }
  },
  "v38-joint vs timefold-dla": {
    "OBSERVED1000ms": {
      "L": 8,
      "W": 2
    },
    "FRESH5s": {
      "W": 6,
      "T": 2
    }
  },
  "v38-joint vs timefold-cohort-dla-2": {
    "OBSERVED1000ms": {
      "L": 6,
      "W": 4
    },
    "FRESH5s": {
      "W": 2,
      "T": 2,
      "L": 4
    }
  }
}
```

Fresh root lost6/tied2 to v37/v33 despite6DLAwins2ties: NOT newfactor benefit. Root fresh also5losses3ties to trainedcohort. Agenda2freshnativecontrolwins, not broadupgrade. No aggregatepadding/universalclaim.

## Actual native work/cost
- v37-dispatch: cells22, completedBest229902, invalid%97.65899359942487, continuationProbe{'started': 0, 'completed': 0, 'interrupted': 0, 'errors': 0, 'sourceVisits': 0, 'eligibleSources': 0, 'offeredSources': 0, 'valuesIndexed': 0, 'valueChecks': 0, 'proposals': 0, 'noops': 0, 'rootProposals': 0, 'laterProposals': 0, 'empty': 0, 'elapsedMs': 0}, publicnativegoals1195, decidingcomponents{'rank': 18}
- v33-burst: cells22, completedBest219896, invalid%98.10695468640523, continuationProbe{'started': 0, 'completed': 0, 'interrupted': 0, 'errors': 0, 'sourceVisits': 0, 'eligibleSources': 0, 'offeredSources': 0, 'valuesIndexed': 0, 'valueChecks': 0, 'proposals': 0, 'noops': 0, 'rootProposals': 0, 'laterProposals': 0, 'empty': 0, 'elapsedMs': 0}, publicnativegoals1180, decidingcomponents{'rank': 18}
- v38-root: cells22, completedBest177130, invalid%95.10860647435378, continuationProbe{'started': 176021, 'completed': 176021, 'interrupted': 0, 'errors': 0, 'sourceVisits': 444909, 'eligibleSources': 62885, 'offeredSources': 62885, 'valuesIndexed': 331962, 'valueChecks': 64215, 'proposals': 62885, 'noops': 1330, 'rootProposals': 62885, 'laterProposals': 0, 'empty': 113136, 'elapsedMs': 8751.870905995533}, publicnativegoals1092, decidingcomponents{'rank': 18, 'preference': 2}
- v38-agenda: cells22, completedBest132829, invalid%97.39141724144164, continuationProbe{'started': 131713, 'completed': 131711, 'interrupted': 2, 'errors': 0, 'sourceVisits': 1282727, 'eligibleSources': 417633, 'offeredSources': 189886, 'valuesIndexed': 380895, 'valueChecks': 196070, 'proposals': 189835, 'noops': 6185, 'rootProposals': 0, 'laterProposals': 188633, 'empty': 62964, 'elapsedMs': 17490.357615997855}, publicnativegoals1086, decidingcomponents{'rank': 18}
- v38-joint: cells18, completedBest37010, invalid%85.68674203861472, continuationProbe{'started': 36326, 'completed': 36325, 'interrupted': 1, 'errors': 0, 'sourceVisits': 220178, 'eligibleSources': 81039, 'offeredSources': 38918, 'valuesIndexed': 250087, 'valueChecks': 40307, 'proposals': 38869, 'noops': 1392, 'rootProposals': 12846, 'laterProposals': 25904, 'empty': 22177, 'elapsedMs': 1407.1822419984492}, publicnativegoals673, decidingcomponents{'rank': 15}

All actual publictransactions replayed 6530; all selected privateframes 819123 independently replayed. Fullsweep first3/every1000privateframe plus everypubliccommit, NOT every generatedcandidate. Continuation ancestrytransactions 457, root 319, later 191 — ancestry NOT addedcausalquality. Completed/interrupted/error ledgers exact. All source scans/mapcopies/failed/noop/duplicate/extraassessment/temporal costs charged. Probe.elapsedMs excludes groupintegration/assess/closure/cursorcopies, totalmodulewall includes them. Freshroot Probe~305ms/40s (~0.8%), Best49522->36567 and invalid~93.9%->85.2% yet qualitymostlyworse: bookkeeping/invalidmetric alone misleading. Need extra-search admission/simulation/temporal causaldiagnosis, not unsupportedMapcopy optimization.

Memory sampledKiB {'short': {'27504': 255648, '27514': 300640, 'controller': 123024}, 'medium': {'29426': 252144, '29436': 241568, 'controller': 80496}, 'long': {'36506': 254544, '36516': 206368, 'controller': 203808}}. Frontier64+one/seen2048/cells8192/cursors4096 bounded, unarycompiled modelscaled, no fixedtotalcandidatepool; no globalcoverage claim.

SameactualLIVEconstructorprefix once/case, identicalbytes/cost allarms; not physicalrepeatedcoldpipeline. Allactive encode/IPC/modelbuild/nativecompile/solve/fullvalidation/checkpoint charged, latequalitydiscarded. Warmstartup/datasetpreload/preexistingjavac outside activepipeline/report separate: NOT coldCLIclaim. MaxAPInotificationoverrun 17.080666999987443ms, cleanup 37.61191700000927ms separate, no hardRT. Standalone activeMs excludes finalreturntail/externaltransport; strictcaller chargesactualwall. Constructor external, nevernativegain.

## Primary paper investigation — separate/offline
Read p2 conditionalcounts/selfreduction and section2.4 Def2.1/eq2.6. Exact boundary/count/unranking21checks include infeasible oracles and total-load-only counterexample exact2 vswrong0. Formal sufficientgridpeakload lemma under commonstartgrid/strictpositive demands + ALL crossdependency endpointref/start/end, not totals/finishbounds. Smallsoft-equivalent alternatives compress4localstates->2buckets; densecrossdeps mayeliminatecompression. No implementation of interpolation/tensors/asymptotics or independentfullproof/headline endorsement, no transfer/nativeperformance claim. Known decomposition/modelcounting notnovelbydefault. Diagnostic toybounded fullstorage not deployed optimizer/nativeBestgain. Future smalllocalcountfactor needs measuredsufficientseparator/cost/actualnativeBestcomposition and fair analogousTFmoves. See PAPER_INSPIRATION + raw21checks.

## Disposition / limitations
Reject automatic root/agenda/jointupgrade; retain frozenv37rule4/v33strong. Runtime receipt inherited representation-only wording WRONG for v38policy; explicitly RUNTIME_RECEIPT_CAVEAT, not silently patched midbenchmark. ActualnativeVariant/sourcehash/streamselected.origin/ancestry/counters+independentreplay govern attribution. Fixmetadata with identicaltrace before futureuse. Freshfamilies nowobserved/training. Canonicalzero unresolved. Acceptedv20/backups byteexact/no promotion; GPUunverified. No browser/remotes/push/publish/paidresources/unrelatedworld edits. Alltests/failures/raw preserved, no goalmet claim. Next RESEARCH_QUEUE.

## Retained test setup failures (not hidden)
The retained suite first stopped at audit-fix-trace-parity because its original pre-audit-fix fixture directory was missing. One lookup at v37 also failed; fixture actually resides v32. Genuine immutable v32 fixture code copied to NEWv38, auditparity retry and remaining boundary/memory/all3newrunner postcommit tests passed. Initial stderr and RETAINED_INITIAL_FAILURE.json preserved. Wholefixture copy also contained oldv32raw/logs; these remain untouched but are NOT currentresults and are excluded from export/commit except all5 actualcode dependencies. No native runtime/benchmark failures were reclassified as wins.

Packaging correction: initial manifest included its live own stdout file, so its log hash became stale. Initialmanifest/revision/archive preserved. Corrective normal local commit and v2archive recompute stable hashes with packaging stdout outside stage; runtime/results unchanged. PACKAGING_CORRECTION.json. Only v2delivery is verified.
