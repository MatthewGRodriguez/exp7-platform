# v20 findings — November7 2026, America/Chicago (CST)

## Outcome
Real improvement, still a **restricted hybrid**, not unrestricted original-JFactor calendar search. Frozen v18 remains available; no accepted demo promotion. Original engine and actual Timefold2.8 jars/classes are unchanged, verified by hashes.

Fresh five-way matched benchmark: **1,300 measured outputs +80 discarded warmups**, AppleM3 8CPU/8GiB, Node24.13.0 / Java22.0.2,512MiB heap caps, sequential alternating order,10 repeats per profile. Main6 at100/400/500/2000ms; heldout30/60 at400ms. Same datasets and lex `[rank regret,pref misses,moved count,displacement minutes]`. Scores below are quality comparisons, NOT timing wins.

| Opponent | v20 wins | Quality ties | v20 losses | Feasible opponent /260 |
|---|---:|---:|---:|---:|
| Frozen v18 |95|163|2|260|
| Frozen guarded v19.1 |117|140|3|240|
| Actual Timefold2.8 original LA |176|80|4|152|
| Actual Timefold2.8 joint Tabu |180|80|0|160|

**v20 is260/260 independently feasible.** At400ms versus v18:40wins/40ties/0losses, both80/80 feasible. Versus stronger Timefold at400ms:60wins/20ties/0losses, Timefold40/80 feasible. These results do not prove universal superiority over Timefold or winning every category: original LA wins4 comparisons; v18 wins2; v19 wins3. All exact losses are in RESULTS.md and SUMMARY.json, not omitted. No larger-instance optimality claim.

## Actual improvements
1. Fixed-calendar native circuit compiles identical-demand intervals into equivalent capacity Joy cuts; removes redundant unary/completion leaves. Same8 real13 calendars,10 retained alternating warm repetitions: median **13.360ms →0.670ms (~20x)**;742→144leaf actions,457→47Joys,22,272→594action probes. Both still1outerBest/16nested simulations and identical result. This is adapter circuit reduction, NOT a rewrite or special acceleration of arbitrary JFactor programs.
2. Round-robin proposals across tasks, selected-key reconciliation, event-based retiming, pair changes; scoring callbacks contain no CSP. Native Best checks whole coupled calendars through real reservations/identity gates.
3. Adaptive allocation retains independently validated v18 seed. Frozen v18 proof skips native work with explicit0Best. Of260 v20 outputs:159invoke actual Best;95strictly improve their own seed;165retain v18;101have0Best. Totals159outerBest,5,563nested simulations,1,065,278action probes. Native pools reach96candidates; generation/encoding work is separately disclosed, not hidden behind oneBest.

## Representative400ms outcomes
Upper-central actually observed complete lex tuple;10 repeats:
| Dataset | v18 | v20 | v20 median solve ms |
|---|---|---|---:|
|13-task real demo|[13,0,0,0]|[13,0,0,0]|0.552|
|24fresh|[6,4,0,0]|[5,4,0,0]|394.755|
|24replan|[9,4,15,17280]|[8,4,15,17280]|394.353|
|48fresh|[10,5,0,0]|[10,5,0,0]|393.758|
|48replan|[10,5,32,44040]|[10,5,32,44040]|392.638|
|Heldout30|[17,5,0,0]|[14,5,0,0]|397.003|
|Heldout60|[24,9,0,0]|[22,9,0,0]|393.982|

Real13 is an explicit v18 global-proof bypass, not a JFactor win: v18 median0.496ms vs v20 0.552ms, v19 17.529ms, Timefold joint Tabu400.559ms. v20 real13 replan0.272ms vs v18 0.308ms is a small timing difference, not robust all-category evidence. Exact solve, build, RPC, p95 and actual overruns are retained. p95 from10samples is the nearest-rank maximum. Warm steady solves exclude process startup/common postvalidation; first-incumbent fields have different publication provenance (README), so are not directly ranked. No new cold-start or independent validation-time measurement.

## Remaining losses / practical choice
- v18 wins generated24 at100ms seed0 and generated24-replan at100ms seed2; reserve time can reduce seed search versus giving v18 the entire budget. Retaining *our shorter seed* is not a guarantee against a full-budget v18.
- v19 wins three generated24-replan observations (400ms seed8;2000ms seeds2/6).
- Original Timefold LA wins four generated24-replan observations (400/500ms seed3;2000ms seeds1/5), including pref/displacement improvements.
- Keep frozen v18 as practical comparison/fallback; no promotion. New candidate makes tradeoffs explicit. Further work should target100ms allocation and preference/displacement-aware joint repair without tuning to these exact seeds, then new unseen families. Arbitrary large complete-space coverage and optimality remain unknown. No benchmark witnesses or dataset IDs enter solver logic.

## Correctness and application
-57original native/oracle/exclusivity/identity/capacity/large-lex/rollback/cancel checks.
-160random/adversarial fixed pools,948old/new parity plus exact resource-state projection checks; original engine intact.
-9broader-pool conditional-key/determinism/read-only/cancel/diagnostic checks; actual native coupled improvement.
-38frozen v18 conformance checks; actual Timefold FULL_ASSERT same9oracle fixtures passes.
-Exact candidate worker/native UI13checks, including finite complete native search and explicit real13 0Best bypass; actual preview→ownership Apply→constraint replan exercised.
-All seven legacy suites pass:55planner/CRDT each default/reduced, motion-allowed and missing-matchMedia;145experimental;147motion;76slab;14original-public assertions. Only expected script indices/new filename/bypass assertions were adapted, not hard invariants.
-Actual app CPU preview225.65ms, Apply347.76ms, constraint replan265.01ms. Controller/view rebuild remains substantial; no claim kernel speedup removes app overhead.

GPU pixels, actual browser performance/IME and visual contrast remain unverified. Native wasm geometry/hit pipeline and GPU command recorder are CPU evidence only. No personal calendar, external message, source publication, original JEditor/world change or accepted-main overwrite occurred.
