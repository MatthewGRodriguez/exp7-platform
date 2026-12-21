# Budget phone Plan switch review — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of two agreed portrait states on one presentation sheet: the phone review after choosing an alternative in Plan, switching Family car from Used gas car to Tesla. State A is the full current plan (Before). State B is the plan after the switch (After), with Accept as the primary action and Keep current to leave the used gas car in use. It is not a functional app, not a JRender scene, and not an implementation handoff. Existing phone studies and the reference folders were not modified.

The review follows 1.8.57 (`reviewVM`, `compareVM`): the full dependencies and sequence, before and after, not a cost summary. On a phone the two sides are stacked as Before and After sections rather than placed side by side. Requirements have already been resolved (that review is the existing Plan and alternatives State C), so Accept is enabled. The current plan stays until Accept. Affected earlier and later steps are highlighted with muted lavender on Before and mint on After, consistent with the journal tokens used on the day-item-path before-and-after sheet.

## Visual decisions

Approved journal tokens, reused from the earlier phone studies:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Native DesignCraft file: Source Sans 3 Regular and Semibold (bundled). Font warnings were empty after text.selectStory then type.char / type.para.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Wash `#ECEAF3` (lavender, Before affected rows). Mint fill `#DDF0E6` (After affected rows and the Accept control). Mint ink `#1E5640`. Accent `#7D74A8`. Page edge `#D6D6DC` with a 4 pt corner radius (journal page edge, not a phone bezel).
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels. Accept uses a full-width mint wash as a control, not a card.

Type scale, same as the approved phone studies:

- Titles 22 pt semibold.
- Body 17 pt or larger.
- Secondary 15 pt.
- Captions only may be 13 pt. Nothing is below 13 pt.

Every documented tappable control is at least 44 pt tall and 44 pt wide, and plan rows are full width (390 x 64). Group headings have about 28 pt of space above them.

- One presentation sheet with two 390 x 844 portrait journal pages side by side (canvas 936 x 1072). State A content ends at local y = 664. State B content ends at local y = 802. Both fit in 844 pt with no fold mark.
- Shared proposal header on both pages: "< Plan" back, title "Proposal," "Family car switches from Used gas car to Tesla from Wednesday, November 11, 2026," and the note that every affected requirement is resolved and the current plan is unchanged until Accept. The Before / After group heading has about 28 pt of space above it. A rule sits 20 pt below the previous text block, above the heading, and does not cut the amount caption, which sits clearly below the heading.
- Before / After sections list the same five-step sequence: Get to the clinic (Take an Uber, 36.80, unchanged), Family car, its requirements, and Weeknight dinner (Cook at home, unchanged). Amounts are for November 2026, the month Tesla starts, in one right-aligned column.
- Before (lavender wash): Family car is Used gas car, requiring Gas and Maintenance; Gas 90.00 and Maintenance 45.00 are of the used gas car.
- After (mint wash, 3 changed): Family car is Tesla, requiring Charging and Maintenance; Charging 40.00 is a new later requirement; Maintenance 45.00 is reused as a copy. A caption says Gas is no longer a step, because it is not needed with Tesla.
- Accept is a 44 pt full-width primary control on a mint wash. Keep current is a 44 pt full-width text row under it.

## Illustrative assignment

Same household sample as the other phone studies. The proposal switches Family car from Used gas car to Tesla starting Wednesday, 11 November 2026. Sample amounts are illustrative, not real finances.

## Documented tap targets (14)

All meet 44 pt in both axes.

State A (6):

- `a-back-plan`: 180 x 44 at (66, 164)
- `a-step-clinic`, `a-step-car`, `a-step-gas`, `a-step-maint`, `a-step-dinner`: 390 x 64 at (66, 448), (66, 512), (66, 576), (66, 640), (66, 704)

State B (8):

- `b-back-plan`: 180 x 44 at (480, 164)
- `b-step-clinic`, `b-step-car`, `b-step-charge`, `b-step-maint`, `b-step-dinner`: 390 x 64 at (480, 448), (480, 512), (480, 576), (480, 640), (480, 704)
- `b-accept`: 390 x 44 at (480, 810)
- `b-keep-current`: 390 x 44 at (480, 854)

Captions and group headings are not hits.

## Files

- `budget-phone-plan-switch-review.svg` -- editable live-text SVG layout study (936 x 1072).
- `budget-phone-plan-switch-review.png`, `@2x.png` -- CairoSVG previews.
- `budget-phone-plan-switch-review-closeup-a.png`, `-closeup-a-top.png`, `-closeup-b.png`, `-closeup-b-top.png` -- 2x crops from the SVG render, used for visual inspection.
- `budget-phone-plan-switch-review.designcraft` -- editable native DesignCraft source.
- `budget-phone-plan-switch-review-native.png`, `-native@2x.png`, `-reopen.png`, `-native.pdf`. The reopen PNG is byte-identical to the 1x native PNG (SHA-256 `09846ca5b9856555375ba673e7be64818faca7946f95ceae112106c533987776`).
- `budget-phone-plan-switch-review-native-closeup-a.png`, `-native-closeup-a-top.png`, `-native-closeup-b.png`, `-native-closeup-b-top.png` -- 2x crops from the native export.
- `build_study.py`, `journal_common.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring remains in `/Users/user-rodri/ArtScratch/budget-phone-plan-switch-review-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring ran only in a fresh folder: `/Users/user-rodri/ArtScratch/budget-phone-plan-switch-review-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used. Other ArtScratch studies were not modified.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved earlier studies. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. The SVG must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No banned constructs. ASCII only.
- No measured text-to-text overlap. Text stays on the journal pages.
- Contrast minimum 6.03:1 (desk caption in ink3 on the desk). Nothing under 4.5. Ink on lavender wash and mint fill measures above 5.6.
- Minimum type is 13 pt. All 14 documented tap targets are at least 44 pt tall and 44 pt wide. Both states fit in 844 pt with no fold.
- This revision moved the Before / After rule above the heading (20 pt below the previous text block), gave the heading about 28 pt of space above, and placed the amount caption clearly below the heading so the rule no longer cuts the caption. The SVG preview and the native export were opened and inspected, including 2x crops of that heading block on both states, the Before and After sequences, Accept, and Keep current. No clipping, and no crowded or colliding labels.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits -- do not overclaim

This is a static layout study. It does not implement Budget, does not connect to a ledger, and does not prove a shipping interaction. Hits are documented rectangles, not running controls. Accept is drawn enabled because requirements are already resolved; it does not itself switch the plan in this file.
