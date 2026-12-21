set -e
node dispatch-parity.mjs > dispatch-final-parity-stdout.txt 2>&1
node dispatch-budget-tests.mjs > dispatch-final-budget-stdout.txt 2>&1
node dispatch-tiny-tests.mjs > dispatch-tiny-stdout.txt 2>&1
node --expose-gc dispatch-memory-tests.mjs > dispatch-memory-stdout.txt 2>&1
node dispatch-postcommit-cancel.mjs > dispatch-postcommit-stdout.txt 2>&1
node native-tests.mjs > native-final-stdout.txt 2>&1
node large-parity.mjs > large-final-stdout.txt 2>&1
node jvm-parity.mjs > jvm-final-stdout.txt 2>&1
node jvm-new-parity.mjs > jvm-observed-final-stdout.txt 2>&1
node dispatch-validation-cost.mjs > validation-cost-final-stdout.txt 2>&1
python3 freeze-dispatch.py
node bench-dispatch.mjs short > short-stdout.txt 2>&1
node bench-dispatch.mjs medium > medium-stdout.txt 2>&1
node bench-dispatch.mjs long > long-stdout.txt 2>&1
node verify-dispatch-evidence.mjs short medium long > postverify-stdout.txt 2>&1
node verify-choice-groups.mjs short medium long > matchedverify-stdout.txt 2>&1
node verify-dispatch-frames.mjs short medium long > framesverify-stdout.txt 2>&1
python3 analyze-dispatch.py > analysis-stdout.txt 2>&1
node real-cancel-dispatch.mjs > real-cancel-dispatch-stdout.txt 2>&1
node jvm-v37-fresh-parity.mjs > jvm-fresh-final-stdout.txt 2>&1
