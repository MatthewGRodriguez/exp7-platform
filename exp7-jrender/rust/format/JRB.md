# JRB v0: JRender Binary scene format

Little-endian. No strings at runtime: names live only in an optional, strippable section. The format is versioned and readers skip unknown sections. Reference reader: `runtime/src/jrb.rs`. Reference writer: `compiler/jrbc.py`.

## Header (16 B)
| off | type | field |
|---|---|---|
| 0 | u8[4] | magic `JRB\0` |
| 4 | u8 | version (0 or 1; v1 adds open subpaths, LAYERS, TIMELINE, DATA) |
| 5 | u8 | flags (bit0: has state table) |
| 6 | u16 | Q = quant steps per user unit (64, so 1/64 unit, about 0.06 CSS px at 1440 px wide) |
| 8 | f32 | viewBox width |
| 12 | f32 | viewBox height |

Primitives: `uv` is a LEB128 varint. `sv` is a zigzag varint. `f32` is IEEE little-endian.

Sections are repeated as `u8 tag, uv length, payload`.

## 1 PATHS: string-free path table
- `uv npaths`. Each path is `uv nsub`, then one record per subpath:
  - `uv nverbs`
  - verbs packed 2 bits each, LSB first: 0 line (1 point), 1 quad (2 points), 2 cubic (3 points)
  - points: start point, then each verb's points, all as `sv dx, sv dy` in Q units, delta from the previous point. The delta chain restarts at (0,0) for each path.
- Subpaths close implicitly (fill only).
- Identical paths are deduplicated: the room's left-wall group, which is drawn twice, is stored once.
- Curves stay as curves. The runtime flattens them at draw scale to a 0.2 device px tolerance, so detail scales with DPR and zoom.

## 2 PAINTS
- `uv n`. Each paint starts with `u8 type`:
  - type 0 (solid): `rgba8`
  - types 1 (linear) and 2 (radial):
    - 4 params as `f32`: linear `x1 y1 x2 y2`, radial `cx cy r 0`
    - `f32[6]` gradient matrix: the svg `gradientTransform`, with objectBoundingBox already resolved
    - `u8 nstops` (12 or fewer), then for each stop `u16 offset/65535` and `rgba8`
- Paints are evaluated per pixel in WGSL, with unpremultiplied sRGB interpolation, which is what SVG does.

## 3 NODES: layer and transform tree
- `uv n`, in preorder. Each node is `u8 kind, u8 flags, uv parent+1` (0 means no parent). If flags bit0 is set, an `f32[6]` local transform follows.
- Node 0 is the root.
- Nodes with no parent other than node 0 are defs, such as pattern tiles and `use` targets.
- Node kinds:
  - **0 group**: `u8 def`
  - **1 fill**: `uv path, uv paint`
  - **2 pattern fill**: `uv clipPath, uv tileGroup, f32[6] patternTransform, f32 tileW, f32 tileH`. The tile is clipped to its cell and to the clip path, and the runtime expands it into geometry. It is never rasterized into a texture, so there is no resampling blur.
  - **3 use**: `uv targetNode`

## 4 STATES: element state machine (from pipeline2 `states.json`)
- **Easings**: `uv ne`, then `ne` entries of `f32[4]` cubic-bezier, in order `out, inout, soft, overshoot, linear`.
- **States**: `uv ns`, then `ns` entries of `f32 lift(px), f32 tilt(deg), f32 scale, f32 opacity, u8 ring`. The ring is 0 none, 1 focus, 2 gold, or 3 caution.
- **Transitions**: `uv nt`, then `nt` entries of `u8 from` (255 means any), `u8 to`, `u8 event`, `u16 ms`, `u8 easing`, `u8 click_path`.
  - Events: 0 pointerenter, 1 pointerleave, 2 pointerdown, 3 pointerup/click, 4 focusin, 5 focusout, 6 keydown, 7 keyup, 8 cancel, 9 select, 10 dragstart, 11 drop.
- **Subjects**: `uv nsubj`, then for each subject `f32 x y w h r` (rounded-rect hit region and body in user units) and `u8 initial state`.
  - v0 has a single subject. v1 binds subjects to node ids, with any path as the hit region.

## 5 TIMELINE (v1)
`f32 dur_ms, uv n_eases, (f32 x1 y1 x2 y2)*, uv n_tracks, track*`; track = `str layer, u8 prop (0 rotateY deg, 1 scale, 2 opacity, 3 rotate deg), uv n_keys, (f32 offset 0..1, f32 value, u8 ease)*`.
Evaluated with CSS keyframe semantics (the ease of a key applies to the segment that starts at it). The coin's 8 s loop is the only looping timeline; it runs only while the tab is visible and not under reduced motion. There is no looping shine on glass.

## 8 LAYERS (v1)
`uv n, layer*`; layer = `str name, u8 flags, uv n_items, item*`; item = `u8 kind (0 nonzero fill, 1 even-odd fill, 2 stroke), uv path, uv paint, [kind 2: f32 width, u8 cap, u8 join]`.
Layers are what rigs (coin, fish) transform per frame. Note: layer names are strings at runtime in v1 (rigs look layers up by name); a later version can swap them for indices.

## 9 DATA (v1)
`uv n, (str name, u8 type, payload)*`; type 1 = string, otherwise `uv count, f32*`. Rig constants (perspective, fish skeleton, turn keys, sizes) live here.

## v1 path change
In PATHS, each subpath's verb count is stored as `nv << 1 | closed` so strokes can be open.

## JRBX bundle
`"JRBX"` then repeated `u8 role (0 room, 1 coin, 2 fish), u32 LE length, JRB bytes`. A role can be left out; the sample `web/scene.jrbx` has a room and a fish. The runtime accepts a plain JRB or a JRBX.

