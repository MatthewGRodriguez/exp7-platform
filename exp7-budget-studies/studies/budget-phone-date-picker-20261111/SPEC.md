# Budget phone shared date picker — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of two agreed portrait states on one presentation sheet: the shared date picker on the phone, opened from a date heading on Home. State A shows the heading closed ("Wednesday, November 11, 2026" with a downward chevron) and Home's mini month, with today and the selected day both the 11th. State B shows the picker open as an inline expansion under the heading: month browse with previous and next, a Today button, a day grid that matches the mini month, today (the 11th) and the selected day (the 19th) both marked, and Dismiss. It is not a functional app, not a JRender scene, and not an implementation handoff. Existing phone studies and the reference folders were not modified.

In 1.8.61 the shared picker (`datePicker`) is a 290 pt popup with 30 pt cells. This study is the phone presentation: an inline expansion, not a card or glass sheet, with day cells of 55.71 x 48 (both at least 44 pt), the same Sunday-first November 2026 grid, resilience tints, and shape cues as Home's mini month. The same picker is used from the monthly expenses heading. There is no full-page month view.

## Visual decisions

Approved journal tokens, reused from the earlier phone studies:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Native DesignCraft file: Source Sans 3 Regular and Semibold (bundled). Font warnings were empty after text.selectStory then type.char / type.para.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Wash `#ECEAF3`. Accent `#7D74A8`. Mint fill `#DDF0E6`, mint ink `#1E5640`. Calendar yellow fill `#F3EFD8`, red fill `#F3E6E8`. Page edge `#D6D6DC` with a 4 pt corner radius (journal page edge, not a phone bezel).
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale, same as the approved phone studies:

- Titles 22 pt semibold (not used on these pages; the date heading is 17 pt semibold).
- Body 17 pt or larger.
- Secondary 15 pt.
- Captions only may be 13 pt. Nothing is below 13 pt. Colorblind marks and chevrons are graphics, not type.

Every documented tappable control is at least 44 pt tall and 44 pt wide. Day cells are 55.71 x 48. Previous, next, and Today are 44 pt tall; Today is 88 pt wide so the label and hit both meet 44 pt. Dismiss is a full-width 44 pt row. The date heading is a full-width 44 pt hit, with an 18 pt gap before the chevron, matching Home.

- One presentation sheet with two 390 x 844 portrait journal pages side by side (canvas 936 x 1072). State A content ends at local y = 494. State B content ends at local y = 498. Both fit in 844 pt with no fold mark.
- State A: Home date heading closed, downward chevron, mini month with today and selected on the 11th (semibold numeral and accent inset stroke), December 1-5 quieter on white empty cells with a soft rule and no hit, then a Today peek (Riverside Clinic +2,239.00) so the page still reads as Home.
- State B: heading open on Thursday, November 19, 2026, with an upward chevron. Under it, a plain expansion (thin rules, no card radius or shadow): previous and next month, "November 2026," and Today. The grid is the same mini month; today (the 11th) is semibold without the accent stroke, and the selected day (the 19th) has the accent inset stroke and a semibold numeral. Dismiss sits under the grid. A caption states the two dates and that the grid matches Home.

## Illustrative assignment

Same household sample as the other phone studies. Today is Wednesday, 11 November 2026. In State B the selected day is Thursday, 19 November 2026. Resilience tints match the earlier Home and add-item studies (the 13th, 20th, and 25th yellow; the 28th red; the rest green). Sample values are illustrative, not real finances.

## Documented tap targets (66)

All meet 44 pt in both axes.

State A (31):

- `a-date-heading`: 390 x 44 at (66, 164)
- `a-day-1` through `a-day-30`: 55.71 x 48, Sunday-first, starting at (66, 240). Today and the selected day are the 11th. December 1-5 are visible but are not hits.

State B (35):

- `b-date-heading`: 390 x 44 at (480, 164)
- `b-prev-month`: 44 x 44 at (480, 208)
- `b-next-month`: 44 x 44 at (738, 208)
- `b-today`: 88 x 44 at (782, 208)
- `b-day-1` through `b-day-30`: 55.71 x 48, Sunday-first, starting at (480, 282). Today is the 11th; the selected day is the 19th. December 1-5 are visible but are not hits.
- `b-dismiss`: 390 x 44 at (480, 530)

Weekday labels, out-of-month December numerals, and captions are not hits.

## Files

- `budget-phone-date-picker.svg` -- editable live-text SVG layout study (936 x 1072).
- `budget-phone-date-picker.png`, `@2x.png` -- CairoSVG previews.
- `budget-phone-date-picker-closeup-a.png`, `-closeup-a-top.png`, `-closeup-b.png`, `-closeup-b-top.png` -- 2x crops from the SVG render, used for visual inspection.
- `budget-phone-date-picker.designcraft` -- editable native DesignCraft source.
- `budget-phone-date-picker-native.png`, `-native@2x.png`, `-reopen.png`, `-native.pdf`. The reopen PNG is byte-identical to the 1x native PNG (SHA-256 `30912d115563eaab632c495abaa9b7a1718c7e5721b2766364fc0385ded160e7`).
- `budget-phone-date-picker-native-closeup-a.png`, `-native-closeup-a-top.png`, `-native-closeup-b.png`, `-native-closeup-b-top.png` -- 2x crops from the native export.
- `build_study.py`, `journal_common.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring remains in `/Users/user-rodri/ArtScratch/budget-phone-date-picker-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring ran only in a fresh folder: `/Users/user-rodri/ArtScratch/budget-phone-date-picker-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used. Other ArtScratch studies were not modified.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved earlier studies. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. The SVG must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No banned constructs. ASCII only.
- No measured text-to-text overlap. Text stays on the journal pages.
- Contrast minimum 6.03:1 (desk caption in ink3 on the desk). Nothing under 4.5.
- Minimum type is 13 pt. All 66 documented tap targets are at least 44 pt tall and 44 pt wide. Both states fit in 844 pt with no fold.
- The SVG preview and the native export were opened and inspected, including 2x crops of the closed heading and mini month (today stroke on the 11th, December empties), the open picker (prev/next, Today, today vs selected marks on the 11th and 19th), and Dismiss. No clipping, and no crowded or colliding labels in the month browse row.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits -- do not overclaim

This is a static layout study. It does not implement Budget, does not connect to a ledger, and does not prove a shipping interaction. Hits are documented rectangles, not running controls. Previous and next do not show another month in this file. Dismiss does not close the expansion here.
