#!/bin/sh
# Builds the Exp7 circuit language (rust/lang) to WebAssembly: cargo at opt-level z, then wasm-opt -Oz --converge.
# Writes web/circuit.wasm, which tools/lang/embed.mjs packs into the platform's lean HTML.
# WASM_OPT overrides the wasm-opt path (binaryen 123 made the committed build).
set -e; cd "$(dirname "$0")/../lang"
cargo test -q
cargo build --release -q --target wasm32-unknown-unknown --target-dir target/os
"${WASM_OPT:-wasm-opt}" -Oz --converge --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals --strip-debug --strip-producers \
  target/os/wasm32-unknown-unknown/release/exp7_circuit.wasm -o ../web/circuit.wasm
ls -l ../web/circuit.wasm
