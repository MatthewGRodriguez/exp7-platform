#!/bin/sh
cd /Users/user-rodri/Downloads/exp7-workflow/matrix/dh
N=/Users/user-rodri/.nvm/versions/node/v24.13.0/bin/node
STEP=1 GATEMIN=10 $N live.mjs 9 || exit 1
case "$(tail -1 live.log)" in *STOP*) echo "=== stopped at 9"; exit 0;; esac
GATEMIN=10 $N live.mjs 10
echo "=== 910 done"
