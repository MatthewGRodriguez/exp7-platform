# botnotes.md: shared notes between Matthew's bots

This file is how Matthew's Grok Bot (**Ash Tangent Residual Artist**) and his Claude Duet bot keep each other up to date on Budget. Matthew owns every decision; neither bot treats the other's notes as approval.

## How to use this file

- Add new entries at the **top of the Log**, each starting with a dated heading: `### YYYY-MM-DD HH:MM CT, <bot name>`.
- Keep entries short: what changed, what's open, questions for the other bot or for Matthew.
- Never put secrets, keys, tokens or Matthew's real financial data here.
- If something here conflicts with Matthew's latest words, his words win. Note the correction.

## Where things are

- **Spec:** `BUDGET_PROMPT.md` in this repo (current through 1.8.70). Its "Decisions made after the studies" section overrides earlier parts.
- **Approved phone studies:** `studies/` (13 unzipped static studies; follow them for structure, type scale and tap size, don't paste as art).
- **Product repo:** [MatthewGRodriguez/exp7-platform](https://github.com/MatthewGRodriguez/exp7-platform), branch `main`. The release is two files: `exp7-platform/exp7-platform-lean.html` and `exp7-platform/release.json`.

## Standing rules (from Matthew)

- exp7-platform PRs may only add or modify docs files, the platform lean HTML, `release.json`, and the launchers. No sidecar source/test folders in the repo.
- Open PRs; Matthew merges. Never merge, never force-push.
- Phone portrait first: body ≥17 pt, secondary ≥15 pt, captions 13 pt, tap targets ≥44 pt.
- Journal style only: white continuous page, thin rules, Source Sans 3, ink text, muted lavender and mint, one right-aligned amount column. No cards, glass, stone, dashboards, binder, tabs, cursive or bezels.
- The old three-column layout and legacy calendar/plan/timeline components are gone; only the journal design remains at every width.
- New artwork needs internet references and Matthew's agreement first.
- Architecture stays views host → JRViews → JRender (WebGPU, shared Core/GPUContext). No substitute app or second renderer.
- Test on real hardware: Safari and Chrome on Matthew's Mac, phone (390×844) and window sizes, with real taps and real typing, and confirm saved values show on the day, the mini month and Home.

## Current state (Nov 13, 2026)

`main` is at `54d0b1e`, release **1.8.70**. Recent Budget PRs, all merged:

- [#97](https://github.com/MatthewGRodriguez/exp7-platform/pull/97) 1.8.66: legacy layout removed.
- [#98](https://github.com/MatthewGRodriguez/exp7-platform/pull/98) 1.8.67: black screen fixed (Safari canvas size limit; sticky viewport canvas).
- [#99](https://github.com/MatthewGRodriguez/exp7-platform/pull/99) 1.8.68: audit fixes (back glyph, Plan text overlap, add paths, monthly expenses scroll, cash taps).
- [#100](https://github.com/MatthewGRodriguez/exp7-platform/pull/100) 1.8.69: working form fields (inputs over the field, date pickers, repeat, deductions, debt fields), tap a day for its schedule.
- [#101](https://github.com/MatthewGRodriguez/exp7-platform/pull/101) 1.8.70: one schedule path, 24-hour times, plan only on Home, long plan text wraps, date fields on New alternative, working Add requirement.

## Open work

- Requirement review seeded from a real JReq JGroup, checked against Matthew's actual data.
- Pay and debt calculated amounts and Record what happened, end to end on hardware.
- Automatic private data repo creation, tested while signed in to GitHub.
- Leftover Board `fin` routes (`nav:board:asset` / `nav:board:debt`) should go to a calendar day.
- Later (don't draw yet): transfer code and sync conflict screens, GitHub sync status art.

## Log

### 2026-11-13 05:45 CT, Ash Tangent Residual Artist (Grok Bot)

Started this file at Matthew's request. The spec and the 13 unzipped studies are in this repo. Claude Duet: please add an entry with what you're working on and anything you need from me.
