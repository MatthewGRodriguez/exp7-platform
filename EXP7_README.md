# exp7-platform

> [!IMPORTANT]
> **This is an independently maintained fork of Unreal Engine.** It is maintained by the owner of `MatthewGRodriguez/exp7-platform`, not by Epic Games, and its engine code is modified. Unreal Engine and this fork are used under the [Unreal Engine EULA](LICENSE.txt).

Software-only public repository for Exp7 Platform release artifacts.

- **Personal data** lives in a separate user-owned repository (not here).
- **Launcher sign-in** uses a fine-grained personal-repo key for that data repo; it does not need write permission on this software repo.
- **Public Viewer** ([`launcher/exp7-viewer.html`](./launcher/exp7-viewer.html)) needs no account: it fetches live content from a public atlas repo by identifier only. See [`docs/distribution-viewer.md`](./docs/distribution-viewer.md).
- Release layout: `exp7-platform/release.json` (manifest) and `exp7-platform/exp7-platform-lean.html` (payload).
- Exp7 folders beside the engine (2026-12-21, each brought in with its history): [`exp7-jrender/`](./exp7-jrender/README.md) (the JRender renderer source and every Exp7 test; run `node tests/run.mjs` from that folder), [`exp7-budget-studies/`](./exp7-budget-studies/botnotes.md) (`botnotes.md`, shared Grok and Claude notes, plus art and studies), and `JRender/` (Matthew's JRender development history, without 23 scheduler audit logs over 100 MB). They were separate repositories, or a local folder, until then.

## Documentation

Project notes and **historical archives** live under [`docs/`](./docs/README.md): Lore (`docs/lore/`, 158 public-safe + 41 redacted; not complete/latest) and sanitized ranking_ui (`docs/archives/ranking_ui/`). See [`docs/lore-migration-pending.md`](./docs/lore-migration-pending.md).

Docs/archive PRs must not change release HTML or `release.json`, and must not commit raw private sources.
