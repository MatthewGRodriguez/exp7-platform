# Budget phone monthly expenses — layout study (read-only)

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of one agreed piece: a portrait-phone read-only Monthly expenses journal page. Amounts come from the calendar. It is not a functional app, not a JRender scene, and not an implementation handoff. Existing phone studies and the reference folders were not modified.

This file is an in-place revision of the study first delivered the same afternoon. Matthew stated that Budget is calendar-first (pt276u): everything is added through the calendar, so it is not possible to have items with no date set. The earlier "No date set" group, the illustrative undated Gas and Maintenance rows, the undated total, and the caption "Undated items are listed separately" have been removed. The November total is unchanged at **+4,299.20** (undated amounts were never included in it) and now fits above the 844 fold, so the page is 390 x 844 and no fold mark is drawn.

## Visual decisions

Approved journal tokens, reused from the earlier phone studies:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Native DesignCraft file: Source Sans 3 Regular and Semibold (bundled). Font warnings were empty after text.selectStory then type.char / type.para.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Accent `#7D74A8`. Page edge `#D6D6DC` with a 4 pt corner radius (journal page edge, not a phone bezel).
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale, same as the other phone studies:

- Titles 22 pt semibold ("November 2026" only).
- Body 17 pt or larger (back, item names, amounts, November total).
- Secondary 15 pt (dates, captions on the page, group subtotal labels).
- Captions only may be 13 pt (desk notes). Nothing is below 13 pt. The date-picker chevron is a graphic, not type.

Every documented tappable control is at least 44 pt tall and 44 pt wide. Item rows are 48 pt and full width (390 pt).

- One presentation sheet with **one portrait journal page** on a desk. The page is 390 x 844 pt. Content ends at local y = 726, so the month total sits above the fold and the page does not scroll. This is a single state, not a wide app layout and not a device frame.
- "< Home" text back in a 44 pt bar.
- The heading is **November 2026** at 22 pt semibold, with a small drawn downward chevron as a subtle affordance, matching Home. The full-width 44 pt hit opens the shared date picker (the picker itself is not drawn).
- On-page captions state: "Read-only. Amounts come from the calendar." and "Dated rows open that day."
- Groups, all dated:
  - Income dated through today
  - Expenses dated through today
  - Scheduled this month
- There is no "No date set" group and no undated rows.
- Each row is "Nov D  Item name" with one right-aligned amount column. Income uses a leading plus (consistent with Home Today). Costs are unsigned. Rows are sorted by date, then name.
- Group subtotals: "Subtotal" when a group is all income or all costs; **"Pay less costs"** when a group mixes pay and costs (Scheduled this month).
- **November total** is one line in normal 17 pt journal weight, not a hero metric, not 22 pt, and not a dashboard tile. It is pay less costs for items this month (through today plus scheduled). It sits above the 844 fold, with a short caption: "Pay less costs for items this month."
- No edit controls, no add row, no category chips, no fabricated "paid" status, no second amount column.
- Dated rows are tappable and open that day. Subtotals and the month total are not tappable.

## Illustrative assignment and totals check

Today is Wednesday, November 11, 2026. All arithmetic was computed in integer cents.

From earlier studies (unchanged):

- Riverside Clinic take-home **2,239.00**, every 14 days. Occurrences in November: Nov 11 (today) and Nov 25.
- Take an Uber **18.40**, every 14 days. Occurrences in November: Nov 11 and Nov 25. (Nov 11 minus 14 days is October 28, not in this month.)
- City Credit Union car loan payment **258.96**, first due December 11, 2026, so it is **not** in November.

New illustrative amount, labeled as such (it was named in the calendar study without a dollar figure):

- Car insurance on Friday, November 20 (the yellow day from the calendar study): **142.00**.

Group arithmetic:

- Income dated through today: +2,239.00. Subtotal **+2,239.00**.
- Expenses dated through today: 18.40. Subtotal **18.40**.
- Dated through today, pay less costs: 2,239.00 - 18.40 = **2,220.60** (not shown as its own line).
- Scheduled this month: Car insurance 142.00, Riverside Clinic +2,239.00, Take an Uber 18.40. Pay less costs: 2,239.00 - 142.00 - 18.40 = **+2,078.60**.
- November total: 2 x 2,239.00 - 2 x 18.40 - 142.00 = 4,478.00 - 36.80 - 142.00 = **+4,299.20**. Cross-check: 2,220.60 + 2,078.60 = **4,299.20**.

## Documented tap targets (7)

All meet 44 pt in both axes.

- `back-home`: 180 x 44 at (66, 164) -- Text back control: '< Home' returns to Home.
- `month-heading`: 390 x 44 at (66, 216) -- Month heading opens the shared hover date picker.
- `inc-clinic-11`: 390 x 48 at (66, 334) -- Opens Wednesday, November 11.
- `exp-uber-11`: 390 x 48 at (66, 462) -- Opens Wednesday, November 11.
- `sch-insurance-20`: 390 x 48 at (66, 590) -- Opens Friday, November 20.
- `sch-clinic-25`: 390 x 48 at (66, 638) -- Opens Wednesday, November 25.
- `sch-uber-25`: 390 x 48 at (66, 686) -- Opens Wednesday, November 25.

Group subtotals and November total are not hits.

## Files

- `budget-phone-monthly-expenses.svg` — editable live-text SVG layout study (522 x 1072).
- `budget-phone-monthly-expenses.png`, `@2x.png` — CairoSVG previews.
- `budget-phone-monthly-expenses-closeup-page.png`, `-closeup-top.png`, `-closeup-total.png` — 2x crops from the SVG render, used for visual inspection.
- `budget-phone-monthly-expenses.designcraft` — editable native DesignCraft source.
- `budget-phone-monthly-expenses-native.png`, `-native@2x.png`, `-reopen.png`, `-native.pdf`. The reopen PNG is byte-identical to the 1x native PNG (SHA-256 `71809dc824e2ec56d356658af0715c8791a9683629a51576cc3a94286dc841d7`).
- `budget-phone-monthly-expenses-native-closeup-page.png`, `-native-closeup-top.png`, `-native-closeup-total.png` — 2x crops from the native export.
- `build_study.py`, `journal_common.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring also remains in `/Users/user-rodri/ArtScratch/budget-phone-monthly-expenses-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring was re-run in the existing folder: `/Users/user-rodri/ArtScratch/budget-phone-monthly-expenses-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used. Other ArtScratch studies were not modified.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved earlier studies. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. The SVG must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No banned constructs. ASCII only.
- No measured text-to-text overlap. The earlier fold-caption collision on "Undated total" no longer applies: the undated group and the fold mark were removed, and the November total now sits above the fold.
- Contrast minimum 6.03:1 (desk caption in ink3 on the desk). Nothing under 4.5.
- Minimum type is 13 pt. All 7 documented tap targets are at least 44 pt tall and 44 pt wide.
- Totals were checked in integer cents and match the printed figures, including November total +4,299.20.
- The SVG preview and the native export were opened and inspected, including 2x crops of the heading and picker chevron, the three dated groups and subtotals, and the November total above the fold.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file. The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers.
- The Car insurance dollar amount is an illustrative sample value, not taken from a prior study. The live 1.8.61 pane still shows a No date set group and two extra balance lines ("Dated income less expenses" and "Including scheduled entries"); this study follows the calendar-first rule instead, and uses the requested single month total, which equals those two nets combined (2,220.60 + 2,078.60 = 4,299.20).
- This is a presentation of a static journal page, not a demonstration of navigation into or out of it (no animation is implied).
- Production visual work and later stages are not approved here. The Budget repository was not edited.

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.
