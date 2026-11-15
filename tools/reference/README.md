# Reference: `build_store.mjs`

This is a reference copy of the view-store builder from the Nov 9, 2026 overlay packet (LUMEN demo copy). It is kept for history, and nothing in this repo runs it.

- It is **not** an SVG compiler. It packs hand-written `views-src/*.view.mjs` modules (each builds JRViews items in code) into a JRVP v1 view store: a `store/` folder with views, resources and a pack.
- Its paths point at that packet's layout (`../jrender/jrender.js`, `parameters.json`, `/workspace/deliver/jrender-exp7/fonts/dejavu.jrf`), so it won't run from here as is.
- The SVG compiler for Budget art is `tools/art/compile.mjs` (`exp7-art-pack/1`). See `docs/design-system.md` section 7.3 in exp7-platform.
