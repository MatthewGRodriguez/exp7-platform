# Reproduce on authoritative existing Mac source
cd /Users/user-rodri/Home/Dev/JRender/scheduler_v42
Choose NEW nonexisting output dirs; preserve all originals. Runtime requires existing originalJEditor/Lore/M3 and frozen prior source/classes/JAR, no clone/remotes.
OUT=runs/UNIQUE-runner node checked-runner-tests.mjs
OUT=runs/UNIQUE-service node checked-service-tests.mjs
OUT=runs/UNIQUE-boundaries node counter-boundary-tests.mjs
OUT=runs/UNIQUE-extra node extra-tests.mjs
OUT=runs/UNIQUE-legacy node legacy-mapping-tests.mjs
OUT=runs/UNIQUE-selection node selection-bench.mjs
OUT=runs/UNIQUE-open node legacy-open-bench.mjs
mkdir the chosen dirs first. Original timedselection runner uses frozen001, NOT checked entrypoint; extra validation cost not benchmarked there. Open sensitivity reuses original actualLIVEprefix receipts and adds charged preparation, not a new liveconstruction. Full pipelines include strictcaller returntail, original private frontier fullJSON IPC tested separately. See source and freezes for exact protocol, Java actualJAR/classes hashes and observed fixtures. Native qualitytrace/event timeline in receipts/publicaudit; do not compare unaudited vs inline-fullprivateaudited ranks as isolated speed.
