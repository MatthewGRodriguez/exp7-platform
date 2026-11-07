# Scheduler v25 — module-only research checkpoint
Authoritative local source: /Users/user-rodri/Home/Dev/JRender/scheduler_v25 on authorized M3 Mac. Base commit c8359f7e1e84f691c6f69cded67f5af8d732f689. No UI candidate/promotion. Accepted v20 remains byte-exact.

Read FINDINGS.md, DESIGN.md and CHECKPOINT.md. REVISION.json / SOURCE_SHA256.json record final commit/module/adapter/original-engine provenance. All input files are synthetic. See HOLDOUT_FREEZE.json and FREEZE.json: runtime/config/data frozen before first heldout outcome; no subsequent quality tuning.

## Reproduce on the same Mac
Use Node24.13.0 and Java22.0.2 with actual Timefold2.8.0 Community dependencies already under ../scheduler_v18/target/dependency. Official dependency/license/training provenance is in provenance/, RESEARCH.md and SELECTION.json. No paid/Enterprise capabilities tested. Source HighQuality.java and compiled classes are byte-identical to v24; DLA was selected on prior separate training, not by per-test hindsight.

From this directory:
```
javac -cp "../scheduler_v18/target/dependency/*" -d target/classes src/bench/HighQuality.java
node construction-tests.mjs
node engine-tests.mjs
node parity-tests.mjs
node compact-tests.mjs
node anytime-tests.mjs
node twin-tests.mjs
node timefold-oracles.mjs
node experiment.mjs
node long-run.mjs
node strong-run.mjs
node replication-run.mjs
node scale-run.mjs
node shared-seed-run.mjs
python3 audit-report.py
python3 report-v25.py
```
These benchmark commands append full audits and overwrite their own raw result names; archive original evidence first or use a separate copied evidence directory. They never edit the accepted HTML or engine. The engine is loaded from the existing authorized JEditor path; no cloud dependency/repo connection needed. The archive preserves original engine source provenance but scripts intentionally keep the authoritative local runtime path.

## Evidence
bench-data.json contains four OBSERVED old scale families and three newly frozen holdouts. Old names heldout-* do not imply still-unseen. 1/5s matrix: constructor-only first-valid ablation, frozenv24, v25, actual Timefold DLA; two seeds, 250ms discarded per-case/per-variant warmups, sequential rotating order. Long tests: tight128 fresh and newly disrupted128, two seeds, constructor first-valid, v24/v25 resumed1+4+10+15s versus continuous30s DLA. Construction, scenario generation, native simulation and full-audit writes are charged; independent neutral post-validation and model/RPC/build fields are separate. Raw actual overruns, failures and all outcomes retained. Two seeds are insufficient for credible p95.

512MiB heaps; Node V8pool1, JVM ActiveProcessorCount2/move threadsNONE; both single search thread on same M3. No affinity or thermal control claimed. Long RSS is approximate1Hz process sampling across cases, not true per-case/per-variant peak.

Actual startup/cold process and UI overhead are not the primary measured steady-solve matrix. No new HTML/Worker/controller integration, UI end-to-end validation, GPU measurement, publication, remote or accepted-main changes.

Additional predeclared batches: fixed jointTabu + rare Ruin/Recreate Community profiles over all7cases at5s/two seeds, with matched freshv25 runs; 10seed1s reliability on tight128/maintenance128; observed tight family scaled to1000tasks at30s/two seeds. See individual *_PLAN_FREEZE.json files. These are not a hindsight best-of portfolio.

A separate shared-seed diagnostic reruns LIVE constructor before EVERY5s solver row, charges its actual walltime, and supplies the identical legal seed to nativev25, fixedDLA and rareRR. This avoids Timefold frozen Plan initialization confound: previous variables may be fully populated but invalid, causing CH to skip them. Original baseline preserved unchanged. Shared-seed data is observed diagnostic, not new heldout tuning/claim.

See SUPPORTED_SUBSET.json: present resource quantities in every measuredinput are positive integers. Absent resources meanzero. A pre-existing zero-field availability semantic mismatch between shippingv17 and frozenneutral/Timefold is outside this measuredsubset and requires future contract alignment, not benchmark relaxation. No measuredcases were dropped.
