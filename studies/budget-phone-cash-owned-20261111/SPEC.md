# Budget phone cash and owned items — layout study

Date: Wednesday, 11 November 2026 (America/Chicago)

This is an in-place revision of the cash and owned phone study. Matthew decided that cash and owned items are added from a calendar day, that day is their as-of date, and the cash/owned list is a read-only view. The earlier plus-entry block on the list has been removed. Home, Plan, day-item, and monthly expenses studies were not modified.

This is a narrow, static artwork study of two agreed pieces: (A) a portrait-phone read-only journal list of Cash (spendable) and Owned (net worth only) items, each showing its as-of date quietly; and (B) the add form reached from a calendar day, with Name, Amount (USD), an explicit Kind that defaults to Cash, a read-only as-of date from that day, and Save. Kind is not inferred from the name. It is not a functional app, not a JRender scene, and not an implementation handoff. Existing phone studies and the reference folders were not modified.

Files list/menu was **not** selected. This page is drawn from the direction document and Matthew's calendar-first decision, in the approved journal style. There is no Files mimicry (no document-icon rows, no iOS context menu, no disclosure chevrons on account rows, no Monarch-style account cards). Monarch cash/assets was previously rejected and is not reused.

## What was borrowed

Nothing from a selected reference. Structure, grouping, the explicit kind control, the "not inferred from the name" rule, and the calendar-day as-of path come from the Budget direction document and Matthew's later decision, translated into the already approved journal look: white continuous page, thin rules, Source Sans, ink, one right-aligned amount column, no cards or hero metrics.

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
- Captions only may be 13 pt (desk notes). Nothing is below 13 pt. Colorblind marks and chevrons are graphics, not type.

Every documented tappable control is at least 44 pt tall and 44 pt wide, and row hits are full width (390 pt) unless noted. Chevrons are two-line graphics, not Unicode.

- One presentation sheet with **two portrait journal pages** on a desk, 390 x 844 each. State A content ends at local y = 524; State B at 458. Both fit without a fold.
- **State A — read-only list.** "< Home" text back in a 44 pt bar. Title "Cash and owned items" at 22 pt, with 15 pt notes: "Cash is spendable. Owned items count toward net worth only." and **"Read-only. Add or update from a calendar day."** There is no add row and no entry fields on this page.
- Group "Cash - spendable": Everyday checking 3,420.00; Cash on hand 80.00. Group "Owned - net worth only": Used gas car 8,500.00; Phone 240.00. Rows are 64 pt full width so a quiet 15 pt "as of Nov 11" line can sit under the name. Amounts are one right-aligned column. There is no hero net-worth total. Rows open that as-of calendar day.
- **State B — add from a calendar day.** "< Wednesday, November 11" returns to the day; **Save** is top right, 17 pt semibold. Title "Add cash or owned item" at 22 pt. A read-only line, not a field and not a hit, states **"As of Wednesday, November 11, 2026"** (the date comes from the day; there is no date picker on this form). Then the entry: Name field (44 pt, "New item"), Amount (USD) field (44 pt, right-aligned 0.00), and a required **Kind** control. Cash is selected ("Spendable"); Owned is not ("Net worth only"). A caption states: "Kind is required. It is not inferred from the name." Field labels (Name, Amount (USD), Kind (required)) keep the earlier spacing fix: 20 pt from the previous rule or field to the label baseline and 18 pt from the baseline to the control, so they do not crowd the rule or the field edge.
- City Credit Union is the car loan from the earlier debt study and is not drawn as an owned asset. The owned car is "Used gas car," consistent with the Plan alternatives study.
- The Cash / Owned dollar figures in this list are illustrative sample values, labeled as such; they were not taken from a prior study.

## Illustrative assignment

Wednesday, November 11, 2026 household sample, consistent with earlier studies for the car (used gas car). Checking, cash-on-hand, used gas car, and phone amounts are illustrative only. All four list items are shown as of Nov 11, the same calendar day used for the add form.

## Documented tap targets (11)

All meet 44 pt in both axes.

State A:

- `a-back-home`: 180 x 44 at (66, 164) -- Text back control: '< Home' returns to Home.
- `a-cash-checking`: 390 x 64 at (66, 354) -- Opens Wednesday, November 11, the as-of day.
- `a-cash-on-hand`: 390 x 64 at (66, 418) -- Opens Wednesday, November 11, the as-of day.
- `a-owned-car`: 390 x 64 at (66, 520) -- Opens Wednesday, November 11, the as-of day.
- `a-owned-phone`: 390 x 64 at (66, 584) -- Opens Wednesday, November 11, the as-of day.

State B:

