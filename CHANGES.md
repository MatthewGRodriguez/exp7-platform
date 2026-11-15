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

## 2026-11-15 — Reference: overlay view-store builder

- Added `tools/reference/build_store.mjs`, the view-store builder from the Nov 9 overlay packet, with a README explaining that it packs hand-written view modules into JRVP v1 (it does not compile SVG). Reference only; nothing runs it.
