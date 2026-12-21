# Budget phone Plan and alternatives — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is a narrow, static artwork study of three agreed portrait states on one presentation sheet: (A) Plan rows of step name and selected item with a chevron, (B) a checked alternatives list for the Family car step, and (C) a requirement review for Tesla, seeded from the gas car's Gas and Maintenance JReqs, with Accept disabled until every requirement is resolved. It is not a functional app, not a JRender scene, and not an implementation handoff. Existing phone studies and the reference folders were not modified.

Matthew approved this drawing as part of the four-study phone-first batch. Selected for this study: Things 3 project rows with a trailing slot (Plan) and Things 3's checked choice list (alternatives). Files was not selected. Things 3 marketing chrome was not copied. There is no official still of Step | Selected item or of a JReq review; those come from the direction document, drawn in the approved journal style.

## What was borrowed

- Things 3 official project-steps still (`things3-ios-project-steps.png`): compact rows and a trailing slot of quiet page after the list. The still itself has no Step | Selected column.
- Things 3 official checked-checklist still (`things3-ios-checked-checklist.png`): checked versus available rows. It is not a requirement review.

Those traits were translated into the Budget journal look. Preferred is a separate text mark, not the checkbox. Unavailable stays visible and is not selected.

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

- One presentation sheet with **three 390 x 844 portrait journal pages** side by side (canvas 1350 x 1072). Each state fits in 844 pt (state C content ends at local y = 636), so this sheet does not mark a fold.
- State A, Plan: "< Home" text back in a 44 pt bar. Rows are 56 pt full width, "Step | Selected item" with a trailing chevron: Get to the clinic | Take an Uber; Family car | Used gas car; Weeknight dinner | Cook at home. Caption: "Tap a selected item to see alternatives." The empty space under the list is the trailing slot.
- State B, Family car alternatives: "< Plan" back. Used gas car is checked and tagged "in use." Tesla is not checked and is tagged "Preferred" in mint ink `#1E5640` (Preferred is a mark, not a selection). City bike share is tagged "Unavailable," drawn quieter, with no selection hit. A note says unavailable choices stay visible and are not selected.
- State C, Requirements for Tesla: "< Plan" back. Seeded from the gas car JReqs. Gas and Maintenance each show "Not decided" and three unselected choices — Needs its own / Reuse a copy / Not needed — as 44 pt full-width radio rows. "+ Add requirement" is a 44 pt row. **Accept** is visually disabled (soft wash, 17 pt ink3, slightly rounded as a control, not a card) and stays disabled until every requirement is resolved. The subtitle and a following note say the current plan stays until you accept.
- Accent `#7D74A8` on white measured 4.25:1 at 15 pt, below the 4.5 floor, so the Preferred mark uses mint ink (measured above 4.5) instead of accent purple.

## Illustrative assignment

Same household sample as the other phone studies. The step in review is Family car. The item in use is the used gas car; Tesla is preferred but not selected; City bike share is unavailable. Tesla's review is seeded from Gas and Maintenance, with no choice selected yet.

## Documented tap targets (16)

All meet 44 pt in both axes.

- `a-back-home`: 180 x 44 at (66, 164)
- `a-row-clinic`, `a-row-car`, `a-row-dinner`: 390 x 56 at (66, 280), (66, 336), (66, 392)
- `b-back-plan`: 180 x 44 at (480, 164)
- `b-alt-gas`, `b-alt-tesla`: 390 x 56 at (480, 300), (480, 356). City bike share is visible but is not a selection hit.
- `c-back-plan`: 180 x 44 at (894, 164)
- `c-gas-own`, `c-gas-reuse`, `c-gas-none`: 390 x 44 at (894, 330), (894, 374), (894, 418)
- `c-maint-own`, `c-maint-reuse`, `c-maint-none`: 390 x 44 at (894, 500), (894, 544), (894, 588)
- `c-add-requirement`: 390 x 44 at (894, 640)
- `c-accept-disabled`: 390 x 44 at (894, 692) -- documented disabled row, not an available action until every requirement is resolved.

## Files

- `budget-phone-plan-alternatives.svg` — editable live-text SVG layout study (1350 x 1072).
- `budget-phone-plan-alternatives.png`, `@2x.png` — CairoSVG previews.
- `budget-phone-plan-alternatives-closeup-a.png`, `-closeup-b.png`, `-closeup-c.png` — 2x crops from the SVG render.
- `budget-phone-plan-alternatives.designcraft` — editable native DesignCraft source.
- `budget-phone-plan-alternatives-native.png`, `-native@2x.png`, `-reopen.png`, `-native.pdf`. The reopen PNG is byte-identical to the 1x native PNG (SHA-256 `8073bb989eb5499e38fc4b1217d0bf53c65f752be741fb1ac72f87590af6b547`).
- `budget-phone-plan-alternatives-native-closeup-b.png`, `-native-closeup-c.png` — 2x crops from the native export.
- `build_study.py`, `build_four_studies.py`, `journal_common.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring also remains in `/Users/user-rodri/ArtScratch/budget-phone-plan-alternatives-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring ran only in a fresh folder, named below. No other projects or app settings were overwritten. `prefs.set` was not used. Existing ArtScratch studies (schedule, debt, pay, resilience calendar) were not modified.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved earlier studies. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Open green resilience circles (Home only) were authored with `object.fill` `[None]` so the mint cell shows through.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. Inkscape is not used; DesignCraft has no live-text SVG export, and a PDF import would not be a trustworthy live-text source. The SVG must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No banned constructs. ASCII only.
- No measured text-to-text overlap. Text stays on each journal page.
- A first contrast pass failed on "Preferred" in accent `#7D74A8` on white (4.25:1). The mark was switched to mint ink `#1E5640`. The passing minimum is 5.67:1 ("Accept" in ink3 on the disabled wash). Nothing under 4.5.
- Minimum type is 13 pt. All 16 documented tap targets are at least 44 pt tall and 44 pt wide.
- The SVG preview and the native export were opened and inspected, including 2x crops of all three states: Plan chevrons, the checked / Preferred / Unavailable treatment, unselected requirement radios, disabled Accept, and the "current plan stays" note.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing. Colorblind marks are a drawing cue, not a formal accessibility certification.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file. The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers.
- This is a presentation of static journal pages, not a demonstration of navigation into or out of them (no animation is implied).
- Production visual work and later stages are not approved here. The Budget repository was not edited.

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.

