# Changes

## 2026-11-13 — initial extract from exp7-platform 1.8.73

- Source: `MatthewGRodriguez/exp7-platform` `598a0999511a0b1597bdd40ee67193e9f6823bd5` (`origin/main`).
- Lean HTML SHA-256 `36e30e6c98769dadcaaf64cc5d66e3151cdf9a623091d3d9fa3cf500bb8659dc`, matching `release.json`.
- Populated `src/` only from the live embedded JRender JS, basE91 wasm/fonts, and shaders derived from the boot path (wasm slot 6 and the JRDI string array).
- `tools/extract.py --verify` reproduces `src/` byte-for-byte.
- `tools/pack.py --verify-identical` writes a lean HTML byte-identical to that revision.
- Original compilable Wasm source was not found; it is not included.

## 2026-11-13 — add Rust runtime source under rust/

- Imported path-filtered history from Matthew's Mac repo `~/Home/Dev/JRender` HEAD `58e98cba54b69ea6e96003ba9949808369aedb8f` (branch `dl-index`, no remote). Tracked files were clean; untracked evidence tarballs were not imported.
- The full repo was too large for a complete bundle (working tree ~17 GB, `.git` 975 MB, huge tracked `scheduler_v*` audit logs). The import keeps renderer source dirs only. Filtered tip `b4b8f6dbe5a5893ba1db2ba4e7d174958cf0e095` (13 commits; hashes rewritten by the filter).
- Rebuild with rustc 1.99.1 (`58cf8f9c35b355199727627d07ae34a4e2846d67`), `wasm32-unknown-unknown`, and `wasm-opt` version 133 via `rust/tools/build_dl_index.sh` produced a wasm byte-identical to live 1.8.73 (`7a384729...`, 283,095 bytes).

## 2026-11-13 — Exp7 JS host changes carried into `rust/web/`

- `rust/web/jrender.classic.js` was the host Exp7 1.8.36 embedded. It now equals the live host `src/jrender.js` (Exp7 1.8.73) minus that file's one-line build stamp, so Ash's tree carries the host changes Exp7 made in 1.8.43, 1.8.64 and 1.8.67. The list is in `rust/runtime/DL-INDEX.md` ("Exp7 host changes carried back").
- Added `rust/web/jrender-images.js` (JRDI host image layer, Exp7 1.8.4 onward), a copy of `src/jrender-images.js`.
- No Rust, WGSL or wasm change. `src/` is unchanged, so `tools/pack.py --verify-identical` still reproduces 1.8.73.
- README: added "JFEngine acceleration": its backends (webgpu > wasm-simd > wasm > js), what Budget actually uses (synchronous wasm-SIMD), measured speed, and that `JFExp6GPU` makes its own GPUDevice separate from JRender's shared one.
- From Ash's review of PR #1: `tools/check_host_sync.py` fails when `rust/web/` and `src/` copies of the host drift; the README says to edit `src/`; the stale "generated from jrender.js by build_classic.py" header of `jrender.classic.js` is replaced.

## 2026-11-13 — test page

- Added `testpage/index.html`: the real Budget journal views (Home, Day schedule, Alternatives, Requirements) drawn with the renderer in `src/`, at 390×844 or 840 wide. The other scripts come from the exp7-platform lean HTML at the manifest revision (or `?lean=`). Sample data is in memory only.
- README: "Test page" section. No change to `src/`, `rust/` or `tools/`.

## 2026-11-14 — design system tests (phase 1)

- Added `tests/`: layer 1 (static) and layer 2 (bounds) of the Exp7 design system's tests, and the phase 1 parity check of Budget Home against 1.8.76. They run in Node against an exp7-platform lean HTML (`node tests/run.mjs`), with no GPU. See `tests/README.md`.
- No change to `src/`, `rust/`, `tools/` or the test page.

## 2026-11-14 — fuller journal font (exp7-platform 1.8.78) and glyph tests

- `src/fonts/jr-font-ss3.jrf` and `jr-font-ss3-semibold.jrf` are now 1.8.78's fuller Source Sans 3: every Latin-1 and Latin Extended-A letter and more, 687 characters each (was 120). The 120 old glyph records are byte-identical and the header (upm 1000, ascent 1024, descent -400) is unchanged. The manifest entries for these two files carry the new size and hash and a note; their HTML offsets still describe 1.8.73, so `extract.py --verify` against 1.8.73 reports these two files until the next full re-extract.
- `tools/jrf_font.py`: reads and writes JRF v1, and `extend` adds glyphs from TrueType sources to an existing JRF without touching its glyphs. Source used: Source Sans 3 3.052, the Google Fonts build (`@fontsource/source-sans-3` 5.3.1 `latin`, `latin-ext` and `vietnamese` files), the build the 120-glyph embed came from. SIL Open Font License 1.1.
- `tests/glyphs.mjs` and the `accents` fixture (see `tests/README.md`). On 1.8.77 the new checks fail as they should: Home stops with `GLYPH_MISSING` on "Crème brûlée".

## 2026-11-15 — group transforms on the GPU and wrap baselines (branch `ash/group-xform-baselines`)

- Matthew approved this renderer change on Nov 15. It changes `src/` and the wasm, so `src/` no longer matches the exp7-platform lean until it ships there.
- Each group record grows from 32 to 48 bytes: the translation and clip words stay where they were and a 2x2 matrix follows. The vertex shader applies it. New host calls `setGroupTransform`, `retessGroup` and `groupScale` on a scene; new exports `jrd_group_xform`, `jrd_group_retess` and `jrd_group_scale`.
- Setting a transform does not retessellate. Hit tests and event coordinates use the inverse. Rotation or shear is refused on a group with child groups, and a patch that would add a group under a rotated one is rejected (-4).
- `jrd_wrap` takes a line height and returns top and baseline per line (6 words). `core.wrap()` lines have `top` and `baseline`, equal to `richLayout()` for one run.
- Rebuilt with rustc 1.99.1 (`58cf8f9c3`), `wasm32-unknown-unknown` and wasm-opt 133 through `rust/tools/build_dl_index.sh`: 292,569 bytes, sha256 `daace57d21c6f2a27c214b6880e6be875b61e697e897be1d1fb1642d63614514`. Same toolchain that reproduced 1.8.73 byte for byte. `src/shaders/jrender.wgsl` re-derived with `tools/extract-wgsl.mjs`.
- With identity transforms, every draw list, group offset and clip, and hit result matches the 1.8.73 wasm byte for byte (synthetic corpus and 115 Budget views). On SwiftShader WebGPU on the box, the drawn pixels also match exactly.
- New tests: `xform_tests` in `rust/runtime/src/dl.rs`, the `xform` layer in `tests/` (now in the default run), and `tests/gpu/xform.html`. `rust/runtime/tests/dl_index.rs` reads the 12-word group records.
## 2026-11-15 — Reference: overlay view-store builder

- Added `tools/reference/build_store.mjs`, the view-store builder from the Nov 9 overlay packet, with a README explaining that it packs hand-written view modules into JRVP v1 (it does not compile SVG). Reference only; nothing runs it.

## 2026-11-21 — the Exp7 circuit language (exp7-platform 1.8.97)

- `rust/lang`: the Exp7 circuit language v1, Verse-like with `<decides>` failure built in (exp7-platform
  `docs/circuit-language.md`), in Rust with no dependencies, compiled to WebAssembly with no imports. 14 Rust tests.
- `rust/tools/build_lang.sh` builds `rust/web/circuit.wasm` (rustc 1.97.0, wasm-opt 123; rebuilds byte for byte, sha256
  `55836ec5f927e85ab78861af8a91bcc39a3d8e1143cce0c115bbe2f85ce7da97`, 154,001 bytes).
- `tools/embed_lang.py` puts it into a lean HTML as `circuit-wasm` (basE91); `--check` compares.
- `tests/layer-lang.mjs`, in `run.mjs`'s default list as `lang`. No change to `src/` or the renderer.


## 2026-11-22 — frame scheduling, loop poses, elliptical gradients, tile paint (branch `ash/frames-loops-paints`)

- Matthew asked for the four renderer items in Claude's 1.8.119–1.8.122 botnotes entries as one PR ("fix all with one pr and no need of my input", Nov 22). It changes `src/` and the wasm, so `src/` does not match the exp7-platform lean until it ships there. The lean and exp7-platform are not touched.
- **Frames.** One shared requestAnimationFrame for every renderer and `JRender.frame` callback, asked for only while something waits. `Renderer.draw()` coalesces: one present per task or shared frame, and a change followed by `draw()` asks for no frame. `present()` draws now. New `JRender.frame(cb)` and `JRender.frameStats()`. Cause of what Chrome showed at 1.8.122:
  - **About 60 rAF/s idle:** the lean's `Slabs.ask()` (lean line 6313, `slab-config` ambient enabled). It asks for a frame every frame. Measured: 180 of 182 idle rAF in 3 s.
  - **About 120 with a loop:** the old host. `Patch.replace` in `playView`'s rAF step asked for a second rAF, and the step's `draw()` presented at once. Measured on the 1.8.122 lean in headless Chrome: 121 renderer rAF + presents for 60 loop steps, now 0 renderer rAF and 61 presents.
- **Loop poses.** A group's opacity (fade = 1 − opacity in group word 2, 0 by default) and an own translation. `scene.setGroupPose(gid, m, origin, t, opacity)`, `setGroupOpacity`, `groupOpacity`, `Patch.pose` (GPOSE 0x2B). No retessellation and no vertex upload. Exports `jrd_group_pose`, `jrd_group_alpha`, `jrd_group_get_alpha`.
- **Gradient transforms.** PAINT kind bit 0x100 carries a 2x3 gradient transform. `JRender.ellipse(cx, cy, rx, ry, stops, { angle, spread })`, and `{ transform }` on linear, radial and conic. Without the bit, the encoding is byte-identical.
- **Tile paint.** TILE item op 12 and `dl.tile(nx, ny, dx, dy, fn, paint?)`: k items drawn nx × ny times as one item. The list is smaller, but the vertex count is unchanged.
- **Build.** Rebuilt with rustc 1.99.1 (`58cf8f9c3`), wasm32-unknown-unknown and wasm-opt 133 via `rust/tools/build_dl_index.sh`: 299,098 bytes, sha256 `815aff381b9ebac168e8f954433c17447e8c55ce04058e623e9906bf6578dd55`. `src/shaders/jrender.wgsl` re-derived with `tools/extract-wgsl.mjs`. The host is synced to `rust/web/jrender.classic.js` (`tools/check_host_sync.py`).
- **Byte-identity.** With the new features unused, draw lists, group tables and hits are byte-identical: the `xform` layer still matches 1.8.73 for the corpus and 115 Budget views, and `paints` checks the builders against the 1.8.122 host.
- **Tests.** New `frames` and `paints` layers (in the default run), `pose_tile_tests` and paint transform tests in Rust, `tests/gpu/paints.html` and `tests/gpu/run.mjs`. Not checked on Matthew's Mac.

## 2026-11-22 — Exp7 1.8.123 ships `src/` (branch `claude/project-thread-12qizq`)

