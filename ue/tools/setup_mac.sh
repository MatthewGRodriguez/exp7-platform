#!/bin/bash
# Prepares and builds the UE6 Slate test on Matthew's Mac. Usage, from this repository's root:
#   ue/tools/setup_mac.sh /Users/user-rodri/UnrealEngine-ue6
# 1. builds JRender's Rust runtime as a Mac static library (rustc 1.99.1 per this repo's notes; aarch64-apple-darwin);
# 2. copies the four JRF fonts and the captured view into the plugin's Resources;
# 3. builds the test project's editor target with the engine's own Build.sh.
# Every step stops the script on failure (set -e) and says which step it was. Nothing here touches the engine tree.
set -euo pipefail
ENGINE="${1:?usage: ue/tools/setup_mac.sh <UE6 engine folder>}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PROJ="$ROOT/ue/Exp7UETest"
PLUG="$PROJ/Plugins/Exp7JRender"
echo "== 1/3 JRender static library (aarch64-apple-darwin)"
( cd "$ROOT/rust/runtime" && CARGO_TARGET_DIR="$ROOT/ue/.build/cargo" cargo rustc --release --lib --target aarch64-apple-darwin --crate-type staticlib )
mkdir -p "$PLUG/Source/ThirdParty/jrender/lib/Mac"
cp "$ROOT/ue/.build/cargo/aarch64-apple-darwin/release/libjrender.a" "$PLUG/Source/ThirdParty/jrender/lib/Mac/libjrender.a"
echo "== 2/3 fonts and view"
mkdir -p "$PLUG/Resources"
cp "$ROOT"/src/fonts/jr-font.jrf "$ROOT"/src/fonts/jr-font-bold.jrf "$ROOT"/src/fonts/jr-font-ss3.jrf "$ROOT"/src/fonts/jr-font-ss3-semibold.jrf "$PLUG/Resources/"
cp "$ROOT/ue/fixtures/composer-setup-390.dl" "$PLUG/Resources/"
echo "== 3/3 build Exp7UETestEditor"
"$ENGINE/Engine/Build/BatchFiles/Mac/Build.sh" Exp7UETestEditor Mac Development -project="$PROJ/Exp7UETest.uproject" -waitmutex
echo "Built. Open it with:"
echo "  \"$ENGINE/Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor\" \"$PROJ/Exp7UETest.uproject\""
echo "then Window > Exp7 view (or the console command Exp7.OpenView)."
