set -e
node global-root-control.mjs > global-root-control-stdout.txt 2>&1
node continuation-extra-tests.mjs > continuation-extra-stdout.txt 2>&1
node large-parity.mjs > large-parity-stdout.txt 2>&1
ENGINE_PATH=/Users/user-rodri/Home/Dev/JEditor/engine/vendor/JFactor_exp6.js node legacy-engine-tests.mjs > legacy-original-stdout.txt 2>&1
cp engine-test-report.json engine-original-test-report.json
ENGINE_PATH="$PWD/jfactor-lex.experimental.cjs" node legacy-engine-tests.mjs > legacy-exact4-stdout.txt 2>&1
cp engine-test-report.json engine-exact4-test-report.json
for f in additional-contract-tests private-tests private-soft-valley-tests domain-tests domain-parity-extra temporal-tests temporal-boundary-tests burst-tests choice-tests choice-composition-tests coupled-tests fair-eligibility-budget-tests resume-boundary-tests postcommit-cancel branch-contract-tests branch-budget-tests branch-postcommit-cancel branch-tiny-exhaustive dispatch-contract-tests dispatch-tiny-tests dispatch-budget-tests dispatch-boundary-audit-tests audit-fix-trace-parity matched-boundary-tests; do node "$f.mjs" > "$f-v38-stdout.txt" 2>&1; done
node --expose-gc dispatch-memory-tests.mjs > dispatch-memory-v38-stdout.txt 2>&1

for mode in v38-root v38-agenda v38-joint; do node continuation-postcommit-cancel.mjs "$mode" > "$mode-postcommit-stdout.txt" 2>&1; done