## 6 HIT (reserved)
Path-based hit regions. In v0 they live inside STATES.

## 7 NAMES (optional, debug)
Newline-joined node names. The runtime skips this section, and `jrbc.py` writes it only with `--names`.

## Host ABI (core wasm exports; no wasm-bindgen, no WASI imports)
| export | purpose |
|---|---|
| `jr_alloc(n)` | gets a pointer to an n-byte input buffer; the host copies the `.jrb` bytes there |
| `jr_init(w, h, dpr, reduced)` | parses and tessellates; returns 0 on success |
| `jr_resize(w, h, dpr)` | handles a resize |
| `jr_pointer(kind, x, y)` | pointer input; kind is 0 move, 1 down, 2 up, 3 leave |
| `jr_reduced(on)` | switches reduced motion |
| `jr_frame(t_ms)` | advances animation |
| `jr_visible(on)` | page visibility; hidden stops time (coin pauses, fish freezes) |
| `jr_seek(ms)` | test only: sets the coin timeline time |
| `jr_ptr(k)`, `jr_len(k)` | buffer access: 0 static vertices, 1 dynamic vertices, 2 paints (20 vec4 each), 3 uniform, 4 WGSL source, 5 layer table (20 f32 per layer), 6 draw list (u32 x4: kind, first, count, 0) |
| `jr_aspect()` | aspect ratio of the scene |

- Return bits from the input and frame calls:
  - 1 static dirty, 2 dynamic dirty, 4 paints dirty, 8 uniform dirty
  - 16 needs a frame or is animating
  - 32 cursor changed, 64 cursor is a pointer, 128 layer table / draw list dirty
- The host only requests `requestAnimationFrame` while bit 16 is set, so an idle scene does zero work.
- Vertex layout (v1, 32 B): `f32 x, f32 y` (user units), `u32 id = paint | layer << 20`, `f32 alpha`, `f32 ex, ey` (stroke extrude direction), `f32 hw` (stroke half width), pad.
- Draw-list kinds: 0 static direct, 1 nonzero fill, 2 even-odd fill, 3 stroke (1-3 are stencil-then-cover), 4 dynamic direct.

## Measured sizes
These were measured, not estimated, with compiler commit 1.

| scene | SVG raw / gz / br | JRB raw / gz / br |
|---|---|---|
| room (`room.svg`, plus button states in JRB) | 9,961 / 3,323 / 2,824 | 6,762 / 3,335 / 2,825 |
| UI slab (pipeline2 `parts.svg`, cubic rrects, plus states) | 2,620 / 820 / 673 | 1,133 / 524 / 512 |

- Raw size drops 32–57%.
- After gzip or brotli, the room ties with SVG, because the SVG's repeated chip text compresses very well. The UI slab wins by 24–36%.
- The JRB room also carries 394 B of state table that the SVG does not have.
- Next wins, listed in PLAN M1: per-path Q (the tile chips are integer, so Q=1 would save about 1.2 KB), 1-byte palette indices for repeated solids, and delta-coded pattern matrices.

## Dist container (M3): no gzip anywhere
`dist/jrender.html` is one file with no outer compression. Everything except a ~1.4 KB plain bootstrap is coded with **JRP**, our own codec:
- **JRP stream:** `u32 length` + arithmetic-coded body (12-bit probabilities). Model: lpaq-style bitwise context mixing, integer-only so the encoder (`pack/`, native) and the decoder (stage0 wasm) agree bit for bit. 9 hashed contexts (orders 0-4, 5, 6, a stride-4 lane, sparse) plus a match model (min 6, 2^18 hash). Two mixers and an order-1 APM. Tables are 2^18 entries per context (~9.4 MB transient, freed by `reset()`). Every payload is roundtripped at build time (`jrpack c` asserts decode(encode(x)) == x).
- **stage0:** `pack/` built `no_std` for wasm32, with no allocator. Exports `buf`, `unpack`, `len`, `reset`, `memory`. Profiles (env `JRP_PROFILE`): `fast` (default, opt-level 3, 7,585 B) or `small` (opt-level s, 3,855 B, about 30 ms slower unpack in Chrome).
- **b7 text:** bytes are stored as 7 bits per ASCII char inside `<script type="text/plain">`. The 7-bit values 0, 13 and 60 (NUL, CR, '<') ride in one char `0x100 + (k<<7) + next7`. Lengths are passed explicitly.
- **Blob (`#p`):** `u8 N`, `N x u32` stream lengths, then N JRP streams:
  0 page glue JS, 1 wasm without the code-section body, 2 code opcodes, 3 local indices (0x20-0x24), 4 memargs (0x28-0x3e), 5 call targets (0x10/0x11), 6 constants (0x41-0x44), 7 misc (function count, body sizes, locals, other immediates), 8 scene (JRBX).
  - The wasm split is lossless and byte-for-byte: immediates keep their original LEB bytes.
  - `tools/wasm_unsplit.js` (shipped inside payload 0) rebuilds the code section; the build checks it in node against the original wasm.
  - The split saves 2.5 KB over one stream. Splitting ops from all immediates was worse (36.3 vs 33.9 KB), so immediates are split by kind.
- **Bootstrap:** decodes `#s` and instantiates stage0, decodes payload 0 and runs it as an async function with `un(i)`. The glue starts `WebAssembly.compile` on the rebuilt wasm, then unpacks the scene while it compiles.
- **Rejected (measured):** a byte-plane transpose of the scene (+21%, since the stride-4 context already models it), a names-to-ids string table, path predictors, and one shared stream for wasm+scene (+0.3 KB).
