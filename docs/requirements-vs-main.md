# Requirements vs verified `main` vs claims

**Verified tip [MEAS 2026-12-13]**

- Ref: `origin/main` = `7284cfc65890ee71291500d00c3c817149ed7e7e`  
- Release: **1.8.176** (composer 10, language 14)  
- SHA-256: `7d76af5898e829964738e188e0cef2e51f38d80f7087af550178a8b4276fd65b`  
- Lean bytes: **3 904 008**  
- Runtime upgrade: 1.8.177 is on `main`; phases 1 to 4 and the follow-up land as 1.8.181 to 1.8.185 (renumbered from the stack's 1.8.178 to 1.8.182; see [version-lineage.md](./version-lineage.md)) with `upgrade/land-stack-on-main`. Rows marked "1.8.177+" came from that work. The verified tip above was not re-measured in this pass.

The 1.8.3 matrix that follows is kept as history; its rows were not re-measured in this pass.

## Runtime upgrade (2026-12-13) vs requirements

| Requirement [REQ 2026-12-13] | State | Evidence |
|---|---|---|
| Measure before changing (timing probes, baseline) | 1.8.177+: `Exp7Perf`, [perf-baseline.md](./perf-baseline.md) | [MEAS] box only |
| One computation engine (Exp7Lang) | 1.8.181+: graphs lower to Exp7Lang, equivalence tested; the demo still runs JBlueprint's evaluator | [MEAS]; the demo switch is [OPEN] |
| Bounded pass loop | 1.8.181+: at most 64 passes in a row, recorded | [MEAS] |
| Bitwise ops | 1.8.181+, language stays 14 (additive) | [MEAS]; a version bump is Matthew's call [OPEN] |
| 3-tier execution, no SharedArrayBuffer, Worker fallback | 1.8.182+ | [MEAS] Chrome on the box; WebKit/Shortcuts [USER-HW] |
| GPU compute on JRender's device, no per-frame mapAsync, no Atlas logic on GPU | 1.8.182+ (bit kernels, Life) | [MOCK] SwiftShader; real GPU [USER-HW] |
| Resident circuit and atlas | 1.8.183+: Budget save 12.75 → 0.62 ms | [MEAS] box |
| Binary codec, no 2^53 ceiling, per-entry skip | 1.8.183+: `Exp7Codec` | [MEAS]; wiring into IndexedDB/bsSeal [OPEN] |
| Stale metadata reconciled, build provenance | 1.8.184+ | [MEAS] (`tools/build_manifest.py --check`) |
| Viewer 403/429 hardening | 1.8.184+ | [MOCK] (stand-in fetch and IndexedDB); WebKit [USER-HW] |
| exp7-app-data schema audit, no auto-migration | exp7-jrender `tools/audit-app-data.mjs` | [MEAS] against exp7-app-data `a4fc63e` |
| COMPONENT_INVALID checks kept (pre-try and runtime) | unchanged through 1.8.184 | [MEAS] composer and screensdata layers |

Older gap tables that pinned **1.5.0** / PR #7 are **historical**; this file is the living matrix.

## Matrix

| Topic | Requirement [REQ] | On `main` 1.8.3 [MEAS] | Verdict |
|-------|-------------------|-------------------------|---------|
| Direct mount, no iframe | Required | Direct inject into `#appSlot-*` | **Met** |
| Software ≠ data repos | Required | README + sync paths | **Met** |
| App-first / last app | Default Exp7 then last | Present | **Met** |
| Chrome = back + avatar only | Minimal controls | Back + avatar in `#topChrome`; JRViews paint when GPU | **Met** (control set) |
| Whole avatar = control; exclusive fallback | Image **or** fallback | Exclusive `.is-on` gate in chrome CSS | **Met in source** — Mac screenshot acceptance still **[USER-HW]** |
| Reserved header, never overlay | Solid reserved bar; content below | `#topChrome` fixed height; `#appShell` `top: var(--bar-h)` | **Met** (layout) |
| Chrome moves with parallax | Back, avatar, apps, Cal/Board/Plan (+ type) on slabs path | PlatformChromeJR + Budget `budgetChromeDoc`; Exp7Slabs on `View.show` | **Shipped** — Mac parallax proof **[USER-HW][OPEN]** |
| Budget = real Exp7 Cal/Board/Plan | Same Exp7Views builders | `exp7-views@1`; `mountSurface`; four Board roots + Cal + Plan | **Met** |
| Board finance type tabs | expense/income/debt/asset | Four JRender boards; in-scene type chrome when JR on | **Met** |
| Sync honesty | Auto app-level sync required but incomplete | Exp7 proposal-ops; Budget local IDB; startup records split | **Honest incompleteness**; full sync **[OPEN]** |
| Release two-file rule | Required (docs exception) | Live releases = lean HTML + `release.json` | **Met** |
| Search/scheduler | Canceled | Not a platform feature | **Do not resume** |
| PAT never in canvas | Required | Account/key UI DOM-only | **Met** |
| Mac visual acceptance | Required for “done” UX | Not established in cloud docs pass | **[USER-HW][OPEN]** |

## Lessons locked in 1.8.3 (do not regress)

1. **Scoped app CSS:** `scopeAppCss` prefixes `#appSlot-*`. Hide rules must target nodes *inside* the slot (e.g. `#budgetRoot.jr-chrome`), not `html`/`body`, or use inline `!important`.  
2. **`planDoc` strips siblings:** any in-scene chrome for Plan must be applied **after** `planDoc`.  
3. **Bar paint ≠ DOM hit geometry:** when JR paints the bar, the **canvas** must take pointer hits (or paint must measure DOM rects). Mixing JR paint + DOM hits caused offset clicks in 1.8.2.

## What remains [OPEN]

- Mac Safari USER-HW acceptance of parallax + multi-board Budget + bar hits.  
- **Artist art pass** (Ash): UX/UI for all views + **profile image render** ABI — authorized **[REQ 2026-11-08]**; packet [artist-coordination-brief.md](./artist-coordination-brief.md).  
- Full application-level sync (beyond Exp7 proposal-ops).  
- Account / share panel as JRender (only if PAT stays out of canvas).  
- Exp7 demo `#tabs` into scene (optional).  
- GPU/performance QA (never done).

## Docs vs release

This documentation PR must **not** edit `exp7-platform-lean.html` or `release.json`. Implementation already landed in PRs #21–#26.
