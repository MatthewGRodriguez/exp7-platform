# Budget phone debt entry — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of one agreed piece: a portrait-phone full-page journal form for entering a debt, with a read-only calculated payment. It is not a functional app, not a JRender scene, not a Home or schedule redesign, and not an implementation handoff. Code work is already underway elsewhere; this folder does not change any repository. Existing Home, wide-screen, and phone schedule/editor studies were not modified, and the reference folders were left unchanged.

Matthew approved this drawing: "Yes, draw the phone debt entry study." The batch-2 reference-discussion gate was already satisfied (see `/workspace/budget-design-references/phone-first-batch2-20261111/`). Only the CFPB Loan Estimate structure was selected. Pay-stub, GitHub contribution cells, and cash/asset starting-finance sections were not selected and are not drawn here. No later stage (pay entry, starting finances, resilience calendar, motion, lighting, or production integration) is approved here.

## What was borrowed

- CFPB Loan Estimate page 1 (`/workspace/budget-design-references/phone-first-batch2-20261111/cfpb-loan-estimate-p1.png`, from https://www.consumerfinance.gov/owning-a-home/loan-estimate/): labeled rows, one right-aligned value column, a monthly payment shown as a calculated result line, and Purpose as a plain labeled value. Not CFPB legal flags, black filled section bars, closing costs, Cash to Close, letterhead, or letter-page density.

Those traits were translated into the already approved Budget journal look from `/workspace/budget-home-layout-20261110/` and the phone schedule/editor study at `/workspace/budget-phone-schedule-editor-20261111/`.

## Visual decisions

- One presentation sheet with **one portrait journal page** on a desk. This is a single state, **not** a wide app layout and **not** a device frame.
- The phone is designed at a **390 x 844 pt** logical screen. The form is a tall scroll: the page is 1100 pt tall, with a marked 844 pt fold line. Type was not shrunk to fit.
- Top text controls: "< Back" leaves the form; "Save changes" sits on the same 44 pt bar (placement only, carried from the approved phone editor).
- Title: "Add a debt." A short 15 pt line states that balance owed is the amount still owed on the as-of date. Illustrative-data and USD captions follow.
- Seven editable fields, in this order, as labeled ledger rows (label left, value right, thin rules, no input boxes): Creditor, Purpose, Balance owed, As-of date, APR (%), Payments remaining, Days between payments. Each row is 64 pt tall and the full 390 pt width is the hit area.
- A read-only **Calculated** group then shows Payment amount as a result line, with no input box and no tap target. Captions: "This amount is calculated. It is not an editable field." and "Calculation method to be confirmed."
- The 844 pt fold falls after those captions. Below the fold: First payment date (as-of date plus one interval), "Then every 30 days.", and three quiet following-date rows. Those calculated dates are not tappable and are not drawn as fields.
- No dashboard cards, glass, phone bezels, categories, alternatives, JReq, comparison UI, cash/asset sections, pay stubs, or calendar heatmaps.
- Mint remains in the shared token list for consistency with earlier studies; it is not used as a card or panel fill here. The fold line uses the muted lavender accent as short dashed segments.

## Sample data and calculation (illustrative only)

All values are sample household data, not real finances, and are labeled on the page. They are arithmetically consistent under the study assumption below. This is **not** a claim of creditor-accurate math. The on-page caption "Calculation method to be confirmed" flags that the formula is a study assumption pending product confirmation.

- Creditor: City Credit Union
- Purpose: Used car
- Balance owed (PV): 8,400.00 USD, the amount still owed on the as-of date
- As-of date: Wednesday, November 11, 2026 (calendar-valid)
- APR: 6.99% (0.0699)
- Payments remaining (n): 36
- Days between payments: 30

Periodic rate:

    r = APR * days / 365
      = 0.0699 * 30 / 365
      = 0.005745205479452054794520547945

Standard amortization payment:

    P = PV * r * (1+r)^n / ((1+r)^n - 1)
      = 258.9616488364013704312551180

Displayed payment amount: **258.96**, rounded to the cent, half up. Because later working payments would use that rounded cent amount, a remainder on the order of a few cents can appear after the last period; that remainder is not shown as an extra UI line.

First payment date = as-of date + one interval = Friday, December 11, 2026. Following dates every 30 days: Sunday, January 10, 2027; Tuesday, February 9, 2027; Thursday, March 11, 2027.

## Type, color, and targets

Approved tokens, reused:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Selection wash `#ECEAF3` (unused on this page). Accent `#7D74A8`.
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale, same as the approved phone schedule/editor study:

- Titles 22 pt semibold (sheet title, "Add a debt").
- Body 17 pt or larger: field values, "Calculated", "< Back", "Save changes", payment amount.
- Secondary 15 pt: field labels, desk subtitle and state label, "Amount still owed on the as-of date.", the not-editable caption, "Then every 30 days.", following dates.
- Captions only may be 13 pt (illustrative notes, USD note, fold label, "Calculation method to be confirmed"). Nothing is below 13 pt.

Every documented tappable control is at least 44 pt tall and 44 pt wide. Field rows are full-width 390 x 64 pt. Toolbar actions are 180 x 44 pt. Calculated payment, first payment date, and the following-date preview are not tappable.

- `back-back`: 180 x 44 pt at (66, 164) -- Text back control: '< Back' leaves this form.
- `save-changes`: 180 x 44 pt at (276, 164) -- Save changes action, top right of the page.
- `field-creditor`: 390 x 64 pt at (66, 332) -- Full-width tappable field row, 64 pt tall.
- `field-purpose`: 390 x 64 pt at (66, 396) -- Full-width tappable field row, 64 pt tall.
- `field-balance`: 390 x 64 pt at (66, 460) -- Full-width tappable field row, 64 pt tall.
- `field-asof`: 390 x 64 pt at (66, 524) -- Full-width tappable field row, 64 pt tall.
- `field-apr`: 390 x 64 pt at (66, 588) -- Full-width tappable field row, 64 pt tall.
- `field-remaining`: 390 x 64 pt at (66, 652) -- Full-width tappable field row, 64 pt tall.
- `field-interval`: 390 x 64 pt at (66, 716) -- Full-width tappable field row, 64 pt tall.

The fold is at local y = 844 on the journal page (presentation y = 992). Entry fields end at local y = 632. The calculated payment row ends at local y = 744, and the method captions end at local y = 784, leaving a short quiet space above the fold. First payment date begins at local y = 864.

## Files

- `budget-phone-debt-entry.svg` — editable live-text SVG layout study (522 x 1296). Labels here stand in for future native view text. This is not a production JRender scene and must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).
- `budget-phone-debt-entry.png` — 522 x 1296 preview, rendered on the box with CairoSVG 2.9.1 from the SVG, using the Source Sans Pro files.
- `budget-phone-debt-entry@2x.png` — same SVG render at 1044 x 2592.
- `budget-phone-debt-entry-closeup-top.png`, `-closeup-calculated-fold.png`, `-closeup-dates.png` — 2x crops from the SVG render, used for visual inspection.
- `budget-phone-debt-entry.designcraft` — editable native DesignCraft source, authored with documented CLI commands (frames, lines, swatches, layers, type.char / type.para).
- `budget-phone-debt-entry-native.png` — 522 x 1296 export from that native file.
- `budget-phone-debt-entry-native@2x.png` — same export at `--scale 2` (1044 x 2592).
- `budget-phone-debt-entry-reopen.png` — export after reopening the saved `.designcraft`. It is byte-identical to the 1x native PNG (SHA-256 `ff517593dd5d24379aeeafe36d2ad4e1d21af61a46bb623d3c2b7d789cad4adb`).
- `budget-phone-debt-entry-native.pdf` — native PDF export.
- `build_study.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `native-evidence/`, `SHA256SUMS.json`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring ran only in a fresh folder: `/Users/user-rodri/ArtScratch/budget-phone-debt-entry-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3; `font.list` reports an exact match (`matchStatus: exact`, `missing: false`) for Regular and Semibold, with no missing-font warnings. The live-text SVG keeps Source Sans Pro to match the approved Home study. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. Inkscape is not used; DesignCraft has no live-text SVG export, and a PDF import would not be a trustworthy live-text source.

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No `<image>`, filter, mask, foreignObject, script, or links. ASCII only in the SVG.
- Text boxes from PIL font metrics stay on the canvas and in the journal page. No measured text-to-text overlap.
- Contrast is measured against the worst background pixel under each text box, with all text hidden. Minimum 6.03:1 ("Calculated payment is a study result, not a creditor quote." in `#5C5B66`). Nothing under 4.5.
- Wednesday, 11 November 2026 is a real date. First payment is that date plus 30 days (Friday, 11 December 2026). The three following dates are each 30 days after the previous one. The displayed payment 258.96 matches the rounded amortization formula above. Balance owed and payment amount share one right-aligned column at x = 436.0.
- Minimum type is 13 pt. Body strings listed above are 17 pt or larger. All 9 documented tap targets are at least 44 pt tall and 44 pt wide. Calculated results are not among the tap targets, and the editor uses no input boxes.
- The journal page is taller than 844 pt, and the fold is marked at 844 pt.
- The PNG was opened and inspected, including 2x crops of the toolbar through Balance owed, the remaining fields plus Calculated and the fold, and the dates below the fold. A first pass had no top rule on the first ledger row; that rule was added before this handoff. The native export was also inspected, including matching 2x crops; no clipping or overlap needed a redraw.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file. The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers.
- The payment formula is a study assumption. It is not a creditor quote and is not confirmed as the product rule. Starting finances, pay entry, and the resilience-tinted month calendar are not drawn.
- This is a presentation of one form, not a demonstration of navigation into or out of it (no animation is implied).

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.
