#!/bin/sh
# Optional refresh, NOT required to reproduce pinned benchmark datasets.
# Keep original harness-generated reports within this benchmark directory.
set -eu
cd "$(dirname "$0")"
mkdir -p export-workspace
cp ../planner_v17/exp7-demo-planner-v17-candidate.html export-workspace/
cd export-workspace
node ../export.mjs
