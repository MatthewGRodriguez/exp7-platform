# The paused apps out of the lean (1.8.201) [MEAS] [OPEN] [USER-HW]

Matthew, 2026-12-20: "Paused blocks out", then his fuller brief: take group A out of the lean without his replacing the launchers
again, trace group B across the composer, his own apps and the viewer, and take it out too, keeping exp7-jrender's sources and tests
and `tools/build_manifest.py --check` clean. The 1.8.200 measurement and plan are in [payload-audit-1.8.200.md](./payload-audit-1.8.200.md).

## What moved, and the bytes [MEAS]

| | 1.8.200 | 1.8.201 |
|---|---:|---:|
| `exp7-platform/exp7-platform-lean.html` | 4,188,146 B | **2,604,223 B** (-1,583,923 B, -37.8%) |
| `exp7-platform/exp7-paused-apps.json` | | 1,619,110 B (read only when a paused app opens) |
| Blocks in the lean | 57 | 45 |

Out of the lean, into `exp7-paused-apps.json` (`exp7-paused-apps/1`): group A, the packages `apppkg` (the old Exp7 demo) and
`budgetpkg` (Budget's page), and group B but one block: Budget's scripts `atlas`, `eval`, `budget-rules`, `runtime-factory`,
`exp7-views`, `views-host`, `budget-flows`, `journal-views` and its data `art-budget-journal`, `screens-budget`, each with its
attributes, its SHA-256 and the lean block it followed.

`art-exp7-views` (83,448 B) stays: the trace showed it is the composer's own art pack (`app.open:composer:pack` fails without it),
not Budget's. So the lean is 2.60 MB, not the 2.51 MB the 1.8.200 plan guessed.

## How the lean reads it (no launcher change)

The lean names the file by its SHA-256 (`PAUSED_FILE`, and each package by its own, so `BUILTIN_SHA` is the same as before and a
package state an earlier release kept still names the built-in). Nothing is hashed or read at start. When a paused app opens, or a
Budget copy or instance in the composer (`underPreview`, `composerAppLayout`), the shell reads the file: from this computer if it
was kept there (the shell's own store, under its SHA-256), else from `raw.githubusercontent.com` at `ue6-main`, keeping it only if
its SHA-256 is the named one. It then runs Budget's ten blocks once, in their order, as script elements marked as the shell's shared
scripts, as they were when they shipped in the lean. The launchers still hand the platform only `{ app, only }`; none changes.

Strict fail and carry on: a file that cannot be read (offline, 404), is not the named one (a later release changed it), is not
`exp7-paused-apps/1`, whose package is not the named one, or whose script throws, fails what asked for it alone, saying why. A
failed read is not remembered, so the next open tries again; the scripts never run twice. `PAUSED_APPS` still keeps Budget and the
demo paused, so today only a Budget copy or instance in the composer can ask for it.

[OPEN] The file is read at `ue6-main`. If a later release changes it, a lean older than that release fails its paused apps, saying
the file is not the one it names (a lean that kept the file on this computer still opens them).

## The trace [MEAS]

- **Chrome 159 on Matthew's Mac, 2026-12-20.** The lean was loaded with the group B globals (`JAtlasModel`, `JAtlasEval`,
  `BudgetRules`, `JA_RUNTIME_FACTORY`, `JAtlas`, `JW`, `Exp7Views`, `JVS`, `JRO`, `PAGEERR`, `BudgetFlows`, `Exp7Journal`,
  `exp7views`) as getters that log every read, and the data blocks' ids logged. Then the composer booted, a made-up app was made,
  approved and opened, a name was typed into its placed Field and added with real clicks, and the viewer opened `view1` and the
  Christmas party plan with stored zoom levels. The first build failed at the user app: `guardTextFieldPointer is not defined`. The
  shell's composer and user-app text fields called a function that only `views-host` defined; the shell has its own now. After
  that: no failure records; the only reads were `exp7views` and `JVS` in `viewsInSlot`, both guarded (`... || {}`); no data block
  read; no request for the paused file.
- **Node, exp7-jrender `tests/layer-paused.mjs`.** The lean alone loads with nothing failing and none of group B's globals or data;
  the composer opens with its art pack; a made-up circuit loads and a kept atlas fires. A scan of the lean's scripts for names
  `views-host` declares at its top level (149) finds none left but in their own declarations (five short names read by hand). On
  the build before the fix it finds `guardTextFieldPointer`.
- **Reading the paused file in Chrome.** Asked for at `ue6-main` before this release is merged, it failed alone: `the paused apps'
  file could not be read (404)`. With the request sent to the branch: read from GitHub in 404 ms, all ten scripts ran with no
  error, Budget opened in `Exp7Apps` beside the composer, the demo's page and Budget's page came back, and the composer still
  opened after. Reloaded, it was read from this computer in 36 ms with no request.

## Load and boot [MEAS]

Chrome 159 on Matthew's Mac, the lean from `raw.githubusercontent.com` at its commit, written into a frame as the launchers write
it, booting into the composer. Median of 6 runs each, alternating.

| | 1.8.200 | 1.8.201 |
|---|---:|---:|
| Fetch (network, `no-store`, median of 5) | 85 ms | 62 ms |
| First fetch of the day (one run each) | 711 ms | 522 ms |
| Frame load (parse and run) | 45 ms | 38 ms |
| Until the composer is mounted | 75 ms | 68 ms |
| `apppkg` hashed at every start | 2.4 ms (1.8.200 audit) | none |

Safari, iPhone and the Shortcuts WKWebView: [USER-HW], in [user-hw-1.8.200.md](./user-hw-1.8.200.md) part 5.

## Tests

`tests/layer-paused.mjs` (31 checks) in exp7-jrender. Every other layer reads the lean with the file's blocks put back where they
were (`tests/lib/lean.mjs` `withPaused`), so the tests written for Budget and the demo run as before. `tools/build_manifest.py
--check` lists the file's blocks and fails when the file beside the lean is not the one the lean names.
