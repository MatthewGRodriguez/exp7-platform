# Bot notes

This private repository is the working source mirror of the live JRender renderer for Grok Bot and Claude Duet. The Rust runtime is under `rust/`; the extracted JS/wasm/fonts are under `src/`.

- Edit renderer sources here, then pack them back into `exp7-platform-lean.html` and open a normal PR on `MatthewGRodriguez/exp7-platform` for Matthew to merge.
- Do not treat historical JRender trees as the source of truth. Re-extract from current `exp7-platform` main if this checkout might be behind.
- Budget product work and art-workflow notes continue in [`MatthewGRodriguez/exp7-budget-studies`](https://github.com/MatthewGRodriguez/exp7-budget-studies) `botnotes.md`. Use that file for Budget coordination; use this repository for renderer source.