- Matthew's "Yes, fix those" (Nov 22): the idle redraw and loops on #50's poses. exp7-platform 1.8.123 packs `src/` unchanged into its lean (`tools/pack.py --verify-identical` against that lean is byte-identical), so `src/` matches the lean again. No change to `src/`, `rust/` or `tools/`.
- **Tests.** New `idle` layer (`tests/idle.mjs`, in the default run): the lean ships `src/jrender.js` with `JRender.frame`, `frameStats` and `Patch.pose`; the slabs never sleep past a ring step (`Slabs.prototype.wait`, 400 made-up pointers, clocks and offsets) and `next()` sleeps at rest. The art layer drives the loop units on a real scene: poses as `Exp7Art.unit` says, a node transform folded into the poses (group table equal to `setGroupPose`'s), a hover refill, and a diff that removes them; its Home player checks are now one patch of poses a frame. `tests/gpu/lean.mjs` opens the lean in headless Chrome: idle frames, posed loop pixels and tap targets against the old redraw, frames and presents for a 2 s loop. All three fail on the 1.8.122 lean. `layer5-states` gives its stub Home the layouts `Home.paint` would.
- **Tiles loop too** (Matthew, "Let tiles loop too"): layer 1 checks a looping tile piece passes, more than 256 moving runs at its largest is refused, a 2 x 2 tile node is cut into one run a tile and each tile's part is posed about its own pivot to the frame `Exp7Art.frame` draws; `tests/gpu/lean.mjs` compares a 6 x 2 looping tile piece's pixels. A loop in a nine piece is still refused.

## 2026-11-22 — the test page draws art again; provenance re-extracted at 1.8.124 (branch `claude/project-thread-1p2035`)

- Matthew's "Fix those two notes" (Nov 22), for Ash's note that the test page ran the lean's data blocks as scripts.
- **Test page.** `testpage/index.html` ran every `data-exp7-shared` block but the renderer binaries as a script, so the four
  `type="text/plain"` blocks (`circuit-wasm`, `art-budget-journal`, `art-exp7-views`, `art-exp7-chrome`) threw a SyntaxError
  each and the lean's scripts found no art pack (`ART_MISSING`) and no circuit module (`CIRCUIT_FAILED`). The new
  `testpage/shared.js` decides per block: scripts run, data blocks go into the page as the same tags (type, id, data-enc,
  text) in page order, the renderer blocks still come from `src/`. Nothing is substituted for a block that is missing.
- **Provenance.** `tools/extract.py` against exp7-platform main `19eb594` (1.8.124) gives a `src/` byte-identical to this
  one, so only `provenance/manifest.json` and the README's provenance section change. The page's default lean is now
  1.8.124 (it was 1.8.73, which has no art blocks), and its status line says the renderer is identical to that extract.
- **Tests.** New `testpage` layer (`tests/testpage.mjs`, in the default run). It fails on main's page (no `shared.js`).
- **Chrome on Matthew's Mac** (Browser 1, dpr 2, made-up data in memory): the old and new page side by side on the 1.8.124
  lean, `src/` bytes matching the manifest. Old: 4 SyntaxErrors, 54 failure records (`ART_MISSING`, `CIRCUIT_FAILED`), no
  art. New: "No errors.", Budget's art pack assigned, `Exp7Lang` ready, no failure records; Home, Day schedule,
  Alternatives and Requirements drawn with none. Nothing was stored.


## 2026-11-26 — projective group matrices, rotation on groups with child groups, exact clips (branch `ash/projective-groups`, not shipped)

- For the Exp7 composer gizmo (brief bmwy1jyjnxx; Matthew: "Groups that rotate too, make the JRender change for me to merge").
- `scene.setGroupMatrix(gid, h)` / `jrd_group_matrix`: a row-major 3x3 per group (skew, distort, perspective), GPU-applied, no retessellation; `JRender.quadMatrix(rect, corners)`.
- Rotation and shear on groups with child groups (the -3 and -4 rules are removed); child clips under rotated, sheared or projective parents are exact (GPU fragment test through the parent's inverse map, mirrored in `hit()`).
- Group record grows from 48 to 128 bytes (words 0..11 unchanged); the shader outputs w for projective groups and is otherwise the same arithmetic.
- `groupScale` / `retessGroup` account for perspective stretch.
- Byte-identity with the features unused: `xform` parity against 1.8.73 (corpus and 115 Budget views, dpr 1 and 2) passes.
- Build: rustc 1.99.1 (`58cf8f9c3`), wasm32-unknown-unknown, wasm-opt 133 via `rust/tools/build_dl_index.sh`: 302,784 bytes, sha256 `7df86ff6fb781a1dc69b63f2f94d6efa6954ae6fd8427db3d3de5e581a3753f0` (main still rebuilds to `815aff38...` byte for byte with the same toolchain).

## 2026-11-29 — the circuit language takes Verse's surface syntax, phase V1 (branch `claude/project-thread-t27dhb`, Exp7 1.8.125)

- Matthew: "Start V1 just note we will have even more strict fail first and carry on philosophy than the official verse". Gap list and plan: the project's `exp7-verse/verse-gap-plan.md`, from Epic's Book of Verse (CC0). No Epic code or tests are copied; the tests are written for Exp7.
- `rust/lang`: `=` and `<>` (`==` and `!=` fail to parse); `not` is a prefix beside `-`, and the checker refuses `not` used as a value in a comparison or arithmetic (`NOT_OPERAND`); `<# #>` block comments, nested and across lines, blanked by `lex::blank_comments` before declarations are split, so lines and columns stay put and an unclosed one leaves out only its declaration; `array{}` (`[a, b]` fails to parse); lists join with `+`; `.Length` on a list, record or text; `for (I -> X : L)`, `for (I := A..B)`; `first(...) { }`, a failure context that fails with `NONE`; text with `{X}` (lexed and parsed where it sits, numbers and text only, one line, `{}` and `<#` refused, at most 16 deep).
- Built-ins: Verse's `Min Max Abs ToString` and failable `Floor[] Ceil[] Round[] Int[]` (`Round` ties to even, `Int` toward zero, all four fail past 2^53); Exp7's library as `Clamp01 Sum Keys AsNumber[] AsString[] AsArray[]`. The old names are unknown functions.
- Bounds: every pass of a `for` or `first` counts a step; a range longer than 200,000 numbers is refused before it starts; a range's ends are whole numbers within 2^53.
- `circuit_version()` is 2. `rust/lang/tests/lang.rs`: 21 tests, rewritten in the new syntax, with new ones for each V1 form and for the old spellings failing.
- Matthew (2026-11-29 08:47 CT): "the will fail no hint (strict fail and carry on)". Old spellings fail like any other mistake: no error names the new spelling (no "written as" for `==`, `!=`, `[`, the old names, `first[...]` or a `for` missing `..`), and `NOT_OPERAND` says why without saying what to write. `tests/layer-lang.mjs`: 40 checks, its circuits in the new syntax and six for V1 through the module the lean carries.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 via `rust/tools/build_lang.sh`: `rust/web/circuit.wasm` 164,583 bytes, sha256 `48b8023d1109515552e642fb9f66f862a356d8ce4b85ccfe4527b7038f3a2c5e`, embedded in the exp7-platform 1.8.125 lean by `tools/embed_lang.py`.

## 2026-11-29 — the circuit language takes Verse's declarations, phase V2 (branch `claude/project-thread-t27dhb`, Exp7 1.8.126)

- Matthew: "Start V2", with the V1 rules: stricter than official Verse about failing first and carrying on, no hints, no defaults anywhere ("I don't want any defaults / fallbacks"). No Epic code or tests are copied; the tests are written for Exp7.
- `rust/lang` declarations: `Name(X, ?N)<effects> = Body` (a function) and `Event.Subscribe(Handler)`. `score`, `fn`, `on` and `when` are no longer keywords, so the old forms fail to parse with a plain "expected ..." message.
- Effects (`check::effects`): exactly one of `<computes>`, `<reads>`, `<transacts>`, plus `<decides>` when the function can fail, each once, in any order. No default effect (Verse's is `<transacts>`); `<writes>`, `<allocates>`, `<suspends>`, `<converges>` and `<predicts>` are refused. A `<computes>` function can't read `@`, only `<transacts>` may use ops, and a call to a function with a larger effect is refused. All `EFFECT`.
- Failure contexts as Verse has them: only a `<decides>` body is one (no more score bodies or rule bodies as contexts). An op in a function without `<decides>` sits inside an `if`.
- Named parameters `?N`, after the positional ones; `F(1, ?N := v)` at the call. Every one is given, once (`ARITY`: "?N isn't given", "?N is given twice", "F has no ?M"); built-ins take none; `?N = 1` doesn't parse.
- Subscriptions: the handler is a `<transacts>` function of the circuit (`EFFECT`, `UNKNOWN_FUNCTION` or `CALLS_LEFT_OUT` otherwise); an event has each handler once (`NAME_TAKEN`). `fire` runs the handlers subscribed to the event in file order, each alone, binding parameters (named ones too) by name from the arguments; the line reported is the subscription's. A handler is `done` or `failed`: `skipped` is gone with `when`. `score` runs any `<computes>` or `<reads>` function; a `<transacts>` one is `UNKNOWN_SCORE`.
- Messages say what is wrong and nothing more: `FAILABLE_OUTSIDE` is "X can fail outside a failure context", `CALL_BRACKETS` "F can fail and is called with parentheses", `NOT_OPERAND` "the value of not is used in a comparison or arithmetic". `OP_OUTSIDE` and `OP_IN_WHEN` are gone (an op outside `<transacts>` is `EFFECT`).
- `check` answers `{kind:"function",name,line,params,named,effects,decides}` and `{kind:"subscribe",name,line,event,handler}`. `circuit_version()` is 3. `rust/lang/tests/lang.rs`: 25 tests, rewritten in V2 syntax, with new ones for effects, named parameters, subscriptions and the old declarations failing.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 via `rust/tools/build_lang.sh`: `rust/web/circuit.wasm` 170,891 bytes, sha256 `489c375956056d79a2333ad64b15c019f337581f2ef71c7b8b9d35f26242d4ff`, embedded in the exp7-platform 1.8.126 lean by `tools/embed_lang.py`.
- `tests/layer-lang.mjs`: its circuits are in V2 syntax; nine new checks run V2 through the lean's module and host (old `score` and `on` failing with no hint, effects and named parameters refused at load and recorded, `check`'s listing, named arguments at a call and from a score's arguments, a `<transacts>` function refused as a score, a subscribed handler running). 49 checks.

## 2026-11-29 — the circuit language takes Verse's state, phase V3 (branch `claude/project-thread-t27dhb`, Exp7 1.8.127)

- Matthew: "Start V3", with the V1 and V2 rules: stricter than official Verse about failing first and carrying on, no hints, no defaults, old forms just fail. No Epic code or tests are copied; the tests are written for Exp7.
- The atlas is the named value `Atlas`: `Atlas.a.b[K]` reads it (needs `<reads>` or `<transacts>`, fails with `MISSING`). `@` no longer parses, and `delta`, `add`, `remove` and `ref` are no longer keywords, so the old forms fail with a plain "expected ..." message.
- `set Place Op E`, with `=`, `+=`, `-=`, `*=`, `/=`. On the Atlas (inside `<transacts>` and a failure context) it proposes the same ops as before: `=` is `set`; `+=`/`-=` on a number is `delta`; `+= array{...}` on a list is one `add` per item and fails (`IN_LIST`) when an item is already there; `-= array{...}` is one `remove` per item and fails (`MISSING`) when one isn't; `+=` on text joins (`set`); `*=` and `/=` are `set` with the result. `ref` is folded into `set`. An option, a tuple or nothing can't go into the Atlas (a `TYPE` fault).
- `var X := E`: only a var can be set (`NOT_VAR`); changing a var needs no effect; changing a part of one, or `/=` by anything but a number written out, can fail and sits in a failure context. A failed context puts its vars back with its Atlas changes, through an undo log that saves each var once per context (`Ev::trial`); `not` always puts them back.
- Options: `option{ Body }` is a failure context giving the body's value or the empty option (`false`); `O?` reads it and fails with `FALSE` when empty. Maps: `map{K => V}`, keys text only and each given once (`KEY_TWICE`); `for (K -> V : M)` and `for (V : M)` go over a record in order. Tuples: `(A, B)`, read with `T(0)`. A score can't give an option or a tuple.
- `SET_IN_FILTER` replaces `OP_IN_FILTER`. Effect messages say "reads the Atlas" and "changes the Atlas with set". `circuit_version()` is 4. `rust/lang/tests/lang.rs`: 31 tests in V3 syntax, the doc's example circuit among them, with new ones for the old forms failing, `set` on the Atlas, vars, rollback of vars, options, maps and tuples.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 via `rust/tools/build_lang.sh`: `rust/web/circuit.wasm` 188,080 bytes, sha256 `9cd3241c653cd8c0aad77d4c074fbae6f3efcc2b3e1db6776912b5e6e9f8adde`, embedded in the exp7-platform 1.8.127 lean by `tools/embed_lang.py`.
- `tests/layer-lang.mjs`: its circuits are in V3 syntax; seven new checks run V3 through the lean's module and host. 56 checks.

## 2026-11-29 — the circuit language takes Verse's types, phase V4 (branch `claude/project-thread-t27dhb`, Exp7 1.8.128)

- Matthew: "Start V4", with the earlier rules: stricter than official Verse about failing first and carrying on, no hints, no defaults (struct fields included), old forms just fail, bound driven (64-bit ints, an overflow fails its handler alone). No Epic code or tests are copied; the tests are written for Exp7.
- New `src/types.rs`: `Ty` (`int`, `float`, `rational`, `logic`, `string`, `void`, `[]t`, `[string]t`, `?t`, `tuple(...)`, and a declared struct or enum), `fits`/`join`, and `Types` with `from_json` (JSON read as a type: a value that doesn't fit isn't there, a map entry that doesn't fit is left out, a list or struct with one that doesn't fit doesn't fit whole, extra keys aren't read) and `unsaved` (what JSON can't carry).
- Lexer: `Tok::Int(i64)` and `Tok::Float(f64)` (`1` and `1.0`); an int literal past 64 bits doesn't parse. `struct` and `enum` are keywords. Parser: `Name(X:t, ?N:t)<effects>:result = Body`, `name := struct{F:t, ...}` (one line with commas or one field a line, no defaults), `name := enum{A, B}`, `name{F := E}`, `var X:t = E`, `X:t = E`; the untyped forms and `var X := E` just fail to parse.
- `check.rs` is a type checker: types and structs first (unknown types, cycles, the `atlas` struct holding only what JSON carries), then signatures, then bodies, each declaration left out alone. New codes `TYPE`, `UNKNOWN_TYPE`, `UNKNOWN_FIELD`, `FIELDS`, `NO_ATLAS`, `USES_LEFT_OUT`. `int + float` is refused; only `*` mixes them. Int division gives a `rational` and is always failable. Comparisons `<` and the like take two ints or two floats; `=` and `<>` two values of one type. `.k` reads struct fields only. A handler's parameters must be JSON-able. A literal's error is placed at the nearest expression with a place.
- `eval.rs`: values `Int(i64)`, `Float(f64)`, `Rat(i64, i64)`; checked int arithmetic (`OVERFLOW`), a float past its range is `OVERFLOW`, rationals in lowest terms, `Floor`/`Ceil` of a rational in i128. The Atlas is read through its shape (`MISSING` when not there, `SHAPE` when not its type); request arguments through their types (`ARG_TYPE`); an int past 2^53 - 1 written out is a `NUMBER` fault. Enum values are text. `AsNumber`, `AsString` and `AsArray` are gone; `Min`/`Max`/`Abs`/`Sum` take ints or floats, `Floor`/`Ceil`/`Round`/`Int` give ints.
- `check` lists `types`, `named_types` and `result` for functions, `{kind:"struct",fields}` and `{kind:"enum",values}`. `circuit_version()` is 5. `rust/lang/tests/lang.rs`: 38 tests in V4 syntax, the doc's example among them, with new ones for untyped forms failing, ints and floats apart, 64-bit ints and the 2^53 JSON bound, rationals, structs, enums and the Atlas's shape.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 via `rust/tools/build_lang.sh`: `rust/web/circuit.wasm` 236,865 bytes, sha256 `bb1ee9dce0281b2c7ac58eb1bfa2f15131747372b50767bed4cbd67cfe105ebe`, embedded in the exp7-platform 1.8.128 lean by `tools/embed_lang.py`.
- `tests/layer-lang.mjs`: its circuits are in V4 syntax, each declaring its `atlas` struct; nine new checks run V4 through the lean's module and host. 65 checks.

## 2026-11-29 — the circuit language takes the rest of Verse's control flow, phase V5 (branch `claude/project-thread-t27dhb`, Exp7 1.8.129)

- Matthew: "Start V5", with the earlier rules: stricter than official Verse about failing first and carrying on, no hints, no defaults, old forms just fail, bound driven (a loop counts steps under the same bound). No Epic code or tests are copied; the tests are written for Exp7, from the Book of Verse (CC0).
- Lexer: `then`, `do`, `case`, `loop`, `break`, `return`, `block` and `defer` are keywords; a tab in a line's indent is refused.
- Parser: a body is `{ }`, a `:` with indented lines (one indent, deeper than the line holding the `:`, a deeper line refused) or a `.` and one statement; a function's body may start on the line after `=`; `if (C) then A else B`, `if:` with one condition a line then `then:`/`else:`, `for:`/`first:` with the generator, filters and `do:`; an `else`, `then` or `do` that starts a line must line up with the line its header starts on. `case (X) { P => V }` and `case (X):` (patterns: an int, `-` int, a string, `true`, `false`, `name.Value`, `_`), `loop`, `block`, `break`, `return [E]`, `defer`, and `struct:`/`enum:` one member a line. `atom`'s larger forms are their own functions, so deep nesting stays inside the stack.
- `check.rs`: `break` only in a loop and never out of a `for`/`first` body, a failure context or a `defer` (`BREAK`); `return` never out of a failure context or a `defer`, its value the function's result (`RETURN`); nothing after a `break` or `return` in its block (`UNREACHABLE`); a loop needs a `break` or `return` and more than `break` (`NO_EXIT`), and one with no `break` of its own has the bottom type; a `defer` is not empty, not in a condition and can't fail (`DEFER`); a `case` is over an int, string, logic or enum, each pattern once and of its type, `_` last and only when something is left to match (`CASE`); a case that doesn't cover every value is failable.
- `eval.rs`: `break` and `return` travel as hard jumps that no context rolls back or catches; a loop catches its `break` and a function body its `return` (the value kept in `Ev::ret`, saved around defers). A block runs its defers last first when it ends or a jump leaves it, never when it fails. `case` fails with `NO_MATCH`. `circuit_version()` is 6. `rust/lang/tests/lang.rs`: 42 tests, four new ones for the block forms, `case`, `loop`/`break`/`return` and `defer`.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 via `rust/tools/build_lang.sh`: `rust/web/circuit.wasm` 257,722 bytes, sha256 `8da78974ef7c46edb6d35ae12e1b4ae628318844227d4efda53d745c54e9e206`, embedded in the exp7-platform 1.8.129 lean by `tools/embed_lang.py`.
- `tests/layer-lang.mjs`: eight new checks run V5 through the lean's module and host. 73 checks.

## 2026-11-29 — the circuit language takes Verse's concurrency, phase V6 (branch `claude/project-thread-t27dhb`, Exp7 1.8.130)

- Matthew: "do concurrency", with the earlier rules: stricter than official Verse about failing first and carrying on (a task that faults fails alone and the rest carry on), no hints, no defaults, old forms just fail, bound driven. No Epic code or tests are copied; the tests are written for Exp7, from the Book of Verse (CC0).
- Lexer: `spawn`, `sync`, `race`, `rush` and `branch` are keywords. Parser: `spawn{ }`, `sync{ }`, `race{ }`, `rush{ }`, `branch{ }` (any body form), `T.Await()` and the type `task(t)`.
- Checker: `<suspends>` is an effect, never with `<decides>`. `Sleep(Seconds:float)`, a call to a `<suspends>` function, `Await`, `sync`, `race`, `rush` and `branch` are allowed only in `<suspends>` functions, only where a whole value stands (a statement, a value bound, returned or given to a var with `set`, an arm, or the bodies of the `if`, `for`, `loop`, `case` and block standing there), never inside a larger expression, a failure context or a defer (`SUSPENDS`). `sync`, `race` and `rush` take two arms or more, each an expression that suspends; a `branch` holds something that suspends (`ARMS`). `break` and `return` can't leave an arm or a branch; `set` there changes no name from outside it (`ARM_SET`). `spawn` is one call to a `<suspends>` function, from any function, never in a failure context or a defer (`SPAWN`). `sync` gives a tuple of its arms; `race` and `rush` the arms' joined type. A task is never carried by JSON.
- Evaluator (`src/task.rs`): one request runs on a clock of its own from 0 seconds, with a scheduler that runs one task at a time until it suspends, so a run is the same every time. Started tasks go first, in start order; sleepers wake by time, then in the order they slept. Arms and branches see the names as they are when they start; a spawned call gets its arguments. A race's losers are cancelled; a call's branches and what its rushes left running are cancelled when it ends; a cancelled task stops where it waits, as if `return` were on its way up, so its defers run. A task that faults fails alone and is listed in the answer's `failed_tasks`; what it changed in the Atlas is rolled back (Matthew's "Roll back failed tasks"): its ops are taken out and the rest made again in order, and a change that can't be made without the rolled-back one is left out too and listed as `UNDONE` where it was made; whoever needs its value faults with `TASK`; `Sleep` with negative or NaN seconds is `TIME`. Bounds: 1,024 tasks a run, a clock of 86,400 seconds, and the one bound on steps; reaching any fails the whole handler. A run ends when every task has ended.
- Answers: a done rule and a done score carry `failed_tasks` (always, empty when none). `circuit_version()` is 7. `rust/lang/tests/lang.rs`: 45 tests, three new ones for the clock and the scheduler, tasks failing alone and the bounds, and the load-time checks.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 via `rust/tools/build_lang.sh`: `rust/web/circuit.wasm` 328,427 bytes, sha256 `b1dfcddec37b5b0f5deeb8bb963cb2cc1eb077ebc7fe3a1843ceda79946ab7fc`, embedded in the exp7-platform 1.8.130 lean by `tools/embed_lang.py`.
- `tests/layer-lang.mjs`: seven new checks run V6 through the lean's module and host. 80 checks.


## 2026-11-29 — the circuit language takes Verse's modules and access specifiers, phase V7 (branch `claude/project-thread-t27dhb`, Exp7 1.8.131)

- Matthew: "pause here do the modules, then well continue to talk", after "pieces would work cross apps like the same view using the same data would be able to be used in multiple apps acting upon that data". Same rules: stricter than official Verse about failing first and carrying on, no hints, no defaults, bound driven. Which app may change a shared part of the atlas is still open, so a module's function can't change the Atlas. No Epic code or tests are copied; the tests are written for Exp7, from the Book of Verse (CC0).
- Lexer: `module` and `using` are keywords. Parser: `M<public> := module:` with its members indented below it (functions, structs and enums; a module, subscription or `using` inside one is refused, `MODULE`); `F<public>(...)`, `t<internal> := struct...`: access specifiers after a name; `using { M }` and `using { /circuit/M }` at the top of a circuit; `M.F(...)`, `M.F[...]`, `M.t{...}`, the type `M.t` and the pattern `M.t.Value`. `X.Y(0)` on a value is still a tuple's item and `X.Y[i]` still an index.
- New `src/module.rs` links a circuit with the circuits a request carries: every module and member says `<public>` or `<internal>`, neither implied; `<private>` and `<protected>` are refused, and a specifier outside a module too (`ACCESS`). A module's function is `<computes>` or `<reads>`, never `<transacts>` (`EFFECT`). A member's name becomes `M.F` (another circuit's `/circuit/M.F`) and every reference is rewritten to it, so the checker checks one list. A module's members see their own module, the modules named in `using` and built-ins, not the rest of their circuit (`UNKNOWN_NAME`). `<internal>` members are reached only inside their module and `<internal>` modules only in their circuit (`ACCESS`); a module or circuit that isn't there is `NO_MODULE`, a member that isn't there `UNKNOWN_MEMBER`, a name found in two places `AMBIGUOUS`, a local or module named like a module `NAME_TAKEN`, a module left out fails its users with `USES_LEFT_OUT`. Another circuit's members are brought in only when this circuit reaches them, and only those are checked and reported.
- Requests carry `libs` (`{"name": src}`, at most 16, each at most 1 MiB, `{}` when none; never implied). A score runs a top-level function or a `<public>` member of the circuit's own module (`M.F`), never an `<internal>` one or another circuit's. `circuit_version()` is 8. `rust/lang/tests/lang.rs`: 54 tests, nine new ones for modules in one circuit, `using` across circuits, access, the stricter specifiers, what a module holds, names found twice, a module left out failing only its users, `libs` in requests and old reads keeping their meaning.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 via `rust/tools/build_lang.sh`: `rust/web/circuit.wasm` 363,866 bytes, sha256 `c22bbb40877c48235344922b07a41637012dddaf15ffc253115e85506c9426e4`, embedded in the exp7-platform 1.8.131 lean by `tools/embed_lang.py`.
- `tests/layer-lang.mjs`: every load and check passes `uses`; nine new checks run V7 through the lean's module and host. 89 checks.


## 2026-12-02 — the composer's stage, composer 4 (branch `claude/project-thread-18ld30`, Exp7 1.8.157, language 14)

- Matthew (2026-12-02), of Ash's composer on the workflow page: "it was a photoshop esc layout I liked that", "Build it
  into ours", and of the background "transparent / non-existant". No Rust change.
- The composer's circuit: `Layers.box`, `Layers.Place` (event `Place`), and `Add` takes a box. Drafts are
  `exp7-view-draft/3`, repo files `exp7-view/3`, and the bridge is for composer 4.
- `Exp7VM`: the block kind `stage` (drawn by its owner, its rect kept as `n.stage`), the atom `thumb`, and `split` takes
  `weights`. The `Gizmo` component (edge, corner handle, thumbnail frame) is new in `exp7-views`.
- `tests/layer-composer.mjs`: thirty-three new checks and the fixtures given boxes and the new formats. 201 checks.
- The Chrome check (2026-12-04) turned up an older error: hovering a node while another was still lifted set that one
  down with no centre, which threw on every frame. `tests/layer1-static.mjs` has a new check that each now settles
  about its own centre.

## 2026-12-01 — the calendar's saves through Budget's circuit, phase B16 (branch `claude/project-thread-18ld30`, Exp7 1.8.156, language 14)

- No Rust change. Budget's circuit: `Budget.AddDated`, `PlaceDated` and `Unschedule` (events `CalendarNew`,
  `CalendarPlace`, `CalendarRemoved`), the internal `Timed` and `Scheduled`, and `Budget.values` gains `days`. Days
  picked one by one, an item repeating on them and a new routine keep their own saves.
- `tests/fixtures/budget-1.8.155-calendar.js` keeps 1.8.155's calendar saves (as `oldCalOps155`).
- `tests/layer-lang.mjs`: twenty-two new checks. 6730 saves compared with the old ones put through `syncCalPlanOps`:
  3672 the same, 2162 changing nothing in both, 224 keeping an item with no type off the boards, and 672 refused by the
  circuit for known reasons (names and categories over 60 characters, items with no values). Eight checks drive the host
  (a new item, a span, a repeat, a picked choice, a refusal, days picked one by one, a routine, Remove), one checks
  another app's calendar, and twelve are the circuit's own refusals.

## 2026-12-01 — the boards' remaining saves through Budget's circuit, phase B15 (branch `claude/project-thread-18ld30`, Exp7 1.8.155, language 14)

- No Rust change. Budget's circuit: `Budget.SetAmount`, `SetValues`, `AddCategory` and `RemoveChoice` (events
  `AmountSign`, `ItemValues`, `NewCategory`, `ChoiceRemoved`), the internal `Calendared`, and `Budget.item` gains `jreq`.
  Budget's flows claim only `form:cancel`, so the host forms' Save, Create and sign buttons work on a Budget atlas.
- `tests/fixtures/budget-1.8.154-saves.js` keeps 1.8.154's Budget saves for these four (as `oldBoardOps154`).
- `tests/layer-lang.mjs`: twenty-one new checks. 2078 saves compared with the old ones put through `syncCalPlanOps`:
  502 the same, 378 changing nothing in both, 8 putting a shared choice's other dated category on the calendar too,
  and 1190 refused by the circuit for known reasons. Eleven checks drive the host (the sign, Set values and its
  refusals, the form buttons, a new category, a choice taken off), one checks another app's board, and eight are the
  circuit's own refusals.
- `tests/layer4-views.mjs` lists the new view states a form button reaches now that Budget's flows no longer swallow it
  (the new item form's Requires opening its picker on each board, 54 states).

## 2026-12-01 — the boards' own saves through Budget's circuit, phase B14 (branch `claude/project-thread-18ld30`, Exp7 1.8.154, language 14)

- No Rust change. Budget's circuit: `Budget.Remove`, `PayFor`, `NotPaying`, `AddResource` and `RemoveResource` (events
  `RemoveItem`, `PaysDebt`, `PaysNoDebt`, `NewResource`, `ResourceRemoved`), `RenameItem` for `Budget.Rename`, and
  `Budget.values` gains `kind`, `unit`, `stock` and `uses`.
- `tests/fixtures/budget-1.8.153-saves.js` keeps 1.8.153's Budget board saves (as `oldBoardOps`), which a Budget atlas
  no longer uses.
- `tests/layer-lang.mjs`: eighteen new checks. 810 board saves compared with the old ones put through `syncCalPlanOps`:
  337 the same, 165 changing nothing in both, and 308 refused by the circuit for known reasons. Remove on a category and
  on a debt, a rename and a long one refused, a debt picked and taken off, a new resource and one taken away, a missing
  Resources list refused, another app's board renaming as before, and seven refusals of the circuit's own.

## 2026-12-01 — the views' pay, debt and cash form through Budget's circuit, phase B13 (branch `claude/project-thread-18ld30`, Exp7 1.8.153, language 14)

- No Rust change. Budget's circuit: `Budget.SetAsset`, `SetDebt` and `SetPay` (events `AssetForm`, `DebtForm`,
  `PayForm`), and `Budget.values` gains `payTo`, `autoFor` and `lastAmount`.
- `tests/fixtures/budget-1.8.152-saves.js` keeps 1.8.152's `finSave` ops (as `oldFinOps`, with `oldSetOps` and
  `oldNameOp`), which the lean no longer has.
