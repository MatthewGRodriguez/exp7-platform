# Budget phone schedule and full-page editor — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of one agreed piece: a portrait-phone Today's schedule and a full-page single-column editor for the selected item. It is not a functional app, not a JRender scene, not a Home redesign, and not an implementation handoff. Code work is already underway elsewhere; this folder does not change any repository. Existing Home and wide-screen editor studies were not modified.

Matthew approved this drawing: "Yes, draw the phone schedule and full-page editor study." The phone-first reference-discussion gate was already satisfied (see `/workspace/budget-design-references/phone-first-20261111/`). No later stage (dependency comparison, alternatives, JReq, motion, lighting, or production integration) is approved here.

## What was borrowed

- YNAB iOS scheduled list (retained from `/workspace/budget-design-references/phone-first-20261111/ynab-scheduled-transactions-ios.png`, originally https://support.ynab.com/en_us/editing-and-deleting-scheduled-transactions-a-guide-Skru9yNJo): time, item name, quiet repeat label, one right-aligned amount, date-grouped / time-row scan. Not YNAB chrome, color, marketing frames, or annotations.
- Apple Calendar iPhone new-event card (`/workspace/budget-design-references/phone-first-20261111/apple-calendar-iphone-new-event-card.png`, from https://support.apple.com/guide/iphone/create-and-edit-events-in-calendar-iph3d110f84/ios) and Apple Reminders iPhone Details form (`.../apple-reminders-iphone-details-form.png`, from https://support.apple.com/guide/iphone/create-reminders-iph88463e18/ios): only single-column labeled groups and top close/confirm *placement*. Not rounded gray cards, glass, colored checks, device bezels, maps, or keyboards.

Those traits were translated into the already approved Budget journal look from `/workspace/budget-home-layout-20261110/` and the wide-screen schedule/editor study at `/workspace/budget-schedule-editor-study-20261111/` (now wide-screen reference only; not redrawn).

## Visual decisions

- One presentation sheet with **two portrait journal pages** sitting side by side on a desk. These are state 1 and state 2 of the same item, **not** a wide app layout and **not** device frames.
- Each phone is designed at a **390 x 844 pt** logical screen. The schedule page is exactly 844 pt tall. The editor is a tall scroll: the page is 1040 pt tall, with a marked 844 pt fold line. Type was not shrunk to fit.
- State 1: Today's schedule in the approved journal row style. Short Wednesday-morning context (7 AM to 1 PM). The 8:00 AM row "Take an Uber" is selected (lavender wash, thin accent left rule, semibold title, quiet "Every 14 days", right-aligned 18.40).
- State 2: a full-page single-column journal editor for that item. Top text controls: "< Today" returns to the schedule; "Save changes" sits on the same 44 pt bar (Apple-inspired placement only). Then stacked groups: Item, Timing, Repeat, Amount, and Scope of this edit (below the fold).
- Repeat modes shown: Does not repeat; Specific dates each month; Every 14 days (selected), with an "Every [14] days" interval field. No weekly or yearly modes were designed.
- If a monthly date is missing in a shorter month, the occurrence falls on that month's last day. That rule is documented here only; it is not drawn as extra UI.
- Scope for an existing repeated occurrence: "This time only" or "This and future" (selected). "Past occurrences stay as they are."
- No category field. No auto-created category, no manual what-if, no permanent planned-versus-actual split, no alternatives, JReq, or comparison UI.
- A small desk note records that wider screens use the existing side-by-side study.

## Sample data (illustrative only)

All values are sample household data, not real finances, and are labeled on the page.

- Date: Wednesday, 11 November 2026 (calendar-valid).
- Selected item: Take an Uber, 8:00 AM.
- Amount: 18.40 USD, shown in one right-aligned column on the row and again in the Amount field.
- Repeat: every 14 days. Scope: this and future.

This study is a scheduled-item editor, not an actual-outcome entry.

## Type, color, and targets

Approved tokens, reused:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Selection wash `#ECEAF3`. Accent `#7D74A8`.
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale for this phone study:

- Titles 22 pt semibold (sheet title, "Today's schedule", "Edit scheduled item").
- Body 17 pt or larger: item names, amounts, group titles, radio options, field values, "< Today", "Save changes", "Every" / "days" / "14".
- Secondary 15 pt: schedule date and quiet "Every 14 days" row label, hour labels, field labels, editor captions, "Illustrative sample", "Past occurrences stay as they are.", state labels.
- Captions only may be 13 pt (illustrative notes, the fold label, the wider-screen note). Nothing is below 13 pt.

Every documented tappable row, option, or control is at least 44 pt tall, with a full-width hit on schedule rows and on repeat/scope options (390 pt). Toolbar actions are 180 x 44 pt.

- `schedule-row-7am`: 390 x 56 pt at (66, 248) -- Full-width hour row.
- `schedule-row-8am`: 390 x 56 pt at (66, 304) -- Full-width hour row. Selected row is Take an Uber.
- `schedule-row-9am`: 390 x 56 pt at (66, 360) -- Full-width hour row.
- `schedule-row-10am`: 390 x 56 pt at (66, 416) -- Full-width hour row.
- `schedule-row-11am`: 390 x 56 pt at (66, 472) -- Full-width hour row.
- `schedule-row-12pm`: 390 x 56 pt at (66, 528) -- Full-width hour row.
- `schedule-row-1pm`: 390 x 56 pt at (66, 584) -- Full-width hour row.
- `back-today`: 180 x 44 pt at (504, 164) -- Text back control: '< Today' returns to the schedule.
- `save-changes`: 180 x 44 pt at (714, 164) -- Save changes action, top right of the editor page.
- `field-item-name`: 350 x 44 pt at (524, 370) -- Editor field, 44 pt tall.
- `field-date`: 350 x 44 pt at (524, 476) -- Editor field, 44 pt tall.
- `field-time`: 180 x 44 pt at (524, 550) -- Editor field, 44 pt tall.
- `repeat-none`: 390 x 44 pt at (504, 646) -- Full-width repeat or scope option.
- `repeat-monthly-dates`: 390 x 44 pt at (504, 690) -- Full-width repeat or scope option.
- `repeat-every-14`: 390 x 44 pt at (504, 734) -- Full-width repeat or scope option.
- `field-interval-days`: 72 x 44 pt at (582, 778) -- Every X days interval field, 44 pt tall.
- `field-amount`: 160 x 44 pt at (524, 882) -- Amount field, 44 pt tall, right-aligned value.
- `scope-this-time`: 390 x 44 pt at (504, 1040) -- Full-width repeat or scope option.
- `scope-this-and-future`: 390 x 44 pt at (504, 1084) -- Full-width repeat or scope option.

Schedule row height is 56 pt. Editor fields are 44 pt. The fold is at local y = 844 on the editor page (presentation y = 992).

## Files

- `budget-phone-schedule-editor.svg` — editable live-text SVG layout study (960 x 1240). Labels here stand in for future native view text. This is not a production JRender scene and must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).
- `budget-phone-schedule-editor.png` — 960 x 1240 preview, rendered on the box with CairoSVG 2.9.1 from the SVG, using the Source Sans Pro files.
- `budget-phone-schedule-editor@2x.png` — same SVG render at 1920 x 2480.
- `budget-phone-schedule-editor-closeup-schedule.png`, `-closeup-editor-top.png`, `-closeup-fold.png` — 2x crops from the SVG render, used for visual inspection.
- `budget-phone-schedule-editor.designcraft` — editable native DesignCraft source, authored with documented CLI commands (frames, lines, swatches, layers, type.char / type.para).
- `budget-phone-schedule-editor-native.png` — 960 x 1240 export from that native file.
- `budget-phone-schedule-editor-native@2x.png` — same export at `--scale 2` (1920 x 2480).
- `budget-phone-schedule-editor-reopen.png` — export after reopening the saved `.designcraft`. It is byte-identical to the 1x native PNG (SHA-256 `662b8d1288dfdc827ebed8d798a32edd5738aacb9a74fd1fb3c6ee85c9d74b30`).
- `budget-phone-schedule-editor-native.pdf` — native PDF export.
- `build_study.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `native-evidence/`, `SHA256SUMS.json`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring ran only in a fresh folder: `/Users/user-rodri/ArtScratch/budget-phone-schedule-editor-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3; `font.list` reports an exact match, with no missing-font warnings. The live-text SVG keeps Source Sans Pro to match the approved Home study. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. Inkscape is not used; DesignCraft has no live-text SVG export, and a PDF import would not be a trustworthy live-text source.

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No `<image>`, filter, mask, foreignObject, script, or links. ASCII only in the SVG.
- Text boxes from PIL font metrics stay on the canvas and in their journal pages. No measured text-to-text overlap.
- Contrast is measured against the worst background pixel under each text box, with all text hidden. Minimum 6.03:1 ("Wider screens use the existing side-by-side study." in `#5C5B66`). Nothing under 4.5.
- Wednesday, 11 November 2026 is a real date. The selected row and the editor show the same item and the same amount. The schedule amount ends at x=436.0, the single right-aligned amount column.
- Minimum type is 13 pt. Body strings listed above are 17 pt or larger. All 19 documented tap targets are at least 44 pt tall and 44 pt wide.
- The editor page is taller than 844 pt, and the fold is marked at 844 pt.
- The PNG was opened and inspected, including 2x crops of the selected schedule row, the editor top (toolbar through Repeat), and the fold plus Scope. A first pass had a double rule under the schedule header, ledger lines that disappeared on the selection wash, cramped editor labels, and a large empty gap above the fold. Those were fixed before this handoff. The native export was also inspected; no clipping or overlap needed a redraw.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file (for example in "Today's"). The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers.
- The monthly last-day rule, alternatives, JReq, and plan-proposal comparison are not drawn.
- This is a presentation of two states, not a demonstration of the list-to-editor transition (no animation is implied).

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.
