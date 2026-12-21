# Existing authorized Mac only; no clone/remotes

cd /Users/user-rodri/Home/Dev/JRender/scheduler_v44
Create NEW output directories first; never overwrite timings/freezes/failures.

OUT=runs/UNIQUE node parity-tests.mjs
OUT=runs/UNIQUE node parity-live.mjs
OUT=runs/UNIQUE node probe-ledger-tests.mjs
OUT=runs/UNIQUE node edge-tests.mjs
OUT=runs/UNIQUE node strict-tests.mjs
OUT=runs/UNIQUE node --max-old-space-size=1024 fixed-causal.mjs
OUT=runs/UNIQUE node strict-smoke.mjs
OUT=runs/UNIQUE node work-and-cancel.mjs

`fixed-causal` uses OBSERVED prior valid LIVE seed receipts and a fixed2048 workspace-step boundary, NOT a strict wall-quality matrix. `strict-smoke` physically constructs ONE actual LIVE common prefix per case, charges it identically to all arms, retains warmups/failures, and measures strict caller IPC/publication. Its short cases are FUNCTIONAL evidence, NOT long-quality selection.

Actual-class frame tape proof:
OUT=runs/UNIQUE node actual-frame-tapes.mjs
java -Xmx512m -XX:ActiveProcessorCount=2 -cp '../scheduler_v43/classes:../scheduler_v18/target/dependency/*' DlaTape runs/UNIQUE/FRAME_TAPES.json runs/UNIQUE/ACTUAL_FRAME_RESULTS.json
OUT=runs/UNIQUE node verify-frame-tapes.mjs
The extractor deliberately reads preserved causal002; final semantic trace parity checks link it to final-source causal003. Actual class/JAR source/configuration remains frozen v43/v29/v18, no rederived LA400 assumption.

Retained tests were mechanically path-adapted ONLY so their output is unique: retained/TEST_SOURCE_MAPPING.json. v43 direct retained scripts use OUT=../scheduler_v44/runs/retained-v43-001; do not rerun into that existing directory.

Final SOURCE_MANIFEST is produced only after owned jobs have ended; REVISION is post-local-commit metadata excluded from that manifest. Archive is outside source directory. No demo promotion.
