# Reproduce v38 (existing authorized Mac source/dependencies only)
Authoritative local git: /Users/user-rodri/Home/Dev/JRender; directory scheduler_v38. Original JEditor/Lore/M3 dependencies only on authorized Mac f4fcd018-5ea1-4447-9f5b-f95e55108969. No clones/remotes/push, GPU unverified. Timefold2.8.0 Community jars ../scheduler_v18/target/dependency and actual strongly trained code/classes ../scheduler_v29/{src,target/classes}; every source/class/jar pinned in FREEZE.json. Existing environment, not a cold compile benchmark.

Correctness:
- node history-tests.mjs (reproduces frozen v37missingcounterreset then new opt-in rejects)
- node hardened-parity.mjs (fixed-work identical trace/decisions/counters)
- node continuation-tests.mjs (root-anchored jointtrap actual original Best/public commit; full oracle and producer JSON trace parity)
- node paper-boundary-diagnostic.mjs (offline only exact counts/signatures/unranking/totals counterexample)
- node native-tests.mjs; node jvm-parity.mjs
- bash run-v38-retained.sh (all native/legacy/domain/temporal/conditional/resource/cancel/budget/memory boundaries; exact outputs retained)

Performance (OVERWRITES result files: copy directory to separate scratch location first; do not run two service harnesses concurrently):
- node bench-continuation.mjs short
- node bench-continuation.mjs medium
- node bench-continuation.mjs long
Frozen variants and inputs FREEZE.json/MECHANISM_FREEZE.json/FRESH_FREEZE.json. Short5 observed families1s x2seeds x7arms; medium4 NEW structures5s x2seeds x7arms; longtight1000 30s x4seeds x5arms (pre-long amendment adds seed3 due0/1 nativealias). seed0/1 native RNG alias disclosed: effective native RNG sequences2, common constructor/Timefold seeds differ; four repetitions/three distinct native RNGstreams, no claim4 independent native RNGs. Single actual LIVEprefix percase, same bytes/objective/cost all arms. Services warmed/startup reported separately. Not a full cold-process comparison. Timefold strongDLA primary, cohort-DLA2 secondary where practical; v37rule4/v33strongcontrols. No per-case hindsight winner.

Verification:
node verify-continuation-evidence.mjs short medium long
node verify-choice-groups.mjs short medium long
node verify-continuation-frames.mjs short medium long
python3 analyze-continuation.py
node real-cancel-continuation.mjs
node jvm-v38-fresh-parity.mjs
All actual public transactions independently replayed, all selected private frames independently incrementally replayed, full oracle first3/every1000 selected frame plus every public commit. This is NOT exhaustive full sweep of every generated candidate. Completed versus interrupted native calls and all cost counters audited. Late quality discarded, notification/cleanup overrun separate.

Raw results phase*-raw.jsonl/results.json/native-audit.jsonl, every warmup/failure retained. SUMMARY/ALL_RESEARCH_ARMS/ALL_COMPARISONS/POSTVERIFY/BRANCH_FRAME_POSTVERIFY/MATCHED_VERIFY provide reproducible aggregate and full objective/anytime/work provenance. No optimality claim from valid output. Positive int32 quantity subset; zero unresolved. Standalone return tail outside activeMs; actual caller pipeline charges it. See CONTRACT.md and FINDINGS.md.
