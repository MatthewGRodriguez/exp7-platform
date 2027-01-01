# DL replay harness

Replays a JRender draw-list trace through the `jrd_*` ABI and writes a per-op digest of what a host sees.
Build it twice, once against a baseline runtime copy and once against this one, and compare the digests.

- `main.rs`: the harness. Build it as a bin with a path dependency on the runtime (feature `budget` enables `--budget N`
  and `--drain` with a runtime that has `jrd_budget`). Usage: `replay <trace.bin> <font0.jrf> <font1.jrf> <digest.txt>
  [--newhost] [--budget N] [--drain] [--reps R] [--quiet]`.
- `trace2bin.py`: converts a browser trace (JSON from hooking `DLScene.prototype` load/patch/resize/pointer/wheel/scroll/
  hit/compact/free/dragThreshold/key and `Core.prototype.createScene`) to the binary format.
- `synth.py N out.bin [--noslab]`: synthetic board of N rows with a scroll, hover, field-insert and parallax gesture.
- `cmpdraw.py a b [fields]`: compares two digests on drawn output only (`canon`, or `vis` for on-screen triangles).
- `dlinfo.py trace.json`: summary of the draw lists and patch ops per scene.
