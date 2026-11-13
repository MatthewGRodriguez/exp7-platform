# Indexed draw-list core and frame budget

Branch `dl-index`, 2026-11-10. Changes `runtime/src/dl.rs`, plus one line each in `runtime/src/lib.rs` and the host
(`web/jrender.classic.js`). The draw-list format, the patch format and every existing `jrd_*` export behave as before.

## Why

Every scroll step, patch, hover hit test and insert walked the whole scene:

- `sweep()` (runs after every scroll, resize and patch) checked every node.
- `hit()` checked every node in reverse paint order.
- A structural patch re-walked the paint order, rebuilt the draw ranges from it, and summed every node's slot.
- `new_node()` scanned for a free slot, so loading n nodes was O(n²).
- `groups_update()` walked every child of every group to find the subgroups.

Growing the vertex list by appending also set `F_REALLOC`, so the host uploaded the whole list again. On a Board scroll
that was 2–3 MB per wheel step.

## What changed (same output)

- **Spatial index.** Nodes are filed in 512 px buckets by content-space y within their group. Very tall nodes go on a
  per-group list and hidden nodes on their own list. The index is updated whenever a node's bounds change.
- **`sweep()`** looks only at tessellated nodes plus lazy nodes filed near a group's clip. It applies the old per-node
  rule in paint order.
- **`hit()`** looks only at nodes filed at the point, in groups whose clip holds it. The topmost match wins, as before.
- **Paint rank** is a sparse u64. Inserted nodes get ranks between their paint-order neighbours. The whole order is
  renumbered only when a gap runs out, and removals need nothing.
- **Resident and empty-node sets** replace the paint-order scans in `patch()`. Draw ranges are rebuilt from the resident
  set once, when read.
- **Free node and group slots** are kept in ordered sets, and the lowest free one is taken, as before.
- **`compact()`** re-measures a node only if its items changed or a font was added since it was last measured.

Parity: each of these traces was replayed through the old and new core, and every host-visible output was compared after
every op. The outputs compared were vertices, draw ranges, dirty ranges, group table, uniforms, events, return values,
flags and hit results. All were byte-identical. The traces:

- the Exp7 1.8.36 app, recorded in the browser: 7 scenes, 516 ops, Board scrolling and hover
- synthetic boards of 1k, 10k and 100k rows, with patches, field inserts and removes, hovers and wheel steps at three depths

The replay tools are in `tools/dl_replay/`.

## Host-visible changes

1. **Appending no longer sets `F_REALLOC`.** The appended slot is already in the dirty ranges, so a host whose buffer is
   large enough uploads only what changed. A host that has to grow its buffer still uploads in full. The drawn output is
   unchanged.
2. **Opt-in frame budget.**
   - `jrd_budget(h, verts)` sets the budget. 0, the default, keeps the old behaviour.
   - With a budget on, a sweep always tessellates nodes that touch the visible clip. Nodes that are only in the
     off-screen margin (half a screen) are tessellated while the sweep stays under the vertex budget. The rest stay lazy,
     and `jrd_flags` reports `F_PENDING` (256).
   - `jrd_work(h, verts)` continues the remaining margin work (0 means all of it) and returns `jrd_flags`.
   - Tested: the visible triangles are identical to an unbudgeted scene at every step, even with a 300-vertex budget.
     After `jrd_work(h, 0)`, everything within half a screen of the clip matches. See `runtime/tests/dl_index.rs`.
3. **Host (`jrender.classic.js`).**
   - Buffer growth without `F_REALLOC` copies the old buffer on the GPU (`copyBufferToBuffer`) and then uploads only the
     dirty ranges.
   - `Renderer.init({ budgetMs })` or `renderer.budget(ms)` turns the frame budget on. Each `draw()` spends about
     `budgetMs` on pending margin work and asks for another frame while some remains. The vertex budget adapts to the
     measured time.
   - Works with an older core, which is used exactly as before.

`dl.rs` now also compiles natively (`#[cfg(feature = "dl")]`; `jrd_mem_pages` stays wasm-only), so the DL core has native
tests and a replay harness.

## Measured (native, x86-64, same inputs; wasm is slower in absolute terms)

| 100k-row board (with field inserts) | before | after |
|---|---|---|
| load | 20.0 s | 0.22 s |
| wheel step | 2.6 ms | 0.07 ms |
| structural patch | 5.8 ms | 0.19 ms |
| hover hit test | 1.2–1.4 ms | 0.01 ms |
| uploads over the gesture (old host → new host) | 244 MB, 43 full re-uploads | 46 MB, 2 full re-uploads |

The recorded Exp7 Board trace uploads 72 MB instead of 294 MB. Its CPU time changes little because the demo board is small.

## Build

`sh tools/build_dl_index.sh` builds `web/jrender.wasm` the way `tools/build_runtime.sh` does: opt-level s, then
`wasm-opt -Oz` if it is installed, otherwise the cargo output is copied. The script prints the size and SHA-256.

`web/jrender.classic.js` was the host that Exp7 1.8.36 embeds, with the host changes above edited in by hand. Since
2026-11-13 it is the host Exp7 1.8.73 ships, so it also carries Exp7's later host changes; see "Exp7 host changes" below. Its
source, `jrender.js`, was not on this machine. Exp7's copy is newer than `wasi03/js_core_demo/original-jrender.classic.js`:
687 lines against 668, including alpha modes, scene hit policies and `pick()`.

## Exp7 host changes carried back (2026-11-13)

Exp7 changed the JS host after this tree's last copy. These changes are now in `web/jrender.classic.js`, which equals the host in
Exp7 1.8.73 (`exp7-platform` `598a099`) apart from that file's first-line build stamp. Nothing in `runtime/` changed.

| Exp7 release | Change |
|---|---|
| 1.8.43 (from Ash's review of 1.8.42) | `Items.rp`: a gradient colour on a rich-text run becomes the item's paint (one paint per item; the other runs keep their colours) |
| 1.8.43 | Gradients throw on a non-finite stop offset or parameter, instead of writing it as 0 |
| 1.8.43 | `Renderer.place`: a scene that reaches past the canvas edge writes its remapped uniform to a buffer of its own placement (`mapU`, freed by `dropMapU` on destroy), so two placements of the same scene no longer overwrite each other's uniform. `g.mapped` is gone |
| 1.8.43 | `TextField` at rest (single line, unfocused): shows the start of the value with an ellipsis inside the box instead of a scrolled value spilling out |
| 1.8.64 | `read()`: the pixel copy is encoded in the same submission as the draw (`_readBuf`), so it reads the frame just drawn |
| 1.8.67 | `resize()`: the backing size is clamped to the device's `maxTextureDimension2D` (default 8192), so a very tall canvas does not fail to configure |

Edit the host in `src/jrender.js` (the copy that is packed into Exp7) and copy it here; `tools/check_host_sync.py` checks the two match.

`web/jrender-images.js` is the JRDI host image layer (Exp7 1.8.4 onward; ABI in exp7-platform `docs/api/IMAGE-ABI.md`). It draws
textured circles in the renderer's own pass through `Renderer.overlay` and is not a wasm draw-list op. It was not in this tree before.

