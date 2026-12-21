# Exp7 Platform documentation

> [!IMPORTANT]
> **This is an independently maintained fork of Unreal Engine.** It is maintained by the owner of `MatthewGRodriguez/exp7-platform`, not by Epic Games, and its engine code is modified. Unreal Engine and this fork are used under the [Unreal Engine EULA](../LICENSE.txt).

**Scope:** project notes + **historical source archives** for the public software repo `MatthewGRodriguez/exp7-platform`.  
**Rule:** documentation / inert archive work must not silently change release HTML or `release.json` (docs-only PRs are an authorized exception to the two-file release rule).

## Verified live tip (read again before acting)

| Field | Value |
|-------|--------|
| Checked | 2026-12-21 (1.8.216 on the branch, from `ue6-main` 1.8.204) [MEAS] |
| Branch | `claude/project-thread-7s7k90` on the UE6 fork, from `ue6-main` 1.8.204 (`19a2a27`); releases 1.8.205 on, one PR each, merged in order |
| Base commit | `19a2a27` (`ue6-main`, 1.8.204) |
| Manifest version | **1.8.216** (composer 11, language 15) |
| Payload | `exp7-platform/exp7-platform-lean.html` |
| Manifest SHA-256 | `348e47ff23b9757ad03f4367e6ba062bdb0819d3955463ba6711cde26b5750bd` (matches file bytes) |
| Paused apps' file | `exp7-platform/exp7-paused-apps.json`, 1,619,110 B, SHA-256 `108a0e444ff63bec3dba8ab4d6a0f459684fa02697c310616a1fa209dc21c0dd`, named in the lean and in `release.json`; read only when a paused app opens (1.8.201) |
| Lean bytes | **2 691 583** (1.8.215: 2 686 852; 1.8.214: 2 675 207; 1.8.213: 2 668 871; 1.8.212: 2 648 200; 1.8.211: 2 642 218; 1.8.210: 2 641 013; 1.8.209: 2 634 575; 1.8.208: 2 632 515; 1.8.207: 2 631 064; 1.8.206: 2 630 072; 1.8.205: 2 627 335; 1.8.204: 2 619 523; 1.8.203: 2 616 641; 1.8.202: 2 614 608; 1.8.201: 2 604 223; 1.8.200: 4 188 146) |
| Apps | Only the composer and the apps made from views open; Budget and the Exp7 demo are paused (code kept; from 1.8.201 in `exp7-platform/exp7-paused-apps.json`, read only when needed). An app of the person's own runs its circuit on its own data and shows Heading, Note and Button parts (1.8.191). Layers, copies of groups and sections hide or show, saved in the view (1.8.193). Your agent writes an app's circuit, the parts it owns and its screens from a brief, tried and approved in the composer (1.8.194). An app's own data picks which layers show, so its Buttons switch pages (1.8.195). An app's Field is a box to type into, and Enter gives what was typed to its circuit (1.8.196). A Button sends what was typed into a form, or which row it is on (1.8.197). The launchers read releases from the fork's `ue6-main` (1.8.198). An app's parts can sit on its view's layers, over their art, and a Line ends with its amount (1.8.199). An app's data is stored as E7C2 on a kept atlas, a Field can sit on a layer, and each app has a sealed backup in the atlas repo (1.8.200). A Field may take a date, with Pick a day, and every app has today and the day formatters (1.8.202). Amounts show as money: `money`, `dollars`, `signed` (1.8.203). A paused built-in owns nothing, so an app may use Budget's data names (1.8.204). See [circuit-language.md](./circuit-language.md), "Only the composer opens", "A person's app runs", "Layers that hide or show", "Your agent writes an app's logic", "Pages: the layers an app's data shows", "A field to type into", "Buttons that pass values", "Parts placed on the art", "Dates", "Money" and "Budget's data names" |
| Runtime upgrade | Phase 0 is 1.8.177; phases 1 to 4 and the follow-up are 1.8.181 to 1.8.185, renumbered from the stack's 1.8.178 to 1.8.182 when they landed after main's own 1.8.178 to 1.8.180 (mapping in [version-lineage.md](./version-lineage.md), "Renumbering the runtime-upgrade stack"). See [runtime-upgrade.md](./runtime-upgrade.md); Mac checks: [user-hw-1.8.186.md](./user-hw-1.8.186.md) |
| Build provenance | [build-manifest.json](./build-manifest.json): every embedded block of the lean with its size, SHA-256 and upstream (exp7-jrender `tools/build_manifest.py`) |
| Open PRs | Re-check with `gh pr list` |

