# Budget phone pay entry — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of one agreed piece: a portrait-phone full-page journal form for entering a payday schedule entry, with named deductions as a percent or a fixed amount, and a read-only calculated take-home. It is not a functional app, not a JRender scene, not a Home or schedule redesign, and not an implementation handoff. Code work is already underway elsewhere; this folder does not change any repository. Existing Home, wide-screen, phone schedule/editor, and phone debt studies were not modified, and the reference folders were left unchanged.

Matthew approved this drawing (t266s1438): "Yes, draw the phone pay entry and resilience month calendar studies." The batch-3 reference-discussion gate was already satisfied (see `/workspace/budget-design-references/phone-first-batch3-20261111/`). Pay44 deductions was selected for pay. The Hopper fare calendar was selected only for the companion calendar study. Monarch cash/assets was not selected and is not drawn here. No later stage (cash/assets, motion, lighting, or production integration) is approved here.

## What was borrowed

- Pay44 official App Store still 02 (`/workspace/budget-design-references/phone-first-batch3-20261111/pay44-deductions-ios.png`, from https://apps.apple.com/us/app/paycheck-calculator-us-pay44/id1484023807): named deductions, each as a percent or a fixed amount, a control to add another deduction, and right-aligned values. Not hours, hourly rate, teal cards, or marketing chrome.

Those traits were translated into the already approved Budget journal look from `/workspace/budget-home-layout-20261110/` and the phone schedule/editor and debt studies.

## Visual decisions

- One presentation sheet with **one portrait journal page** on a desk. This is a single state, **not** a wide app layout and **not** a device frame. The sheet uses a thin `#D6D6DC` edge with a 4 pt corner radius; that is a journal page edge, not a phone bezel.
- The phone is designed at a **390 x 844 pt** logical screen. The form is a tall scroll: the page is 1240 pt tall, with a marked 844 pt fold line. Type was not shrunk to fit.
- Top text controls in a 44 pt bar: "< Back" leaves the form; "Save changes" sits on the same bar (placement only, carried from the approved phone editor).
- Title: "Add pay." A short 15 pt line states that this is a scheduled payday and that take-home is calculated. Illustrative-data and USD captions follow.
- Editable fields, in this order: Payee, Pay date, Repeat, Gross pay, then a Deductions group.
- Repeat uses the existing options: Does not repeat; Specific dates each month; Every X days. The study shows **Every 14 days** selected, with a compact 72 x 44 interval field for the number of days. Radio rows are full-width 44 pt hits. The selected radio is a filled accent disc, not a colored card.
- Gross pay is a single amount field (2,800.00), not hours times a rate.
- Each deduction is a 64 pt full-width row: the name on the left, a compact Percent / Fixed toggle (two 52 x 44 segments, shared x across rows), and the entered value right-aligned in one amount column. Selected toggle segments use the existing lavender wash `#ECEAF3` and a 1 pt rule with a 3 pt corner; they are not teal cards.
- "+ Add deduction" is a full-width 44 pt row. It ends at local y = 832, leaving a short quiet space above the 844 pt fold.
- Below the fold, a read-only **Calculated** group restates each deduction as a resolved dollar amount and shows **Take-home pay** as a 17 pt semibold result in the same right-aligned amount column. Calculated rows are not tappable and are not drawn as input boxes.
- No dashboard cards, glass, phone bezels, cash or asset sections, hours/hourly rate, or calendar heatmaps.

## Sample data and calculation (illustrative only)

All values are sample household data, not real finances, and are labeled on the page. Arithmetic is exact and consistent for these fields.

- Payee / source: Riverside Clinic
- Pay date: Wednesday, November 11, 2026
- Repeat: Every 14 days (interval 14)
- Gross pay: 2,800.00 USD

Deductions, and how each resolves:

- Federal tax, percent, 12% → 2,800.00 × 12 / 100 = **336.00** (rounded to the cent, half up)
- Health insurance, fixed, 85.00 → **85.00** (the entered dollar amount)
- 401k, percent, 5% → 2,800.00 × 5 / 100 = **140.00** (rounded to the cent, half up)

Total deductions: 336.00 + 85.00 + 140.00 = **561.00**

Take-home pay = gross − sum(resolved deductions) = 2,800.00 − 561.00 = **2,239.00**

Formula used in this study: a percent deduction resolves as `gross * rate / 100`, quantized to the cent with half-up rounding; a fixed deduction uses the entered dollar amount; take-home is gross minus the sum of those resolved amounts. This is a study assumption, not a tax-engine claim.

## Type, color, and targets

Approved tokens, reused:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Selection wash `#ECEAF3`. Accent `#7D74A8`.
- Mint remains in the shared token list for consistency with earlier studies; it is not used as a card or panel fill on this page. The fold line uses the muted lavender accent as short dashed segments.
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale, same as the approved phone schedule/editor and debt studies:

- Titles 22 pt semibold (sheet title, "Add pay").
- Body 17 pt or larger: field values, payee, gross, entered deduction values, resolved amounts, "Take-home pay", repeat options, "+ Add deduction", "< Back", "Save changes", group heads.
- Secondary 15 pt: field labels, desk subtitle, the scheduled-payday line, toggle labels ("Percent" / "Fixed"), the not-editable calculated caption, the take-home explanation.
- Captions only may be 13 pt (illustrative notes, USD note, fold label, the "arithmetic is exact" note). Nothing is below 13 pt.

Every documented tappable control is at least 44 pt tall and 44 pt wide. Field and deduction rows are full-width 390 x 64 pt. Repeat options and "+ Add deduction" are full-width 390 x 44 pt. Toolbar actions are 180 x 44 pt. The interval field is 72 x 44 pt. Each toggle segment is 52 x 44 pt ("Percent" at 15 pt needs a little more than 44 pt of width). Calculated results are not tappable.

- `back-back`: 180 x 44 pt at (66, 164) -- Text back control: '< Back' leaves this form.
- `save-changes`: 180 x 44 pt at (276, 164) -- Save changes action, top right of the page.
- `field-payee`: 390 x 64 pt at (66, 300) -- Full-width tappable field row, 64 pt tall.
- `field-pay-date`: 390 x 64 pt at (66, 364) -- Full-width tappable field row, 64 pt tall.
- `repeat-none`: 390 x 44 pt at (66, 464) -- Full-width repeat option.
- `repeat-monthly-dates`: 390 x 44 pt at (66, 508) -- Full-width repeat option.
- `repeat-every-14`: 390 x 44 pt at (66, 552) -- Full-width repeat option.
- `field-interval-days`: 72 x 44 pt at (144, 596) -- Every X days interval field, 44 pt tall.
- `field-gross`: 390 x 64 pt at (66, 646) -- Full-width tappable field row, 64 pt tall.
- `field-deduction-1`: 390 x 64 pt at (66, 744) -- Full-width deduction row, 64 pt tall.
- `toggle-deduction-1-percent`: 52 x 44 pt at (280.34, 754) -- Compact percent/fixed toggle segment, 52 x 44 pt.
- `toggle-deduction-1-fixed`: 52 x 44 pt at (332.34, 754) -- Compact percent/fixed toggle segment, 52 x 44 pt.
- `field-deduction-2`: 390 x 64 pt at (66, 808) -- Full-width deduction row, 64 pt tall.
- `toggle-deduction-2-percent`: 52 x 44 pt at (280.34, 818) -- Compact percent/fixed toggle segment, 52 x 44 pt.
- `toggle-deduction-2-fixed`: 52 x 44 pt at (332.34, 818) -- Compact percent/fixed toggle segment, 52 x 44 pt.
- `field-deduction-3`: 390 x 64 pt at (66, 872) -- Full-width deduction row, 64 pt tall.
- `toggle-deduction-3-percent`: 52 x 44 pt at (280.34, 882) -- Compact percent/fixed toggle segment, 52 x 44 pt.
- `toggle-deduction-3-fixed`: 52 x 44 pt at (332.34, 882) -- Compact percent/fixed toggle segment, 52 x 44 pt.
- `add-deduction`: 390 x 44 pt at (66, 936) -- Full-width add-deduction row, 44 pt tall.

The fold is at local y = 844 on the journal page (presentation y = 992). The add-deduction row ends at local y = 832. The dashed fold mark and the "844 pt fold - content continues" caption sit in the quiet gap below that line. The Calculated group begins at local y = 894. Content ends at local y = 1208; the page is 1240 pt tall.

Gross pay, entered deduction values (12%, 85.00, 5%), resolved dollars (336.00, 85.00, 140.00), and take-home (2,239.00) share one right-aligned column at x = 436.0.

## Files

- `budget-phone-pay-entry.svg` — editable live-text SVG layout study (522 x 1436). Labels here stand in for future native view text. This is not a production JRender scene and must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).
- `budget-phone-pay-entry.png` — 522 x 1436 preview, rendered on the box with CairoSVG 2.9.1 from the SVG, using the Source Sans Pro files.
- `budget-phone-pay-entry@2x.png` — same SVG render at 1044 x 2872.
- `budget-phone-pay-entry-closeup-top.png`, `-closeup-mid.png`, `-closeup-fold.png`, `-closeup-bottom.png` — 2x crops from the SVG render, used for visual inspection.
- `budget-phone-pay-entry.designcraft` — editable native DesignCraft source, authored with documented CLI commands (frames, lines, ellipses, swatches, layers, type.char / type.para).
- `budget-phone-pay-entry-native.png` — 522 x 1436 export from that native file.
- `budget-phone-pay-entry-native@2x.png` — same export at `--scale 2` (1044 x 2872).
- `budget-phone-pay-entry-reopen.png` — export after reopening the saved `.designcraft`. It is byte-identical to the 1x native PNG (SHA-256 `99001bb4ccc7ef68a8c51550247d561c8523f537f6dc6ace6077aee429913297`).
- `budget-phone-pay-entry-native.pdf` — native PDF export.
- `build_study.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring also remains in `/Users/user-rodri/ArtScratch/budget-phone-pay-entry-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring ran only in a fresh folder: `/Users/user-rodri/ArtScratch/budget-phone-pay-entry-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved Home study. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. Inkscape is not used; DesignCraft has no live-text SVG export, and a PDF import would not be a trustworthy live-text source.

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No `<image>`, filter, mask, foreignObject, script, or links. ASCII only in the SVG.
- Text boxes from PIL font metrics stay on the canvas and in the journal page. No measured text-to-text overlap.
- Contrast is measured against the worst background pixel under each text box, with all text hidden. Minimum 6.03:1 ("Take-home is calculated from the fields above." in `#5C5B66`). Nothing under 4.5.
- Take-home 2,239.00 matches 2,800.00 minus 336.00, 85.00, and 140.00, and each percent row matches `gross * rate / 100` rounded half up to the cent. Money values share one right-aligned column at x = 436.0.
- Minimum type is 13 pt. Body strings listed above are 17 pt or larger (calculated deduction names may be 15 pt secondary). All 19 documented tap targets are at least 44 pt tall and 44 pt wide. The three toggle pairs share one x. Calculated results are not among the tap targets.
- The journal page is taller than 844 pt, and the fold is marked at 844 pt, below the add-deduction row.
- The SVG preview and the native export were opened and inspected, including 2x crops of the toolbar and first fields, the repeat options and gross pay, the deduction toggles, the fold, and the calculated take-home. A first pass placed the fold caption inside the add-deduction row, crossing that row's bottom rule; the caption was moved below the 844 line and Calculated was given more air before this handoff. Toggle segments were also locked to a shared x so they do not shift with value width. The native 2x crops showed no clipping or overlap that needed a further redraw. "Percent" is snug in the 52 pt segment but is not clipped.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file. The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers (Page, Header, Pay entry, Study annotations).
- The take-home formula is a study assumption for these illustrative fields. It is not a tax-engine or payroll claim. Cash/assets are not drawn. The companion resilience calendar is a separate study.
- This is a presentation of one form, not a demonstration of navigation into or out of it (no animation is implied).

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.
