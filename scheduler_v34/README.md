# Scheduler v34: experimental native conditional/resource factors

Research only; accepted v20 is not promoted. Start with FINDINGS.md, CONTRACT.md, FREEZE.json, CHECKPOINT.md. Exact raw outcomes and all losses: SUMMARY.json / ALL_COMPARISONS.md. Complete native streamed work: *-native-audit.jsonl; all commits independently replayed in POSTVERIFY.json. Original engine/v30 core/v32/v33 source unchanged; this is opt-in new native search, not original-engine equivalence or external whole-calendar generation.

## Reproduction on authoritative Mac
Working directory `/Users/user-rodri/Home/Dev/JRender/scheduler_v34`. Requires existing original JEditor/Lore dependencies, Node, Java and actual Timefold2.8 classes at `../scheduler_v29/target/classes` plus `../scheduler_v18/target/dependency/*`. No downloads, signup, paid license or remote used. Source/dependency digests recorded separately.

Run serially on otherwise idle same hardware (never in parallel):
```
node bench-choice.mjs short
node bench-choice.mjs medium
node bench-choice.mjs conditional
node bench-choice.mjs long
node bench-fresh.mjs fresh
node verify-choice-evidence.mjs short medium conditional long fresh
node verify-choice-groups.mjs short medium conditional long fresh
python3 analyze-choice.py
```
These commands overwrite their evidence outputs; preserve the delivered directory first. Runtime/input hashes frozen in FREEZE.json before outcomes. Old families are observed; fresh models become observed after this experiment. `python3 generate-fresh.py` regenerates byte-identical fresh input into a separate file without replacing frozen input.

New checks (serial after performance):
```
node choice-tests.mjs
node choice-adversarial.mjs
node choice-boundaries.mjs
node choice-composition-tests.mjs
node jvm-fresh-parity.mjs
node real-cancel-choice.mjs
```
Retained tests/report filenames documented in TESTS.json. JVM FULL_ASSERT and scoreOnly checks use the actual frozen Java opponent, not an imitation. Quantity-zero canonical semantics unresolved; unsupported positive-present-quantity boundary stays rejected. Warm-persistent charged-shared-prefix comparison, not repeated cold CLI pipelines. Notifications can exceed cutoff; only independently validated publicly encoded checkpoint by cutoff counts. Startup/cleanup separate. No universal Timefold/Community superiority claim; Enterprise and GPU untested.
