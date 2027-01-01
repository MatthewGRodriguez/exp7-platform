#!/bin/zsh
# Does a drag in an app move the sheet the platform is in? On a Mac with Xcode, with nothing shown:
#   run.sh FOLDER SIMULATOR_ID NAME=lean.html...     (FOLDER: a new one, for what it builds and finds; delete it afterwards)
# For each lean, each case of App/platform.js is opened and dragged about (UITests/T.swift). FOLDER/out has a log and pictures of each.
set -e; here=${0:a:h}; mkdir -p $1; to=${1:a}; sim=$2; shift 2; cp -R $here/App $here/UITests $here/S.xcodeproj $to/; pages=()
for one in $@; do cp ${one#*=} $to/App/${one%%=*}.html; pages+=(${one%%=*}-game ${one%%=*}-list ${one%%=*}-keep); done
cd $to; mkdir -p out
export TEST_RUNNER_OUT=$to/out TEST_RUNNER_PAGES=${(j:,:)pages}
xcodebuild test -project S.xcodeproj -scheme S -destination "platform=iOS Simulator,id=$sim" -derivedDataPath build > log.txt 2>&1 || { grep "error:" log.txt | tail -5; }
for f in out/*.log; do echo "== $f"; cat $f; done; echo DONE