- `b-back-day`: 240 x 44 at (480, 164) -- Text back control: '< Wednesday, November 11' returns to the calendar day. The hit is wider than 180 pt so it covers the longer label without overlapping Save.
- `b-save`: 100 x 44 at (770, 164) -- Save the new item, top right.
- `b-field-name`: 350 x 44 at (500, 322) -- Name field.
- `b-field-amount`: 160 x 44 at (500, 404) -- Amount field.
- `b-kind-cash`: 390 x 44 at (480, 486) -- Explicit kind: Cash, default selected.
- `b-kind-owned`: 390 x 44 at (480, 530) -- Explicit kind: Owned.

The read-only as-of line, group subheads, and list captions are not hits.

## Files

- `budget-phone-cash-owned.svg` — editable live-text SVG layout study (936 x 1072).
- `budget-phone-cash-owned.png`, `@2x.png` — CairoSVG previews.
- `budget-phone-cash-owned-closeup-list.png`, `-closeup-entry.png`, `-closeup-both.png` — 2x crops from the SVG render, used for visual inspection.
- `budget-phone-cash-owned.designcraft` — editable native DesignCraft source.
- `budget-phone-cash-owned-native.png`, `-native@2x.png`, `-reopen.png`, `-native.pdf`. The reopen PNG is byte-identical to the 1x native PNG (SHA-256 `e6067eedc24c2611a4385564599b7ce6c08c0c0d2f17f19db092dda7c2fb2a19`).
- `budget-phone-cash-owned-native-closeup-list.png`, `-native-closeup-entry.png`, `-native-closeup-both.png` — 2x crops from the native export.
- `build_study.py`, `build_four_studies.py`, `journal_common.py`, `author_designcraft.py`, `qa_check.py`, `metrics.json`, `qa-results.json`, `designcraft-objects.json`, `SHA256SUMS.json`.

Native authoring also remains in `/Users/user-rodri/ArtScratch/budget-phone-cash-owned-20261111/`.

## Authoring tools (verified, not assumed)

- DesignCraft.app / `designcraft-cli` **0.20.0** on Matthew's Mac (`/Applications/DesignCraft.app`). `--version` on this run reports 0.20.0.
- Native authoring was re-run in the existing folder: `/Users/user-rodri/ArtScratch/budget-phone-cash-owned-20261111/`. No other projects or app settings were overwritten. `prefs.set` was not used. Other ArtScratch studies were not modified.
- DesignCraft has bundled Source Sans 3 (Regular and Semibold), not Source Sans Pro. `type.char` requested Source Sans 3 after `text.selectStory`. Font warnings were empty. The live-text SVG keeps Source Sans Pro to match the approved earlier studies. The two previews are layout-aligned and typographically close, but they are not pixel-identical.
- Box typography QA used Source Sans Pro TTF files, Pillow, and CairoSVG 2.9.1 in a local venv. The SVG must not be pasted into DesignCraft as a substitute for the native file (`edit.pasteSvg` would outline the type).

## QA (measured on the live-text SVG / CairoSVG PNG)

From `qa-results.json`:

- XML parses. No banned constructs. ASCII only.
- No measured text-to-text overlap. Text stays on the journal pages.
- Contrast minimum 6.03:1 (desk caption in ink3 on the desk). Nothing under 4.5.
- Minimum type is 13 pt. All 11 documented tap targets are at least 44 pt tall and 44 pt wide. Both pages fit in 844 pt with no fold.
- Field-label spacing from the earlier revision is kept on the add form. The SVG preview and the native export were opened and inspected, including 2x crops of the read-only list, the quiet as-of dates, the right-aligned amounts, the calendar-day add form, the re-spaced labels, the default Cash kind, and the read-only as-of line.

These bounds are estimates: ascent and descent are approximate, and this is not a glyph-outline proof.

## Limits — do not overclaim

- Not tested in JRender, on a GPU, in a browser, or as a working control. No interaction, motion, or accessibility pass is claimed. Tap-target rectangles are documented layout sizes, not runtime hit testing. Colorblind marks are a drawing cue, not a formal accessibility certification.
- Not tested across devices or operating systems beyond: box CairoSVG preview, and DesignCraft 0.20.0 export/reopen on Matthew's Mac.
- DesignCraft may apply typographic punctuation in the native file. The SVG was kept ASCII.
- Unused default "Layer 1" remains in the native document beside the named study layers.
- This is a presentation of static journal pages, not a demonstration of navigation into or out of them (no animation is implied). An update of an existing item is not drawn as a third state; the caption on the list says add or update from a calendar day, and State B shows the add form.
- Production visual work and later stages are not approved here. The Budget repository was not edited.

Parent should inspect the PNG with Matthew and discuss it before any next stage. Production is not approved.
