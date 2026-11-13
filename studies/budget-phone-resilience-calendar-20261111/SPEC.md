# Budget phone resilience month calendar — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of one agreed piece: a portrait-phone full-page month view of plan resilience, with muted green / yellow / red day tints, non-color marks, an on-screen legend, and a short selected-day readout. It is not a functional app, not a JRender scene, not a Home or schedule redesign, and not an implementation handoff. Code work is already underway elsewhere; this folder does not change any repository. Existing Home, wide-screen, phone schedule/editor, and phone debt studies were not modified, and the reference folders were left unchanged.

Matthew approved this drawing (t266s1438): "Yes, draw the phone pay entry and resilience month calendar studies." The batch-3 reference-discussion gate was already satisfied (see `/workspace/budget-design-references/phone-first-batch3-20261111/`). The Hopper fare calendar was selected for calendar structure (portrait month grid, readable date numerals inside tinted day cells, an on-screen legend, distinct empty/outside cells). Pay44 was selected only for the companion pay study. Monarch cash/assets was not selected and is not drawn here. Hopper's dollar-amount legend, rounded fare chips, and dark marketing chrome were not copied. No later stage (cash/assets, motion, lighting, or production integration) is approved here.

## What was borrowed

- Hopper official App Store still 02 (`/workspace/budget-design-references/phone-first-batch3-20261111/hopper-price-calendar-ios.png`, from https://apps.apple.com/us/app/hopper-flights-hotels-cars/id904052407): a portrait month grid, readable date numerals inside tinted day cells, an on-screen legend, and a distinct empty/outside-cell style. Not fare-dollar legends, circular fare chips, or dark chrome.

Those traits were translated into the already approved Budget journal look from `/workspace/budget-home-layout-20261110/` and the phone schedule/editor and debt studies. The tints here mean plan resilience, not price.

## Visual decisions

- One presentation sheet with **one portrait journal page** on a desk. This is a single state, **not** a wide app layout and **not** a device frame. The sheet uses a thin `#D6D6DC` edge with a 4 pt corner radius; that is a journal page edge, not a phone bezel.
- The phone is designed at a **390 x 844 pt** logical screen. The month view, legend, and selected-day readout fit on that 844 pt page (content ends at local y = 792) without shrinking type, so this study does not mark a fold. If a later month needed more room, the agreed rule is to scroll past 844 with a fold mark rather than shrink type.
- This is a **view**, not an editor. The 44 pt top bar has "< Back" only; there is no Save control.
- Month navigation is a 44 pt row: text "Prev" and "Next" (72 x 44 hit areas), with the visible month name **November 2026** at 22 pt semibold in the center. These are not a second bare "<" control.
- Weekday header is Sunday-first: Sun Mon Tue Wed Thu Fri Sat, at 15 pt.
- The grid is five weeks. Each cell is 390/7 ≈ 55.71 pt wide and 56 pt tall (both ≥ 44). Date numerals sit in the cell: 17 pt ink for in-month days, 15 pt quieter `#5C5B66` for out-of-month days. Today (November 11) and the selected day (November 20) use an inset accent stroke (1.25 pt today, 1.75 pt selected) and a semibold numeral. The accent is a stroke, not a wash that would muddy a yellow cell, and not a rounded fare chip.
- Resilience tints are muted and journal-friendly:
  - Green: `#DDF0E6` (mint). Unpredicted costs are unlikely to affect the plan.
  - Yellow: `#F3EFD8` (sand). Likely to affect the plan; it can readjust via alternatives.
  - Red: `#F3E6E8` (rose). No slack. The plan would break; no or few alternatives.
- A non-color cue sits under each in-month numeral so colorblind users can tell the levels apart. These are graphics, not type, so they are not held to the 13 pt type floor: green is an open circle, yellow is one short bar, red is two short bars (read as a small equals mark). The same marks appear in the on-screen legend swatches.
- Out-of-month days (December 1–5 in this grid) are a distinct empty style: white fill, no tint, no mark, quieter 15 pt numerals.
- An on-screen **Legend** uses plain-language two-line descriptions of the three levels, with a 20 pt swatch plus the non-color mark for each.
- Below the legend, a short **Selected day** readout as quiet journal rows. The study shows Friday, November 20, 2026 (yellow): "Car insurance due." / "One alternative available."
- Captions on the desk and at the foot of the page state that the assignment is illustrative, that **colors are computed automatically**, and that **there is no manual what-if control** on this page.
- No dashboard cards, glass, phone bezels, cash or asset sections, dollar legends, or fare chips.

## Illustrative assignment and calendar facts

All colors and the selected-day note are sample household data, not a real forecast, and are labeled on the page.

November 2026 weekday layout, verified: November 1, 2026 is a Sunday (Python `date.weekday() == 6`). A Sunday-first grid has five weeks, with November 1 in column 0 and trailing December 1–5. November 11, 2026 (today in this study) is a Wednesday. November 20, 2026 (the selected day) is a Friday, not a Thursday.

Illustrative levels:

- Yellow: the 13th, 20th, and 25th.
- Red: the 28th.
- Green: every other in-month day (1–12, 14–19, 21–24, 26–27, 29–30).

These tints are specified as computed automatically from the plan. This study does not include a manual what-if control, and none should be inferred from the drawing.

## Type, color, and targets

Approved tokens, reused, plus the two calendar fills:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Selection wash `#ECEAF3` (unused as a day fill). Accent `#7D74A8`.
- Green fill `#DDF0E6`, yellow fill `#F3EFD8`, red fill `#F3E6E8`.
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale, same as the approved phone schedule/editor and debt studies:

- Titles 22 pt semibold (sheet title, "November 2026").
- Body 17 pt or larger: in-month date numerals, "< Back", "Prev", "Next", "Legend", level titles, "Selected day", the selected date, "Car insurance due."
- Secondary 15 pt: weekday names, out-of-month numerals, desk subtitle, legend descriptions, "One alternative available."
- Captions only may be 13 pt (illustrative notes and the automatic / no what-if lines). Nothing is below 13 pt. Colorblind marks are graphics, not captions.

Every documented tappable control is at least 44 pt tall and 44 pt wide. Day cells are full-grid hits at ≈ 55.71 x 56. Prev/Next are 72 x 44. Back is 180 x 44. Out-of-month cells are not listed as hits. The legend and selected-day readout are not tappable.

- `back-back`: 180 x 44 pt at (66, 164) -- Text back control: '< Back' leaves this view.
- `month-prev`: 72 x 44 pt at (66, 216) -- Previous month control, 72 x 44 pt.
- `month-next`: 72 x 44 pt at (384, 216) -- Next month control, 72 x 44 pt.
- `day-1` through `day-30`: 55.71 x 56 pt, Sunday-first, starting at (66, 292). The 13th, 20th, and 25th are yellow; the 28th is red; the rest are green. Today is the 11th; the selected day is the 20th.

Measured contrast of ink and ink3 on the three tints (WCAG-style relative luminance), all ≥ 4.5:

- Green `#DDF0E6`: ink 13.09:1, ink3 5.62:1
- Yellow `#F3EFD8`: ink 13.44:1, ink3 5.77:1
- Red `#F3E6E8`: ink 12.81:1, ink3 5.50:1

In-month numerals use ink, so they sit well above 4.5:1 on every tint. Out-of-month numerals use ink3 on white (measured page contrast in the QA pass stayed above 4.5).

## Files

- `budget-phone-resilience-calendar.svg` — editable live-text SVG layout study (522 x 1040). Labels here stand in for future native view text. This is not a production JRender scene and must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).
- `budget-phone-resilience-calendar.png` — 522 x 1040 preview, rendered on the box with CairoSVG 2.9.1 from the SVG, using the Source Sans Pro files.
- `budget-phone-resilience-calendar@2x.png` — same SVG render at 1044 x 2080.
- `budget-phone-resilience-calendar-closeup-top.png`, `-closeup-grid.png`, `-closeup-mid.png`, `-closeup-legend.png`, `-closeup-bottom.png` — 2x crops from the SVG render, used for visual inspection.
- `budget-phone-resilience-calendar.designcraft` — editable native DesignCraft source, authored with documented CLI commands (frames, lines, ellipses, swatches, layers, type.char / type.para).
- `budget-phone-resilience-calendar-native.png` — 522 x 1040 export from that native file.
- `budget-phone-resilience-calendar-native@2x.png` — same export at `--scale 2` (1044 x 2080).
- `budget-phone-resilience-calendar-reopen.png` — export after reopening the saved `.designcraft`. It is byte-identical to the 1x native PNG (SHA-256 `d4b3d799ef0fb61667b00482c9aefb0bfbb6945fc436f40699671beb8741f6eb`).
- `budget-phone-resilience-calendar-native.pdf` — native PDF export.
- `build_study.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring also remains in `/Users/user-rodri/ArtScratch/budget-phone-resilience-calendar-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring ran only in a fresh folder: `/Users/user-rodri/ArtScratch/budget-phone-resilience-calendar-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved Home study. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. Inkscape is not used; DesignCraft has no live-text SVG export, and a PDF import would not be a trustworthy live-text source.

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No `<image>`, filter, mask, foreignObject, script, or links. ASCII only in the SVG.
- Text boxes from PIL font metrics stay on the canvas and in the journal page. A first pass had measured overlap in the legend descriptions (15 pt lines 16 pt apart, and the last red line tight against "Selected day"). Legend row height was opened to 68 pt and the selected-day block was given more air; the second pass reports no text-to-text overlap.
- Contrast is measured against the worst background pixel under each text box, with all text hidden. Minimum 6.03:1 ("Colors are computed automatically. There is no what-if control." in `#5C5B66` on the desk). Nothing under 4.5. The three day tints keep ink and ink3 at or above 5.50:1, as listed above.
- November 1, 2026 is a Sunday; the grid starts on that day; November 20 is a Friday; today is marked on the 11th; yellow/red/green assignments match the sample. There are 30 in-month 17 pt numerals and five out-of-month 15 pt numerals (December 1–5).
- Minimum type is 13 pt. All 33 documented tap targets (Back, Prev, Next, and 30 day cells) are at least 44 pt tall and 44 pt wide. The page is 390 x 844 and fits without a fold.
- The SVG preview and the native export were opened and inspected, including 2x crops of the month grid (numerals, tints, today/selected strokes, out-of-month empties, colorblind marks) and the legend plus selected-day readout. After the legend spacing fix, no clipping, overlap, or contrast issue needed a further redraw.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing. The colorblind marks are a drawing cue, not a formal accessibility certification.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file. The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers (Page, Header, Month calendar, Study annotations).
- Day colors are an illustrative assignment. The product meaning is that they are computed automatically; this study does not include, and should not be read as, a manual what-if control. Alternatives themselves are out of current artwork scope except as the short selected-day sentence. Cash/assets are not drawn. The companion pay entry is a separate study.
- This is a presentation of one month view, not a demonstration of navigation into or out of it (no animation is implied).

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.