- `tests/layer-lang.mjs`: fourteen new checks. 3,474 saves of the views' form filled as a person fills it, compared with
  the old save put through `syncCalPlanOps`: 588 the same, 6 changing nothing in both, 2,580 refused by the form in
  both, and 300 with a name over 60 characters now refused by the circuit with the form saying so. A new debt with its
  payments, the same saved again (nothing), its payments taken off everywhere, a new pay, a long name and a missing asset
  board refused, and seven refusals of the circuit's own.
- `tests/layer1-static.mjs`: the check that an asset with no as-of date is saved without one reads the form's new
  `AsOf: F.asOf ? str(F.asOf) : ''` (the circuit gets `""` for none).

## 2026-12-01 — the views' occurrence form through Budget's circuit, phase B12 (branch `claude/project-thread-18ld30`, Exp7 1.8.152, language 14)

- No Rust change. Budget's circuit: `Budget.change` gains `endTime` and `skip`, `Budget.values` gains `endTime`,
  `RecordOne` and `RecordFrom` (and the `RecordDay` and `RecordFuture` events) take a `Note` (at most 500 characters),
  and `EditFrom` leaves a phase nothing changes as it is.
- `tests/fixtures/budget-1.8.151-saves.js` keeps 1.8.151's `BudgetFlows.occOps` (as `oldOccOps`), which the lean no
  longer has; layer-lang loads it once for the schedule editor's and day record's compares (B5, B6) and this one.
- `tests/layer-lang.mjs`: the day record's events take `Note: ''`; eleven new checks. 422 saves of the views' occurrence
  form filled as a person fills it, compared with the old ops put through `syncCalPlanOps`: 337 the same (`unplanned` for
  `was: null`), 34 changing nothing in both, 51 refused by the form in both. A note kept, a new end time from an
  occurrence on, a moved occurrence skipped, a long note and an old `was: null` override refused with the form saying so,
  and five refusals of the circuit's own.

## 2026-12-01 — an activity or cost added from a day in the views through Budget's circuit, phase B11 (branch `claude/project-thread-18ld30`, Exp7 1.8.151, language 14)

- No Rust or circuit change: the views' Add activity fires `NewCost` (the shared `Budget.AddCost`), as the journal's does.
- `tests/fixtures/budget-1.8.150-saves.js` keeps 1.8.150's own save for that activity, which the lean no longer has;
  layer-lang puts it into the lean it loads to compare the circuit's save with it.
- `tests/layer-lang.mjs`: four new checks. 300 activities (each repeat, with and without a time, each kind of cost typed,
  with a start or the day's own, on an atlas that names a plan, keeps its own, or names none) compared with the old save
  put through `syncCalPlanOps`: all the same apart from `consume: true`. The views' own form through a views host, and
  two activities it refuses saving nothing.

## 2026-11-30 — a new alternative from the panel through Budget's circuit, phase B10 (branch `claude/project-thread-18ld30`, Exp7 1.8.150, language 14)

- No Rust change. Budget's circuit gains `values.isCategory`, `alts.method`, the shared `Budget.AddChoice`, an internal
  `TypeBoardId`, and the event `NewChoice` (the alternatives panel's new alternative).
- `tests/fixtures/budget-1.8.149-saves.js` keeps 1.8.149's own save for a new alternative from the panel, which the lean
  no longer has; layer-lang puts it into the lean it loads to compare the circuit's save with it.
- `tests/layer-lang.mjs`: eighteen new checks. 960 new alternatives on an item with no choices and 1,152 on a category
  (each type, repeat, end date, cost and mark preferred, with the item on every board, on none Budget names, off the
  calendar, or on the calendar alone) compared with the old save put through `syncCalPlanOps`: all the same. Thirteen
  refusals, and the panel's own first and second alternative through a views host, with one it refuses saving nothing.

## 2026-11-30 — the plan switch through Budget's circuit, phase B9 (branch `claude/project-thread-18ld30`, Exp7 1.8.149, language 14)

- No Rust change. Budget's circuit gains `state.prev`, `values.reqReview` (`review{d, ref}`), the structs `answer`,
  `reuse` and `need`, the shared `Budget.Switch` and `Budget.SwitchReviewed`, and an internal `Need` that
  `AddRequirement` now calls; the events `AcceptProposal` (the panel's Accept) and `AcceptSwitch` (the journal's Accept).
- `tests/fixtures/budget-1.8.148-saves.js` keeps 1.8.148's requirement ops and switch, which the lean no longer has;
  layer-lang puts them into the lean it loads to compare the circuit's saves with them. The B8 compare uses it too.
- `tests/layer-lang.mjs`: eighteen new checks. 360 panel Accepts and 1,152 journal Accepts compared with the old saves
  put through `syncCalPlanOps`: the same, apart from `prev` left out where nothing was in use (696, before `null`) and
  the category a requirement written on the journal's review now takes. Thirteen refusals, a journal Accept that fails
  on its last requirement saving nothing, one that saves its copy, requirement and switch, and the panel's own Accept
  through a views host.

## 2026-11-30 — requirements through Budget's circuit, phase B8 (branch `claude/project-thread-18ld30`, Exp7 1.8.148, language 14)

- Language 14 (`rust/lang`): `set Atlas.<map> -= array{K, ...}` takes entries out of a map on the Atlas by their keys,
  each a `drop` op. It fails (`MISSING`) when an entry isn't there and (`SHAPE`) when the entry doesn't read as the map's
  type, so nothing is taken out that the circuit can't read. `check.rs` allows `-=` on an Atlas map with a `[]string`
  value; `eval.rs` makes the drops; `VERSION` is 14. New Rust test `minus_on_a_map_takes_entries_out_by_key`; 62 pass.
  `rust/web/circuit.wasm` is rebuilt.
- Requirements move into Budget's circuit: adding one in the alternatives panel (`NewRequirement`, the shared
  `Budget.AddRequirement`), removing one (`RemoveRequirement`, `Budget.DropRequirement`, which takes the item out with
  the new `-=`) and reusing one for another choice (`ReuseRequirement`, `Budget.CopyRequirement`).
- New items join their board and the plan again: the circuit's saves since 1.8.142 had skipped `syncCalPlanOps`, so
  activities, pay and alternatives saved through the circuit were on no plan and new alternatives on no board. A new
  internal `Place` does it now. A saved `null` keeps failing (Matthew's choice); no screen writes `null` any more. The panel's add alternative, which
  threw since 1.8.96 (a local `rd` hid `rd()` in `alt2Save`), works again.
- `tests/layer-lang.mjs`: twenty-four new checks: the three functions and events; 600 requirement saves (320 adds, 10
  removals, 270 reuses) leaving the atlas as the panel's old ops put through `syncCalPlanOps`; 180 new items from five
  flows on their board and the plan as the old save put them (a plan named but not there isn't made up); a new
  requirement's values and places; fourteen refusals each failing alone; `-=` on a map; and the alternatives panel's own
  actions on a made-up activity (a first alternative, a requirement added and removed, reuse answered and taken back). The B7 compare now puts the
  old ops through `syncCalPlanOps` as the old save did. Language 14 in `layer-lang.mjs` and `layer-composer.mjs`.

## 2026-11-30 — alternatives through Budget's circuit, phase B7 (branch `claude/project-thread-18ld30`, Exp7 1.8.147, language 13)

- Alternatives move into Budget's circuit: a new alternative (`NewAlternative`, the shared `Budget.AddAlternative`) and
  the marks preferred and unavailable on a choice (`PreferChoice`, `Budget.Prefer`; `ChoiceUnavailable`,
  `Budget.Unavailable`). `Budget.item` gains `alts` and `state` (`Budget.alts`, `Budget.state`), each an option. A mark
  taken off drops its key in place of `null`, which fits no option; an item saved with a `null` mark before doesn't read,
  so a change to it through the circuit fails alone (no migration). An alternative needs the item it replaces with its
  values, a first one needs its category named, and a choice marked unavailable can't be marked preferred. No Rust
  change; `rust/web/circuit.wasm` is unchanged.
- `tests/layer-lang.mjs`: sixteen new B7 checks: Budget's circuit sharing the three functions and handling the three
  events; 5,832 new alternatives and 480 marks (on and off, over preferred, unavailable and picked choices) leaving the
  atlas as the screens' old ops should, with a dropped key in place of `null`; a preferred choice in use marked
  unavailable; eleven refusals each failing alone (a `null` mark among them); and Budget's screen saving a new
  alternative through the circuit. 258 checks.
- `tests/layer1-static.mjs`: the check that an alternative copies the type of the item it replaces only when that has one
  now reads Budget's circuit in the `builtin-apps` block, where that rule moved.

## 2026-11-30 — the day record through Budget's circuit, phase B6 (branch `claude/project-thread-18ld30`, Exp7 1.8.146, language 13)

- The day record screen moves into Budget's circuit: one occurrence (`RecordDay`, the shared `Budget.RecordOne`) and a
  different cost for this and every later occurrence (`RecordFuture`, `Budget.RecordFrom`, which uses `Budget.EditFrom`).
  `Budget.mark` gains `unplanned`: a different cost with no planned amount of its own is marked `unplanned: true`, not
  `was: null`, which fits no option. As planned or not at all for this and future occurrences records this one only, and
  a planned amount recorded as happening, then as a different cost, stays the planned amount. No Rust change;
  `rust/web/circuit.wasm` is unchanged.
- `tests/layer-lang.mjs`: fourteen new B6 checks: Budget's circuit sharing the two functions and handling the two events;
  3,960 records (one and two on the same occurrence, one occurrence and this and later, over overrides and phases two
  deep) leaving the atlas as the screen's old ops should, each first record as before with `unplanned` in place of
  `was: null` apart from the two changes above; a planned amount coming back; an unplanned record taken off; eight
  refusals each failing alone (an override holding `was: null` among them); and Budget's screen saving a different cost
  through the views host with the circuit's ops. 242 checks.

## 2026-11-30 — the schedule editor through Budget's circuit, phase B5 (branch `claude/project-thread-18ld30`, Exp7 1.8.145, language 13)

- Matthew chose "Grow the language" so the schedule editor's edits move whole into Budget's circuit. Its four changes are
  events with new shared write functions: one occurrence (`EditOccurrence`, `Budget.EditOne`), this and every later one
  (`EditFuture`, `Budget.EditFrom`), the item's own schedule (`EditSchedule`, `Budget.EditItem`), and with no item a new
  cost (`NewCost`). An override already there takes only the fields that change.
- `rust/lang` (language 13): a set place goes on into a full option (`set X?.F = E`, `set X?[K] = E`, in the Atlas and on
  a local `var`; an empty option fails alone with `MISSING`, a place ending in `?` is `PARSE`); a struct holds itself
  through an option field (`holds` stops at an option, `Types::unsaved` keeps the structs it has seen); a struct's field
  may be a kept word (`then`); a set or drop of a whole struct, list or map, or an option of one, over a place that is
  there fails (`SHAPE`) unless what is there reads in full (`Types::covers`); an `else` lined up with an outer `if` goes to
  that `if` (it was a `PARSE` error). `circuit_version()` is 13. One new test
  (`a_set_goes_into_a_full_option_and_a_struct_holds_itself_through_one`, made-up data); 61 in all.
- `rust/web/circuit.wasm` rebuilt (384,131 bytes, sha256 `8df8415f2f10aa1b05d8beee598a33fceb185c68eaa3f41dfe0c740adeac5b54`,
  rustc 1.97.0, wasm-opt 123) and embedded into the lean.
- `tests/layer-lang.mjs`: language 13. Fourteen new B5 checks: Budget's circuit sharing the three functions and handling
  the three events; 240 occurrence edits (one, or this and later, over overrides and phases two deep) and 32 schedule edits
  of saved items leaving the atlas as the screen's old ops did; an override's other keys staying; nine refusals each
  failing alone (an override holding `was: null` among them); and Budget's screen saving the schedule editor through the
  views host with the circuit's ops. 228 checks.
- `tests/layer-composer.mjs`: language 13.

## 2026-11-30 — a debt through Budget's circuit, phase B4 (branch `claude/project-thread-18ld30`, Exp7 1.8.144, language 12)

- The fourth of Budget's own flows moves into its circuit: a debt, with its balance, APR, number of payments, days between
  them and level payment (`NewDebt`, which calls the shared `Budget.AddDebt`). The screen still works out the payment with
  `BudgetRules.debtSchedule`; the circuit works it out again by Budget's debt rule (`Level`, a loop over the payments) and
  takes a payment less than a cent from it. No Rust change; `rust/web/circuit.wasm` is unchanged.
- `tests/layer-lang.mjs`: 23 new B4 checks: Budget's circuit sharing `Budget.AddDebt` and handling `NewDebt`;
  `Exp7Journal.budgetChange` giving the item named for what it is for and who it is owed to, its place on the debt board
  and on the calendar, at 19.9% over 36 payments, with no interest and in one payment; every level payment
  `BudgetRules.debtSchedule` works out for 123 balance, APR, payments and days combinations accepted; sixteen refusals each
  failing alone in `budget:NewDebt`; pay still saving with no debt board; and Budget's screen saving a debt through the
  views host with the circuit's ops. 214 checks.

## 2026-11-30 — pay through Budget's circuit, phase B3 (branch `claude/project-thread-18ld30`, Exp7 1.8.143, language 12)

- The third of Budget's own flows moves into its circuit: pay, with its deductions, repeat and time (`NewPay`, which calls
  the shared `Budget.AddPay`). The screen still works out take-home pay with `BudgetRules.takeHome`; the circuit checks
  each deduction and that the amounts and the take-home agree to less than a cent, and saves the deductions without
  their amounts.
- `rust/lang`: pay with no deductions found a fault: `Sum` of an empty list gave the int `0` (the evaluator sees values,
  and an empty list has none), so comparing it with a float failed. The checker now marks each `Sum` of a `[]float`
  (`check::SUM_FLOAT`, a name no circuit can write) and the evaluator gives the float `0.0` for an empty one.
  `circuit_version()` is 12. One new test (`sum_of_an_empty_float_list_is_a_float`, made-up data); 60 in all.
- `rust/web/circuit.wasm` rebuilt (381,337 bytes, sha256 `71ba1f2c3c5cc4624d8db201d570fadbb7afa5ac79b52c93ec3fd479ffc6e0dc`,
  rustc 1.97.0, wasm-opt 123) and embedded into the lean.
- `tests/layer-lang.mjs`: language 12. Twenty-five new B3 checks: Budget's circuit sharing `Budget.AddPay` and handling
  `NewPay`; `Exp7Journal.budgetChange` giving the item with its gross pay and deductions, its place on the income board
  and on the calendar, with two deductions every 14 days, with none, and on two days of the month at a time; every
  take-home `BudgetRules.takeHome` works out for 396 gross and percent pairs accepted; eighteen refusals each failing alone
  in `budget:NewPay`; an activity still saving with no income board; and Budget's screen saving pay with its deductions
  through the views host with the circuit's ops. 191 checks.
- `tests/layer-composer.mjs`: language 12. 167 checks.

## 2026-11-30 — an activity or cost through Budget's circuit, phase B2 (branch `claude/project-thread-18ld30`, Exp7 1.8.142, language 11)

- The second of Budget's own flows moves into its circuit: an activity or cost (`NewCost`, which calls the shared
  `Budget.AddCost`), with its repeat (once, every N days, days of the month) and time. No Rust change; `rust/web/circuit.wasm`
  is unchanged.
- `tests/layer-lang.mjs`: 22 new B2 checks: Budget's circuit sharing `Budget.AddCost` and handling `NewCost`;
  `Exp7Journal.budgetChange` giving the item, its place on the expense board and on the calendar, with no repeat, once at a
  time, every 14 days and on two days of the month at a time; fifteen refusals each failing alone in `budget:NewCost` (empty
  name, negative amount, day, a repeat it doesn't know, every 0 days, a count of days without every, days of the month with
  none given, day 0, day 32, the same day twice, days without days of the month, a time that isn't HH:MM, a taken id, an
  unfit entry, no expense board); a cash or owned entry still saving with no expense board; and Budget's screen saving an
  activity with its days of the month and time through the views host with the circuit's ops. 166 checks.

## 2026-11-30 — Budget's first own flow through its circuit, phase B1 (branch `claude/project-thread-18ld30`, Exp7 1.8.141, language 11)

- Matthew: "Yes, add them next": Budget's own saving moves into its circuit, one flow at a time. The first is a cash or owned entry.
- `rust/lang`: a `set` doesn't write over what the circuit can't read. A set of a whole map entry that is there and doesn't
  fit the declared type fails (`SHAPE`) and writes nothing; a set of one field inside such an entry still writes that field
  alone. `circuit_version()` is 11. One new test (`a_set_does_not_write_over_what_it_cannot_read`, made-up data); 59 in all.
- `rust/web/circuit.wasm` rebuilt (379,128 bytes, sha256 `f128578ed21c1e0cf8048cdc772ad1ab8e530f6055ef268537834746fde630cb`, rustc 1.97.0,
  wasm-opt 123) and embedded into the lean.
- `tests/layer-lang.mjs`: language 11. Fifteen new B1 checks: `Exp7Lang.propose` giving a handler's ops without applying
  them; the guard refusing a set over an unfit entry and still writing over one that fits or one field inside an unfit one;
  Budget's circuit sharing `Budget.AddAsset` and handling `NewAsset`; `Exp7Journal.budgetChange` giving the item, its place
  on the asset board and on the calendar; nine refusals each failing alone in `budget:NewAsset` (empty name, name over 60
  characters, kind, negative amount, day, a taken id, an unfit entry, no asset board, a calendar with no item list); and
  Budget's screen saving an owned item through the views host with the circuit's ops. 144 checks.
- `tests/layer-composer.mjs`: language 11. 167 checks.

## 2026-11-30 — option fields in the language, phase O1 (branch `claude/project-thread-18ld30`, Exp7 1.8.140, language 10)

- `rust/lang`: a struct's field may be an option, `F:?t`, as in Verse. `Types::from_json` reads a missing key as the empty
  option and a key that is there as the full one (a key that doesn't fit, `null` included, doesn't fit); `Types::saved`
  writes a value as JSON carries it, with each empty option field left out. `set` of an empty option sends `drop` (no
  value), which takes the key out of its record in the journal and on the atlas; a task rolled back makes its other
  `drop`s again. The Atlas refuses a list, a map or an option of options (`TYPE`). A score's value is saved by its declared
  type. `circuit_version()` is 10. One new test (`option_fields_are_saved_as_their_value_or_no_key`, made-up data); 58 in all.
- `rust/web/circuit.wasm` rebuilt and embedded into the lean.
- `tests/layer-lang.mjs`: language 10 throughout. Nine new O1 checks through the lean: an option field loading and being
  allowed in the Atlas, a full one read as its value and an empty one failing alone, a `null` leaving its record out of
  the map, a whole record coming back without its empty field, setting writing the value, emptying dropping the key and
  keeping the record, a new record saved without its empty field, emptying on a record that isn't there failing alone, and
  a list of options refused at load. 129 checks.
- `tests/layer-composer.mjs`: language 10. 167 checks.

## 2026-11-30 — Budget in the app format, phase A7 of the apps platform (branch `claude/project-thread-18ld30`, Exp7 1.8.139)

- `tests/layer-lang.mjs`: the `builtin-apps` block now holds the composer then Budget. Eight new A7 checks (made-up data): the built-in apps load together with nothing left out and Budget owns `items`, `joys` and `components`; Budget's circuit shares `Budget.Rename`, `Show` and `Hide`; a person's app lists them, while one that claims Budget's `items` is refused that claim and its set is left out (`OWNER`); each function's work and its failures, each alone and changing nothing; an unlisted call is left out (`UNLISTED`). 120 checks.
- `tests/layer-composer.mjs`: the composer is the first record in `builtin-apps`, once (Budget follows it). 167 checks.
- The full run shows only the three failures already known before this phase.

## 2026-11-30 — each layer's art in the atlas repo (branch `claude/project-thread-18ld30`, Exp7 1.8.138)

- Matthew chose this before Budget: each layer's art goes to the atlas repo with its view. The Views stage's files are the layer's art (1 to 32, .svg, .png, .webp or .json), checked on approval; approving releases them; the view file is `exp7-view/2` (each layer `{ id, name, art }`) and each art file is written first as `art/SHA256.EXT`, read through the bridge from the run's folder and checked against its hash. Composer and bridge version 3.
- `tests/layer-composer.mjs`: composer and bridge version 3, `exp7-view/2` repo views, `pass` with its art, `merge` with `keep`, `exp7-composer-decisions/2`; 23 new checks: what is sent and from where, a layer's repo art running until a release, another computer's release coming in and not sent back (and a kept release the repo already holds settled when it is read), a release here then going, the art in the context view, art that is not art refused (in a repo file, in `pass` and on approving the Views stage), the release kept in the browser and read back (and `/1` not read), a held view's releases used up, a release staying through a new brief and going with a removed layer, the prompt's run folder; and the real bridge giving a run's art file with its code and nothing outside its art folder (`..`, an escaped `..`, a link out, a missing file, a bad id), refusing one over 2 MiB. 167 checks.

## 2026-11-30 — the art stages in the composer, phase A6 of the apps platform (branch `claude/project-thread-18ld30`, Exp7 1.8.137)

- Matthew, on the test objects: "keep none of them in the platform, keep whatever for testing elsewhere". The composer now holds Ash's stages as a list (References, Spec, Geometry, Render, Trace, Drawing, States, Views) with the person's approvals; the pipeline, proofs and test objects stay out of the platform, and the workflow page and its lib stay in exp7-budget-studies for testing.
- `tests/layer-composer.mjs`: composer and bridge version 2, `exp7-view-draft/2`; 37 new checks: the stage list, a brief starting a run, the context view at 390 and 760 wide, approve and ask for changes needing review, a draft unable to approve itself, an approval used up by a new input, a new brief and a held view, the last approval passing the layer, kept approvals read back after a reload and broken ones counting for nothing, each malformed run failing its draft, a repo view never carrying a run, and the prompt's stage steps. The real bridge now reads an oversize write before answering 413 (it was flaky: the connection could drop first). 144 checks. No Rust change.

## 2026-11-30 — established views in the atlas repo, phase A5 of the apps platform (branch `claude/project-thread-18ld30`, Exp7 1.8.136)

- Each view is `views/ID.json` (`exp7-view/1`) in the person's atlas repo. `Exp7Composer` reads the folder (`repo`, each file its own fail point `composer:repo:ID`), works out what is established (`established`, `toPush`: a view once every layer has passed its stages, a view already there with its passed layers in this computer's order), joins both sides' changes on a conflict (`merge`, `rebase`) and lets the repo's version stand when the second try fails (`hold`); `pass` marks a layer passed (phase 6 calls it). The shell reads `views/` on each GitHub sync and writes each view whose established form changed.
- `tests/layer-composer.mjs`: 32 new checks (107 in all): nothing sent before the repo is read or before every layer has passed, a view sent once it has, removing and moving a layer going live at once and a new one joining once it passes, the status lines, each repo file its own fail point (a layer with a key it may not have, a file the shell could not read, one failing after it was read, a file not named ID.json said by its own name), a view only the repo holds coming in, a view gone from the repo staying a draft, the joins (changes on one side, both renaming, the repo removing and adding layers, the repo reordering, past 64 layers), a second failure holding the view until it passes again, and `fromRepo`.

