# WASI 0.3 component loading paths (demo-usable)

Two real hosts for the **same** `wasm32-wasip3` artifacts (not wasip2, not bare `WebAssembly.instantiate` of the component):

## A. Wasmtime 51 + `wasmtime_wasi::p3` (authoritative multi-call)

Used by `host_multitick`, `host_jr_compare`. Runs full component exports across ticks; links `wasi:*@0.3.0`.

## B. jco transpile + `@bytecodealliance/preview3-shim` (JS/Node / future demo)

```sh
jco transpile artifacts/sm_pose_wasip3.wasm -o loader/js_out/sm_pose
npm i @bytecodealliance/preview3-shim
node --experimental-wasm-jspi loader/run_sm_pose.mjs
```

Transpile imports **`preview3-shim`** and keeps `wasi:*@0.3.0` strings. Requires **JSPI** (`WebAssembly.Suspending`) in the JS engine (Node flag above; Chrome JSPI where enabled). WebGPU/canvas/IME stay host DOM — this path only loads the compute component.

Do **not** use bare `WebAssembly.instantiate` on the component binary (expected reject). Do **not** substitute preview2-shim / wasip2.
