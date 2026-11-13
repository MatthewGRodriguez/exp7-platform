# Changes

## 2026-11-13 — initial extract from exp7-platform 1.8.73

- Source: `MatthewGRodriguez/exp7-platform` `598a0999511a0b1597bdd40ee67193e9f6823bd5` (`origin/main`).
- Lean HTML SHA-256 `36e30e6c98769dadcaaf64cc5d66e3151cdf9a623091d3d9fa3cf500bb8659dc`, matching `release.json`.
- Populated `src/` only from the live embedded JRender JS, basE91 wasm/fonts, and shaders derived from the boot path (wasm slot 6 and the JRDI string array).
- `tools/extract.py --verify` reproduces `src/` byte-for-byte.
- `tools/pack.py --verify-identical` writes a lean HTML byte-identical to that revision.
- Original compilable Wasm source was not found; it is not included.
