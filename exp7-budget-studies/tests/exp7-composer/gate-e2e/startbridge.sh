#!/bin/bash
# Test bridge on port 18979 with an ISOLATED HOME: the bridge keeps its gates, saved prompts and token under $HOME, so a test bridge must never share the real one.
# usage: startbridge.sh   (run from the folder that holds site/exp7-workflow.html and site/composer/)
export TEST_HOME="$HOME/Downloads/exp7-test-home"; mkdir -p "$TEST_HOME"
REAL_HOME="$HOME"; export HOME="$TEST_HOME"
cd "$REAL_HOME/Downloads/exp7-workflow/gate-e2e"
nohup node --input-type=module -e 'import{readFileSync as r}from"node:fs";const f=process.argv.find(a=>typeof a==="string"&&a.endsWith(".html"));const h=r(f,"utf8");const m=h.match(/^<script type="text\/plain" data-exp7-bridge>\n([\s\S]*?)^<\/script>/im);if(!m)throw new Error("no block");const s=m[1].replace(/<\\\/script/gi,"</script").replace(/^#![^\n]*\n/,"");await import("data:text/javascript;charset=utf-8;base64,"+Buffer.from(s,"utf8").toString("base64"));' site/exp7-workflow.html --port 18979 > bridge18979.log 2>&1 &
echo $! > bridge18979.pid
