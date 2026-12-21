# Budget phone Home — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is an in-place polish of the Home phone study. Monthly expenses and Cash and owned items are destination links with right-pointing chevrons, and they now sit immediately after the Plan list, just above the 844 fold, so the long empty gap is gone. Everything else on the page was kept. It is not a functional app, not a JRender scene, and not an implementation handoff. Existing phone studies and the reference folders were not modified.

The study remains a portrait-phone Home journal page that stacks a date heading, a compact resilience mini-month, Today's schedule, a short Plan list, and two destination links below the 844 pt fold: Monthly expenses, and Cash and owned items.

Matthew approved this drawing: four phone studies for the essentials of the next implementation prompt, deadline well before 7:10 PM Central. The batch-4 reference-discussion gate was already satisfied (see `/workspace/budget-design-references/phone-first-batch4-20261111/`). Selected for Home: Fantastical's month-above-agenda stack and Things 3's day-rows-above-a-short-list. Files list/menu was not selected and is not drawn here. Fantastical's dark chrome and bezels, and Things 3's gray event card, blue marketing, and floating +, were not copied.

## What was borrowed

- Fantastical official App Store still (`fantastical-ios-month-agenda-stack.png`): only the idea of a compact month sitting above a day's agenda. Not the 4-up marketing chrome, bezels, or dark theme.
- Things 3 official App Store still (`things3-ios-today-schedule.png`): only the idea of day rows sitting above a short list. Not the gray event card, blue marketing field, or floating add control.

Those traits were translated into the already approved Budget journal look (white continuous page, thin rules, Source Sans, ink, muted lavender/mint, one right-aligned amount column).

## Visual decisions

Approved journal tokens, reused from the earlier phone studies:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Native DesignCraft file: Source Sans 3 Regular and Semibold (bundled). Font warnings were empty after text.selectStory then type.char / type.para.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Wash `#ECEAF3`. Accent `#7D74A8`. Mint fill `#DDF0E6`, mint ink `#1E5640`. Calendar yellow fill `#F3EFD8`, red fill `#F3E6E8`. Page edge `#D6D6DC` with a 4 pt corner radius (journal page edge, not a phone bezel).
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale, same as the approved phone schedule/editor, debt, pay, and calendar studies:

- Titles 22 pt semibold.
- Body 17 pt or larger.
- Secondary 15 pt.
- Captions only may be 13 pt. Nothing is below 13 pt. Colorblind marks and chevrons are graphics, not type.

Every documented tappable control is at least 44 pt tall and 44 pt wide, and row hits are full width (390 pt) unless noted. Chevrons are two-line graphics, not Unicode.

- One presentation sheet with **one portrait journal page** on a desk, 390 x 940 pt so the page can scroll past the 844 fold. This is a single state, not a wide app layout and not a device frame.
- The **date heading** is "Wednesday, November 11, 2026" at 17 pt semibold, with a small drawn chevron as a subtle affordance. The full-width 44 pt hit opens the shared date picker (the picker itself is not drawn). A desk caption states this.
- Below it, a **compact Sunday-first November 2026 mini-month**. Cells are 390/7 ≈ 55.71 pt wide and 48 pt tall (both ≥ 44). In-month numerals are 17 pt; out-of-month December 1–5 are quieter 15 pt on white empty cells (soft rule, no tint, no mark, no hit). Today (the 11th) is the selected day, with a semibold numeral and an inset accent stroke. This is not the earlier calendar study's selected Friday the 20th.
- Resilience tints and colorblind marks match the earlier month study: green `#DDF0E6` with an open circle, yellow `#F3EFD8` with one bar (13, 20, 25), red `#F3E6E8` with two bars (28). Marks are graphics, not type.
- **Today** schedule rows, 56 pt full width: Riverside Clinic, take-home +2,239.00, Every 14 days; 8:00 AM Take an Uber 18.40, Every 14 days; 12:00 PM Pack lunch. Amounts are one right-aligned column. Cadence sits to the left of the amount.
- **Plan** short list, 56 pt full-width rows in the form "Step name | Selected item" with a trailing chevron: Get to the clinic | Take an Uber; Family car | Used gas car; Weeknight dinner | Cook at home. The plan list ends at local y = 752, above the fold.
- **Monthly expenses** and **Cash and owned items** are two full-width 44 pt destination rows immediately after Plan, each with a right-pointing chevron. Both rows sit just above the 844 fold. A dashed accent fold mark follows, and the captions ("Opens this month's expenses.", "Opens cash and owned items.") continue below the fold.
- No dashboard cards, hero metrics, tabs, or binder.

