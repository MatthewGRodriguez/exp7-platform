## M6 (2026-11-02) first-frame stage breakdown
- ?t (or window.__jrs) enables performance.now marks: text spawn decode compile instantiate device scene shader layout0 layout upload pipelines submit gpu_done presented. No cost without it.
- Pipelines via createRenderPipelineAsync, overlap layout; draw/tick gated on P.
- Test page v3: heavy probes (single-thread compare, SAB, DS, Worker, WebGPU probe) moved after first frame. v2's 5065 ms TTFF included ~3.1 s of harness single-thread compare.
- Pixel: 0 px vs M3 at 1280x800. jrender_ios cdf49dbc 123041 B; jrtest_ios d1a06c1b 134171 B.
- Next lever: tessellation (jr_resize ~555 ms no-JIT on box) in Rust hot loops.

# CHECKPOINT: JRender M5 decode speed + memory budget (Nov 2, 2026, CST)

## Why decode was ~50x slower on Matthew's Mac (Safari, data: URL)
- Reproduced on the box with JavaScriptCore (jsvu build 325431):
  - JIT on: 7 wasm streams 90 ms, scene 73 ms.
