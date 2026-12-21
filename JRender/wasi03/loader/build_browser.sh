#!/bin/sh
set -eu
cd "$(dirname "$0")"
cargo +nightly build --release --target wasm32-wasip3 --manifest-path ../jr_component/Cargo.toml
cp ../jr_component/target/wasm32-wasip3/release/jrender_runtime.wasm ../artifacts/jrender_runtime_wasip3.wasm
npx --yes @bytecodealliance/jco@1.41.0 transpile ../artifacts/jrender_runtime_wasip3.wasm --instantiation async --no-nodejs-compat -o js_out/browser
node build_single_file.mjs
