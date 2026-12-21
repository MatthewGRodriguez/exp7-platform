#!/bin/bash
# Proof on the Mac: ONLY the html file, a clean folder and an empty isolated HOME. usage: mac-proof.sh <html> [port]   (port must not be 8978)
# 1 verify, 2 pack (extract the composer pack from the html), 3 start the bridge with the one-liner printed in the page's own textarea,
# 4 health, 5 real-mouse Chrome e2e (prompt typed, gates inside the entry, real click approves, stage auto-runs), 6 WKWebView host proof,
# 7 stop the test bridge by PID (checked to be the one started here). The live bridge on 8978 is never addressed.
set -u
HTML="$1"; PORT="${2:-18981}"; [ "$PORT" = "8978" ] && { echo "refusing 8978"; exit 2; }
export PATH=$HOME/.nvm/versions/node/v24.13.0/bin:$PATH
W="$HOME/Downloads/exp7-workflow"; ST=$(date +%H%M%S); BASE="$W/standalone/run-$ST"; CLEAN="$BASE/clean"; H="$BASE/exp7-test-home"; OUT="$BASE/out"
mkdir -p "$CLEAN" "$H" "$OUT"; cp "$HTML" "$CLEAN/exp7-workflow.html"; echo "run $ST: only $(ls "$CLEAN") in the clean folder; md5 $(md5 -q "$CLEAN/exp7-workflow.html")"
LOADER='import{readFileSync as r}from"node:fs";const f=process.argv.find(a=>a.endsWith(".html"));const h=r(f,"utf8");const m=h.match(/^<script type="text\/plain" data-exp7-setup>\n([\s\S]*?)^<\/script>/m);if(!m)throw new Error("no data-exp7-setup block");await import("data:text/javascript;charset=utf-8;base64,"+Buffer.from(m[1],"utf8").toString("base64"))'
cd "$CLEAN"
echo "== 1 verify"; HOME=$H node --input-type=module -e "$LOADER" ./exp7-workflow.html verify | grep -v "^PASS gizmo-art" | tail -4
echo "== 2 pack"; HOME=$H node --input-type=module -e "$LOADER" ./exp7-workflow.html pack | tail -2
echo "== 3 start (the page's own one-liner)"
python3 - "$CLEAN" "$PORT" "$BASE" <<'PY'
import re,sys
clean,port,base=sys.argv[1:4]
h=open(clean+'/exp7-workflow.html',encoding='utf8').read()
c=re.search(r'<textarea id="bridgeCmd"[^>]*>([\s\S]*?)</textarea>',h).group(1).replace('tests/exp7-workflow.html',clean+'/exp7-workflow.html').replace('--port 8978','--port '+port)
assert '8978' not in c; open(base+'/bridge-cmd.sh','w').write(c+'\n')
PY
(HOME=$H nohup bash "$BASE/bridge-cmd.sh" > "$BASE/bridge.log" 2>&1 &)
for i in $(seq 1 30); do curl -s "http://127.0.0.1:$PORT/health" | grep -q '"ok":true' && break; sleep 1; done
BPID=$(lsof -ti tcp:$PORT -sTCP:LISTEN | head -1); ps -o command= -p "$BPID" | grep -q "$CLEAN/exp7-workflow.html" && echo "bridge PID $BPID is the one from the clean folder" || { echo "FAIL: listener on $PORT is not ours"; exit 1; }
echo "== 4 health"; HOME=$H node --input-type=module -e "$LOADER" ./exp7-workflow.html health --port "$PORT" | grep -v "^PASS GET /composer/gizmo-art" | tail -6
echo "== 5 real-mouse Chrome e2e"
RD="$W/gate-e2e/standalone-b"; mkdir -p "$RD"; cp "$W/standalone/stage/e2e-gates.mjs" "$W/standalone/stage/spec.json" "$RD/"
( cd "$RD" && HOME=$H timeout 500 node e2e-gates.mjs "$PORT" "$CLEAN/exp7-workflow.html" "$RD/spec.json" "$OUT" 2>&1 | cut -c1-300 | tee "$BASE/log-e2e.txt" | grep -E "^FAIL|pass,|FATAL" )
echo "== 5b stills of the standalone page"
cp "$W/standalone/stage/shot.mjs" "$RD/"; ( cd "$RD" && HOME=$H node shot.mjs "$PORT" "$CLEAN/exp7-workflow.html" "$OUT" 2>&1 | tail -2 )
echo "== 6 WKWebView host proof (file://, composer from the pack this bridge serves, page connected to this bridge; held 40 s so /health can be read)"
"$W/wkwebview-harness/exp7-wkwebview-harness" --file "file://$CLEAN/exp7-workflow.html?composer-proof=1&port=$PORT&connect=1" "$OUT/wk-result.json" 240 40 > "$BASE/wk.out" 2>&1 &
WKP=$!; SEEN=no; for i in $(seq 1 150); do sleep 1; if curl -s "http://127.0.0.1:$PORT/health" | grep -q '"pageConnected":true'; then SEEN=yes; break; fi; done
echo "bridge /health pageConnected while the WKWebView page is open: $SEEN"; wait $WKP
python3 - "$OUT/wk-result.json" <<'PY'
import json,sys
d=json.load(open(sys.argv[1])); p=d.get('parsed') or {}; r=p.get('results') or []
print({'title':p.get('title'),'embedMode':p.get('embedMode'),'origin':p.get('origin'),'proofs pass/fail':str(sum(1 for x in r if x.get('pass')))+'/'+str(sum(1 for x in r if not x.get('pass')))})
PY
echo "bridge saw the page connect:"; grep "page connected" "$BASE/bridge.log" | tail -2
echo "== 7 stop"; kill "$BPID"; sleep 1; lsof -ti tcp:$PORT -sTCP:LISTEN >/dev/null && echo "still listening" || echo "test bridge stopped"
echo "outdir $OUT"
