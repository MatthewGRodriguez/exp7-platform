set -e
node branch-contract-tests.mjs > branch-contract-final-stdout.txt 2>&1
node branch-parity.mjs > branch-parity-final-stdout.txt 2>&1
node branch-budget-tests.mjs > branch-budget-final-stdout.txt 2>&1
node --expose-gc branch-memory-tests.mjs > branch-memory-final-stdout.txt 2>&1
for f in jvm-new-parity jvm-fresh-parity jvm-observed-three-key-parity; do node "$f.mjs"; done
ENGINE_PATH=/Users/user-rodri/Home/Dev/JEditor/engine/vendor/JFactor_exp6.js node legacy-engine-tests.mjs
node branch-cost.mjs > branch-cost-final-stdout.txt 2>&1