## 2026-11-30 — the bridge, phase A4 of the apps platform (branch `claude/project-thread-18ld30`, Exp7 1.8.135)

- The lean's new `composer-bridge` block is the bridge script (`exp7-bridge.py`, Python 3.8+ standard library) that the person's agent runs: drafts as `ID.json` (`exp7-view-draft/1`) in `~/Exp7/drafts`, `exp7-bridge/1` on 127.0.0.1:47807, answering only with its bridge code and only to this computer's own names. `Exp7Composer` checks the bridge's version (`link`), each draft (`fromDraft`, `take`) and writes views as drafts (`draft`); the shell talks to the bridge.
- `tests/layer-composer.mjs`: 33 new checks (75 in all): the prompt holds the script, the bridge code, a bridge of another version failing, each draft its own fail point, a draft winning over the view on screen and a gone file taking its view away, the 64-view bound, and the real bridge script run with `python3` on a made-up temporary folder (its code, refusing without it or for another host name, its preflight, keeping and giving back a draft, refusing bad writes, a second bridge on the same port stopping). The layer needs `python3` and port 47807 free.

## 2026-11-29 — the composer, phase A3 of the apps platform (branch `claude/project-thread-18ld30`, Exp7 1.8.134)

- The composer is the first built-in app: its record is in the lean's `builtin-apps` block, it owns the atlas part `views`, and its `Layers` module's shared write functions (`AddView`, `Add` on top, `Remove`, `Up`, `Down`) change views; the lean's new `composer` script (`Exp7Composer`) draws its three screens (setup prompt, layers, a layer's context view) as an `Exp7Apps` app.
- New `tests/layer-composer.mjs` (42 checks, in `run.mjs`'s default list after `lang`): the record and its circuit, the app's parts, each screen laid out at 390 and 760 wide, every act, the bounds (64 views, 64 layers, names of 1 to 60), a refused act leaving the state as it was with its note, a person's app changing views through `/composer/Layers.Add`, and a person's app that claims `views` refused. `tests/layer-lang.mjs` A2 now expects the block to hold the composer. No Rust change; `rust/web/circuit.wasm` is unchanged.

## 2026-11-29 — apps read from the repos, phase A2 of the apps platform (branch `claude/project-thread-18ld30`, Exp7 1.8.133)

- The built-in apps ship in the lean's `builtin-apps` block; a person's own apps are the files `apps/ID.json` in their data repo, which the shell reads on each sync and loads with `Exp7AtlasApps`. Each file is its own fail point (`APP_INVALID` in `apps:file:NAME`), at most 64 files of at most 2 MiB.
- `tests/layer-lang.mjs`: six new checks for `Exp7AtlasApps.listing`, `fromFiles` and the `builtin-apps` block. 110 checks. No Rust change; `rust/web/circuit.wasm` is unchanged.

## 2026-11-29 — one owner for each part of the atlas, and shared write functions, phase A1 of the apps platform (branch `claude/project-thread-18ld30`, Exp7 1.8.132)

- Matthew: "I think we are ready to make this thing", after the apps talk with Ash: each part of the atlas has one owner app; non-owners change owned data only through the owner's shared public transacts functions; apps list the shared functions they use, with no allow asked. Same rules: strict fail and carry on, no hints, no defaults, bound driven.
- `src/check.rs`: `Grants` holds what each circuit owns (top-level Atlas parts) and lists (`/circuit/M.F`). A `set` on a part the declaring circuit doesn't own is refused where it is written (`OWNER`); a call to another circuit's `<transacts>` function the caller doesn't list is refused (`UNLISTED`). Each leaves out that declaration and its users.
- `src/module.rs`: a module's function may be `<transacts>` (no longer `EFFECT`); a `<public>` one is a shared write function.
- `src/lib.rs`: requests carry `owns` and `listed` (each at most 256, none twice, never implied) and libs are `{"name": {"src", "owns", "listed"}}`. `load_app(src, owns, listed, libs)`. `circuit_version()` is 9. `rust/lang/tests/lang.rs`: 57 tests, three new ones for owners, listed shared write functions and the request's grants.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 (binaryen 123 from npm, which rebuilt main's 1.8.131 module byte for byte) via `rust/tools/build_lang.sh`: `rust/web/circuit.wasm` 366,779 bytes, sha256 `0315c9884997a462761c704ca5368c8dcc44fe90b40f67458bea2b423f7792b9`, embedded in the exp7-platform 1.8.132 lean by `tools/embed_lang.py`.
- `tests/layer-lang.mjs`: every load and check passes `owns` and `listed`; five new checks run phase A1 through the lean's module and host, and nine run the lean's new `Exp7AtlasApps`. 104 checks.

## 2026-12-05 — a draft that fails takes its view with it (branch `claude/project-thread-18ld30`, Exp7 1.8.158)

- Matthew: stage 1 kept saying "waiting on your agent" after his agent wrote it, and a reload didn't change it. The agent
  wrote stage 1 as `{ input: { brief }, result: { files: ['references.md'], summary } }`; composer 4 takes
  `{ input: sha256, result: { text, files: [{ name, sha256 }] } }`, so the draft was left out, but the old view stayed on
  screen with stage 1 empty, and the next act in the composer wrote that old view back over the agent's file.
- `tests/layer-composer.mjs`: four new checks: a draft that fails takes the view it held with it and says why; a new
  view never takes a left-out draft's id; once the file is right its view comes back with the stage waiting for review;
  a left-out draft whose file is gone frees its id. All four fail on 1.8.157. 205 checks.

## 2026-12-05 — an out-of-date bridge brings this version's setup prompt back (branch `claude/project-thread-18ld30`, Exp7 1.8.159)

- Matthew: "When the bridge is out of date well have it show the prompt again and then that prompt will be the new one for
  the updated version."
- `tests/layer-composer.mjs`: four new checks: a bridge of another version takes the composer back to the prompt from any
  screen, titled "Update your agent's bridge", with this version's steps; the same bridge asked again leaves a dismissed
  prompt dismissed and another version brings it back; a bridge of this version links and the prompt is the first-time one
  again; the prompt has the agent stop a bridge of another version first. All four fail on 1.8.158. 209 checks.

## 2026-12-05 — the agent works a short brief through the stages itself (branch `claude/project-thread-18ld30`, Exp7 1.8.160)

- Matthew: "There is a problem where it doesn't do things automatically with the prompt given. It fails the basic task and
  multiple stages." and, of approving the failed Spec, "I approved it as in they had to figure out those".
- `tests/layer-composer.mjs`: four new checks on the setup prompt: it no longer has the agent fail a stage for a value the
  brief leaves open; it has the agent choose every open value and write each one down (Spec into spec.md), with nothing
  implied after; it has the agent keep checking the drafts and go on as soon as a stage is approved or changes are asked;
  the person still approves every stage and only something the agent can't choose stops one. The composer checks now
  expect composer 5. All four new checks fail on 1.8.159. 213 checks.

## 2026-12-05 — layers share depths, views can be removed, x and y, the positioning grid (branch `claude/project-thread-18ld30`, Exp7 1.8.161)

- Matthew: "I should be able to remove views, there needs to be a positioning grid too, and a way on the layer to enter in
  it's x, y. Make layers on the same depth". "Same depth" is read as several layers sharing one place in the stack, side by
  side, never overlapping there.
