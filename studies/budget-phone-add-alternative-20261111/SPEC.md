# Budget phone add an alternative — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of three agreed portrait states on one presentation sheet: (A) the Family car alternatives list, with Used gas car checked in use and City bike share Unavailable, plus a + Add an alternative row; (B) the first-alternative case, where the user names the shared category; (C) the new alternative form for Tesla, with cost, starts, and repeat fields from 1.8.57, an unpressed outline star under the item name to mark this alternative preferred, and Continue to requirements. It is not a functional app, not a JRender scene, and not an implementation handoff. Existing phone studies and the reference folders were not modified.

The next step after State C is the requirement review already drawn as Plan and alternatives State C. This study does not redraw that review. The current plan stays until Accept.

The add-alternative fields and flow were checked against 1.8.57 in `/workspace/budget-repo-review-20261111/exp7-platform` (`alt2:open`, `alt2:addalt`, `alt2FormVM`, `alt2Save`). A first alternative asks the user to name the category (`step: 'cat'`, title "Name the category", Next), then opens the alternative form. When a category already exists, + Add an alternative goes straight to the form. The form has Name, Cost each time, Starts, and Repeat, with default "Same schedule as" the current choice, then Once, Dates each month, and Every X days. This study keeps those fields in journal presentation, using the add-item Repeat wording (Does not repeat / Specific dates each month / Every X days) plus the app's Same-schedule default. A star under the item name marks this alternative preferred: the study draws it unpressed (outline, lavender). Pressing it toggles preferred (filled star when preferred). Preferred is a mark, not a selection. Continue to requirements remains the primary action.

## Visual decisions

Approved journal tokens, reused from the earlier phone studies:

- Live-text SVG: Source Sans Pro Regular and Semibold. Readable sans, no cursive.
- Native DesignCraft file: Source Sans 3 Regular and Semibold (bundled). Font warnings were empty after text.selectStory then type.char / type.para.
- Ink `#24232B`, `#4D4C57`, `#5C5B66`. Rules `#DCDCE3` / `#ECECF1`. Divider `#E3E3EA`.
- Page `#FFFFFF` on desk `#F3F3F5`. Wash `#ECEAF3`. Accent `#7D74A8`. Mint fill `#DDF0E6`, mint ink `#1E5640`. Page edge `#D6D6DC` with a 4 pt corner radius (journal page edge, not a phone bezel).
- No glass, stone, dark theme, card grid, shadows, binder rings, sidebar tabs, hero stats, or phone bezels.

Type scale, same as the approved phone studies:

- Titles 22 pt semibold.
- Body 17 pt or larger.
- Secondary 15 pt.
- Captions only may be 13 pt. Nothing is below 13 pt. Colorblind marks and chevrons are graphics, not type.

Every documented tappable control is at least 44 pt tall and 44 pt wide, and row hits are full width (390 pt) unless noted. Destination rows use a right-pointing chevron. Group headings have about 28 pt of space above them. Chevrons, checkboxes, and radios are graphics, not Unicode.

- One presentation sheet with three 390 x 844 portrait journal pages side by side (canvas 1350 x 1072). State A content ends at local y = 348, State B at 310, and State C at 844. All three fit in 844 pt with no fold mark.
- State A, Alternatives: "< Plan" text back. Used gas car is checked and tagged "in use." City bike share is tagged "Unavailable," drawn quieter, with no selection hit. Tesla is not on this list yet. "+ Add an alternative" is a 44 pt full-width destination row with a right chevron. A note says unavailable choices stay visible and are not selected.
- State B, Name the category (first alternative only): "< Used gas car" back and "Next" (1.8.57). Title "Name the category." Hint that Used gas car and its alternatives are choices for the same need. The field is labelled "What do these choices have in common?" and shows "Family car" as typed by the user, not invented. A caption says this step is only for the first alternative.
- State C, New alternative in Family car: "< Family car" back and "Continue to requirements." Fields grouped as Item (Name: Tesla), then directly under the name field a full-width 44 pt row with an unpressed outline star (lavender) and a quiet "Mark preferred" label; Cost (Cost each time, USD, 0.00); Timing (Starts: Wednesday, November 11, 2026); and Repeat (Same schedule as Used gas car selected, then Does not repeat, Specific dates each month, Every X days, plus the interval field). Pressing the star toggles this alternative preferred; preferred is a mark, not a selection. A caption says Continue opens the requirement review. The current plan stays until Accept.

