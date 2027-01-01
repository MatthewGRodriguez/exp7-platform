# JRender

Goal: render and animate our pipeline SVG scenes and interactions from a compact custom binary format (JRB). Wasm does parsing, tessellation, hit-testing, the state machine and timing. WebGPU draws. JS is limited to setup glue in one HTML file.

Status: Milestone 0, a feasibility pass plus a scaffold. It renders the room and a hover/press button in headless Chrome WebGPU.

```
compiler/jrbc.py      SVG subset + states.json -> .jrb   (Python 3.9+, stdlib)
format/JRB.md         the binary format + host ABI + measured sizes
runtime/              Rust crate -> wasm32-unknown-unknown core module (no wasm-bindgen, no WASI imports)
web/index.html        dev page (fetches ../src/jrender.wasm + room.jrb), 35 JS lines of setup glue; serve exp7-jrender/ and open /rust/web/index.html
tools/build_dist.py   -> dist/jrender.html: ONE self-contained file (wasm + jrb gzip+base64 inline)
samples/              room.svg, ui_slab.svg (pipeline2 parts.svg), states.json (pipeline2 stage 01)
```

## Commands (plain ASCII)
```
python3 compiler/jrbc.py samples/room.svg --states samples/states.json -o samples/room.jrb
cd runtime && cargo build --release --target wasm32-unknown-unknown && cd ..
cp runtime/target/wasm32-unknown-unknown/release/jrender.wasm ../src/
cp samples/room.jrb web/
python3 tools/build_dist.py
cd runtime && cargo test --release && cd ..
```

- Building the runtime needs rustup plus the wasm target. On this Mac Rust is not installed yet; see PLAN.md, "Mac setup". The prebuilt `../src/jrender.wasm` and `dist/jrender.html` are committed, so you can view the result without Rust.
- To view: open `dist/jrender.html` in Chrome or Safari 26 or later. It is a single file with no server needed.