- `tests/layer-composer.mjs`: the fixtures are composer 6 (`exp7-view-draft/4`, `exp7-view/4`, each layer with its depth;
  `dep()` puts each B0 layer on its own depth, since B0 boxes overlap). New checks: depths 1 to K, highest first; Join above,
  Up and Down with shared depths; rows saying their depth and who shares it; a box, an x and y or a Join that would overlap a
  layer on its depth refused (turned corners count, touching doesn't); draft and repo files with no depth, a gap, the wrong
  order or two overlapping layers on one depth fail, and a `/3` file fails with no hint; x and y typed for the picked layer,
  and bad ones refused; the grid step, its lines never closer than 8 screen pixels, `snap`, and moves and scales on the grid;
  removing a view in two presses, never taken back from its draft or repo file and its id never reused; merge keeping who
  shares a depth from the side that changed it; the prompt's step 4; the real bridge deleting a draft (`DELETE /drafts/ID`)
  and its preflight allowing it. 265 checks.
- `tests/layer4-views.mjs`: two new checks run the view motion alone with a stand-in view. A node lifted by a hover, then
  greyed by the next layout (no hit), goes back at rest when the pointer enters another node, and a pressed node that lost
  its hit goes back at rest when the press ends; neither throws. Both fail on 1.8.161's first commit, which threw the error
  the Chrome check found (Join above or Up greyed at the top, then the next hover).
- `tests/layer1-static.mjs`: the 1.8.157 check on that hover line now reads the line as 1.8.161 writes it.

## 2026-12-05 — the stage stays put after a drag, and the grid draws whole cells (branch `claude/project-thread-18ld30`, Exp7 1.8.162)

- Matthew: "moving the layer with the mouse is possible but it jumps back to center after the translation, also the top most
  and left most column/row is cut half way".
- `tests/layer-composer.mjs`: after a drag and drop the stage keeps its frame, so the layer stays where it was let go, and so
  does every layout after it; the stage's height follows the kept window; a layer that leaves the window, or another view,
  frames the stage to fit again. The grid draws whole cells only: no line past the stage, each line from the first line
  across to the last, the top row and left column one step deep, and no lines on a stage too small for one cell. The frame
  and grid checks fail on 1.8.161 and pass on 1.8.162.

## 2026-12-05 — Move moves the layer, and a drag on the stage never scrolls the page (branch `claude/project-thread-18ld30`, Exp7 1.8.163)

- Matthew: "When I drag vertically the scroll jumps then resets the position", "just moving horizontally it scrolls
  vertically", "I think the move button moves the grid not the layer", "it should move the layer".
- `tests/layer-composer.mjs`: the stage is a drag node (its hit is the stage, no act); on a real scene a drag on the stage up,
  down, across or diagonally leaves the page's scroll where it was, and a drag below the stage still scrolls it. A Move
  inside what the stage shows changes only the layer; a Move or place past it grows the stage's window to take the layer in,
  so the layer is not put back in the middle and the view's origin stays on the stage. The drag-node, scroll and window
  checks fail on 1.8.162 and pass on 1.8.163; the 1.8.162 check that a layer leaving the window reframes the stage now
  checks that it grows the window.

## 2026-12-06 — a view saved as an app (branch `claude/project-thread-18ld30`, Exp7 1.8.164)

- Matthew: "make it so we can save a view as a user app".
- `tests/layer-composer.mjs`: apps are `exp7-app/2`, each listing the views it shows; an `exp7-app/1` record fails with no
  hint, and `views` that is not a list of view ids, each once, at most 64, fails; the built-ins list none. A view not in the
  atlas repo has no Save as app and saving it anyway says why; a view in the repo has it, with a name field; a blank name
  fails; Save as app makes the next free `appN` with the person's name, the running language, no parts, uses or circuit and
  the view, and it loads beside the built-ins with no failure. The app's view reads its live views from the repo's art
  folder, and its screen lays out at 390 and 1240 with the live views on a stage, a tab for each of several views, and a
  line saying why a layer, or a gone view, shows nothing. These checks fail on 1.8.163 and pass on 1.8.164.
- `tests/layer-lang.mjs`: the app records it makes are `exp7-app/2` with `views: []`.

## 2026-12-06 — groups of layers (branch `claude/project-thread-18ld30`, Exp7 1.8.165)

- Matthew: "we need to be able to save groups in a way where we can instance them or simply copy them, we need a way to group
  layers", and "copy would be with the same data and if you change something once it changes it everywhere because it's the
  same, instancing would be where it will have it's own data."
- `tests/layer-composer.mjs`: drafts are `exp7-view-draft/5`, repo files `exp7-view/5`, composer 7. A group file
  (`exp7-group/1`) is exactly `{ format, id, name, w, h, layers }`, art layers only, and each wrong one fails; each group
  file is its own fail point. Grouping needs two or more ticked layers, a name, and each layer's art in the atlas repo; it
  makes the next free `groupN` with the layers' bounds and their boxes moved into it; `gathered` puts one copy on top of
  C in their place and sends it at once with its group and no art. The group's live views are read from the repo, each its
  own fail point, and drawn on the stage; the copy's row has Ungroup and no Tick, and the groups list Place copy and Place
  instance; a copy can't go in a group, takes no brief, and opened shows its group instead of stages. A change to the group
  changes both copies. Place copy adds a copy; Place instance and Ungroup add an instance (the group's layers with fresh ids,
  their own data and the group's art) where expected; `within` scales and turns a group box; a copy of a failed group says
  why. A draft or repo file holds a copy; a person's app reads and draws a copy's group and says why a group layer shows
  nothing. These checks fail on 1.8.164 and pass on 1.8.165.
- Found in the Chrome check: once the copy is in the repo (`pushed`), `artWant` asks for no art for it. 9e0f7c6 threw here
  (`artSource` read the copy's missing `art`), so no layer's art loaded on the stage; it passes on the fixed lean.
- `tests/idle.mjs` "the lean ships the src/ host" fails on main's lean too (its jrender script is older than `src/jrender.js`);
  not from this change.

## 2026-12-06 — screens as data (branch `claude/project-thread-18ld30`, Exp7 1.8.166)

- Matthew: "You should be able to change everything, including the logic of things", and he chose the layouts first.
- New layer `screensdata` (`tests/layer-screens-data.mjs`, in the default list): the `exp7-screens/1` format and each kind of
  wrong file (`APP_INVALID` when read, `DATA_MISSING` for a missing path, formatter, view height or route); pieces, `each`,
  `if`, `use`, values and conditions; views with `when`, `start`, `place`, `height`, `paper` and `atLeast`. Budget's file has
  20 screens, and every Budget screen case (102) and every Home state at 320, 390 and 1024 (54) lays out exactly as it did on
  1.8.164 (commit 8793766; `EXP7_SCREENS_PREV` or `EXP7_SCREENS_PREV_REF` picks another).
- `tests/layer5-app.mjs`: every route is a screen in Budget's screens file, and the file has no screen that is not a route.
- `tests/layer1-static.mjs`: Home's risk legend is now a `{ if: 'hasRisk' }` in the calendar view of the screens file.

## 2026-12-06 — copies and instances of Budget (branch `claude/project-thread-18ld30`, Exp7 1.8.167)

- Matthew: "make it so that the platform apps can be opened and edited in the composer app, then saved as a new user app",
  copy and instance in his words for groups, and "Copy my entries" for what a new instance holds.
- App records are `exp7-app/3` (a new key, `base`). `tests/layer-lang.mjs` and `tests/layer-composer.mjs` use it; an
  `exp7-app/2` record now fails with no hint, as `exp7-app/1` did.
- `tests/layer-composer.mjs`: the composer offers Budget alone; Built-in apps shows with and without a view at 390 and 1240;
  Make a copy and Make an instance make the records (a name of 1 to 60 characters, the next free `appN`, Budget only, copy or
  instance); both load beside the built-ins with no failure, the instance owning its own atlas's parts while Budget keeps
  the shared atlas's; each wrong base fails alone (a base that isn't a loaded built-in, another `as`, a key too many, a copy
  with a circuit or parts, one that shows views, a base that is itself, a built-in with a base).
- `tests/layer-screens-data.mjs`: `Exp7Journal.run` refuses anything but Budget's run or an instance's `{ app, circuit,
  screens }`; with an instance's run its screens file is what a screen shows and its circuit is what a change comes from; an
  instance whose screens file isn't one fails alone; run back to Budget shows Budget's screens again.

## 2026-12-06 — an instance's circuit and screens through the agent (branch `claude/project-thread-18ld30`, Exp7 1.8.168)

- `tests/layer-composer.mjs`: composer 8 and the `app` route; Your instances lists each instance with where its run stands;
  a brief writes the instance's app draft (`exp7-app-draft/1`) with the repo's circuit and screens; each draft is its own
  fail point and the person's ask is kept over an older file; a result is checked (its screens read, its circuit loads with
  no part left out) and one that fails says why and can be sent back as the ask; Try it and Approve give the record and
  screens; an approved result in the repo reads as done; the app screen lays out at 390 and 1240.
- The real bridge: `/apps` keeps app drafts in `FOLDER/apps`, apart from view drafts (`/drafts` never lists them, each
  format refused at the other's path), an app draft for another id is refused, and `DELETE /apps/ID` is 405.
- The Move test allows `1e-6` past the stage's edge (a float error the taller layout showed).

## 2026-12-06 — tests for Exp7 1.8.169 (an instance's own art, deleting your apps)

- `tests/layer-composer.mjs`: composer 9; app drafts are `exp7-app-draft/2` with the art pack in `from` and `result`
  (`from.art` null for an instance with no art pack file); a result's art must load whole and draw every slot Budget's pack
  covers (`packWhy`), and what it changes is counted by piece (`artChanges`); Try it and Approve carry the art; Budget's
  circuit, screens and art fit in a draft.
- Your apps: every copy, instance and app made from views, each with its kind and Delete; Delete it fails before Delete and
  for an app that is not yours; the ask says what goes; `appGone` forgets the app, its run and its app screen.
- The real bridge deletes an app draft (`DELETE /apps/ID` is 200, then 404), only with its code.
- `tests/layer-screens-data.mjs`: an instance's run assigns its own pack to Budget's screens; a slot it leaves undrawn fails
  alone; no art, or art that is not a pack, leaves no pack (`ART_MISSING` in `art.run:ID`), never Budget's; running Budget
  again restores Budget's pack.

## 2026-12-06 — tests for Exp7 1.8.170 (an app's layout: its sections as layers in free boxes)

- `tests/layer-screens-data.mjs`: runs carry `layout` (exactly; a run without it fails). Free boxes: a box for each view where
  the column puts it lays out the same places; the page ends viewPad below the lowest box; a view with no box is left out;
  a box narrower than the column lays its view out at the column's width and shrinks it to fit; turns and centring; places
  mapped through each view's transform; drawing order by depth; boxes scale with the column at 1440. A run with a layout of
  sections lays Home in it; layouts that are not views of the sections fail; running with `null` gives the column back.
  `Exp7Journal.preview` with and without sections.
- `tests/layer-composer.mjs`: Your apps has Layout for a copy and an instance; an empty layout is refused; `AppView` makes a
  layer per section, bottom first, established and pushed as made, and round trips through `fromRepo`; sections that repeat,
  are not named, have art or are in a group fail; the Sections view has no Add layer, Tick, Open or groups, and the composer
  refuses each; Layout again opens the view; Move; `onStage` gives the sections to draw, and null for a view of art layers.
  Deleting an instance now also names its layout.
- `tests/layer-screens-data.mjs`: `JRViews.poseView` scales, moves and half-turns a whole view; any other turn fails as that
  section's own failure (`COMPONENT_INVALID`, saying the turn), because the renderer the lean ships turns a group with groups
  inside it only by half turns.
- `tests/layer-composer.mjs`: an instance's layout is its own view next to every copy's; deleting the instance takes it out of
  the composer and closes it, and every copy's stays.

## 2026-12-06 — tests for Exp7 1.8.171 (open a section of an app's layout; its logic in the agent's prompt)

- `tests/layer-composer.mjs`: composer 10 and app drafts `exp7-app-draft/3`, whose run is exactly
  `{ id, brief, section, from, asked, result }`; drafts in /2, or with no `section`, fail. Every section of a copy's or an
  instance's layout now has Open. A copy's section page shows its part of the screens file and the acts it fires, at 390 and
  1240, and takes no brief (a copy runs Budget as it ships). An instance's section page waits on the repo read, fails its
  brief with no bridge, and with one starts the instance's run carrying the section (`{ id, name, part, acts }`); the app
  screen names the section, and See the change opens it. The plan section fires no act of its own; a layout whose screens file
  has no links section shows that and fails its brief. Wrong `section` values fail the draft. The setup prompt has step 9.

## 2026-12-06 — tests for Exp7 1.8.172 (art layers of your own in an app's layout)

- `tests/layer-composer.mjs`: the layers view of an app's layout is titled Layers and has New layer name and Add layer, with a
  line that its sections are drawn live and added layers are your own art. Add layer puts an art layer on top at a depth of its
  own, picked; its row has Open and no Tick, and ticking it is refused (never a group). It waits for its stages: the layout
  goes to the repo without it until it is released. `onStage` gives `layers` (empty with none), and an art layer with its live
  view (key, piece, box, kept box, depth), and leaves out one with no live view yet.
- `tests/layer-screens-data.mjs`: free boxes with `layers` draw each art layer as view `layer:ID` by depth among the
  sections, in its box, the sections where they were; one that does not draw fails alone (`screens.layer:budget:ID`); free
  boxes without `layers` fail. Runs now need `packs`: a layout with an art layer and its pack draws it; a missing, unread or
  pieceless pack, and a copy of a group in a layout, fail alone (`budget.layer:budget:ID`) and the sections run; runs with no
  or wrong `packs` are refused. `Exp7Journal.preview` takes `layers` and draws them as the page does.

## 2026-12-13 — renderer shipped and tests for Exp7 1.8.175 (copies and instances work after edits)

- The projective-groups renderer (2026-11-26) ships in the lean: `tools/pack.py` put `src/` of main into exp7-platform 1.8.175
  (wasm `7df86ff6…`, 302,784 bytes; `jrender.js` with `setGroupMatrix`, `quadMatrix` and no -3 error). `tools/extract.py
  --verify` against the 1.8.175 lean gives `src/` byte for byte, and `tools/check_host_sync.py` passes. No Rust change.
- `tests/layer-screens-data.mjs`: the half-turn checks are replaced. `JRViews.poseView` still scales, moves and half-turns a
  whole view; a view turned 10 degrees now draws with nothing recorded, and a tap at the point the turn moved a part to hits
  that part; a place that is not finite fails as the section's own failure (`COMPONENT_INVALID`) and changes nothing.
- `tests/layer-composer.mjs`: the shell's `layoutOf`, `layoutChanged`, `openApp`, `viewWrote` and `readAtlasViews`, run alone
  with stand-ins and made-up apps. A copy reopened with its layout unchanged is only shown; a push of every copy's layout
  saves the copy's data and marks it stale without mounting it under the composer, and its next open mounts it again; an
  instance that is showing is mounted again at once when its own layout is read changed from the atlas repo; other views,
  and Budget itself, are untouched. Against the 1.8.174 lean these fail (no `layoutOf`, a copy kept its old layout).

## 2026-12-13 — tests for Exp7 1.8.176 (text alignment and the props a component takes)

- No change to `src/`, `rust/` or `tools/`.
- `tests/layer1-static.mjs`: every component lists the props it takes (never `c` or `key`), and one registered without that
  list is refused. `Exp7Components.takes` passes `c`, `key` and listed props and fails any other prop (`COMPONENT_INVALID`,
  `takes no prop NAME`). Budget's own screens file passes `Exp7Screens.propsWhy`, which finds a bad prop in a piece, an
  each, an if and a view and says where. Note, Heading and Title: no align draws exactly as align start did; start, center
  and end put each line at the start, the centre and the end of the same box with the same lines; any other value fails the
  part. A centred Note that wraps centres each line on its own.
- `tests/layer-screens-data.mjs`: an instance whose agenda Heading has align center draws Home whole. With a prop Heading
  does not take, in free boxes agenda is left out alone (`screens.view:budget:agenda`) and the other views draw where they
  did; in the column Home fails, saying which prop.
- `tests/layer-composer.mjs`: an agent's result whose screens give a Note a prop it does not take fails the composer's
  checks and says which; Notes with align center pass them. The prompt's step 10 lists every component with its props and
  says what align does.
## 2026-12-13 — runtime upgrade phase 0: bench and perf layer (exp7-platform 1.8.177)

- `tests/bench.mjs`: times a Budget tap flow, a composer free-box layout edit and batch evaluation (a 1,000-step Exp7Lang score, 1,000 alternatives one Exp7Lang call each, one JFEngine batch of 1,000) with the lean's `Exp7Perf` probes on. Results are [MEAS] for the machine that runs it, never Mac evidence.
- `tools/bench/chrome-bench.mjs`: JRender's present (encode and submit, CPU side) and the test page in headless Chrome (SwiftShader; [MOCK] as visual evidence). Needs `PUPPETEER_DIR` pointing at a folder with `node_modules/puppeteer-core`.
- `tests/layer-perf.mjs` (layer `perf`): probes off by default, record when on, and change no answer.
- `provenance/bench/phase0-1.8.177-*.json`: the baseline, also in exp7-platform `docs/perf-baseline.md`.
- The two `testpage` failures (`src/jrender.js` and `src/jrender.wasm` against `provenance/manifest.json`) are on main already since 1.8.175 (stale manifest); phase 4 fixes them.
- No change to `src/` or `rust/`.

## 2026-12-13 — tests for Exp7 1.8.178 (a screen's facts from the app's circuit)

- `tests/layer-screens-data.mjs`: a one-column screen `{ parts, facts }` reads, and each wrong facts (`{ fn, args }` exactly, a function name, args an object of parameter names and values) fails; a screen of views can't have facts. `Exp7Screens.facts` joins the record a small test circuit gives to the scope, gives back the same scope for a screen with no facts, and fails the screen for a name the scope has (APP_INVALID), something other than a record or a failing function (CIRCUIT_FAILED) and an arg whose path is not there (DATA_MISSING). `Exp7Screens.callsWhy` passes `<computes>` and `<reads>` calls with exactly the parameters and says why for a missing function, a write and other args. Budget's day actions screen takes its marks from `Budget.Marks`, and Budget's screens pass `callsWhy` against Budget's circuit. `Budget.Marks` on a made-up atlas: marked, preferred and unavailable among the choices or its own; a bare id, no choice or no item has none; an item with a requirement saved as a list, or `alts: null`, is not there to the circuit.
- Five new day actions cases (`drive`, the choices themselves; `bus`, the preferred one; `cash`, no choice; `bus` and `drive` unavailable) compared with the screens as code (1.8.164), each made-up atlas. The fixture saves items with `alts: null` and `jreq: []`, which fit no field of Budget's item, so these cases leave both out (`fitItems`), as the app saves an item.
- `tests/layer-composer.mjs`: an agent's result whose facts call a function the circuit does not have, with other args or a write fails its checks and says which; Budget's own facts pass; the prompt has step 11, Facts.
- The screens-data check for a screen with both parts and views now reads the new message (`exactly { parts }, { parts, facts } or { views`).
- No change to `src/` or `rust/`.

## 2026-12-13 — tests for Exp7 1.8.179 (the cash list's facts from Budget's circuit)

- `tests/fixtures/budget.mjs`: the made-up atlas saves an item as Budget saves one, with no `alts` or `jreq` when it has none (before, `alts: null` and `jreq: []`, which fit no field of Budget's item, so to its circuit the item was not there). The 1.8.178 day actions cases no longer need `fitItems`, which is gone.
- `tests/fixtures/screens.mjs`: a screen case may change the atlas before the views are made (`prep`).
- `tests/layer-screens-data.mjs`: Budget's cash list screen takes its rows from `Budget.Cash`; a new cash list case (owned, no kind and no as-of day, no amount) compared with the screens as code (1.8.164), each made-up atlas; `Budget.Cash` on a made-up atlas: the board's order, cash, owned and neither, and left out alone a bare id, an item that is not there, has no values or no amount, has only a `cost`, an amount saved as text, or `alts: null`; an empty board; no asset board, or one that is not there, fails.
- No change to `src/` or `rust/`.

## 2026-12-13 — language 15, days of the calendar (Exp7 1.8.180)

- `rust/lang`: language 15. Exp7's library gains the calendar: a day is an int, the days since 1970-01-01 (proleptic Gregorian, no time of day or zone). `Day[S]` reads `YYYY-MM-DD` (exactly ten characters, a real date) and `DayText[D]` writes it, 0000-01-01 to 9999-12-31; each fails `DATE` otherwise. `Weekday(D)` (Sunday 0), `MonthDay(D)` and `MonthLength(D)` can't fail, for any int. `VERSION` is 15.
- `rust/lang/tests/lang.rs`: `calendar_days`: known days, leap days, text that isn't a day, every day of 1600 to 2400 there and back, the ends, ints far past 9999, and the brackets and failure-context checks.
- Build: rustc 1.97.0, wasm32-unknown-unknown, wasm-opt version_123 (binaryen 123.0.0) via `rust/tools/build_lang.sh` (main rebuilt byte for byte first, `371fc296...`): `rust/web/circuit.wasm` 390,236 bytes, sha256 `771eb8b01d891570351aa25efcb5ca1a87247a0baa03ad3a67a0f511ba91df55`, embedded in the exp7-platform 1.8.180 lean by `tools/embed_lang.py`.
- `tests/layer-lang.mjs`: the language is version 15; an app record written for language 14 is refused; the calendar built-ins held against JavaScript's calendar for every day from 2023-10-24 to 2028-03-10, and their failures. `tests/layer-composer.mjs`: its made-up app records are language 15.

## 2026-12-13 — runtime upgrade phase 1: bitwise built-ins, lowering, bounded passes (exp7-platform 1.8.181)

- `rust/lang/src/check.rs`, `rust/lang/src/eval.rs`: built-ins `BitAnd`, `BitOr`, `BitXor`, `BitNot`, `PopCount` (int to int) and the failable `ShiftLeft[]`, `ShiftRight[]` (arithmetic), `ShiftRightLogical[]`; a count outside 0..63 fails (`SHIFT`). `VERSION` stays 14 (additive; an app record must name the running language exactly).
- `rust/lang/tests/lang.rs`: three tests (the operations, checked at load, a full adder as a combinational circuit). `cargo test`: 65 passed.
- `rust/web/circuit.wasm`: rebuilt with `rust/tools/build_lang.sh` (rustc 1.97.0, wasm-opt 123), 387,194 B.
- `tests/layer-lower.mjs` (layer `lower`): exp7-platform's `Exp7Lower` gives JBlueprint's score on 300 random graphs (1,800 scores, NaN where it gives NaN); graphs it can't lower fail alone; a 4-bit adder in the lean; the views runtime stops a pass cascade at 64 and records it.

## 2026-12-13 — runtime upgrade phase 2: three execution tiers (exp7-platform 1.8.182)

- `src/jrender.js`, `rust/web/jrender.classic.js`: `Renderer.prepass`. This is an optional list of `f(encoder)`; `present()` calls each one with its frame command encoder before `beginRenderPass`, so compute work shares the frame's encoder and submit. Nothing is read back per frame. Packed into the lean with `tools/pack.py`; `tools/check_host_sync.py` passes. `provenance/manifest.json` is still stale since 1.8.175 (Phase 4).
- `tests/layer-exec.mjs` (layer `exec`, 19 checks):
  - routing;
  - tier 1 equals one Exp7Lang call per item, and failing items are recorded alone;
  - tier 2 through a stand-in Worker in its own vm context: same scores, Transferable columns detached on the sender, a refused Worker (SecurityError) falls back to tier 1, a worker that breaks mid-batch is dropped and its part runs on tier 1;
  - bit kernels and Life on tier 1 when there is no GPU;
  - the prepass hook in the lean.
- `tools/bench/chrome-exec.mjs`: real Workers and WebGPU in headless Chrome (SwiftShader). Covers tier 2 vs tier 1 batches, tier 3 bit kernels vs tier 1, a GPU-resident Life attached to the test page's renderer (0 mapAsync during frames, one read equal to the CPU's), and a data: URL page (origin null). Results are in `provenance/bench/phase2-1.8.182-chrome-exec.json`; [MEAS] box only, GPU [MOCK].

## 2026-12-13 — runtime upgrade phase 3: resident circuits, column scores (exp7-platform 1.8.183)

- `rust/lang/src/lib.rs`: resident circuits. New ops: `open` (parse, link and check once, keep under a handle), `atlas_open`, `score_open`, `fire_open`, `score_cols` and `close`.
  - At most `MAX_RESIDENT` (64) are open; the one used longest ago is closed. A closed handle answers `HANDLE`.
  - New wasm exports: `circuit_cols(n)` (the float64 column buffer) and `circuit_vals()` (the value buffer).
  - `VERSION` stays 14.
- `rust/lang/tests/lang.rs`: 3 tests (resident answers equal the full request's, the bound, `score_cols`). `cargo test`: 68 passed.
- `rust/web/circuit.wasm`: rebuilt (rustc 1.97.0, wasm-opt 123), 396,889 B.
- `tests/layer-resident.mjs` (layer `resident`, 18 checks): Budget's real circuit through its handle, handle sharing, the bound, `scoreRows`, `resident`, and `Exp7Codec`.
- `tests/layer-exec.mjs`: tier-2 batches of 2,500 items (SMALL is now 2,048). `tests/layer-lang.mjs`: the one-try check follows the column buffer.
- `provenance/bench/phase3-*.json`: the bench re-run back to back with 1.8.177, and the Chrome tier check.

## 2026-12-13 — runtime upgrade phase 4 (exp7-platform 1.8.184): hygiene, provenance, viewer, app-data audit

- `src/jrender.js` header: the core wasm is 302,784 B, sha256 `7df86ff6fb781a1dc69b63f2f94d6efa6954ae6fd8427db3d3de5e581a3753f0` (it named an older 299,098 B build). The lean's `jr-asset-sizes` block is corrected in exp7-platform 1.8.184.
- New `tools/build_manifest.py --lean LEAN [--out OUT] [--check]`: lists every embedded block of the lean (key, size, SHA-256, upstream), checks the blocks built from `src/` and `rust/web/` byte-for-byte, and checks the size labels against the bytes. exp7-platform keeps its output as `docs/build-manifest.json`.
- `provenance/manifest.json` regenerated with `tools/extract.py --platform` against the phase 4 platform commit, so the testpage layer has a real source sha and release.
- New `tools/audit-app-data.mjs CHECKOUT [--lean LEAN] [--json OUT]`: a diagnostic schema audit of exp7-app-data. It writes nothing and migrates nothing. The result against `a4fc63e` is in `provenance/audit/exp7-app-data-a4fc63e.json`: 18 ok, 3 info, 0 warnings, 0 errors.
- New `tests/layer-viewer.mjs` (the `viewer` layer): the public viewer and the platform's viewer code under a stand-in fetch and IndexedDB: tip cache, 403/429 until reset, stale-tip and cached-platform launch, never unverified bytes [MOCK].


## 2026-12-13 — runtime upgrade follow-up (exp7-platform 1.8.185)

- `rust/lang`: kept atlas. New ops `atlas_patch` (set, delta, add, remove, drop, put; at most 4,096; what does not fit is listed, nothing applied in part) and `atlas_get`; `"keep":true` on fire_open, score_open and score_cols moves the request's atlas into the resident circuit (not on a REQUEST or HANDLE failure). Reads lend values without cloning (`peek`).
- `rust/lang`: host jobs. `HostFloats(Job)` / `HostInts(Job)` in `<suspends>` functions read the request's `host` answers after a turn on the clock; a job with no answer fails its task (PENDING) and is listed in the answer's `needs`; a `failed` answer is a HOST fault of that task.
- `rust/web/circuit.wasm` rebuilt (wasm-opt 123), 407,286 B. `cargo test`: 73 tests (5 new).
- New layers: `keep` (kept atlas parity with whole-atlas calls, `<decides>` rollback, SHAPE isolation, Budget's revision guard), `jfgpu` (JFEngine on JRender's device, [MOCK] device), `host` (host jobs through Exp7Exec), `codec` (E7C1 opt-in, round trip, ints past 2^53, DATA_MISSING isolation, legacy reads). `lower` checks column form = map form = scoreColumns; `demo` checks the Exp7Lower ranking text; the B13 fixture in `lang` moves `rev` after its in-place change.
- `tests/bench.mjs`: the old 2,000-item save is refused by Budget's circuit (calendar past 1,000 items); an accepted 2,000-item save is timed whole and kept.
- `tools/bench/chrome-exec.mjs`: the 2,000-item save (any lean), a host job on real Workers, JFEngine's route, E7C1 through IndexedDB, the null-origin viewer's refusals. Results in `provenance/bench/followup-1.8.185-*.json`.
- `provenance/manifest.json` regenerated against the follow-up platform commit.

## 2026-12-13 — the runtime upgrade lands on main (exp7-platform 1.8.185; stack 1.8.178 to 1.8.182 renumbered 1.8.181 to 1.8.185)

- Matthew: "Make your work on 182 go into main please" and "and renumber the releases". `upgrade/land-stack-on-main` merges `upgrade/phase4-hygiene` (phases 1 to 4 and the follow-up, #104 to #108) into `main` (language 15, days of the calendar, #109 to #111).
- Conflicts: `rust/lang/src/check.rs` (built-in table and types: main's `Day`, `DayText`, `Weekday`, `MonthDay`, `MonthLength` kept with the stack's bitwise and `HostFloats`/`HostInts`), `rust/lang/src/eval.rs` (both sets of built-ins), `rust/web/circuit.wasm` (rebuilt from the merged source with `rust/tools/build_lang.sh` and binaryen 123: 411,990 bytes, sha256 10654cbc...), this file (both sides' entries).
- Renumbered in the lines the stack wrote: comments, test names and version checks (layer-viewer's launcher 1.8.184, resident 1.8.183+, keep 1.8.185+, exec 1.8.182+). layer-lower now expects main's language 15 (the bitwise built-ins add no version). Bench and audit records under `provenance/` keep the old numbers they were written with; exp7-platform `docs/version-lineage.md` has the mapping.
- cargo test 74 passed; the Node suite against the merged lean passes every layer.

## 2026-12-14 — 1.8.186: E7C1 is the only stored form (not opt-in)

- exp7-platform 1.8.186 (lean `8e92f318…`): `Exp7Codec.stored` always writes E7C1 for IndexedDB saves (`budgetKv`) and bsSeal's `atlas.sealed`; the `exp7.storage.codec` flag, `on/optIn/force` are gone. Reads still take a legacy JSON / structured-clone record and the next save writes it back as E7C1. An encode that cannot be done fails loudly (`Exp7Fail`), with no fallback to JSON.
- `tests/layer-codec.mjs` rewritten for the default form (legacy read then write-back, loud FAIL on an unencodable save, fake-IndexedDB `budgetKv`); `tools/bench/chrome-exec.mjs` codec section checks the default form; new `tools/bench/codec-cost.mjs` measures save/load/restore cost and the runtime path.
- [MEAS] headless Chrome 157 on the box (not Safari, not a Mac): E7C1 costs more than the structured clone it replaces: 2,000 items write 27 ms vs 2 ms, load 6.4 vs 2.4 ms, 232,705 B vs 171,853 B (V8 serialized); 10,000 items write 150 vs 16 ms, load 41 vs 15 ms. After load the atlas is deep-equal and NewCost / 1,000 alternatives / 2,000-row score take the same time either way. Nothing was tuned. Results in `provenance/bench/e7c1-default-1.8.186-*.json`.
- `src/`, `rust/` unchanged; language version stays 15 (main's).


## 2026-12-14 — 1.8.186 amended: E7C2, a binary form that beats JSON and the structured clone on load and bytes

- Matthew: "Maybe we continue to improve the binary so it's actually better than the json". exp7-platform 1.8.186 (still unmerged #215, amended; lean `9a1bbb6e…`) now writes **E7C2** for IndexedDB saves and bsSeal's `atlas.sealed`. E7C2 keeps one text table decoded in one pass, shapes with typed fields, and varints, and it has no read-back on pack. E7C1 and legacy JSON or structured-clone records still read, and a record converts only on a normal save. Strict fail stays: no JSON fallback.
- Profile first (2,000 items): 46% of E7C1's 232,705 B was repeated keys with u32 lengths, and ints took 8 bytes each. Its time went to a TextEncoder/TextDecoder call per string, a BigInt per int, and a full read-back on every pack.
- `tests/layer-codec.mjs` rewritten (43 checks): exact round trips, a seeded fuzz, `__proto__` safety, legacy, JSON and E7C1 reads with write-back as E7C2, damaged bytes, and unencodable values failing loudly. `tools/bench/codec-cost.mjs` now times E7C2, JSON, E7C1 (with and without read-back) and the structured clone in separate gc'd blocks (Chrome with `--expose-gc`). `tools/bench/chrome-exec.mjs` checks the E7C2 default and that E7C1 still reads.
- [MEAS] headless Chrome 157 on the box (not Safari, not a Mac), median of 15, three runs (`provenance/bench/e7c2-1.8.186-run{1,2,3}.json`). At 2,000 items: write 1.9 ms against 1.6 to 2.1 for the structured clone, 1.4 to 1.6 for JSON and 29 to 31 for E7C1, which is **not a win**; load 0.9 to 1.0 against 1.7 to 2.9; 54,849 B against 171,853 B (V8) and 232,705 B (E7C1). At 10,000 items: write 7.0 against 8.6 to 9.0, load 3.0 to 3.3 against 8.4 to 9.2, 244,757 B against 827,853 B. atlas.sealed is smaller and restores faster than with JSON plaintext.
- `src/` and `rust/` unchanged; the language version stays 15.

## 2026-12-14 — 1.8.187: only the composer opens (Budget and the Exp7 demo paused)

- Matthew, 2026-12-14: "pause on the old apps and only keep the composer itself that does mean all platform apps will disappear from this point on for now", then "also remove the other app like the demo app".
- `tests/layer-composer.mjs`: the composer offers no built-in (`Exp7Composer.BASES` empty and frozen); Built-in apps, Make a copy and Make an instance are not shown at 390 and 1240, with or without a view; a copy or an instance of Budget is not made (`composer:base`, recorded, the note says the built-in apps are paused). Copy and instance records made before still load through `Exp7AtlasApps` (built by hand in the test now).
- New checks on the shell's own app code, run alone with stand-ins (made-up apps): `PAUSED_APPS` is budget and exp7 and `DEFAULT_APP_ID` is composer; Apps lists the composer and the apps made from views only; Budget, the demo, a copy, an instance and a trial are paused; a Budget or demo launch gets no launch and no acknowledgement; mounting a paused app is refused (`app_boundary`, `paused`) and runs nothing of it; opening Budget or the demo opens the composer; a saved paused last app opens the composer and reading it writes nothing; with no composer and no apps of your own nothing mounts and Apps shows.
- Budget's, the demo's and the copies' own layers are unchanged: their code stays in the lean, paused, and is still tested.

## 2026-12-14 — 1.8.188: zoom and pan for the public viewer (tests, browser check)

- Matthew, 2026-12-14: "can we make it so someone can zoom for the Christmas party floor plan". exp7-platform 1.8.188 (branch `viewer/zoom`, `55aa834`) adds an opt-in zoom to the public viewer; this change is its tests and checks. `src/` and `rust/` unchanged (JRViews is a consumer block authored in the lean).
- `tests/layer-viewer-zoom.mjs` (16 checks, run inside the `viewer` layer, 27 checks in all): the composer's `frameOf` with no fit, a fit of z 1 or an unusable fit is the frame it always was, and with `fit { rect, z }` the art's scale is exactly z times its scale in `rect` (past its natural size) and every point sits at P + z (u - P); the zoom state's arithmetic taken out of the lean and run alone (range 1 to 8, the scene W1 + (z-1) w1 by H1 + (z-1) h1, a pan never leaves the scene, a pinch or button keeps the point under the fingers, zoom 1 is the screen centred, the kept place); opt in (the platform reads zoom only when it is exactly true; the viewer launcher template passes it only then); the WebKit pieces and the recorded failure are present. [MOCK] Node, no GPU. A mutation (the fit scale times 1) fails the check.
- `tests/layer-viewer.mjs`: the existing check on the platform's `VIEWER` handoff now expects `zoom` after `sha`.
- `tools/bench/viewer-zoom.mjs`: the Christmas party floor plan's viewer in headless Chrome 157 on the box (SwiftShader), 22 checks, **all pass** (`provenance/bench/viewer-zoom-1.8.188.json`): zoom 1 is pixel-identical to the same platform with zoom off and to platform 1.8.187's own drawing (a baseline image and a lean of 1.8.187); the controls show only when opted in; the laid-out scene is exactly the model's size at 8x; reset is pixel-identical again; a two-finger pinch (CDP touch [MOCK]), a one-finger drag, cmd + wheel, plain wheel, Safari gesturestart/gesturechange (synthetic [MOCK]), keys and double click; a forced failed zoomed draw is recorded (`CONTEXT_FAILED` `viewer:zoom`), said on screen and shows the whole plan, and zoom works again after; a live edit (a mocked new tip of the pack, request interception; nothing pushed) redraws at the same zoom and place; a null-origin sandboxed iframe (refused storage recorded as info) and `file:`; a phone (390 x 844 at 3x, touch): the pinch zooms the plan, the page does not zoom, the controls sit inside the screen.
- WebKit: Playwright's WebKit (Safari 27.2 engine) loads the page with no script error and the controls stay hidden, but it has no WebGPU, so it cannot draw the plan; nothing zoomed was run in it. Safari, the Shortcuts web view and iPhone/iPad are [USER-HW] [OPEN] (exp7-platform `docs/user-hw-1.8.188.md`).
- `provenance/manifest.json` against exp7-platform `55aa834` (1.8.188); `tools/extract.py --verify` reports the 9 files under `src/` byte-identical.

## 2026-12-14 — 1.8.189: smooth zoom for the public viewer (tests, browser check, profile)

- Matthew, 2026-12-14: "when zooming it's pretty laggy fix it". exp7-platform 1.8.189 (branch `viewer/zoom-smooth`) fixes it; this change is its tests, browser check and profile. `src/` and `rust/` unchanged (JRViews is a consumer block authored in the lean).
- Cause [MEAS, headless Chrome 157, SwiftShader, box]: each sharp redraw loaded the whole zoomed scene (524 items) into the core, one synchronous task of 106 / 156 / 218 ms at 2x / 4x / 8x (layout 8 to 11 ms, composer 0.5 ms); a pan at a drawn zoom redrew the whole scene per move; the CSS transform was cleared two frames after the new picture; a redraw could start mid-gesture. Fix: `View.show` `opt.cull` (items wholly outside the screen window are not emitted) and `opt.layout`, a margin on the drawn picture so a pan inside it is a CSS move, draws only after input stops, per-frame coalescing, the old picture kept until the new one is drawn.
- `tests/layer-viewer-zoom.mjs` (now 24 checks in the `viewer` layer): the cull taken out of the lean and run alone (what it drops, what it must keep: a segment it does not know, a number that is not finite, text, other items), the margin (about 4%, whole pixels, inside the pixel budget), when a pan or a zoom needs a new picture, and that draws wait for input to stop, are coalesced per frame and that the transform is cleared with the new picture. [MOCK] Node.
- `tools/bench/viewer-zoom.mjs`: 28 checks, **all pass** on the final lean (`provenance/bench/viewer-zoom-1.8.189.json`). New: a commit at 2x, 4x and 8x is one culled draw with a viewport; a pan inside the margin draws nothing; a 40-event wheel stream draws nothing while it runs and once after it stops; the sharp picture lands where the preview was (a shift of 8 px would show as a bigger difference). The pan and gesture checks now read the wanted state (`VZ.want`), the drawn one is `VZ.c`.
- `tools/bench/zoom-prof.mjs` with `zoom-harness.mjs`: the profile (A wheel stream, B wheel with gaps, C drag pan, D CDP touch pinch, E commit at 2x 4x 8x, F key pan). Interleaved old (1.8.188) and new (1.8.189) runs, CPU 4x three runs and 1x two runs, raw data in `provenance/bench/viewer-zoom-ab-1.8.189.json`. Commit at 4x 154 to 11 ms, at 8x 174 to 12 ms, at 2x 111 to 88 ms (CPU 4x: 549 to 45, 704 to 36, 435 to 344); the longest task with a wheel pause 194 to none; drag pan frame p50 50 to 16.7 ms; key pan p95 100 to 16.8 ms. D (CDP touch) is limited by the headless browser's event delivery (about 55 ms per event on both builds) and is not a measure of either.
- A zoomed picture compared with 1.8.188's at five zoom and place states: two identical, three with at most 15 isolated edge pixels different (largest step 76 of 255) [MEAS]. Zoom 1 is pixel-identical to 1.8.187.
- Not measured: Safari, the Shortcuts web view, an iPhone, a real GPU compositor [USER-HW] [OPEN] (exp7-platform `docs/user-hw-1.8.189.md`).
- `provenance/manifest.json` against exp7-platform `4f7d7dd` (1.8.189); `tools/extract.py --verify` reports the 9 files under `src/` byte-identical; `tools/build_manifest.py --check` and `tools/check_host_sync.py` pass.

## 2026-12-14 — 1.8.190: viewer zoom with levels of detail baked ahead of time (tests, browser check, profile)

- Matthew, 2026-12-14: "Just build it where all of the lods are basically done ahead of time". exp7-platform 1.8.190 (branch viewer/zoom-lod, from main d1a930e, which has 1.8.189) bakes the whole plan at 2x, 4x and 8x after the first draw; while zoomed, each gesture frame only transforms and places one baked level. This change is its tests, browser check and profile. src/ and rust/ unchanged.
- tests/layer-viewer-zoom.mjs: the levels (2, 4, 8), the level drawn at each zoom from 1.05 to 8 (never magnified; a missing level is skipped), a mutation of the level choice (always 2, always 8) that must fail the table, a zoomed frame that lays out and loads nothing, the gesture and commit paths, the bake and its recorded failure, a new screen size, and the way back to 100%. The viewer layer: 46 passed, 0 failed. Full suite: 40,689 passed, 0 failed.
- tools/bench/viewer-zoom.mjs: 27 checks, all pass (provenance/bench/viewer-zoom-1.8.190.json). The checks of the 1.8.189 commit path now check the baked-level path: the level drawn at 2x, 4x and 8x with no layout or scene load, a pan that moves the baked picture while the finger is down, a wheel stream drawn sharp as it runs, and a level that cannot be drawn recorded and the whole plan shown.
- tools/bench/zoom-lod-prof.mjs: frame pacing at 1x, 2x, 4x and 8x for pinch, wheel pan and drag, and after release; 1.8.189 against 1.8.190, CPU 1 and 4, two runs each (provenance/bench/viewer-zoom-lod-1.8.190.json). [MEAS] SwiftShader.
- Not checked: Safari, the Shortcuts web view, an iPhone [USER-HW] [OPEN] (exp7-platform docs/user-hw-1.8.190.md).

## 2026-12-15 — 1.8.191: a person's app runs (its circuit, its own data, Heading, Note and Button parts)

- Matthew, 2026-12-14: "only work from the composer and try making a new app only using the composer, improving the composer to be able to do so", then "The apps you make are only per test and will disappear for each composer improvement, ok now you can make whatever apps."
- `tests/layer-composer.mjs`: a made-up water-counter app (circuit, screens file, data) checks `Exp7Composer.PARTS`, `appScreens` (a file with a gap, a view-named screen with views, an unknown prop, a Button whose `fires` is not an event, or a screen not named by a view id is `APP_INVALID`), `appParts` (facts worked out once and a failed facts leaves the screen's parts out; a path that is not there, an empty Button label or a text that is not text leaves that part out alone, each in its own context; a view with no screen gives none) and the composer's nodes (Heading, Note, a Button acting `userapp:fire:EVENT`, the muted why line).
- New checks on the shell's own code, run alone with stand-ins: two presses count up and keep the data; a press no handler takes, a broken handler, data not kept, no data, a press while another is kept, and a press that lands after the app closed each change nothing and are recorded; a screens file that is not one, or no data, gives the why line; deleting an app made from views deletes its screens file and its database.
- Renumbered on 2026-12-15 from 1.8.188 to 1.8.191: main took 1.8.188 to 1.8.190 (viewer zoom), and this is built on main's 1.8.190 with all of it kept.
- `src/`, `rust/` unchanged; the language version stays 15.

## 2026-12-15 — 1.8.192: stored levels of detail (made with the view, only loaded by the viewer)

- Matthew, 2026-12-15: "there is a slight issue where the first zoom lags, I think it's because the lods are done then", then "Honestly it would be even better if the lods were calculated as part of the view creation, in the composer, that means they would be stored in as data, and then durning runtime just loaded. That's closer to how Nanite works too", and "Store the levels". Also: "We will note to make our mesher faster in the future" (noted only, no work in this release).
- Cause [MEAS, his Mac, Chrome]: 1.8.190 baked its levels after the view was ready (267 to 287 ms later), so a first zoom inside that time had 108 to 115 ms frame gaps.
- `rust/runtime/src/dl.rs`: a scene can be exported as a stored mesh and loaded back (`DlScene::mesh_export` / `load_mesh`, wasm `jrd_export_mesh` / `jrd_load_mesh`). Format JRDM version 1: magic, version, w, h, group count, vertex count (u32 words), then the group table (32 f32 a group) and the vertices (4 u32 a vertex). A loaded scene is never tessellated again: `groups_update` composes the root group's transform into the stored table (`mesh_groups`), `resize` and `compact` do no tessellation, `patch` returns -8, a turned or sheared root returns -3. Export fails first (-7 root transformed, -4 projective or exact-clip groups, -6 a lazy group with items); load fails first and leaves the scene as it was (-1 magic or version, -2 length, -4 a group or number it cannot use). 5 new tests (`mesh_tests`); `cargo test --release` passes.
- `src/jrender.js` (and `rust/web/jrender.classic.js`, kept in sync): `DLScene.loadMesh(bytes)` and `exportMesh()`, each throwing with the core's reason.
- Build: rustc 1.99.1, wasm32-unknown-unknown, wasm-opt 133 via `rust/tools/build_dl_index.sh`: 307,397 bytes, sha256 `71558bd4a1cdc7dcb6624d8d4f9b6ab367e6085156690267e4680f27d10b5c7f`. The same toolchain rebuilds main's `7df86ff6…` byte for byte.
- `tests/layer-viewer-zoom.mjs`: 1.8.190's bake checks are replaced. A view makes five levels (1, 2, 4, 8, 16 px per view px), each the file its sha256 names, each loads back exactly; levels.json's checks; where a level lands at any zoom matches the zoomed layout; the level drawn and the levels a screen loads (by frame scale, zoom and pixel ratio); the viewer only loads (no tessellation, zoom off and recorded when levels are missing); the open waits for them; the composer writes them. The viewer layer: 57 checks.
- Chrome check on Matthew's Mac (Chrome, pixel ratio 2), the 1.8.192 lean at sha256 `34fd0bbf…` with the Christmas party floor plan: with no levels stored, the view shows (ready in 872 ms), zoom says it is not available, and one `CONTEXT_FAILED viewer:zoom` record is kept. Levels made in the page with the composer's maker took 2.3 s; their meshes match the Node-made ones byte for byte (only the gzip header differs). Opened again with those levels: ready in 507 ms, of which 81 ms loading levels 1, 2, 4 and 8. A first zoom started right as it was ready (24 wheel steps, one a frame) reached 682 % with frame gaps of about 17 ms (largest 34 ms) against 108 to 115 ms in 1.8.190, drawing levels 1, 2, 4 then 8, with no fails.
- `provenance/manifest.json` against exp7-platform `26d3ebc` (1.8.192, lean `34fd0bbf…`); `tools/extract.py --verify` reports the 9 files under `src/` byte-identical. Full suite: 30 layers, 0 failed.
- The Christmas party plan's levels (made in Node, 4.2 MB gzipped for all five, about 2.9 MB for levels 1 to 8) are in exp7-app-data under `levels/packs/christmasPartyFloorPlan/`.

## 2026-12-16 — 1.8.193: layers that hide or show (tests)

- Matthew, 2026-12-14: "one of the test apps should be about a layer feature where layers can hide, because that means we can have pages where each page is a overlapping layer that just hides or shows, not just layers but groups."
- `tests/layer-composer.mjs`: the eye now fires the circuit's `Hide` and `Show` (the composer's own `st.hidden` is gone). New checks: the eye hides a layer and sends the view at once with `hidden: true` after `depth` and before `art`; nothing more is sent after the repo is read again; the layers view says Hide or Show and the hidden text; Down keeps `hidden`; a draft round-trips; the eye again takes the key off; the circuit refuses Hide on a hidden layer and Show on a shown one; `hidden` of `false`, `"yes"`, `1` or `null` fails repo files and drafts; a copy of a group and a section can hide; merge keeps the side that changed `hidden`; a person's app draws nothing for a hidden layer; a copy of a group draws less with a hidden group layer and nothing when the copy is hidden; the viewer's `viewerParseView` leaves a hidden layer out and gives a reason for `hidden: false`. The composer layer: 481 checks. Full suite: 30 layers, 0 failed.
- `provenance/manifest.json` against exp7-platform `f08558a` (1.8.193, lean `25837b59…`); `tools/extract.py --verify` reports `src/` byte-identical. No change to `src/`, `rust/` or the wasm.
- Chrome check on Matthew's Mac (2026-12-17), the 1.8.193 lean at sha256 `25837b59…` with a made-up atlas (a view "Sunny hill" with Sun, Hill and Sky, and an app "Pages" made from it): a real click on the Sun's Hide took the Sun off the stage, its row said "Hidden: nothing draws it, here, in the app or in the viewer", and `views/home.json` was sent at once with `hidden: true` after `depth`. The app "Pages" drew the sky and hill without the sun, the viewer's parse left the sun out, and `hidden: false` failed with its reason. The eye again took the key off and the app drew the sun again. No failure records. The made-up data was removed after.

## 2026-12-20 — 1.8.194: your agent writes an app's logic (tests)

- Matthew, 2026-12-20: "ok make sure your versioning is up to date, then", answering whether the composer should write an app's logic next.
- `tests/layer-composer.mjs`: app drafts are `exp7-app-draft/4` (from and result carry `owns`; `/3` fails with no hint) and the composer and bridge are composer 11. New checks for an app made from views (a made-up water counter): Your apps gives it Edit; its repo read (a record that is not one, an art pack or a screens file that is not an object say why; no screens file is screens null); Start writes from `{ circuit, owns, screens: null, art: null }`; the agent's result passes its checks and shows what it changes (circuit, owns, new screens); a set on a part it does not own, a Button whose event no handler takes (in an if too), a part that is not Heading, Note or Button, facts calling a missing function, and an art pack each fail its checks; Try it and Approve give the loaded circuit and the record with circuit and owns; once the repo holds it, it is done; the app screen lays out at 390 and 1240. An instance's result with art null fails its checks. The shell: apps made from views listed for the agent, screens null on 404, Try it on a copy of its data in its own slot, no art on Approve, and a press while a change is tried runs the tried circuit. The composer layer: 509 checks. Full suite: 30 layers, 0 failed.
- Chrome check on Matthew's Mac (2026-12-20), the 1.8.194 lean at sha256 `f24e82a1…`, with a made-up atlas and a stand-in bridge: a real click on Edit for an app "Water" made from a view, a typed brief and Start wrote an `exp7-app-draft/4` draft (from: circuit empty, owns none, screens null, art null). A made-up agent result (a water counter) showed "Circuit: 10 lines put in, 0 taken out.", "Owns: glasses added." and "Screens: new, 1 screen". Try it opened "Water (trying a change)" with "0 glasses so far"; two real clicks on Add a glass made it 2, kept in the copy only. Approve wrote `screens/pages.json` and `apps/pages.json` (owns glasses, no art pack); the app then opened on its own empty data and a click made it 1. Delete removed its files, both databases and the draft. No failure records. The made-up data was removed after.
- `provenance/manifest.json` against exp7-platform `8b850ff` (1.8.194, lean `f24e82a1…`). No change to `src/`, `rust/` or the wasm.

## 2026-12-20 — 1.8.195: pages, the layers an app's data shows (tests)

- Matthew, 2026-12-14: "one of the test apps should be about a layer feature where layers can hide, because that means we can have pages where each page is a overlapping layer that just hides or shows, not just layers but groups"; 2026-12-20, "Start it".
- `tests/layer-composer.mjs`, a made-up two-page app: `appScreens` takes a screen's `shows` out and keeps it beside the screen; `shows` that is not an object of layer ids with conditions, or names more than 64 layers, fails the file; `appOn` picks the page from the app's data (page 1 shows one, page 2 shows two) and the parts follow the same facts; a condition that fails leaves its layer out, recorded; facts that fail leave every named layer out; `shownView` draws or leaves out the named layers whatever the view says, leaves the rest as the view says, records a name the view has no layer for and never changes the view; the app draws one page at a time; the composer refuses a result whose `shows` names a layer or a view it does not have; the prompt tells the agent how to write pages; the shell draws a person's app (and Try it) with the layers its data shows. The composer layer: 519 checks. Full suite: 30 layers, 0 failed.
- Chrome check on Matthew's Mac (2026-12-20), the 1.8.195 lean at sha256 `c1269a43…`, with a made-up atlas (a view with a sky and two overlapping pages) and a stand-in bridge: Edit, a typed brief and Start wrote the draft; a made-up agent result (two pages, Next page and Back) passed its checks; Try it showed page 1 only, a real click on Next page showed page 2 only, and Back went back, kept in the copy only; Approve wrote `screens/pages.json` with `shows` and the record (owns page); the app opened on page 1 on its own data, a real click on Next page made it page 2, and opened again it was still page 2. No failure records. The made-up data was removed after.
- `provenance/manifest.json` against exp7-platform `e3cd65f` (1.8.195, lean `c1269a43…`). No change to `src/`, `rust/` or the wasm.

## 2026-12-20 — 1.8.196: a field to type into (tests)

- Matthew, 2026-12-20: "Do each one like you did before as a individual test for features for the composer", about the gaps a cash and owned list made in the composer alone showed. This is the first: nothing to type into.
- `tests/layer-composer.mjs`, a made-up app with two Fields (a name and an amount saved): `Field { key, label, value, kind, fires, arg }` is one of an app's parts; a Field whose kind or arg is not written out, whose event is not, with a prop missing or one it does not take, fails the file; its value is worked out from the facts; an empty label, a value whose path is not there or one past 200 characters leaves that Field out alone, recorded; `typed` gives a text as it is and a number written out as a float, and gives why for anything else (`12a`, `1e3`, nothing, past 200 characters); what was typed changes the data through the circuit and the Fields show it; a Field draws its label and a box (`uf` + its place) at 390 with a muted line saying why typed text fired nothing; the composer's checks refuse a Field whose event has no handler, or a handler that takes another parameter or type; the prompt says how a Field is written; the shell lays a live text field over each box and fires its event with what was typed, and a Button fires with none. The older presses in the water app now pass `{}` for no arguments. 529 composer checks.
- Chrome check on Matthew's Mac (2026-12-20), the 1.8.196 lean at sha256 `9535d7c2…`, with a made-up atlas and a stand-in bridge: Save as app, Edit, a typed brief and Start wrote the draft; a made-up agent result (Your name and Saved) passed its checks; in Try it, typing Robin and Enter showed "Hello, Robin", typing 12a and Enter changed nothing and showed why under the parts (recorded), and 40.25 and Enter was kept, all in the copy only (its own data untouched); Approve wrote `screens/app1.json` and the record (owns name, saved); the app on its own data took Sam by typing and Enter, and opened again holding it; at 390 wide the boxes sit under their labels. Cleaned up after.
- `provenance/manifest.json` against exp7-platform `10b7264` (1.8.196, lean `9535d7c2…`). No change to `src/`, `rust/` or the wasm.

## 2026-12-20 — 1.8.197: Buttons that pass values (tests)

- The second gap the cash and owned list made in the composer showed. Matthew, 2026-12-20: "Do each one like you did before as a individual test for features for the composer".
- `tests/layer-composer.mjs`, a made-up list app with a form (Name, Amount, Add) and Remove on each row: a Button's `with` and `takes` and a Field with no `fires` read; bad `with` or `takes` fail the file; `pressArgs` sends what was typed and each row's own Id; a bad number or a Field not shown gives why; a Button whose `with` comes to something else is left out alone; `userapp:press:N` for a Button that sends values; the composer's checks refuse handlers that do not take exactly what a Button sends (a Button that sends nothing too); the prompt and the shell. 539 composer checks.
- Chrome check on Matthew's Mac (2026-12-20), the 1.8.197 lean at sha256 `00e34016…`, made-up data and a stand-in bridge: in Try it, typing Tea and 3.5 then Add added a row and emptied the form, Bread and 2 a second, Remove on the Tea row took out only that row, and abc as the amount added nothing and showed why (recorded), all in the copy only; Approve wrote the screens and the record (owns things, next); the app on its own data took Rice and 4.25 and kept it across a reopen; at 390 wide the form and rows fit. Cleaned up after.
- Carried onto the UE6 fork after the pause (Matthew, 2026-12-20: "Resume composer too"): exp7-platform is now a fork of Unreal Engine whose default branch is `ue6-main`, with Exp7 1.8.196 merged onto it; the 1.8.197 lean is the same bytes on its branch there. `provenance/manifest.json` against exp7-platform `909ea0dd` (on `ue6-main` `e6132d2`). Full suite: 30 layers, 0 failed. No change to `src/`, `rust/` or the wasm.

## 2026-12-20 — 1.8.198: the launchers read releases from ue6-main (tests)

- Matthew, 2026-12-20: "Point at ue6-main". exp7-platform is now a fork of Unreal Engine whose default branch is `ue6-main`, with no `main`, so the launchers could not get a release.
- `tests/layer-composer.mjs`: each launcher beside the lean (`exp7-launcher.html`, `budget-launcher.html`, `demo-launcher.html`) reads `exp7-platform/release.json` on `ue6-main` and nothing else, and the lean says 1.8.198. Run with `EXP7_LEAN` set to the fork's lean, since the launchers sit beside it. 541 composer checks.
- Chrome check on Matthew's Mac (2026-12-20), without signing in: the 1.8.198 launcher's own release read (exposed for the test only) found `ue6-main` and its release, checksum checked; the launcher on `ue6-main` before it got `release repo unavailable (422)`. The launcher's cache was removed after.
- `provenance/manifest.json` against exp7-platform `3fe11bba` (on `ue6-main` with 1.8.197 merged). Full suite: 30 layers, 0 failed (the lean and launchers placed beside the platform history the glyphs layer reads). No change to `src/`, `rust/` or the wasm.

## 2026-12-20 — 1.8.199: parts placed on the art (tests)

- Matthew, 2026-12-20: "Start gap 3". The third gap the cash and owned list made in the composer showed: an app's parts stacked under its art in the platform's look, with no row whose amount sits at its end.
- `tests/layer-composer.mjs`: a 1.8.199 block with a made-up cash app. `Line { start, end }` and the props `on`, `align` and `quiet` (left out unless given); a screens file whose `on`, `align` or `quiet` is not written out, a placed Field, a Line with no end or a prop a part does not take fails whole, saying why; a Line whose start or end is not text or a number is left out alone, recorded. Drawn at 390 and 1240: placed parts on the stage over their layers (the heading at the band's start, the quiet as-of at its end, each row's name at the rows box's start and its amount at its end); a layer whose only part is a Button is pressed anywhere in its box, its label centred; parts on a turned layer or a layer the view lacks are left out, recorded, with a muted line saying why, and one on a hidden layer goes with it. Forty rows on one layer shrink by one factor to fit inside its box, and a long line shrinks to fit its width. Under the art, a Line's end sits at the column's end, and align and quiet work. The prompt tells the agent about Line, `on`, `align` and `quiet`, and the lean says 1.8.199. Older checks updated for the new part list. 554 composer checks.
- Chrome check on Matthew's Mac (2026-12-20) with a made-up app: tried, then approved; presses on the button layer (centre and edge) added rows with the amount at the rows box's end; twenty rows shrank to fit; at 390 wide, a row added and kept across a reopen. Databases and storage cleared after.
- Step 1 of Matthew's brief (2026-12-20): `launcher/exp7-viewer.html` still read the platform from `main`, which the fork does not have. `tests/layer-viewer.mjs` now runs the viewer against a stand-in GitHub that answers 422 for `exp7-platform/commits/main` [MOCK]: it looks up `ue6-main`, opens the checked platform, and the content's tip is still the atlas repo's `main`; and its `PLATFORM.ref` is `ue6-main` with `CONTENT.ref || "main"` kept. Against the viewer before the fix the two checks fail (57 passed, 2 failed); with it, 59 passed. Chrome on Matthew's Mac against real GitHub: the viewer at `a901cf4` said `Could not open: repo unavailable (422).`; the one at `83f8a2cd` opened the platform (1.8.198, `ue6-main`'s release) and drew `exp7-app-data` view1 in 1,875 ms. Its storage was cleared after.
- `provenance/manifest.json` against exp7-platform `83f8a2cd` (1.8.199 on the fork's branch). Full suite before the viewer fix: 30 layers, 0 failed. No change to `src/`, `rust/` or the wasm.

## 2026-12-20 — 1.8.200: an app's data as E7C2 on a kept atlas, a Field on a layer, a sealed backup per app (tests)

- Matthew's brief, 2026-12-20 (updated the same day). [MOCK] throughout: Node, a stand-in IndexedDB and a stand-in GitHub.
- `tests/layer-composer.mjs`, storage, on the shell's own text: a save is E7C2 bytes and reads back exactly; a plain record from 1.8.191 to 1.8.199 reads as it is with nothing written (it becomes E7C2 at the next save); an E7C1 record reads. One entry damaged (an unknown tag) or bytes cut short: the data says why and none of it is used. A save E7C2 cannot hold, or a value that is not a record, is not written (DATA_MISSING) and the stored record stays. 2^53 + 1 and -2^70 round-trip exactly as BigInts, and data holding one says why, naming where. [OPEN] A byte flipped inside a stored number is not seen (E7C2 has no checksum); a check shows it.
- Kept atlas: two presses and two draws of a made-up cash app give exactly the whole-atlas path's data and parts, with the atlas sent whole once and the kept copy equal to the shown data; a new read of the data gets a kept atlas of its own; a press whose save lands after a reopen takes nothing; `Exp7Screens.facts` given a kept atlas answers only for the very atlas it keeps.
- `tests/layer-host.mjs`: a kept atlas's `scoreAsync` and `proposeAsync` give the same values, ops and records as the whole-atlas ones over several host-job rounds, with one whole send; after `adopt` it stays in step. `tests/layer-keep.mjs` takes a 1.8.2xx lean.
- A Field may have `on`: alone on a layer it fills the box, its live field sized to it, drawing nothing under it; on a layer with other parts it is one line of the stack; on a turned layer it is left out, saying why; on a hidden one it goes with it.
- The sealed backup, on the shell's own text: a first change with no key and no backup makes a key and puts the sealed copy at `exp7-app-v1/apps/app1/atlas.sealed.json` (Budget's file and database untouched); it opens as E7C2 `exp7-app-backup/1`, not as another app even relabelled, not with another key; later changes name the sha they replace; a backup changed elsewhere is not replaced, Restore and Replace are offered and nothing is pushed until one is chosen; Restore puts this computer's data aside first; with no data here the backup is offered; another computer asks for the key code, refuses one that is not a code or a different key, then restores. 587 composer checks, 18 host checks.
- Older checks updated: the part list, LEFT_OUT, the shell's press and parts harnesses (a kept atlas, a backup queue), and the prompt.
- Chrome check on Matthew's Mac (2026-12-20), made-up app: a name typed into a Field placed on the band and added by a Button on its own layer; the tried copy and the app's data stored as E7C2 bytes; three changes backed up (sealed, gzip, no names readable), the kept atlas sent whole once in 13 calls; the app's data cleared, then Restore brought the three rows back. Seen and fixed: text drawn under a placed field showed through it; a cleared computer said "backed up". Seen, not changed: after Restore the status line says when it was backed up rather than that it was restored. Every database and storage cleared after.
- `tests/layer-exec.mjs` and `tests/layer-resident.mjs` take a 1.8.2xx lean (their version check stopped at 1.8.199).
- Full suite on the 1.8.200 lean (`7889577a`): 30 layers, 0 failed (exec 19, resident 18, composer 587, host 18, keep 25, viewer 59, testpage 111). Provenance extracted against `7889577a`.

## 2026-12-20 — 1.8.201: the paused apps out of the lean (tests and tools)

- Matthew, 2026-12-20: "Paused blocks out", then his fuller brief. The lean (2,604,223 B, from 4,188,146 B) no longer holds
  apppkg, budgetpkg or Budget's scripts and data; they are in `exp7-platform/exp7-paused-apps.json`, named by its SHA-256.
- `tests/lib/lean.mjs`: `withPaused` / `leanText` put the file's blocks back after the lean blocks they followed, exactly as they
  were, so every layer (and every patch a layer makes to the lean's text) sees the document it was written for; `loadLean(file,
  { noPaused: true })` loads the lean alone; blocks from the file are marked `paused`. The layers that read the lean's text
  themselves (art, chrome, demo, views, testpage, viewer-zoom) read it through `leanText`.
- New `tests/layer-paused.mjs` (31 checks, in the default run): the lean holds none of the moved blocks and keeps the composer's
  art pack; the file is the one the lean and `release.json` name, with each package's SHA-256; the trace in Node (the lean alone
  loads with nothing failing and none of group B, the composer opens with its pack, a made-up circuit fires on a kept atlas) and
  on the text (no script left names a top-level declaration of views-host but where it declares it; it fails on the build before
  `guardTextFieldPointer` moved into the shell); nothing is hashed or read at start; only the paused apps and the composer's
  Budget copies and instances load the file; the shell's own functions with stand-ins [MOCK]: read once from GitHub at ue6-main
  and kept, read from this computer after, a kept copy that is not the named one read again, Budget's ten blocks put in once in
  order with their attributes, a throwing script, a changed file, offline, 404, a package that is not the named one, not JSON,
  another format: each fails alone, saying why, and a failed read is tried again at the next open.
- `tests/layer-composer.mjs`: the prompt asks for changes the size of the change; a save holding a whole number past 2^53 is not
  written (DATA_MISSING, naming where) and `ubSeal` refuses one; the 1.8.200 version check takes later releases.
- `tools/build_manifest.py`: lists the paused file's packages and blocks with their sizes and hashes, and `--check` fails when the
  file beside the lean is not the one the lean names, a package or block does not match, or a block is in both.
- Chrome on Matthew's Mac (2026-12-20) [MEAS]: the trace across the composer, a made-up app (real typing and clicks) and the
  viewer (view1, and the Christmas party plan zoomed with its 5 stored levels), the paused file read and Budget's scripts run,
  and load and boot against 1.8.200 (`docs/payload-audit-1.8.201.md` in exp7-platform).

## 2026-12-20 — 1.8.202: dates in an app made with the composer (tests)

- Matthew, 2026-12-20: "Gap 4, dates", the fourth gap the cash list made in the composer showed. A Field may be of kind `date`
  (its box takes a day written YYYY-MM-DD and gives its event the day, an int as `Day[S]` gives), with Pick a day beside it;
  every app has `today` in its scope and the day formatters `day`, `longday` and `shortday`.
- `tests/layer-composer.mjs` (a 1.8.202 block, 28 checks): `dayOf` and `dayText` against the language's `Day` and `DayText`
  every 977 days from 0000-01-01 to 9999-12-31 and every day from 2023 to 2028, the ends of the range, `today()` against the
  page's clock; a date Field read, its value from the facts, today as a facts arg and a Field's value, the three formatters
  (a leap day and 1970-01-01 too), values that are not days and formatters given what is not a day left out alone, facts that
  give `today` failing the screen; `typed` for dates; a pick kept through the circuit; the composer's handler check (an int,
  and "as an int ... as a float" otherwise); drawn at 390 and 1240: Pick a day, the month (31 days in December 2026, 29 in
  February 2028 starting on a Tuesday, the held day and today marked, seven columns within the width, the month above
  Previous and Next month, and the held day's check mark only where it clears its number: both found in the Chrome check); the shell's
  `userAppPick` run alone with stand-ins [MOCK] (open on the held day's month or today's, Previous and Next month, a day written
  in and fired, no event, closing, a Field not shown, a day that is not one); what was typed kept across a draw; the prompt.
  Two older checks now say "text, number or date". `provenance/manifest.json` from the 1.8.202 commit.

## 2026-12-20 — 1.8.203: money formatting in an app made with the composer (tests)

- Matthew, 2026-12-20: "Money formatting", the gap the cash list showed (its rows read 42.1). Every app has the formatters
  `money` (1,234.50), `dollars` ($1,234.50) and `signed` (+1,234.50), rounded to the cent from the amount's own digits.
- `tests/layer-composer.mjs` (a 1.8.203 block, 9 checks): the formatters' names; a table of amounts (42.1, 0, -0, 1.005, 0.1 + 0.2,
  -0.004, -0.005, 999.995, thousands, the bound) in all three; nothing for a number past the bound, text, nothing or a style
  it does not know; every 7th cent from -2,500.00 to 2,500.00 reads back as written; a made-up cash list's rows, total and
  signed total, a value that is text or past the bound left out alone saying why; drawn at 390 and 1240; the prompt.
  `provenance/manifest.json` from fork commit `4552dee`.

## 2026-12-20 — 1.8.204: a paused built-in owns nothing, so an app may use Budget's data names (tests)

- Matthew, 2026-12-20: "Start data names", the last gap the cash list showed: the paused Budget still claimed items, joys and
  components. `Exp7AtlasApps.load` takes `paused`; a paused built-in is not loaded and claims nothing. The shell tells the
  composer (`Exp7Composer.pause`).
- `tests/layer-composer.mjs` (a 1.8.204 block, 9 checks): the shell's line and load call; before (Budget not paused, the claim
  refused) and after (the app owns items and joys, its circuit whole, nothing recorded, the composer still owning views); two
  person apps claiming items (neither); a person's app named budget or exp7, a copy and an instance of Budget, an app using it and
  one listing its functions, each left out alone saying it is paused; load failing whole on a bad paused list or key; the
  composer's check before and after `pause`, and `pause` refusing what is not a list of ids; the prompt.
  `provenance/manifest.json` from fork commit `a09be2c`.
## 2026-12-20 — the composer's agent bridge as an Unreal MCP toolset (no Exp7 release)

- Matthew, 2026-12-20: "Let's also start on the composer integration" with UE6, after "since we are forking unreal we can
  assume it's a requirement for the platforms that can use the composer app, not a requirement for the platforms that run
  exp7". First step, as the research in botnotes proposed: the bridge as tools of the fork's Unreal MCP server.
- Added `ue/Plugins/Exp7Composer`: an editor plugin with the toolset `Exp7Composer` (Bridge, ListDrafts, ReadDraft,
  WriteDraft, ReadArt, WriteArt) on the bridge's drafts folder, for composer 11 (Exp7 1.8.201 to 1.8.203). Exp7's own code, no Epic
  code; built only inside the fork. No change to the lean, `src/` or `rust/`, so it takes no Exp7 version number. Versions read before the PR (2026-12-21): `ue6-main` and botnotes are at 1.8.203, composer 11, so the plugin still matches.
- Added `tests/layer-ue-composer.mjs` and `tests/ue/core_harness.cpp` (`node tests/run.mjs uecomposer`, in the default set).
- Checked on the box (Linux, g++ 13 and clang 18; the core also with `-Wshadow -Wconversion`): 49 checks pass.
- Built in the UE6 editor on Matthew's Mac (2026-12-20) [MEAS]: the module needed the engine's own C++ standard (the
  engine's headers use C++23), so `Exp7Composer.Build.cs` no longer pins C++20. Live run through the editor's Unreal MCP
  server (reached through `call_tool`, tool search on): 60 passed, 0 failed. Matthew then chose to carry the module in the
  fork's own source, inside Epic's Toolset Registry plugin (fork branch `local/exp7-composer-source`, on his Mac only, not
  pushed), following Unreal Engine licensee practice; this folder stays the copy the tests check (README updated).

## 2026-12-21 — the composer in the UE6 editor: one view through Unreal's renderer, the editor serves the bridge, the setup prompt as a skill (no Exp7 release)

- Matthew, 2026-12-21: "Do these", the three next steps of the composer's UE6 integration (botnotes, 2026-12-21). Versions
  read first: `ue6-main` and botnotes are at 1.8.204, composer 11. No change to the lean, `src/` or `rust/`, so no Exp7
  version number. Each step is its own feature test; none is built in the editor yet.
- Step 1, one composer view through Unreal's renderer against Chrome: the UE6 Slate test (`ue/Exp7UETest`, from branch
  `claude/project-thread-8twovh`) now shows the view on opaque black and saves what it shows (`Exp7.CaptureView`);
  `ue/tools/chrome_view.html` draws the same draw list with `src/`'s JRender and saves a PNG; `tools/ue/compare_views.mjs`
  compares the two. The captured view is the 1.8.204 composer opening screen. Tests: `ueview`.
- Step 2, the editor serves the bridge: `Exp7BridgeServe.cpp` answers `exp7-bridge/1` exactly as the bridge script does,
  `Exp7ComposerBridgeServer.*` serves it on the engine's HTTP server at `127.0.0.1:47807` when the editor starts
  (`exp7.Composer.ServeBridgeAtStart`, `exp7.Composer.Bridge start|stop|status`); a taken port is logged and the editor
  carries on. `Folder::Remove` added for DELETE. Build.cs adds HTTPServer and Sockets. Tests: `uebridge`.
- Step 3, the composer's setup prompt as an agent skill: `ue/Plugins/Exp7Composer/skills/exp7-composer/SKILL.md`, made
  from the lean by `tools/ue/make_skill.mjs` (the 1.8.204 prompt). Tests: `ueskill`.
- Checked on the box (Linux): uebridge 13, ueskill 8, ueview 18, uecomposer 49 passed. The engine-layer files are only
  syntax-checked here; building and the live runs wait for Matthew's Mac.
- First Mac run (2026-12-21) [MEAS]: built in the editor; uecomposer 60 passed, ueskill 12 passed (after its live check read
  the skill through the Toolset Registry's skill tools), uebridge 9 passed 7 failed (the test ran the bridge script on 47807
  while the editor held it), view against Chrome no match (no MSAA in Unreal, the tab 569 points tall, one row of the tab's
  frame in the capture; colours matched to 1/255 and every shape was in place). The Mac session also fixed a crash on
  quit (release the toolset and bridge at engine pre-exit) and the Chrome page's wasm loading.
- Fixes after it, at Matthew's "Fix and rerun": the tests run the bridge script on a stand-in port (47817, its one PORT line
  changed; `tests/lib/bridge_port.mjs`), so the editor keeps 47807; Unreal draws the view with 4x MSAA (a 4x target cleared
  to transparent, resolved, laid over Slate premultiplied); `Exp7.CaptureView` saves exactly the rect the view drew into
  and its size in points and scale beside it, for the Chrome half. The editor's 30-second wait before it can take 47807
  again after a stop is kept (no port reuse, so two editors never share it).
- Second Mac run (2026-12-21) [MEAS]: uecomposer 60 passed, ueskill 12 passed, uebridge 14 passed 2 failed (no Host, and a
  PUT with no length: Unreal's HTTP server answers or fills these before Exp7's code). The MSAA view crashed Metal: a pooled
  render-pass descriptor kept a default raster sample count of 1. At Matthew's "Fix Metal and rerun", a one-line fix in the
  fork's MetalRHI (local commit, not pushed) stopped it; the view drew with 4x MSAA and matched Chrome but for one grey row
  of the tab's frame (the view 569.5 points tall). At his "Fix both and rerun": the view now sits on whole pixels as Slate
  snaps, and uebridge checks those two hand-made requests for Unreal's own answers (400; written) instead of the script's.
- Diagnosis at Matthew's "Find the sample cause" (Mac, 2026-12-21) [MEAS]: the native runtime's vertices, group table,
  uniform and ranges are byte-identical to the shipped wasm's on his Mac; Unreal and Chrome use Metal's default 4x sample
  positions. The cause was the plugin's: the scene was laid out at the fractional local size (about 569.2 points) but
  drawn into the snapped 1138-pixel rect, about 0.04% short. The scene is now sized from the snapped rect.

## 2026-12-21 — 1.8.205: layers that grow to their parts (tests)

- Matthew, 2026-12-21: "Do all of them before we try and make our app", the fourth gap Streaks showed (a list on a layer only
  shrank). A screen's `grow` names layers that grow to their parts at their own size; the layers below move down and the stage
  is as tall as that makes it (`Exp7VM` stage `height`, `placedNeed`; `Exp7Composer.grownView`).
- `tests/layer-composer.mjs` (a 1.8.205 block, 11 checks): `grow` read and taken out of the screen, and appOn giving it; a bad
  `grow` failing the file whole, saying why; the composer refusing a grow naming a missing or turned layer, its check beside
  `pagesWhy`; at 390 and 1240, forty rows at body size inside a taller stage, the button layer moved below the last row and a
  layer beside it not moved; two rows that fit drawn exactly as without `grow`; a growth past `BOX.max` failing alone,
  recorded, drawn as without `grow`; the prompt and the shell's line.

## 2026-12-21 — 1.8.206: room inside a layer (tests)

- Matthew, 2026-12-21: "Do all of them before we try and make our app", the second gap Streaks showed (parts on a layer flush
  to its edges). A Layer art piece's `room`, [top, right, bottom, left] in view pixels, keeps the parts placed on the layer
  inside the box less its room (`Exp7Composer.roomOf`); a layer that grows keeps it.
- `tests/layer-composer.mjs` (a 1.8.206 block, 5 checks): at 390 and 1240 the title and a row placed inside the room; room that
  is not four numbers 0 or more, or leaves no space, failing alone, recorded, with the parts on the whole box; a growing layer
  keeping its room; the prompt.

## 2026-12-21 — 1.8.207: Buttons that look like buttons on a layer (tests)

- Matthew, 2026-12-21: "Do all of them before we try and make our app", the third gap Streaks showed (Buttons on a layer drew as
  bold text). A Button placed among other lines draws the app's Button art and shadow, centred, as wide as its label, and only
  it is pressed (`Exp7VM` placeBox, `placedBtnH`).
- `tests/layer-composer.mjs` (a 1.8.207 block, 5 checks): at 390 and 1240, the art and its shadow made before it, narrower than
  the layer, the two buttons centred on one line down the card, the label inside, the hit the button alone; a layer whose only
  part is a Button unchanged; the same height in placeBox and placedNeed.

## 2026-12-21 — 1.8.208: a press that did nothing says why (tests)

- Matthew, 2026-12-21: "Do all of them before we try and make our app", the fifth gap Streaks showed (a refused press said
  nothing). The shell's `userAppFire` takes the part's label and, whenever a press changes nothing, sets the line under the
  parts to "LABEL did nothing: WHY.", with each refusing handler's recorded reason.
- `tests/layer-composer.mjs` (a 1.8.208 block, 3 checks): the shell's fire says why on each of its five ways to change nothing
  and the label is passed by a Field, a Button that sends values and a picked day; a refusing handler recorded under
  `circuit:NAME:EVENT:LINE` with the reason the line shows. Older checks updated: a press whose data is not kept now draws
  once, to say why; the fire calls carry the label.

## 2026-12-21 — 1.8.209: apps shown full width, their name once (tests)

- Matthew, 2026-12-21: "Do all of them before we try and make our app", the sixth gap Streaks showed (the app in the panel with
  its name twice, about 230 wide at 390). `Exp7Composer.show` with `u.full` puts the stage outside the panel, with no margin
  (`frameOf`'s new margin argument), as tall as its width makes the view; the view's name shows only when it says something;
  the shell shows a person's app full, and at a phone's width its page has no side padding.
- `tests/layer-composer.mjs` (a 1.8.209 block, 5 checks): at 390 and 1240 the stage wider than in the panel, its view filling it
  with no margin and as tall as the width makes it, the name once; the panels above and below; the view's name still shown for
  no layers or no view; the shell's line and the phone CSS. Older checks updated: the tab names the view, and the app's input
  carries `full`.

## 2026-12-21 — 1.8.210: stage files you can open in the composer (tests)

- Matthew, 2026-12-21: "Do all of them before we try and make our app", the first gap Streaks showed (stages listed only their
  files' names and sha256s). `composer:file:K_I` opens stage K's file I; the shell (`composerReadFile`) reads it with
  `bridgeBytes`, works out its sha256 and hands both to `Exp7Composer.fileRead`, which shows its text bounded by `READ` (200
  lines, 240 characters a line) or fails (`composer:file`) and shows why. `composer:closefile` closes it; pictures are not read.
  `Exp7Composer.utf8` decodes UTF-8 with no try (what decodes and encodes back the same).
- `tests/layer-composer.mjs` (a 1.8.210 block, 17 checks): Open on each file; reading, then the text bounded at 390 and 1240 with
  nothing recorded; another file's bytes not taken; a long line cut and counted; a sha256 that differs, bytes that are not
  UTF-8 and a file the bridge does not give each failing with why; a picture not read; Close, Back; files and stages that are
  not there; the shell's lines.

## 2026-12-21 — 1.8.211: a setup prompt listing only usable components (tests)

- Matthew, 2026-12-21: "Do all of them before we try and make our app", the seventh gap Streaks showed (the prompt listed the
  platform's own components). Step 10 lists only `Exp7Components.budget`, the screens components, and names the rest
  (`Exp7Composer.artOnly`) as not parts; `Exp7Screens.propsWhy` fails a screens file that names one.
- `tests/layer-composer.mjs` (a 1.8.211 block, 3 checks): step 10's heading and list, the others named and an app made from views
  sent to step 8, and propsWhy refusing TopBar and Gizmo while a Note passes. The older 1.8.176 check lists the screens
  components.
- `ue/Plugins/Exp7Composer/skills/exp7-composer/SKILL.md` (`tools/ue/make_skill.mjs`) and `ue/fixtures/composer-setup-390.dl`
  (`ue/tools/capture_view.mjs`) made again from this lean: the prompt had changed since 1.8.205, and `ueskill` and `ueview`
  failed on 1.8.205 to 1.8.210; they pass again.

## 2026-12-21 — 1.8.212: approvals reach the agent by itself (tests)

- Matthew, 2026-12-21: "I should not need to brief the agent that I approved". The bridge script's `--watch` waits (polling
  the drafts folder once a second, at most `--wait` seconds) until the drafts leave the agent work it has not told of, and
  prints it; the prompt's step 5 tells the agent to run it after each stage or app result; a stage waiting on the agent says
  it picks it up by itself.
- `tests/layer-composer.mjs` (a 1.8.212 block, 9 checks): the real script on a made-up folder: the stage after an approved
  one, told once; an ask told with its words and not again once answered; the next approval and an app brief together; a
  broken draft left out; an app ask above the result's round; `--wait 0` refused; the prompt's lines; the stage's line.
- `ue/Plugins/Exp7Composer/skills/exp7-composer/SKILL.md` (`tools/ue/make_skill.mjs`, which now lets the editor's agent save
  the script only for `--watch`), the fork's `Engine/Plugins/Experimental/ToolsetRegistry/skills/exp7-composer/SKILL.md`
  (left at 1.8.204 by 1.8.205 to 1.8.211) and `ue/fixtures/composer-setup-390.dl` made again from this lean.

## 2026-12-21 — 1.8.213: SVG stage files drawn on Open (tests)

- Matthew, 2026-12-21: "the svg file attached needs to render when I press open". `Exp7Composer.svgArt` reads an SVG
  (`xmlTree`, a bounded XML reader with no DOM) into paths and strokes in its viewBox (`svgPath`, `svgTransform`,
  `svgColour`) and its texts; `fileRead` keeps it for an .svg; `svgNode` draws it as a stage node, never grown, its texts
  placed over it, and a line names what is left out.
- `tests/layer-composer.mjs` (a 1.8.213 block, 10 checks): a made-up sketch read into items, colours with opacity, the
  group's transform and dash; every path command and an arc; transforms; files that do not draw and why; the bounds; Open
  on an .svg in the composer at 390 and 1240 with nothing recorded; a broken .svg failing with why.

## 2026-12-21 — 1.8.214: Markdown drawn on Open (tests)

- Matthew, 2026-12-21: "we need to do mark down rendering". `Exp7Composer.mdBlocks` reads the lines an opened .md shows into
  blocks (`mdInline` for bold, inline code, links and escapes) and what it leaves out; `mdNodes` draws them as titles,
  headings, runs, code and a quote panel, and names what is left out.
- `tests/layer-composer.mjs` (a 1.8.214 block, 6 checks): blocks and their kinds, the text's runs, what is left out with its
  line, the bound, and Open on an .md at 390 and 1240 with nothing recorded. The 1.8.210 block now opens a .txt, which still
  shows as text.

## 2026-12-21 — 1.8.215: stages for the whole app (tests)

- Matthew, 2026-12-21: "We need stages for the entire app itself alongside they layers themselves having stages". Composer
  12: `APP_STAGES`, `appStageState`, `appApprovedTo`, the `appok` and `appredo` acts and `appStagesOf` on the app screen;
  `appState` says `stages` until all four are approved. exp7-app-draft/5 and exp7-composer-decisions/3.
- `tests/layer-composer.mjs`: a 1.8.215 block (25 checks) for the stage flow, Open on an app stage file, kept decisions, a
  result written early, an earlier stage written again, and the prompt; older app checks pass the four stages first
  (`passApp`); the bridge refuses an exp7-app-draft/4 and --watch tells an app's stages, then its result.
  `tests/layer-ue-bridge.mjs` and `tests/layer-ue-composer.mjs` write exp7-app-draft/5; `tests/layer-paused.mjs` expects composer 12.
- The skill (both copies) and `ue/fixtures/composer-setup-390.dl` are made again for the composer 12 prompt.

## 2026-12-21 — 1.8.216: a relative artboard (tests)

- Matthew, 2026-12-21: "we need a artboard that we can size relatively". Composer 13: `BOARD`, `boardWhy`, `boardRect`,
  `boardSays`, `boarded` and `extent`; `frameOf`, `aspect` and `newBox` work from the artboard; the `board` and `ratio`
  acts; `gridItems` draws the artboard's edges and, shown, its columns and rows; `kept` and `fitWin` are gone.
  exp7-view-draft/6 and exp7-view/6. The viewer reads exp7-view/6 and frames its artboard.
- `tests/layer-composer.mjs`: a 1.8.216 block (24 checks) for presets, a typed ratio and its refusals, the layers view at
  390 and 1240, the draft and repo file, a new ratio sent and merged, the grid's snap, an app and the viewer, `extent` and
  the prompt. The 1.8.161 grid, 1.8.162 window and 1.8.163 Move checks now test the artboard's grid and frame; view files
  carry an artboard; a new layer covers it. The bridge refuses an exp7-view-draft/5. `tests/layer-ue-bridge.mjs` and
  `tests/layer-ue-composer.mjs` write exp7-view-draft/6; `tests/layer-paused.mjs` expects composer 13; `tests/layer-screens-data.mjs` gives Budget's layout view its artboard.
- The skill (both copies) and `ue/fixtures/composer-setup-390.dl` are made again for the composer 13 prompt.

## 2026-12-22 — 1.8.217: exp6's planner, a schedule search, and cheap failure contexts (Rust, tests)

- Matthew, 2026-12-22: "Sad to see exp7 / userApp to degrade from the exp6", then "do it all". Language 15 stays: the
  built-ins are an addition, and a new number would refuse every app saved before.
- `rust/lang/src/plan.rs` and `RunPlan`: JFactor Exp6's FastBest. It remembers amounts by the amounts themselves, not by
  exp6's 32-bit fingerprint, which two different amounts can share, and refuses an act from and to one stock, where exp6
  could take more than the stock held.
- `rust/lang/src/schedule.rs` and `FindSchedule`: take a few jobs out, put them back another way, keep it when no worse.
- `rust/lang/src/planning.rs`: both as built-ins, their structs checked at load, their bounds.
- `rust/lang/src/eval.rs`: the writes of a handler keep a log of what each replaced; a context that fails goes back by it.
  Parts of local values are read where they lie.
- `rust/web/circuit.wasm`: 475,973 bytes, sha256 `be9c31d3cf71a843af351a5f8e7fde7285ec72dc05489c499d36cf45a7fa80cb` (was
  411,990), built with Ubuntu's rustc 1.97 and wasm-opt 123, not the rustup rustc 1.97.0 of the builds before: the
  unchanged language builds to 411,416 bytes there, so a rebuild with rustup's will not be byte for byte this file.
- Tests: 7 in `rust/lang/tests/lang.rs`; the new `planners` layer (`tests/layer-planners.mjs`, 31 checks).

## 2026-12-22 — 1.8.218: the planners in the setup prompt (tests)

- Matthew, 2026-12-22: "yes" to telling his agent about 1.8.217's planners. Step 12 of `Exp7Composer.steps()`; composer 13
  and the bridge are unchanged.
- `tests/layer-composer.mjs`: a 1.8.218 block (6 checks) takes both circuits out of the prompt, loads them and presses
  them: a schedule, no room, a month summed up, and exp6's rules for fixed and loose orders and for `down`.
- The skill (both copies) and `ue/fixtures/composer-setup-390.dl` are made again. `rust/lang/src/plan.rs`: a comment only.
