# WASI 0.3 migration (JRender) — stages 1–2

**WASI 0.3 only** (`wasm32-wasip3`). Not wasip2.

## Stage 1 — pose mixer
- `sm_pose_component/` → `jrender:sm-pose/mixer@0.1.0`
- `host_multitick/` multi-tick Wasmtime p3 — PASS

## Stage 2 — tessellation Host ABI + geometry parity + JS loader
- `jr_component/` → `jrender:runtime/runtime@0.1.0` wrapping real `runtime::host` (load/frame/buf)
- `host_jr_compare/` — wasip3 component **byte-identical** buffers vs `jrender_core_twin.wasm` on `ui_slab.jrb` and `room.jrb`
- `loader/` — jco + **preview3-shim** path (JSPI) for demo-usable JS host

## Toolchain
rustc 1.101.0-nightly · wasm-tools 1.263.0 · Wasmtime 51.0.0-rc.1 · jco 1.41.0 · preview3-shim

## Host glue forever
WebGPU / canvas / rAF / DOM TextField — not in WASI.
