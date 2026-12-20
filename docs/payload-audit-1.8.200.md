# Payload audit of the 1.8.200 lean (Matthew's brief, step 3) [MEAS] [OPEN]

**1.8.201 did this: see [payload-audit-1.8.201.md](./payload-audit-1.8.201.md).** Group A and all of group B but `art-exp7-views`
(the composer's own art pack) are out of the lean, in `exp7-platform/exp7-paused-apps.json`, with no launcher change.

Matthew, 2026-12-20: measure the byte share of the paused apps' blocks in `exp7-platform-lean.html`, and either take them out of
the hot release HTML (keeping exp7-jrender's sources and tests) or say why they must stay, so the viewer and iPhone and Shortcuts
cold loads stay as lean as they can. This page is the measurement, why they stay in 1.8.200, and the plan to take them out.

## Where the bytes are [MEAS]

From `docs/build-manifest.json` for 1.8.200 (57 blocks, `problems: []`). The lean is 4,188,146 B (1.8.199: 4,165,791 B); its
blocks are 4,167,428 B and the rest (20,718 B) is markup and the inline CSS.

| Group | Bytes | Share |
|---|---:|---:|
| A. Paused packages: `apppkg` (the old Exp7 demo, a whole page in base64) and `budgetpkg` (Budget's page) | 949,324 | 22.7% |
| B. Budget-only scripts, screens and art (paused with Budget; the shell and other blocks still name them) | 723,910 | 17.3% |
| C. Renderer and circuit binaries and fonts (JRender wasm, circuit-wasm, four fonts, JRender JS) | 1,280,033 | 30.6% |
| D. The composer, the apps made in it, the design system, the circuit language and the shell | 1,214,161 | 29.0% |

Group A:

| Block | Bytes | Share |
|---|---:|---:|
| `apppkg` | 924,260 | 22.1% |
| `budgetpkg` | 25,064 | 0.6% |

Group B:

| Block | Bytes | Share |
|---|---:|---:|
| `journal-views` | 154,245 | 3.7% |
| `views-host` | 145,644 | 3.5% |
| `budget-flows` | 100,232 | 2.4% |
| `art-budget-journal` | 87,205 | 2.1% |
| `art-exp7-views` | 83,448 | 2.0% |
| `eval` | 51,242 | 1.2% |
| `screens-budget` | 38,058 | 0.9% |
| `atlas` | 23,266 | 0.6% |
| `exp7-views` | 21,735 | 0.5% |
| `budget-rules` | 9,454 | 0.2% |
| `runtime-factory` | 9,381 | 0.2% |

- `apppkg` decodes to a 693,194 B page titled "Exp7 lean candidate (v17 editing, experimental views removed)". The shell reads it
  only for the paused demo (`builtinText`) and hashes it on every start that is not the viewer (`BUILTIN_SHA`, `pkgStatus`): that
  hash took **2.4 ms** (median of 7) in Chrome 159 on Matthew's Mac [MEAS]. The viewer returns before that hash, but still
  downloads and parses the bytes. `budgetpkg` decodes to 18,798 B, Budget's page, read only when Budget opens.
- The whole 1.8.200 lean, fetched from raw.githubusercontent.com and opened in a frame, took 945 ms on the Mac in Chrome (one
  run, network included) [MEAS]. Safari, iPhone and Shortcuts: [USER-HW].

## What uses group B (static scan, not a runtime trace) [MEAS]

Counting where each block's exported globals are named in the other blocks:

- `budget-flows` (`BudgetFlows`) is named only by `views-host` and `journal-views`; `budget-rules` only by those and `budget-flows`.
- `journal-views` (`Exp7Journal`) is named by `budget-flows`, `views-host`, the shell (6 times) and once by `composer` (a comment).
- `views-host` (`JVS`) is named by the shell (Budget's view hosts), `slab-config`, `exp7-views` and `budget-flows`.
- `eval` (`JAtlasEval`), `atlas` (`JAtlasModel`) and `runtime-factory` are named by `views-host`, `journal-views` and `exp7-views`.
- `jbp`, `exp7-lower`, `exp7-rank`, `jfactor` and `jf-engine` are on the circuit path (`Exp7Exec` uses `Exp7Lower`), so they are in
  group D.

## Why they stay in 1.8.200

1. **The lean does not know where it came from.** The launchers and the viewer fetch one file at a commit, check its SHA-256 and
   write it into the page. What they hand the platform is the app to open (`window.__exp7Launch = { app, only }`) or the content
   to view, not the commit. A second file (the paused packages) can only be fetched and checked if the launchers and the viewer
   hand over the commit, or `release.json` lists it and they fetch it too. Either way every installed launcher and viewer file
   would have to be replaced again, which 1.8.198 and 1.8.199 just asked of Matthew. That is a release of its own.
2. **The paused demo's package system is built on `apppkg` being inline.** `pkgStatus`, `importPkg`, the trial and `keep` read and
   hash it as text in the page. Taking it out means reworking that code, with strict fail and carry on (a paused app whose package
   is missing fails alone, saying why), and its own tests.
3. **Group B is still named by the shell.** Without a runtime trace on the Mac, removing it could break a path the composer or the
   viewer still walks, and that would show only on a device.

## Plan

1. **Next, its own release and PR: externalize group A** (949,324 B, 22.7% of the lean). `release.json` lists a second
   checked file, `exp7-platform/exp7-paused-apps.json` (`apppkg`, `budgetpkg`); the launchers hand the platform the release commit;
   the platform reads that file (commit-pinned, SHA-256 checked) only when a paused app is opened, and `BUILTIN_SHA` is taken then,
   not on every start. A paused app opened with no such file fails alone, saying why. The lean would be about 3,238,822 B.
   Tests: the build manifest drops the two blocks; a layer checks that the composer, an app made in it and the viewer start with
   no request for that file, and that opening a paused app reads it once and checks its hash.
2. **After a runtime trace: group B** (723,910 B, 17.3%). The same way, once the shell's Budget paths are behind the
   paused check. With group A the lean would be about 2,514,912 B, 40% smaller.
3. **Not proposed:** dropping fonts or compressing the wasm (group C): every app uses them.

Nothing in exp7-jrender (sources, tests) is deleted by either step, and `tools/build_manifest.py --check` keeps reading every block
that stays.
