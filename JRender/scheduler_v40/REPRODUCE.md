# Reproduce on established Mac-only existing dependency checkout
Authoritative localgit /Users/user-rodri/Home/Dev/JRender/scheduler_v40; no remotes/clone/push. Existing original JEditor/Lore/M3 dependencies only there.
- node open-component-tests.mjs
- node open-boundary-random-tests.mjs
- node --expose-gc open-contract-extra.mjs
- bash run-v38-retained.sh; node native-tests.mjs; node large-parity.mjs; node jvm-parity.mjs; node jvm-v39-observed-fullassert.mjs
- node component-cost.mjs; node component-bench.mjs (SOURCE FREEZE config, roughly2minutes, sequential on otherwise idle owned worker; do not overlap timing with testloads).
Observed seed/model inputs remain in ../scheduler_v38/{short,medium,long}-results.json and local bench-data; v39 closedtrap test fixture is ../scheduler_v39/CLOSED_BOUNDARY_TRAP.json. These are diagnostic OBSERVED persistedseeds, NOT freshLIVE globalbenchmark.
All new source/config hashes MECHANISM_FREEZE, commit/manifest REVISION/SOURCE_MANIFEST. Initial quality156cells/audits preserved *.initial.*, final156cells plus fullsnapshots kept separately. COST_RETENTION_LIMITATION explicitly documents overwritten initial source timing detail; do not call duplicate-final files initial. No source/performance tuning based on outcomes. Failures retained with explanations. Finalprivate/public audits and per-run checkpoint stats permit independentfullreplay; no external scoreoptimizer.
