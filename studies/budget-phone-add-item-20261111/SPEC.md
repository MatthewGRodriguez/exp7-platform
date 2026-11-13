# Budget phone add an item — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of adding an item through the calendar. Matthew asked to see that art and said he thinks there will only be a mini month (pt278u): "yes, also I'd like to see the art for adding an item to the calendar (btw I think there will only be a mini month)." The mini month on Home is the only month calendar; there is no full-page month view. It is not a functional app, not a JRender scene, and not an implementation handoff. Existing phone studies and the reference folders were not modified.

Three portrait journal pages on one desk:

- **State A.** Home's mini month with Thursday, November 19 selected (today, Wednesday the 11th, stays visible as today). The day schedule for the 19th, which has no items, includes an "Add to Thursday, November 19" row. Plan and the Monthly expenses and Cash and owned items destination links sit next, matching the revised Home; with the shorter day section, the links and their captions fit above the 844 fold, so no fold mark is drawn.
- **State B.** Choose what to add: Activity or cost, Pay, Debt, or Cash or owned item, each a full-width row with a right-pointing chevron. The date is shown as from the selected day.
- **State C.** The Activity or cost form, prefilled with Thursday, November 19, 2026, grouped like the earlier schedule editor: Item, Timing, Repeat, and Amount, with Save.

Pay, Debt, and Cash or owned item forms are not redrawn here; they keep their existing studies, with this day as the date or as-of date.

## Visual decisions

Approved journal tokens, reused from the earlier phone studies:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Native DesignCraft file: Source Sans 3 Regular and Semibold (bundled). Font warnings were empty after text.selectStory then type.char / type.para.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Wash `#ECEAF3`. Accent `#7D74A8`. Mint fill `#DDF0E6`, mint ink `#1E5640`. Calendar yellow fill `#F3EFD8`, red fill `#F3E6E8`. Page edge `#D6D6DC` with a 4 pt corner radius (journal page edge, not a phone bezel).
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale, same as the other phone studies:

- Titles 22 pt semibold.
- Body 17 pt or larger.
- Secondary 15 pt.
- Captions only may be 13 pt (desk notes and the fold label). Nothing is below 13 pt. Colorblind marks and chevrons are graphics, not type.

Every documented tappable control is at least 44 pt tall and 44 pt wide, and row hits are full width (390 pt) unless noted. Chevrons are two-line graphics, not Unicode. Destination rows — the Add row, the four kinds, and Monthly expenses and Cash and owned items — use a right-pointing chevron. Home Plan rows keep the downward chevron used on the existing Home Plan list, so those rows stay consistent with the revised Home.

- One presentation sheet with **three portrait journal pages** on a desk, each 390 x 844. State A now fits above the fold (the links sit immediately after Plan). The activity-or-cost form still fits (content ends at local y = 812) after giving Timing, Repeat, and Amount about 28 pt of space above each heading.
- **State A.** The date heading remains "Wednesday, November 11, 2026" (today) and opens the shared picker, as on Home. The Sunday-first November 2026 mini-month uses the same 48 pt cells, tints, and marks as Home. The 19th is selected (semibold numeral, inset accent stroke). The 11th is today but not selected (semibold numeral, no stroke). Yellow 13, 20, 25; red 28; December 1-5 are empty white cells, not hits. The day section is titled "Thursday, November 19", with "Nothing is scheduled this day." and a 56 pt "Add to Thursday, November 19" row (right-pointing chevron). Plan follows, then Monthly expenses and Cash and owned items as destination rows with right-pointing chevrons, matching the revised Home. Those links and their captions fit above the fold.
- **State B.** "< Thursday, November 19" returns to the day. Title "Add an item". A read-only line states "Thursday, November 19, 2026" and "The date comes from the selected day." Four 56 pt full-width rows with right-pointing chevrons: Activity or cost, Pay, Debt, Cash or owned item.
- **State C.** "< Add an item" and **Save** on a 44 pt bar. Title "Add activity or cost", with a caption that the date comes from Thursday, November 19. Groups, matching the schedule editor: **Item** (Name, placeholder "New item"); **Timing** (Date prefilled "Thursday, November 19, 2026", Time placeholder "Add a time"); **Repeat** (Does not repeat, selected, as the default for a new item; Specific dates each month; Every X days, with an "Every [14] days" interval field in quieter ink because that mode is not selected); **Amount** (Amount (USD), 0.00). Field labels keep the later spacing fix: 20 pt to the label baseline, 18 pt to the control. Timing, Repeat, and Amount each have about 28 pt of space above the group heading so they do not sit on the field above. There is no Scope group: this is a new item, not an edit of an existing occurrence.
- Sample amounts and the 14-day interval figure are illustrative. City Credit Union is not drawn here.

