# Existing authoritative Mac, no clone/remotes
cd /Users/user-rodri/Home/Dev/JRender/scheduler_v43
Use NEW output directories (mkdir first), never overwrite existing evidence:
OUT=runs/UNIQUE node history-tests.mjs
OUT=runs/UNIQUE node calendar-tests.mjs
OUT=runs/UNIQUE node full-tests.mjs
OUT=runs/UNIQUE node extra-native-tests.mjs
OUT=runs/UNIQUE node search-edge-tests.mjs
OUT=runs/UNIQUE node raw-service-tests.mjs
OUT=runs/UNIQUE node audit-cost.mjs
OUT=runs/UNIQUE node fixed-move-cost.mjs
Javaactualreference compiled DlaTape classes use ../scheduler_v18/target/dependency/*; java -cp 'classes:../scheduler_v18/target/dependency/*' DlaTape TAPES.json NEW_RESULT.json
Fullmodel Java differential uses generated CALENDAR_TAPES.json, compares accepted/after/working exactly to CALENDAR_EXPECTED.json. Existing source/JEditor/Lore/M3/JAR dependencies required. Four retained scripts ../scheduler_v41/{native-tests,large-parity,jvm-parity,jvm-v39-observed-fullassert}.mjs write cwd reports; use a NEW cwd/output fixturecopy, not overwrite frozen paths.
See freezes for before-outcome tapes/costplan/source. Runtime source hashes in SOURCE_MANIFEST; finalcommit REVISION.json. This is correctness+fixedwork causal stage, NOT a full strict LIVETimefoldqualitymatrix.
