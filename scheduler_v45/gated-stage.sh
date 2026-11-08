#!/bin/bash
set -euo pipefail
ROOT=${1:?Pass a NEW unique output directory}
[ ! -e "$ROOT" ] || { echo "Refusing existing output directory" >&2; exit 2; }
mkdir -p "$ROOT/proof" "$ROOT/cost" "$ROOT/live"
OUT="$ROOT/proof" node checker-tests.mjs > "$ROOT/proof/exhaustive.log" 2>&1
OUT="$ROOT/proof" node runner-tests.mjs > "$ROOT/proof/runner.log" 2>&1
OUT="$ROOT/proof" node strict-tests.mjs > "$ROOT/proof/strict.log" 2>&1
OUT="$ROOT/cost" node fixed-parity-cost.mjs > "$ROOT/cost/stdout.txt" 2>&1
python3 - "$ROOT/cost/FIXED_PARITY_COST.json" <<'GATE'
import json,sys
rows=json.load(open(sys.argv[1]))['rows']
ratios=[]
for r in rows:
 if r['mode']=='incremental' and 'scaled-1000' in r['id']:
  full=next(x for x in rows if x['mode']=='full' and x['id']==r['id'] and x['seed']==r['seed'])
  assert r['decisionProvenanceSHA256']==full['decisionProvenanceSHA256']
  ratios.append(full['fullCallerMs']/r['fullCallerMs'])
assert len(ratios)==3 and min(ratios)>2,ratios
print('Cost gate passed:',ratios)
GATE
OUT="$ROOT/live" node live-bench.mjs > "$ROOT/live/stdout.txt" 2>&1
