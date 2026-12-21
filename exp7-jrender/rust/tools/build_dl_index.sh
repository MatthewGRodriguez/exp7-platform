#!/bin/sh
# Build the DL-index runtime to web/jrender.wasm (same flags as build_runtime.sh). wasm-opt is used when installed;
# otherwise the cargo output is copied as is. Prints size and SHA-256.
set -e; cd "$(dirname "$0")/../runtime"
# rustup installs cargo in ~/.cargo/bin, which a fresh shell may not have on PATH
command -v cargo >/dev/null 2>&1 || PATH="$HOME/.cargo/bin:$PATH"
command -v cargo >/dev/null 2>&1 || { echo "cargo not found: install Rust with rustup, then rustup target add wasm32-unknown-unknown"; exit 1; }
CARGO_PROFILE_RELEASE_OPT_LEVEL=s cargo build --release -q --target wasm32-unknown-unknown --target-dir target/os
out=target/os/wasm32-unknown-unknown/release/jrender.wasm
if command -v "${WASM_OPT:-wasm-opt}" >/dev/null 2>&1; then
  "${WASM_OPT:-wasm-opt}" -Oz --converge --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals --strip-debug --strip-producers "$out" -o ../web/jrender.wasm
  echo "wasm-opt: yes"
else
  cp "$out" ../web/jrender.wasm; echo "wasm-opt: not installed (cargo output copied)"
fi
ls -l ../web/jrender.wasm; shasum -a 256 ../web/jrender.wasm