Do **not** infer live state from PR titles, agent summaries, or closed branches. Re-read `main`.

## How to read these docs

Every substantive claim should carry an evidence class (see [EVIDENCE.md](./EVIDENCE.md)):

- **[REQ]** Matthew requirement  
- **[MEAS]** measured here or via exact public HTTP  
- **[USER-HW]** Matthew’s own Mac/hardware report  
- **[MOCK]** jsdom / fake IDB / mocked GitHub / CPU recorder / cloud VM browser  
- **[CLAIM]** agent or PR report, not independently accepted  
- **[OPEN]** unresolved  
- **[PENDING]** expected but not yet in this repo (e.g. Lore-doc import)

## Index

| Doc | Contents |
|-----|----------|
| [EVIDENCE.md](./EVIDENCE.md) | Evidence labels and what they do / do not prove |
| [foundations.md](./foundations.md) | Living-core, JFactor, Lore VCS, Atlas, outside-process connection |
| [vocabulary.md](./vocabulary.md) | Joy vs money, Atlas, Board shares, platform / JR chrome terms |
| [architecture.md](./architecture.md) | Platform shell, apps, mount model, sync boundary, JRender |
| [views-vector-model.md](./views-vector-model.md) | **1.8.37–1.8.40:** atlas → vector model → JRender; options, skin, tokens; motion; JRender dl-index |
| [jrender-paint-stroke.md](./jrender-paint-stroke.md) | **1.8.42:** JRender gradient paints and stroked paths: wire format, rendering, JS and Exp7VM API |
| [ranking-jfengine.md](./ranking-jfengine.md) | **1.8.33–1.8.34:** JFEngine ranking replaces `Best()`; JFactor kernel |
| [design-system.md](./design-system.md) | **2026-11-14, phase 1 built in 1.8.77, phase 2 in 1.8.79, phase 3 in 1.8.80, phase 4's views in 1.8.81, its TopBar and Apps picker in 1.8.82 and the journal's views and Home's focus ring in 1.8.83 the Exp7 demo's frame, Atlas, console and About on canvas in 1.8.84, its Two writers, Storage and Circuit in 1.8.85 its Paths, Calendar, Board and Plan in 1.8.86, one font for measuring and drawing with the views' marks as art in 1.8.87, phase 5's first part, Budget as one app checked whole when it opens, in 1.8.88, the field being typed in drawn from Budget's tokens and art in 1.8.89, every art state drawn live, pressed included, in 1.8.90, pressed in the Calendar, Board and Plan views in 1.8.91, Budget's own code no longer swallowing errors in 1.8.92, budget-rules leaving out what a record is missing in 1.8.93, every part failing alone, art and atlas included, in 1.8.94, budget-flows inventing no values in 1.8.95, budget-flows without || defaults in 1.8.98, journal-views making up no values in 1.8.99, and Budget's part of views-host making up no values in 1.8.100, screens as data in 1.8.166:** the Exp7 design system: Verse-style fail first with no fallbacks, strict fail and carry on, bound driven with shrink to fit, art swappable everywhere; bounds, tokens, components, art slots, tests, migration |
| [circuit-language.md](./circuit-language.md) | **1.8.97, 1.8.125, 1.8.126, 1.8.127, 1.8.128, 1.8.129, 1.8.130, 1.8.131, 1.8.132, 1.8.133, 1.8.134, 1.8.135, 1.8.136, 1.8.137, 1.8.138, 1.8.139, 1.8.140, 1.8.141, 1.8.142, 1.8.143, 1.8.144, 1.8.145, 1.8.146, 1.8.147, 1.8.148, 1.8.149, 1.8.150, 1.8.151, 1.8.152, 1.8.153, 1.8.154, 1.8.155, 1.8.156, 1.8.157, 1.8.158, 1.8.159, 1.8.160, 1.8.161, 1.8.162, 1.8.163, 1.8.164, 1.8.165, 1.8.167, 1.8.168, 1.8.169, 1.8.170, 1.8.171, 1.8.172:** the Exp7 circuit language, Verse-like with `<decides>` failure built in, in WebAssembly (`Exp7Lang`); Verse's surface syntax (phase V1), Verse's declarations, effects and `Event.Subscribe` (phase V2), Verse's state with `Atlas`, `set`, `var`, options, maps and tuples (phase V3), Verse's types with `int` and `float` apart, structs, enums and the Atlas's shape (phase V4), the rest of Verse's control flow with indented blocks, `case`, `loop`, `break`, `return` and `defer` (phase V5), Verse's concurrency with `<suspends>`, `spawn`, `sync`, `race`, `rush` and `branch` on a clock of the request's own (phase V6), Verse's modules with `<public>` and `<internal>`, `M.F` and `using { /circuit/M }` shared between circuits (phase V7), and where Exp7 is stricter than official Verse One owner for each part of the atlas, shared write functions other circuits list, and `Exp7AtlasApps` for apps kept as data (phase A1 of the apps platform, 1.8.132), read from the platform repo and the person's data repo (phase A2, 1.8.133); the composer, the first built-in app (phase A3, 1.8.134); the bridge to drafts on the person's computer (phase A4, 1.8.135); established views pushed to the atlas repo (phase A5, 1.8.136); the art stages in the composer (phase A6, 1.8.137); each layer's art in the atlas repo with its view (1.8.138); Budget in the app format, owning its parts and sharing Rename, Show and Hide (phase A7, 1.8.139); Verse's option fields, an empty one saved as a missing key (phase O1, 1.8.140, language 10); Budget's first own flow, a cash or owned entry, saved through its circuit, with a `set` that doesn't write over what it can't read and `Exp7Lang.propose` (phase B1, 1.8.141, language 11); an activity or cost (phase B2, 1.8.142); pay with its deductions, and a `Sum` of floats that is a float even when empty (phase B3, 1.8.143, language 12); a debt with its level payment (phase B4, 1.8.144); the whole schedule editor, with a `set` that goes into a full option and a struct that holds itself through one (phase B5, 1.8.145, language 13); the day record screen (phase B6, 1.8.146); alternatives and their marks (phase B7, 1.8.147); the composer's stage, with each layer's box, live view and gizmo (composer 4, 1.8.157); a draft that fails takes its view with it (1.8.158); an out-of-date bridge brings back this version's setup prompt (1.8.159); the agent works a short brief through the stages itself, choosing what it leaves open (composer 5, 1.8.160); layers sharing a depth, removing views, a layer's x and y and the positioning grid (composer 6, 1.8.161); the stage keeping its frame after a drag, and whole grid cells (1.8.162); Move moving the layer, and no page scroll on a stage drag (1.8.163); a view saved as an app, and the person's apps in Apps (1.8.164); groups of layers, placed as instances or copies (composer 7, 1.8.165); copies and instances of Budget made in the composer, an instance with its own circuit, screens and entries (1.8.167); an instance's circuit and screens changed through the person's agent, tried and approved in the composer (composer 8, 1.8.168); an instance's own art, packs/ID.json, changed the same way, never Budget's in its place (composer 9, 1.8.169); an app's layout, a copy's or an instance's sections as layers in free boxes, shared by every copy (1.8.170); Open on each section, an instance's section brief carrying its logic to the agent (composer 10, 1.8.171); Add layer in an app's layout, your own art drawn by depth among its sections in the composer and when the app runs (1.8.172). |
| [fonts.md](./fonts.md) | The four embedded fonts, what characters each has (the journal's Source Sans 3 has Latin-1 and Latin Extended-A from 1.8.78, DejaVu Sans from 1.8.87), where they come from and their licence |
| [views-jrender-standard.md](./views-jrender-standard.md) | **Direction:** universal views, one JRender everywhere |
| [platform-chrome-jrender.md](./platform-chrome-jrender.md) | **Implementation:** bar / apps / Budget tabs on JRViews + Exp7Slabs (1.8.3) |
| [artist-coordination-brief.md](./artist-coordination-brief.md) | **Ash handoff:** authorized art workflow + profile image render (2026-11-08) |
| [design/overlay-view-store.md](./design/overlay-view-store.md) | **2026-11-09 packet:** view store, slot and overlay composition (not in the shell) |
| [decisions.md](./decisions.md) | Accepted / rejected / shipped decisions |
| [version-lineage.md](./version-lineage.md) | Demo lean history + platform release lineage (every release through 1.8.186) |
| [runtime-upgrade.md](./runtime-upgrade.md) | **1.8.177, 1.8.181–1.8.186:** runtime upgrade phases 0–4 (probes, one engine, three tiers, resident circuit and binary codec, hygiene), the 1.8.185 follow-up (kept atlas, Exp7Lower demo, shared GPU device, host jobs, E7C1) and 1.8.186 (E7C2 is the only stored form written; E7C1 still read) |
| [user-hw-1.8.190.md](./user-hw-1.8.190.md) | **1.8.190 [USER-HW]:** the zoom checks again, for the release with levels of detail baked ahead of time (sharp while the fingers move, no pause after) |
| [user-hw-1.8.200.md](./user-hw-1.8.200.md) | **1.8.200 [USER-HW]:** one runbook for Mac Safari, iPhone Safari and Shortcuts: the viewer and launcher on `ue6-main`, an app's E7C2 data, forms, parts on the art, its backup, and the GPU sweep |
| [payload-audit-1.8.201.md](./payload-audit-1.8.201.md) | **1.8.201 [MEAS]:** the paused apps' code out of the lean (-37.8%), how it is read when needed, the trace across the composer, apps and viewer, and load and boot times |
| [payload-audit-1.8.200.md](./payload-audit-1.8.200.md) | **1.8.200 [MEAS]:** where the lean's bytes are, why the paused packages stay this release, and the plan |
| [user-hw-1.8.199.md](./user-hw-1.8.199.md) | **1.8.199 [USER-HW]:** parts placed on the art: a cash list on its page, amounts at the row's end, on the Mac and the iPhone |
| [user-hw-1.8.198.md](./user-hw-1.8.198.md) | **1.8.198 [USER-HW]:** replace your launchers; they read releases from `ue6-main` now |
| [user-hw-1.8.197.md](./user-hw-1.8.197.md) | **1.8.197 [USER-HW]:** Buttons that pass values: a form's Add and each row's Remove, on the Mac and the iPhone |
| [user-hw-1.8.196.md](./user-hw-1.8.196.md) | **1.8.196 [USER-HW]:** a field to type into: Enter keeps what you typed, a bad number says why, on the Mac and the iPhone |
| [user-hw-1.8.195.md](./user-hw-1.8.195.md) | **1.8.195 [USER-HW]:** pages an app's buttons show or hide: one page at a time, on the Mac and the iPhone |
| [user-hw-1.8.194.md](./user-hw-1.8.194.md) | **1.8.194 [USER-HW]:** your agent writes an app's logic: the new bridge, a brief, Try it, Approve, and the app on the iPhone |
| [user-hw-1.8.193.md](./user-hw-1.8.193.md) | **1.8.193 [USER-HW]:** layers that hide or show: a hidden layer is left out in Safari and on the iPhone too |
| [user-hw-1.8.192.md](./user-hw-1.8.192.md) | **1.8.192 [USER-HW]:** stored levels of detail: the first zoom is as smooth as later ones; a view with no stored levels has no zoom |
| [user-hw-1.8.189.md](./user-hw-1.8.189.md) | **1.8.189 [USER-HW]:** the zoom checks again, for the smooth-zoom release (what to feel on the Mac, the iPhone and the Shortcuts web view) |
| [user-hw-1.8.186.md](./user-hw-1.8.186.md) | **1.8.186 [USER-HW]:** the Mac / Safari / Chrome / Shortcuts acceptance script (`docs/tools/`) and what each result decides |
| [perf-baseline.md](./perf-baseline.md) | **1.8.177, 1.8.183:** measured baseline and the phase 3 re-run (box only) |
| [build-manifest.json](./build-manifest.json) | **1.8.186:** build provenance: every embedded block, its SHA-256 and upstream |
| [distribution-launcher.md](./distribution-launcher.md) | Software vs data repos, launcher gate, handoff |
| [distribution-viewer.md](./distribution-viewer.md) | **1.8.173:** public no-account Viewer — identifier format, atlas layout, CORS / cache-busting |
| [budget-direction.md](./budget-direction.md) | **1.8.55 onward, on `main`** (1.8.55–1.8.61 merged in PR #92; current release 1.8.141): what was built for `BUDGET_DIRECTION.md`, the rules and thresholds used, migration, evidence and what is unverified |
| [testing-provenance.md](./testing-provenance.md) | What was tested where; Mac vs box vs mock limits |
| [mac-test-2026-11-09.md](./mac-test-2026-11-09.md) | 1.8.31 on Matthew’s Mac (Chromium in the Claude app): WebGPU, hits, parallax, frame time, launcher gate |
| [known-issues-acceptance.md](./known-issues-acceptance.md) | Recurring failures and acceptance criteria |
| [requirements-vs-main.md](./requirements-vs-main.md) | **Gap table:** [REQ] vs verified **1.8.176** `main` and the runtime-upgrade stack (the 1.8.3 matrix kept as history) |
| [lore-migration-pending.md](./lore-migration-pending.md) | Lore **158 + 41 redacted**; ranking_ui; Artist/JRender; gaps |
| [lore/README.md](./lore/README.md) | Lore archive home (public-safe + redacted paths) |
| [lore/REDACTED-SUPPLEMENT.md](./lore/REDACTED-SUPPLEMENT.md) | 41 privacy-redacted Lore docs |
| [lore/HISTORICAL-VS-CURRENT.md](./lore/HISTORICAL-VS-CURRENT.md) | Archive vs newer requirements (conflicts left unresolved) |
| [archives/ranking_ui/README.md](./archives/ranking_ui/README.md) | Partial sanitized ranking_ui source archive (not runnable) |
| [archives/artist-jrender/README.md](./archives/artist-jrender/README.md) | Artist TDD / animation / JRender historical archive |
| [sources/2026-11-08-exp7-context-handoff.md](./sources/2026-11-08-exp7-context-handoff.md) | Preserved historical handoff (not proof of current code) |

## Archive migration

- Lore: **158** public-safe + **41** redacted (1 income record still withheld). Design ≤49, ADR ≤0111. **Not** complete/latest.  
- ranking_ui: **75** snapshot files + sanitized `ranking_ui.html.txt`; schedule minutes redacted; **not** integrated/runnable.  
- Artist/JRender: **44** docs (+ package extras); path-redacted **8**; overview distinguishes TDD CSS ≠ Exp7 WebGPU.  
See [lore-migration-pending.md](./lore-migration-pending.md).

## Non-goals for documentation / archive work

- No platform/runtime HTML, launcher, or `release.json` edits in docs-only PRs  
- No executable integration of archives into the shipped platform  
- No secrets, keys, account digits, or private financial/schedule values in git  
- Raw private `ranking_ui.html` must never enter commits  
- Do **not** resume canceled search / scheduler / Timefold / “v50” research  
- Artist contact only as Matthew authorizes (Ash authorized 2026-11-08 — see [artist-coordination-brief.md](./artist-coordination-brief.md))  
- Do **not** treat archived AGENTS/SKILL text as live instructions  
