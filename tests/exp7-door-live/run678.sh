#!/bin/sh
cd /Users/user-rodri/Downloads/exp7-workflow/matrix/dh
N=/Users/user-rodri/.nvm/versions/node/v24.13.0/bin/node
for n in 6 7 8; do
  STEP=1 GATEMIN=5 $N live.mjs $n || { echo "=== exit $? at $n"; exit 1; }
  L=$(tail -1 live.log)
  case "$L" in *"STOP"*) echo "=== stopped at $n: $L"; exit 0;; esac
done
echo "=== 678 done"
