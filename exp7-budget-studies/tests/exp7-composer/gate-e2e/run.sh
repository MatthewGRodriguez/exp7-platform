#!/bin/bash
# usage: run.sh <outdir>   fresh test bridge each run, isolated HOME (see startbridge.sh)
REAL_HOME="$HOME"; cd "$REAL_HOME/Downloads/exp7-workflow/gate-e2e"
rm -rf b && mkdir b && tar xzf bundle.tgz -C b && cp b/exp7-workflow.html site/ && cp b/composer-app.mjs b/composer-lib.mjs b/proof-run.mjs b/purge.json site/composer/
[ -f bridge18979.pid ] && kill $(cat bridge18979.pid) 2>/dev/null; sleep 1
./startbridge.sh; for i in 1 2 3 4 5 6 7 8 9 10 11 12; do sleep 2; curl -s http://127.0.0.1:18979/health | grep -q '"ok":true' && break; done
rm -rf $1; mkdir -p $1
HOME="$REAL_HOME/Downloads/exp7-test-home" timeout 400 node b/e2e-gates.mjs 18979 $PWD/site/exp7-workflow.html $PWD/b/spec.json $PWD/$1 2>&1 | cut -c1-500