## Illustrative assignment

Sample household data is consistent with the earlier phone studies, and is labeled on the page as illustrative. Today is Wednesday, November 11, 2026. Riverside Clinic pay take-home is 2,239.00 every 14 days (from the approved pay study: gross 2,800.00 minus resolved deductions). Take an Uber is 18.40 at 8:00 AM every 14 days. The family car alternative in use is the used gas car (not a Tesla). City Credit Union is the existing car loan from the debt study and is not drawn as an owned asset on Home.

Yellow days: 13, 20, 25. Red day: 28. All other in-month days are green. November 1, 2026 is a Sunday.

## Documented tap targets (39)

All meet 44 pt in both axes.

- `date-heading`: 390 x 44 at (66, 164) -- Date heading opens the shared hover date picker.
- `day-1` through `day-30`: 55.71 x 48, Sunday-first, starting at (66, 240). The 13th, 20th, and 25th are yellow; the 28th is red; the rest are green. Today and the selected day are the 11th. December 1–5 are not hits.
- `today-riverside`, `today-uber`, `today-lunch`: 390 x 56 at (66, 522), (66, 578), (66, 634).
- `plan-clinic`, `plan-car`, `plan-dinner`: 390 x 56 at (66, 732), (66, 788), (66, 844). The third row ends at local y = 752, above the fold at 844.
- `monthly-expenses`: 390 x 44 at (66, 904), immediately after Plan, just above the fold.
- `cash-owned-items`: 390 x 44 at (66, 948), directly under Monthly expenses, ending at the 844 fold.


## Files

- `budget-phone-home.svg` — editable live-text SVG layout study (522 x 1160).
- `budget-phone-home.png`, `budget-phone-home@2x.png` — CairoSVG previews.
- `budget-phone-home-closeup-top.png`, `-closeup-today-plan.png`, `-closeup-fold.png` — 2x crops from the SVG render, used for visual inspection.
- `budget-phone-home.designcraft` — editable native DesignCraft source.
- `budget-phone-home-native.png`, `-native@2x.png`, `-reopen.png`, `-native.pdf`. The reopen PNG is byte-identical to the 1x native PNG (SHA-256 `c2358d61e849a8d71b5e4da0c1ec5ac2f26c99de5d93db3f54446c777f705c08`).
- `budget-phone-home-native-closeup-top.png`, `-native-closeup-today-plan.png`, `-native-closeup-fold.png` — 2x crops from the native export.
- `build_study.py`, `build_four_studies.py`, `journal_common.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring also remains in `/Users/user-rodri/ArtScratch/budget-phone-home-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring was re-run in the existing folder: `/Users/user-rodri/ArtScratch/budget-phone-home-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used. Other ArtScratch studies were not modified.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved earlier studies. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Open green resilience circles (Home only) were authored with `object.fill` `[None]` so the mint cell shows through.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. Inkscape is not used; DesignCraft has no live-text SVG export, and a PDF import would not be a trustworthy live-text source. The SVG must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No banned constructs. ASCII only.
- No measured text-to-text overlap. Text stays on the canvas and in the journal page.
- Contrast is measured against the worst background pixel under each text box, with all text hidden. Minimum 6.03:1 (desk caption in `#5C5B66` on `#F3F3F5`). Nothing under 4.5.
- Minimum type is 13 pt. All 39 documented tap targets are at least 44 pt tall and 44 pt wide.
- The first date-heading chevron sat too close to "2026" (the V's left arm was only 6 pt from the measured text end). It was opened to an 18 pt offset. December 1–5 originally had no cell rules; empty white cells with a soft rule were added, and their numerals were aligned with the in-month numeral baseline.
- The SVG preview and the native export were opened and inspected, including 2x crops of the date heading, mini-month (tints, today stroke, open green circles, December empties), Today and Plan rows, and the Plan list plus the Monthly expenses and Cash and owned items links just above the fold, with right-pointing chevrons.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing. Colorblind marks are a drawing cue, not a formal accessibility certification.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file. The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers.
- This is a presentation of static journal pages, not a demonstration of navigation into or out of them (no animation is implied).
- Production visual work and later stages are not approved here. The Budget repository was not edited.

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.

