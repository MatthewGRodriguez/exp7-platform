set -e
cp engine-test-report.json engine-original-test-report.json
ENGINE_PATH="$PWD/jfactor-lex.experimental.cjs" node legacy-engine-tests.mjs > legacy-exact4-stdout.txt 2>&1
cp engine-test-report.json engine-exact4-test-report.json
node postcommit-cancel.mjs > postcommit-final-stdout.txt 2>&1
node branch-postcommit-cancel.mjs v36-cells > cells-postcommit-stdout.txt 2>&1
node branch-postcommit-cancel.mjs v36-branch > branch-postcommit-stdout.txt 2>&1
node branch-tiny-exhaustive.mjs > branch-tiny-stdout.txt 2>&1
