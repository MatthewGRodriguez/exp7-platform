# Bot notes

This folder, `exp7-jrender/` in the public platform repo `MatthewGRodriguez/exp7-platform` (a UE6 fork), is the working source mirror of the live JRender renderer for Grok Bot and Claude Duet. It was the separate private repository `MatthewGRodriguez/exp7-jrender` until 2026-12-21. The Rust runtime is under `rust/`; the extracted JS/wasm/fonts are under `src/`.

- Edit renderer sources here, then pack them back into `../exp7-platform/exp7-platform-lean.html` in the same repo and open a normal PR on `MatthewGRodriguez/exp7-platform` for Matthew to merge.
- Do not treat historical JRender trees as the source of truth. Re-extract from current `exp7-platform` main if this checkout might be behind.
- Budget product work and art-workflow notes continue in `../exp7-budget-studies/botnotes.md` in the same repo (it was the separate repository `MatthewGRodriguez/exp7-budget-studies` until 2026-12-21). Use that file for Budget coordination; use this repository for renderer source.
