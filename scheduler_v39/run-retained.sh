set -e
export ENGINE_PATH=/Users/user-rodri/Home/Dev/JEditor/engine/vendor/JFactor_exp6.js
for f in native-tests additional-contract-tests large-parity domain-tests coupled-tests coupled-adversarial domain-parity-extra domain-boundaries resume-boundary-tests temporal-tests temporal-boundary-tests temporal-adversarial temporal-postcommit-cancel burst-tests choice-tests choice-composition-tests choice-boundaries choice-adversarial retention-adversarial private-tests private-large-parity private-soft-valley-tests independent-replay-tests matched-boundary-tests fair-eligibility-budget-tests jvm-parity jvm-new-parity jvm-fresh-parity jvm-observed-three-key-parity legacy-engine-tests; do echo TEST:$f; node "$f.mjs"; done

ENGINE_PATH="$PWD/jfactor-lex.experimental.cjs" node legacy-engine-tests.mjs
