## M7 (2026-11-02) faster geometry + lighter decoder model
- Geometry (runtime): flatten without per-sample allocations (same ops, same order), pattern fill reuses tile chips per tile,
  precomputed winding signs, ping-pong clip buffers, per-cell skip of clip edges that cannot cull. Buffers bit-identical
  (hash of all host buffers at 1024x570.5@2, 800x446@2, 390x700@3, 1280x800@1 unchanged).
- Renderer wasm now opt-level s (tools/build_runtime.sh; run it before build_dist). jsc --useJIT=0: init 189->54 ms, resize 589->179 ms.
- JRP model: 9 -> 7 contexts (orders 5, 8 dropped), tables stored xor 1<<31 so init is memory.fill. Ratio: -0.07% 1x,
  -0.2% scene 10x/50x, +0.07%/+0.38% wasm 10x/50x. Decode sum no-JIT ~-15%.
- Chunk policy by size (CAP 2 MiB raw per chunk, <=4 chunks of >=24 KB, ratio guard max(1%, 1 KB)); reproduces {2:2, 8:4}.
- Workers: up to 6 (hardwareConcurrency-1). Test page v4.
- Pixel: 0 px vs M3 at 1280x800. jrender_ios 3924c828 124853 B; jrtest_ios 0174738e 135988 B.

## M6 (2026-11-02) first-frame stage breakdown
- ?t (or window.__jrs) enables performance.now marks: text spawn decode compile instantiate device scene shader layout0 layout upload pipelines submit gpu_done presented. No cost without it.
- Pipelines via createRenderPipelineAsync, overlap layout; draw/tick gated on P.
