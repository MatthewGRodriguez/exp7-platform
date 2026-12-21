# Reproduce v41 (existing Mac checkout only)

Working directory: /Users/user-rodri/Home/Dev/JRender/scheduler_v41. Original JEditor/Lore/M3 dependencies must remain on the authorized Mac. No downloads, remotes or paid services.

Each OUT must be a NEW directory. Never redirect into an existing receipt or rerun timing outputs in place.

```
mkdir runs/new-proof
OUT=runs/new-proof node relational-tests.mjs
OUT=runs/new-proof node --expose-gc relational-extra.mjs
mkdir runs/new-cases
OUT=runs/new-cases node extract-query-cases.mjs
mkdir runs/new-cost
OUT=runs/new-cost CASES=runs/new-cases/QUERY_CASES.json node relational-cost.mjs
mkdir runs/new-bench
OUT=runs/new-bench node relational-bench.mjs
```

The extracted 40 frames are the first8 selected invalid private frames, before first public commit, in five available v40 observed-model logs. The sixth maintenance family had no qualifying extraction; no substitute was selected by outcome. They are observed training/diagnostic data, not fresh holdouts. One cost warmup plus3 repeated fixed-work batches; cached/uncached offer traces must match. The broader six observed-family benchmark includes all warmups, three genuinely distinct native RNG streams41/42/43, short500ms cells and tight1000 5s cells. It is NOT a final LIVE-constructor/IPC/Timefold benchmark. Persisted valid v38 seeds are identical between arms.

The baseline retained runner writes its traditional correctness-report aliases; these are not timing benchmark outputs. Original/exact engine aliases retain both legacy reports. Final retained results and all stdout logs are preserved. New cost/quality receipts use exclusive files and unique run directories; source freeze001 predates their outcomes. Never hash a live timing log; manifest only after jobs finish.

Initial proof001 failed its own producer ledger because compileCompleted was not incremented. Its source and failure receipt remain under source-history/proof-001 and runs/proof-001. Subsequent fixes preceded performance freeze001. Proof005 is the final-source dedicated proof; proof004 retained native/JVM/FULL_ASSERT suite exercised the same semantics before the final metrics-only distinction between Probe cache hits and Apply hits.
