# Existing authorized Mac only
cd /Users/user-rodri/Home/Dev/JRender/scheduler_v45

Use NEW output directories. Never overwrite timings/freezes/failures.
OUT=runs/UNIQUE node checker-tests.mjs
OUT=runs/UNIQUE node runner-tests.mjs
OUT=runs/UNIQUE node strict-tests.mjs
OUT=runs/UNIQUE node fixed-parity-cost.mjs
OUT=runs/UNIQUE node live-bench.mjs

For a correctly gated complete repetition: bash gated-stage.sh runs/UNIQUE_ROOT
See PROTOCOL_DEVIATION.json: first LIVE001 launched prematurely because a shell newline bypassed an AND-chain after a testclient malformed-deadline watchdog race. Exact runtime/config/holdouts were already frozen; no source policy tuning. Do not describe it as a perfectly executed gate. Corrected test separates the finite client watchdog from malformed server wire input, and rejects watchdog/service-exit errors as prevalidation proof. Runtime checker/service unchanged by this test fix.

Fixed tapes are immutable v44 causal003 GREEDY native decisions from identical prior LIVE seeds. Cost measurement streams all private frames, retains FULL public validation, rebuilds indexes and encodes checkpoints. This is audit representation cost, not a solver quality claim.
LIVE protocol physically constructs ONE valid common seed per case, measures/charges its actual cost identically to all arms, uses strict caller validation/encoding/publication cutoff and rejects late quality. Native full and incremental private scopes are the same; JVM internal-candidate audit scope is NOT aligned. Actual DLA primary and cohort secondary configs remain frozen. Warm startup is separately reported, not repeated cold pipelines. Longtight1000 and each secondary family must be reported separately, not easy-cell aggregate padding.

Read INDEPENDENCE_AND_PROOF.md for narrower canonical/safe/common-minute/positive-quantity bounds, exact event occupancy, rollback/restart/cancel contracts and structural-not-authentication limitations. No demo promotion. Final manifest only after all jobs end; postcommit REVISION excluded from manifest.


Final exact-source gate and primary repetition were produced by post-validation.py (runs/post-001), not the deviating initial shell sequence. Use a NEW output root when reproducing; existing roots intentionally fail mkdir/open-x. Retained tests live in retained/ and runs/retained-v43-001. Source-manifest verification uses SHA256 for every listed relative file. ANALYSIS.json retains all row summaries; raw receipts include complete assignments and streamed independent public certifications. Initial report print-only None.costs error occurred AFTER ANALYSIS was fully written; no benchmark modification.
