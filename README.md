# exp7-jrender

Working source mirror of the **JRender** WebGPU renderer that Exp7 and Budget actually load. This is not the Render hosting service.

The source of truth is the JRender code embedded in `exp7-platform/exp7-platform-lean.html` on `MatthewGRodriguez/exp7-platform` main. This repository is a readable checkout of that live embed so Grok Bot and Claude Duet can work on the renderer together.

## Provenance (this checkout)

Extracted from:

- Repo: [MatthewGRodriguez/exp7-platform](https://github.com/MatthewGRodriguez/exp7-platform)
- Revision: `598a0999511a0b1597bdd40ee67193e9f6823bd5` (`origin/main`)
- Release: **1.8.73**
- File: `exp7-platform/exp7-platform-lean.html` (2,495,986 bytes)
- SHA-256: `36e30e6c98769dadcaaf64cc5d66e3151cdf9a623091d3d9fa3cf500bb8659dc` (matches `exp7-platform/release.json`)

Ranges below are inclusive line numbers and byte offsets of the `<script>…</script>` blocks in that HTML. Full hashes and offsets are in `provenance/manifest.json`.

| File in `src/` | What it is | Live HTML block | Size |
| --- | --- | --- | ---: |
| `jrender.js` | JS host: Core, Renderer, GPUContext, DL/Patch builders, `embedded()` / basE91 | `data-exp7-shared="jrender"` lines 6210–6959 (offsets 301345–381219) | 79,829 |
| `jrender-images.js` | Host Image / bitmap ABI (JRDI). Textures live on the host; not a wasm DL op | `data-exp7-shared="jrender-images"` lines 7163–7818 (offsets 401845–425378) | 23,481 |
| `jrender.wasm` | Core renderer, `wasm32-unknown-unknown`, **zero imports**. Decoded from basE91 | `id="jr-wasm"` line 7849 (offsets 439623–782636), unwrapped b91 | 283,095 |
| `fonts/jr-font.jrf` | Default DejaVu regular, loaded by `JRViews.core()` | `id="jr-font"` lines 7850–8075, b91 wrapped at 120 | 22,193 |
| `fonts/jr-font-bold.jrf` | Default DejaVu bold, loaded by `JRViews.core()` | `id="jr-font-bold"` lines 8076–8301, b91 wrapped at 120 | 22,173 |
| `fonts/jr-font-ss3.jrf` | Source Sans 3 regular (Budget journal) | `id="jr-font-ss3"` lines 8302–8411, b91 wrapped at 120 | 10,612 |
| `fonts/jr-font-ss3-semibold.jrf` | Source Sans 3 semibold (Budget journal) | `id="jr-font-ss3-semibold"` lines 8412–8522, b91 wrapped at 120 | 10,702 |
| `shaders/jrender.wgsl` | Core paint shader. **Derived** from wasm memory slot 6; not a separate HTML block | `GPUContext` `createShaderModule` at line 6433 | 608 |
| `shaders/jrender-images.wgsl` | Circular-clipped image shader. **Derived** from the `var code = […]` array | `JRender.Images` `createShaderModule` at line 7340 | 828 |

Wasm SHA-256: `7a38472910d02abdc980df16a9eac1dddd8777dbd39de7f6784921f1742631f4`. That hash and the 283,095-byte size are the ones written in the `jrender.js` header comment, and they match the decoded `jr-wasm` payload.

## Boot path (what actually runs)

There is a single `jr-wasm` payload and a single `data-exp7-shared="jrender"` / `jrender-images` block.

1. `JRViews.core()` (line 8538) is the only `Core.create(embedded('jr-wasm'))` call. `embedded()` is `JRender.embedded`, which reads the `jr-wasm` `<script type="text/plain">` and decodes basE91.
2. The same function loads all four fonts with `CORE.font(embedded('jr-font'))`, `jr-font-bold`, `jr-font-ss3`, and `jr-font-ss3-semibold`, and stashes the Source Sans 3 ids on `window.__jrJournalFonts`. Budget's journal view will also call `JRender.embedded` for those two fonts if that cache is empty.
3. `JRViews.boot()` then calls `GPUContext.create()`. The first pipeline build does `dev.createShaderModule({ code: new TextDecoder().decode(core.mem(x.jrd_ptr(0, 6), x.jrd_len(0, 6))) })` — that is `src/shaders/jrender.wgsl`.
4. Views share that one Core and one `GPUContext`. `Renderer.init({ core, context })` does not compile a second wasm or a second copy of the core shader.
5. `JRender.Images` compiles the host image shader from its inline string array (`src/shaders/jrender-images.wgsl`).

Not used as JRender, and not extracted:

- `window.JR_WASM_BYTES=208675` in `jr-asset-sizes` is **stale**. It is only interpolated into a views-host info string that still says `jrender_full_small.wasm`. It is not read when loading the wasm. The live module is 283,095 bytes.
- The third `createShaderModule` in the lean HTML (line 1260) is `JFExp6GPU`, a JFactor ranking compute shader, not JRender.
- `apppkg` and `budgetpkg` are embedded app HTML packages. They do not contain `jr-wasm` or the JRender scripts. The shell's package inject path keeps the existing `jr-wasm` / font payloads rather than replacing them.

JRViews, the views host, Budget journal views, and similar modules boot and use JRender. They are not the renderer, so they are not in `src/`.

## Original Wasm source

The original Rust (or other) source that built this 283,095-byte wasm is **not** in `exp7-platform`, not in its git history as a compilable tree, and not in any GitHub repo under `MatthewGRodriguez`.

Historical local trees (`td/jrender/repo`, `deliver/jrender-exp7*`) still have earlier `jrender.classic.js` (70,442 bytes vs live 79,829) and earlier wasm builds (130,698; 130,710; 188,604; **208,675**; 260,133 bytes, and various WASI spikes). **None** of those wasm files match the live SHA-256 above. The 208,675-byte `jrender_full_small.wasm` is the file the stale `JR_WASM_BYTES` label still describes; it is not what the page loads.

Those older trees are not copied here. This repo does not decompile the wasm into invented Rust. The editable live sources are the JS host, the image ABI, the image shader array, the font assets, and the wasm binary as shipped. Core WGSL can be edited only by changing the wasm (or, later, by landing a real source tree that rebuilds it byte-identically).

The live wasm and the two DejaVu fonts are byte-identical to the 1.8.42 extraction (platform `cf9c041`). The JS host has changed since then.

## How to extract again

From a checkout of this repo and a checkout of `exp7-platform`:

```bash
# refetch platform main, then extract the lean HTML at that SHA
git -C /path/to/exp7-platform fetch origin
python3 tools/extract.py \
  --platform /path/to/exp7-platform \
  --sha origin/main \
  --out src
```

`--sha` can be any commit that has `exp7-platform/exp7-platform-lean.html`. The script checks that file's SHA-256 against `exp7-platform/release.json`.

To confirm `src/` still matches that HTML:

```bash
python3 tools/extract.py --platform /path/to/exp7-platform --sha origin/main --out src --verify
```

`--verify` extracts into a temp directory and requires every file under `src/` to be byte-identical to that fresh extract, including the two derived WGSL files.

`tools/extract-wgsl.mjs` instantiates the wasm the same way the page does (zero imports, then slot 6) and is called by `extract.py`. Node.js is required.

## How to pack changes back

```bash
python3 tools/pack.py \
  --html-in /path/to/exp7-platform-lean.html \
  --src src \
  --html-out /tmp/exp7-platform-lean.html \
  --verify-identical
```

`--verify-identical` is for an unmodified extract: the packed HTML must match the input byte-for-byte. That check passed for this 1.8.73 checkout (output SHA-256 `36e30e6c98769dadcaaf64cc5d66e3151cdf9a623091d3d9fa3cf500bb8659dc`).

After you edit `src/`, run pack without `--verify-identical`, then copy the result into an `exp7-platform` branch and open a normal PR that Matthew merges. **Changes must ultimately land in `exp7-platform-lean.html`.** This repository is a working source mirror, not the shipping tree.

Pack replaces only the JRender JS and the five basE91 payloads. It does not write the derived WGSL files back as extra tags: core WGSL stays inside the wasm, and the image WGSL stays the string array in `jrender-images.js`. If you edit `src/shaders/jrender-images.wgsl`, update that array (or extend the packer) so the two cannot drift. Editing `src/shaders/jrender.wgsl` alone will not change the wasm.

## Rules for landing work

- Do not commit sidecar folders into `exp7-platform`. Platform PRs may only add or modify docs, `exp7-platform/exp7-platform-lean.html`, `exp7-platform/release.json`, and the launchers.
- Do not merge platform PRs, and do not force-push.
- Keep this repository private.

See `CHANGES.md` for a log of extracts and `BOTNOTES.md` for how the bots use this repo.
