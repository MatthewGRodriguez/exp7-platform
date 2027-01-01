#!/bin/sh
# M7: renderer wasm at opt-level s (was z): ~3x faster layout in no-JIT interpreters (iOS Shortcuts web views) for +10 KB raw;
# opt-level 3 is ~30% faster again but +31 KB raw, which costs more decode time than it saves
# then wasm-opt -Oz --converge. Writes exp7-jrender/src/jrender.wasm (build_dist.py reads it). WASM_OPT overrides the wasm-opt path.
set -e; cd "$(dirname "$0")/../runtime"
CARGO_PROFILE_RELEASE_OPT_LEVEL=s cargo build --release -q --target wasm32-unknown-unknown --target-dir target/os
"${WASM_OPT:-wasm-opt}" -Oz --converge --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals --strip-debug --strip-producers \
  target/os/wasm32-unknown-unknown/release/jrender.wasm -o ../../src/jrender.wasm
ls -l ../../src/jrender.wasm