## Illustrative assignment

Today is Wednesday, November 11, 2026. The selected day is Thursday, November 19, 2026. Riverside Clinic and Take an Uber occur every 14 days on Nov 11 and Nov 25, so they are not on the 19th. Car insurance is on Nov 20. The 19th is a green day. Plan rows match Home.

## Documented tap targets (52)

All meet 44 pt in both axes.

State A (37):

- `a-date-heading`: 390 x 44 at (66, 164).
- `a-day-1` through `a-day-30`: 55.71 x 48, Sunday-first, starting at (66, 240). The 19th is selected; the 11th is today. December 1-5 are not hits.
- `a-add-to-day`: 390 x 56 at (66, 562).
- `a-plan-clinic`, `a-plan-car`, `a-plan-dinner`: 390 x 56 at (66, 660), (66, 716), (66, 772).
- `a-monthly-expenses`: 390 x 44 at (66, 832).
- `a-cash-owned-items`: 390 x 44 at (66, 876).

State B (5):

- `b-back-day`: 212 x 44 at (480, 164) -- sized to cover "< Thursday, November 19".
- `b-kind-activity`, `b-kind-pay`, `b-kind-debt`, `b-kind-cash`: 390 x 56 at (480, 316), (480, 372), (480, 428), (480, 484).

State C (10):

- `c-back-choose`: 180 x 44 at (894, 164).
- `c-save`: 100 x 44 at (1184, 164).
- `c-field-name`: 350 x 44 at (914, 356).
- `c-field-date`: 350 x 44 at (914, 476).
- `c-field-time`: 180 x 44 at (914, 558).
- `c-repeat-none`, `c-repeat-monthly`, `c-repeat-every`: 390 x 44 at (894, 640), (894, 684), (894, 728).
- `c-field-interval-days`: 72 x 44 at (972, 772).
- `c-field-amount`: 160 x 44 at (914, 892).

The read-only date line on State B, the empty-day caption, and group headings are not hits.

## Files

- `budget-phone-add-item.svg` — editable live-text SVG layout study (1350 x 1072).
- `budget-phone-add-item.png`, `@2x.png` — CairoSVG previews.
- `budget-phone-add-item-closeup-home.png`, `-closeup-home-month.png`, `-closeup-home-day.png`, `-closeup-choose.png`, `-closeup-form.png`, `-closeup-form-top.png`, `-closeup-form-repeat.png`, `-closeup-all-fold.png` — 2x crops from the SVG render, used for visual inspection.
- `budget-phone-add-item.designcraft` — editable native DesignCraft source.
- `budget-phone-add-item-native.png`, `-native@2x.png`, `-reopen.png`, `-native.pdf`. The reopen PNG is byte-identical to the 1x native PNG (SHA-256 `88fd7bcf8348d1e6a2dbb58d0bec73e367fdf6302893031d16618cba5a31e977`).
- `budget-phone-add-item-native-closeup-home.png`, `-native-closeup-home-month.png`, `-native-closeup-home-day.png`, `-native-closeup-choose.png`, `-native-closeup-form.png`, `-native-closeup-all-fold.png` — 2x crops from the native export.
- `build_study.py`, `journal_common.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring remains in `/Users/user-rodri/ArtScratch/budget-phone-add-item-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring ran only in a fresh folder: `/Users/user-rodri/ArtScratch/budget-phone-add-item-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used. Other ArtScratch studies were not modified.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved earlier studies. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Open green resilience circles were authored with `object.fill` `[None]` so the mint cell shows through.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. The SVG must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No banned constructs. ASCII only.
- No measured text-to-text overlap. Text stays on the journal pages.
- Contrast minimum 6.03:1 (desk caption in ink3 on the desk). Nothing under 4.5.
- Minimum type is 13 pt. All 52 documented tap targets are at least 44 pt tall and 44 pt wide. States A, B, and C all fit in 844 pt with no fold on this study.
- The SVG preview and the native export were opened and inspected, including 2x crops of the mini month (today vs selected), the Add row, Plan, the destination links after Plan, the four-kind chooser, and the activity-or-cost form groups, including the added space above Timing, Repeat, and Amount.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing. Colorblind marks are a drawing cue, not a formal accessibility certification.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file. The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers.
- This is a presentation of static journal pages, not a demonstration of navigation into or out of them (no animation is implied). Pay, Debt, and Cash or owned forms are not drawn as extra states; State B names those destinations.
- Production visual work and later stages are not approved here. The Budget repository was not edited.

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.