## Illustrative assignment

Same household sample as the other phone studies. The category is Family car, named by the user. The item in use is the used gas car. City bike share is unavailable. The alternative being added is Tesla, with a cost of 0.00 each time (ongoing costs live on requirements), starting Wednesday, 11 November 2026, on the same schedule as the used gas car. The preferred star is drawn unpressed. Sample values are illustrative, not real finances.

## Documented tap targets (17)

All meet 44 pt in both axes.

State A (3):

- `a-back-plan`: 180 x 44 at (66, 164)
- `a-alt-gas`: 390 x 56 at (66, 300). City bike share is visible but is not a selection hit.
- `a-add-alternative`: 390 x 44 at (66, 412)

State B (3):

- `b-back-item`: 180 x 44 at (480, 164)
- `b-next`: 100 x 44 at (770, 164)
- `b-field-category`: 350 x 44 at (500, 354)

State C (11):

- `c-back-list`: 154 x 44 at (894, 164) -- sized to cover "< Family car" without overlapping Continue.
- `c-continue`: 220 x 44 at (1064, 164)
- `c-field-name`: 350 x 44 at (914, 364)
- `c-mark-preferred`: 390 x 44 at (894, 416)
- `c-field-cost`: 160 x 44 at (914, 536)
- `c-field-starts`: 350 x 44 at (914, 656)
- `c-repeat-same`, `c-repeat-none`, `c-repeat-monthly`, `c-repeat-every`: 390 x 44 at (894, 738), (894, 782), (894, 826), (894, 870)
- `c-field-interval-days`: 72 x 44 at (972, 914)

The read-only captions, group headings, and the Unavailable row are not hits.

## Files

- `budget-phone-add-alternative.svg` -- editable live-text SVG layout study (1350 x 1072).
- `budget-phone-add-alternative.png`, `@2x.png` -- CairoSVG previews.
- `budget-phone-add-alternative-closeup-a.png`, `-closeup-a-list.png`, `-closeup-b.png`, `-closeup-b-field.png`, `-closeup-c.png`, `-closeup-c-top.png`, `-closeup-c-name-star.png`, `-closeup-c-repeat.png` -- 2x crops from the SVG render, used for visual inspection.
- `budget-phone-add-alternative.designcraft` -- editable native DesignCraft source.
- `budget-phone-add-alternative-native.png`, `-native@2x.png`, `-reopen.png`, `-native.pdf`. The reopen PNG is byte-identical to the 1x native PNG (SHA-256 `79b2b71192d59b73f5947919139780957c648a98d85f1201b1753646a92abe81`).
- `budget-phone-add-alternative-native-closeup-a.png`, `-native-closeup-a-list.png`, `-native-closeup-b.png`, `-native-closeup-b-field.png`, `-native-closeup-c.png`, `-native-closeup-c-top.png`, `-native-closeup-c-name-star.png`, `-native-closeup-c-repeat.png` -- 2x crops from the native export.
- `build_study.py`, `journal_common.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring remains in `/Users/user-rodri/ArtScratch/budget-phone-add-alternative-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- This revision re-authored in place in `/Users/user-rodri/ArtScratch/budget-phone-add-alternative-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used. Other ArtScratch studies were not modified.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved earlier studies. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. The SVG must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No banned constructs. ASCII only.
- No measured text-to-text overlap. Text stays on the journal pages.
- Contrast minimum 6.03:1 (desk caption in ink3 on the desk). Nothing under 4.5.
- Minimum type is 13 pt. All 17 documented tap targets are at least 44 pt tall and 44 pt wide. States A, B, and C all fit in 844 pt with no fold.
- This revision adds an unpressed outline star under the Tesla name field, with a quiet Mark preferred label, as a full-width 44 pt hit. Continue to requirements remains the primary action. The form still fits in 844 pt with no fold. City bike share in State A is unchanged. The SVG preview and the native export were opened and inspected, including 2x crops of the name field and star, the full Tesla form through Repeat, and the alternatives list.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits -- do not overclaim

This is a static layout study. It does not implement Budget, does not connect to a ledger, and does not prove a shipping interaction. Hits are documented rectangles, not running controls. The preferred star is drawn unpressed; a press would toggle it to a filled star. Preferred is a mark, not a selection. Continue to requirements is the path to the existing review; Accept is not on this sheet.
