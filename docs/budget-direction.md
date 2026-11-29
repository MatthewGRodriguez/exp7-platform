# Budget direction: what 1.8.55 onward implements

**Source of the requirements:** `BUDGET_DIRECTION.md`, supplied by Matthew on 2026-11-11 **[REQ]**. That document states agreed behaviour. This page records what the platform now does about each part of it, the rules and thresholds it uses, how existing data is carried over, and what has and has not been verified.

**Status:** on `main`. The 1.8.55–1.8.61 work was built on branch `budget-direction` from `main` at `99dba06` (release 1.8.54) and merged to `main` in PR #92 as release 1.8.61; it is not a pending branch. Every later release below was also merged to `main` through its own pull request (1.8.62 in PR #93 through 1.8.70 in PR #101). 1.8.71 is the current pull request. Later phone-first and product fixes are 1.8.62. 1.8.63 fixes a Budget Home boot error (`hit` was overwritten by the 44 pt typography constant). 1.8.64 matches the approved phone studies' visual tokens (Source Sans 3, ink, rules, mint/lavender tints, calendar marks, chevrons, spacing) in the real JRender journal path. 1.8.64 tightened Home, Plan, ledger, cash, the mini-month, the resilience calendar, and Today's schedule to those studies and records Mac Metal side-by-side residuals [MEAS]. 1.8.65 tightens remaining residuals (Home stack, calendar mark centering, ledger captions, date-picker month title, schedule wrapping, resilience legend) and adds the remaining study screens, compared on Mac Metal [MEAS].

Evidence labels follow [EVIDENCE.md](./EVIDENCE.md). Everything run in a cloud browser is **[MOCK]** by that page's definition, however real the app code under test is. Nothing here is **[USER-HW]**.

## What changed, by release

| Release | Adds |
|---|---|
| 1.8.55 | Starting finances (cash or owned assets, debts with a calculated schedule, pay with deductions), every-X-days recurrence, per-occurrence overrides, first-visit links on Home |
| 1.8.56 | Day view entries with *Change* and *Record what happened*; this occurrence or this and future; before/after comparison |
| 1.8.57 | Category created at the first alternative; alternatives with their own requirements; *Preferred* as a mark; proposals reviewed side by side and accepted explicitly |
| 1.8.58 | Automatic day resilience colours with the reason for each day |
| 1.8.59 | Managed encryption key, transfer code, automatic sync, offline pending, keep-both conflicts, passphrase-copy migration |
| 1.8.60 | Dedicated Budget and Demo launchers; app limit enforced where apps mount; Back steps inside Budget |
| 1.8.61 | Audit repairs: Home's scheduled subtotal, *Schedule paydays* opens the Calendar, *Enter debts* link, compressed sync payload, calmer automatic pushes |
| 1.8.62 | Phone-first journal, calendar-first entry, no first-visit setup, private data repo created automatically |
| 1.8.63–1.8.68 | Boot fix, phone-study tokens and screens, journal at every width, viewport canvas, reachable add paths |
| 1.8.69–1.8.70 | Day and Plan entry from Home, inline date pickers, 24-hour times, plan only on Home |
| 1.8.71 | Undated items are dated from their edit page; Change and Record are saved per occurrence or this and future; Specific dates each month repeats; pay is the take-home; old Board entries open the calendar day; no what-if in Budget; repo creation never runs on a half-typed name; a tapped entry opens its own item page (not the sample); a first tap on Save or a row lands while a field is open; day rows show that day's recorded amount and the repeat in words; a calendar amount is the cost each time |
| 1.8.72 | Fix: Requirements for a new alternative no longer stops Budget Home with *seeded.map is not a function*. An item's `jreq` is one reference (`item:` or `bp:`), not a list; the list is seeded from a reference, a list, a group or a record, and a reference shows the named item. |
| 1.8.73 | Fix: Home scrolls again after opening a plan step and going back. The return to the plan step was re-applied on every scroll event, so Home snapped back to the step; it is now a one-time scroll that ends at the first wheel, touch, pointer or key input, or about a second after it lands. |
| 1.8.74 | Budget on a phone (section 1): full-width journal at 390 pt, inline month picker with drawn arrows (no full-page month), mini-month legend, schedule page with Home back row and All day section, fields keep typed values when moving to the next field, empty values shown in forms, alternatives and requirements bound to the real item, star sets preferred, stacked Before/After switch review from the live plan. |
| 1.8.75 | Accept on the plan switch review switches the plan (before, it only started a proposal); requirement answers are saved with the switch, Reuse a copy makes the copy, added requirements are added; the plan changes only when the save is accepted; answers are kept per step and choice so the next alternative starts unanswered; the requirement status shows on the right, not off screen; after a switch, the next alternative is reviewed against the requirements of the choice in use (a Reuse copy in place of the original, Not needed dropped, those made for that choice added), and a copy of a copy keeps the original name |
| 1.8.76 | Clear data in the account menu's Budget data box, for a fresh start. It asks first, naming the repo, then deletes the sealed copy in the data repo (`exp7-app-v1/budget/atlas.sealed.json`, kept in the repo's history) and every entry in this browser's `budget-app-v1` store except the device's sync key and device name. Other Exp7 apps are not touched. The repo copy goes first; if that fails nothing is cleared. Without GitHub it clears this device only. The Budget data box now shows when signed out too. |
| 1.8.77 | Design system phase 1 (`docs/design-system.md`): the shared scripts `design-fail`, `design-tokens`, `design-bounds` and `design-components`, and Budget Home laid out by components (Page, DateHeading, DatePicker, MiniMonth, Legend, Heading, Note, Row, LinkRow) inside a failure context. Same layout as 1.8.76; a few headings and labels sit 0.4 to 2.3 px higher, because text is now placed from the font's own metrics. A long entry name wraps instead of ending in an ellipsis. No width estimate and no substitute font: text is measured by JRender only. |
| 1.8.78 | A fuller journal font: Source Sans 3 Regular and Semibold now have every Latin-1 and Latin Extended-A letter (687 characters each, was 120), so names such as "Café" or "Łódź" draw on Home instead of stopping it with `GLYPH_MISSING`. The 120 old glyphs are kept byte for byte and the metrics are unchanged, so text without accents lays out exactly as in 1.8.77. See `docs/fonts.md`. |
| 1.8.79 | Design system phase 2 (`docs/design-system.md`): every Budget screen besides Home is laid out from components in a failure context (schedule, day item, add an item, the pay, debt, activity and cash forms, edit and record, alternatives, category, requirements, the switch review, monthly expenses, cash and owned items). Every action rolls back when its screen can't be laid out. `paintScreen`, `flowShift`, the picker height estimates and the static study screens are gone. Forms start from `FORM_START` with every field written once. Alternatives from a day item with none show that item instead of the first plan step. |
| 1.8.80 | Design system phase 3 (`docs/design-system.md`): art slots live. Every Budget component places art from Budget's first pack (`budget-journal`, 43 pieces drawn in SVG with the studies) instead of drawing in code, and hover comes from each piece's hover drawing. Swaps work for the app, one screen or one item, and a failed swap keeps the art there was. Nothing changes on screen: the draw lists are byte for byte those of 1.8.79. |
| 1.8.81 | Design system phase 4, part 1 (`docs/design-system.md`): the Calendar, Board and Plan views draw only art. Budget's look of the views is twelve more pieces in `budget-journal` and the platform look is a new pack, `exp7-views`; the stock and journal skins are gone. A view that can't be laid out keeps its last frame and shows no error page. Nothing changes on screen: the views lay out byte for byte as in 1.8.80. The renderer is exp7-jrender #8's build (group transforms and wrap baselines), which draws the same until something uses them. |
| 1.8.82 | Design system phase 4, part 2 (`docs/design-system.md`): the platform's top bar and Apps picker are design system components (`design-chrome`) drawn from a new art pack, `exp7-chrome`, with a chrome token set. A bar or picker that can't be laid out keeps its last frame. Nothing changes on screen, except that a selected app card goes back to its own gold when the pointer leaves it. |
| 1.8.83 | Design system phase 4, part 3 (`docs/design-system.md`): the journal's plan, monthly expenses and cash views are laid out from components (`ViewHead`, `DateBand`, `Label`, `MoneyRow`, `TotalRow`) with their rules and bands drawn from art, and Home's keyboard focus ring is art (`FocusFrame`). A view or focus ring that can't be drawn keeps the last frame. Home's plan picker and date menus, which nothing could open, are removed. Nothing changes on screen except that names and notes that were cut off at the edge now wrap. |
| 1.8.84 | Design system phase 4, part 4a (`docs/design-system.md`): the Exp7 demo's frame, Atlas, Proposal console and About are drawn on canvas with the design system's components. Nothing changes for Budget: its screens and views draw the same. The demo's old Budget mode, which nothing reached since Budget got its own slot, is removed. |
| 1.8.85 | Design system phase 4, part 4b (`docs/design-system.md`): the Exp7 demo's Two writers, Storage and Circuit are drawn on canvas with the design system's components. Nothing changes for Budget: its screens and views draw the same. |
| 1.8.86 | Design system phase 4, part 4c (`docs/design-system.md`): the Exp7 demo's Paths, Calendar, Board and Plan tabs are drawn on canvas with the design system's components, so the whole demo is on canvas. A squeezed table keeps its buttons whole. Nothing changes for Budget: its screens and views draw the same. |
| 1.8.87 | One font for measuring and drawing (`docs/design-system.md` section 10): Budget's views measure their text in Source Sans 3, the font they draw in, so widths, wraps and "…" cuts match what is drawn; their marks (← ✓ and the others) are Budget's own Mark art, thin 1 px strokes in the view's colours. Budget's journal screens draw the same. |
| 1.8.88 | Design system phase 5, first part (`docs/design-system.md` section 10): Budget is one Exp7 app, its atlas, its two token sets, its art pack and its screens, checked whole when the platform loads. Budget's page keeps only storage, the shell's actions and the boot; it no longer writes colours and a shake animation into the saved views, and a failed draw keeps the last screen instead of showing an error box. Nothing changes on screen. |
| 1.8.89 | Design system phase 5, second part (`docs/design-system.md` section 10): the field being typed in is drawn on the canvas, its box Budget's art and its text Budget's type and colours, instead of a page input with its own styles laid over the canvas. Enter keeps what was typed, Escape drops it, a tap elsewhere keeps it. A deduction's name opens with its name in it. |
| 1.8.90 | Design system phase 5, third part (`docs/design-system.md` section 10): every art state is drawn live. A node rests in its state (selected for a picked day, choice, toggle, hour or time; disabled for an Accept band that can't be pressed), and Home draws a node pressed while it is held, hover under the pointer and focus while it has keyboard focus, from the art. With Budget's pack as written, a press shows the hover drawing; nothing changes at rest. |
| 1.8.91 | Design system phase 5, fourth part (`docs/design-system.md` section 10): pressed in the Calendar, Board and Plan views. Every view component declares pressed and both view packs draw it as hover, and JRViews draws a view node pressed while it is held, hover under the pointer and its rest otherwise, from the art. Nothing changes at rest. |
| 1.8.92 | Design system phase 5, fifth part (`docs/design-system.md` section 10): Budget's own code stops swallowing errors. `budget-flows` has no try or catch left (the plan before a recording is a copy, not text parsed back; a failed redraw after a save and the day label are no longer hidden), and `journal-views` no longer hides a fault in the views' options, the texture limit, the screen density, preparing or saving a plan switch, or the plan-step scroll. Nothing changes on screen. The try sites and defaults that guard saved records wait on how a record missing a field is handled. |
| 1.8.93 | Design system phase 5, sixth part (`docs/design-system.md` section 10): budget-rules leaves out what a record is missing, by Matthew's rule (a missing field stays missing, nothing fills it in, the part that needs it is left out with no error). A deduction with no name, kind or amount is not counted; a schedule missing its date, repeat or what the repeat needs has no label; a missing number, a debt's missing balance and pay's missing gross are no longer 0. Also each redraw after a save fails alone, and the journal's model no longer swaps the view's options. |
| 1.8.94 | Design system phase 5, seventh part (`docs/design-system.md` section 10): strict fail and carry on, Matthew's rule written into the spec's Rule 1. Every part of Budget fails alone: a bad token set, route, alias, layout or screen component is left out and Budget opens with the rest; a missing or bad piece of art draws nothing and the rest of the art draws; a missing part of the atlas is recorded and Budget carries on. Loading saved data no longer rebuilds missing boards or moves picks saved before 1.8.57 (Matthew: "Yes, stop both"); they are left out. Nothing changes on screen while every part is there. |
| 1.8.95 | Design system phase 5, eighth part (`docs/design-system.md` section 10): budget-flows invents no values. A missing calendar or plan id is no longer read as `budget` or `reqs`, copied type, flow, category, repeat and step are copied only when there, a label missing a name leaves it out, a charge that is not a number is left out of a sum and the day risk notes are left out without their thresholds. A form's starting values are set where it opens. Nothing changes on screen while every field is there. |
| 1.8.98 | Design system phase 5, ninth part (`docs/design-system.md` section 10): budget-flows has no `||` defaults. What may be missing is read through `rd`, `ls`, `str` and `opt`; a missing record or list reads as a frozen nothing, so the part is left out and a write into it fails first. Lists and records it collects into are started explicitly. Nothing changes on screen. |
| 1.8.99 | Design system phase 5, tenth part (`docs/design-system.md` section 10): journal-views makes up no values. A save with no name or amount asks for it in the form; a debt with no term or spacing, or a pay whose deductions fail, says why; a repeat with no count is left out; the calendar is the one the atlas names, or none; an amount that is not a number shows nothing; the last eight `try` blocks are gone. |
| 1.8.100 | Design system phase 5, eleventh part (`docs/design-system.md` section 10): Budget's part of views-host makes up no values. Day risk limits come only from `meta.riskHT` (Matthew: "Leave it out"); a new Budget is made with $500, $1,500, $200 and 3 days, and a Budget without them shows no day risk or colour legend. Boards, plan and calendar only as meta names them; an amount that is not a number moves no money; `budgetAmount` gives no amount for an item with neither amount nor cost; a category with no pick and no Best has no selected item; an unknown type goes on no board; an existing asset, debt or pay opens with its own kind, dates and purpose, or none. |
| 1.8.101 | Design system phase 5, twelfth part (`docs/design-system.md` section 10): journal-views has no `||` defaults left (210). What may be missing is read through `rd`, `ls` and `str`; the screen state is read as the Budget app started it, Home opens on its home route, and no route, deduction kind or name, alternative type, requirement repeat or name, sort date, view size or canvas limit is made up. |
| 1.8.102 | Design system phase 5, thirteenth part (`docs/design-system.md` section 10): Budget's own functions in views-host have no `||` defaults left (40). The screen state is read as the Budget app started it, a charge that is not a number moves no money, and the evaluator has no stand-in. Dismiss under Home's date picker now closes it. |
| 1.8.106 | Design system phase 5, seventeenth part (`docs/design-system.md` section 10): the shared view model (`exp7-vm`) has no `\|\|` defaults (52). A grid or space with no size is left out; a minimum or indent is used only when given; hover and press motion come only from the motion config; a day with no risk says 'none'. Budget and the Exp7 demo look the same. |
| 1.8.107 | Design system phase 5, eighteenth part (`docs/design-system.md` section 10): the shared views script (`exp7-views`) has no `\|\|` defaults (30). `rootsFor` makes up no calendar, board or plan; making a blank atlas acts only on the parts that are there. A new Budget atlas is the same as before, and Budget and the Exp7 demo look the same. |
| 1.8.108 | Design system phase 5, nineteenth part (`docs/design-system.md` section 10): the shared atlas model (`atlas`) has no `\|\|` defaults (34) and no made-up names (5). A missing list, map or field is left out of references, walks and alternative picks; an atlas, record and calendar template need their names. A new Budget atlas is the same as before, and Budget and the Exp7 demo look the same. |
| 1.8.109 | Design system phase 5, twentieth part (`docs/design-system.md` section 10): the atlas evaluator (`eval`) has no `\|\|` fill-ins (84). A number that is not there is no number (not 0), so what needs it is left out; a formula with inputs missing drops its earlier result; a repeat every N days without N stays on its start date; a ledger with no opening has no balance; a formula's `via` of no link still reads as 0. The evaluator gives the same results on Budget's atlas, and Budget and the Exp7 demo look the same. |
| 1.8.110 | Design system phase 5, twenty-first part (`docs/design-system.md` section 10): the atlas evaluator (`eval`) has no text fill-ins (22). An item with no charge, or one that is not per, each, first or last, moves no money (it was read as each); math or a condition with no op gives nothing; a condition's missing then or else leaves the state out; a formula with no out, a sum with no field, a days node with no measure and a walk or item node with a field not named are left out. Budget saves every money item with its charge, so Budget and the Exp7 demo look the same; only a hand-made or very old item saved with no charge stops moving money. |
| 1.8.112 | Design system phase 5, twenty-third part (`docs/design-system.md` section 10): the scoring path (`jfactor`'s scorers, `jf-engine`, `exp7-rank`) fills in no values (112 out), and `jfactor`'s planner, unused since 1.8.33, is out of the lean (Matthew: "Take it out"). A blueprint score with a missing jfactor input leaves that alternative out of the ranking. Budget and the Exp7 demo look the same. |
| 1.8.111 | Design system phase 5, twenty-second part (`docs/design-system.md` section 10): the evaluator's last five fallbacks stay (Matthew: "Keep them"). The shared views code (`views-host`, `exp7-views`, `exp7-vm`) has no `catch` that hides a fault (24 taken out); the four left record it (the runtime's steps in `views.runtime`, starting a runtime in `views.draw`). Budget and the Exp7 demo look the same. |
| 1.8.113 | Design system phase 5, twenty-fourth part (`docs/design-system.md` section 10): the view runtime (`runtime-factory`) fills in no values (67 out) and keeps only what the views reach (`month`, `new`, `sort`, `filter`, `tocal`, `event`, passes); the HTML-era page listeners and actions, unreached since 1.8.39, are out. An action whose part is missing is left out. Budget and the Exp7 demo look the same. |
| 1.8.114 | Design system phase 5, twenty-fifth part (`docs/design-system.md` section 10): the button states script (`jrviews-ux-states`) fills in no values (30 out) and keeps only the pose that moves the chrome's buttons and Apps cards; its HTML-era layout pass, unreached since 1.8.39, is out. A node whose pose is missing a part does not move. Budget and the Exp7 demo look the same. |
| 1.8.115 | Design system phase 5, twenty-sixth part (`docs/design-system.md` section 10): the blueprint graphs (`jbp`) fill in no values (30 out). A value that is not a number, or an input with no wire, gives no number, so that one alternative is left out of the ranking; a node or edge that is not whole is left out of the graph. Division by zero still gives 0. Budget and the Exp7 demo look the same. |
| 1.8.116 | Design system phase 5, twenty-seventh part (`docs/design-system.md` section 10): the motion scripts (`slab-config`, `motion-config`, `gpu-motion`) fill in no values (23 out) and hide no faults (4 `catch` blocks out). A motion move with no edge in the state table does not happen; a scroll position that is not a number leaves the slab band out. Budget and the Exp7 demo look and move the same. |
| 1.8.117 | Design system phase 5, twenty-eighth part (`docs/design-system.md` section 10): the motion code nothing reached is out, Matthew's "Unused motion code" (2026-11-22). The JMotion state class in `motion-config` and the `gpu-motion` script are gone; `motion-config` keeps only motion settings, without the depth, drift and lighting ones ("Remove those too"), and `JRender.ViewStates` is JRender's own again. Budget and the Exp7 demo look and move the same. |
| 1.8.118 | Design system phase 5, twenty-ninth part (`docs/design-system.md` section 10): the motion settings nothing read are out, Matthew's "Remove those too" (2026-11-22): the easing curves, the app states and their transitions, and the motion rules. The motion settings keep the element poses and the state table. Budget and the Exp7 demo look and move the same. |
| 1.8.119 | Design system phase 5, thirtieth part (`docs/design-system.md` section 10): art can be filled and stroked with gradients, Matthew's "continue all of them" (2026-11-22). Linear and radial gradients, with pad, repeat or reflect and stops with opacity, are read by the art compiler and drawn with the art. No art uses one yet, so Budget and the Exp7 demo look the same. |
| 1.8.120 | Design system phase 5, thirty-first part (`docs/design-system.md` section 10): art can repeat across its slot as whole tiles, the `tile` fit. The slot takes the nearest whole number of tiles each way, stretched a little to fill it, at most 1024 tiles a piece. No art uses it yet, so Budget and the Exp7 demo look the same. |
| 1.8.121 | Design system phase 5, thirty-second part (`docs/design-system.md` section 10): art can loop. A piece names parts of its drawing that move, scale and fade about a pivot through keys and close where they started; every frame is checked inside its slot. Home, the views, the top bar and the apps picker play loops, still under reduced motion and paused on a hidden tab. No art loops yet, so Budget and the Exp7 demo look the same. |
| 1.8.122 | Design system phase 5, thirty-third part (`docs/design-system.md` section 10): art can share shapes (`defs` and `use`), written out by the compiler, so the art format is built whole and phase 5's list is done. Nothing on screen changes. |
| 1.8.123 | A still page asks for no frames, and loops pose instead of redraw, Matthew's "Yes, fix those" and "Let tiles loop too" (2026-11-22). The slabs sleep until their ambient ring next moves a 1/8 px step instead of asking for a frame every frame (on Matthew's Mac a still page went from 261 frames in 5 s to 4); looping art is drawn as a unit of groups whose move, scale and fade are sent as poses on exp7-jrender #50's renderer (a 2 s loop went from 366 frames to 99). A loop plays in a fit, stretch or tile piece, not nine. No Budget art loops yet, so nothing on screen changes. |
| 1.8.124 | Budget review leftovers, Matthew's "yes, again fix all with one pr and no need of my input" (2026-11-22). The switch review's After list is the plan as Accept would leave it, so a requirement of the choice being left (such as "Gas (Tesla)") is no longer listed as a step; a switch with an unanswered requirement shows no After and no Accept. The day item page has Mark preferred and Mark unavailable again, for an item that has alternatives, saved as the alternatives list saves them. A budget holding a reused or added requirement opens again (since 1.8.96 it stopped with a fault). |
| 1.8.125 | The Exp7 circuit language takes Verse's surface syntax (phase V1 of matching real Verse), with Exp7 stricter than official Verse about failing first and carrying on, Matthew's "Start V1 just note we will have even more strict fail first and carry on philosophy than the official verse" (2026-11-29). `docs/circuit-language.md` has the syntax and the table of where Exp7 is stricter. Budget doesn't use the language yet, so nothing in Budget changes. |
| 1.8.126 | The Exp7 circuit language takes Verse's declarations (phase V2 of matching real Verse), Matthew's "Start V2" (2026-11-29): functions with effect specifiers checked at load, named parameters with no defaults, and handlers subscribed to events in place of rules, stricter than official Verse (no default effect, no named defaults, no skipped rules). `docs/circuit-language.md` has the syntax and the table. Budget does not use the language yet, so nothing in Budget changes. |
| 1.8.127 | The Exp7 circuit language takes Verse's state (phase V3 of matching real Verse), Matthew's "Start V3" (2026-11-29): the atlas as the named value `Atlas` changed with `set`, `var` locals put back when their context fails, options, maps and tuples, stricter than official Verse (adding an item already in a list fails, options and tuples are never saved, the old `@` and ops just fail). `docs/circuit-language.md` has the syntax and the table. Budget does not use the language yet, so nothing in Budget changes. |
| 1.8.128 | The Exp7 circuit language takes Verse's types (phase V4 of matching real Verse), Matthew's "Start V4" (2026-11-29): every parameter, result and `var` typed, `int` and `float` kept apart, typed lists, maps and options, structs and enums with no default values, and the Atlas read as the shape of the struct named `atlas`, so most mistakes are refused when a circuit loads. Stricter than official Verse: dividing ints is always failable, an int past 2^53 is never written out, a value that isn't its declared type is never converted. `docs/circuit-language.md` has the syntax and the table. Budget does not use the language yet, so nothing in Budget changes. |
| 1.8.130 | The Exp7 circuit language takes Verse's concurrency (phase V6 of matching real Verse), Matthew's "do concurrency" (2026-11-29): `<suspends>` functions, `Sleep`, `spawn` and `Await`, `sync`, `race`, `rush` and `branch`, run on a clock of the request's own. Stricter than official Verse: a task that faults fails alone, what it changed is rolled back (Matthew's "Roll back failed tasks") and the rest carry on, a step suspends only where a whole value stands, arms see their own copies of the names, and tasks and the clock are bounded. `docs/circuit-language.md` has the syntax and the table. Budget does not use the language yet, so nothing in Budget changes. |
| 1.8.131 | The Exp7 circuit language takes Verse's modules and access specifiers (phase V7 of matching real Verse), Matthew's "pause here do the modules" (2026-11-29): `M<public> := module:` with functions, structs and enums that each say `<public>` or `<internal>`, `M.F`, and `using { /circuit/M }` to use another circuit's public module, so one piece can serve several apps on the same atlas. Stricter than official Verse: no implied specifier, no classes' specifiers, no module in a module, and a module's function never changes the Atlas (which app may change a shared part of it is still open). `docs/circuit-language.md` has the syntax and the table. Budget does not use the language yet, so nothing in Budget changes. |
| 1.8.132 | The apps platform's first phase, Matthew's "I think we are ready to make this thing" (2026-11-29), from the apps talk with Matthew and Ash: one owner for each part of the atlas, and apps kept as data. The circuit language (version 9) takes what each circuit's app owns and which other circuits' shared write functions it lists with every request, neither implied; a `set` on a part the app doesn't own is left out where it is written (`OWNER`), a module may have `<transacts>` functions, a `<public>` one being a shared write function, and calling another circuit's one unlisted is left out (`UNLISTED`). The new `atlas-apps` script (`Exp7AtlasApps`) checks app records (`exp7-app/1`: id, name, language, owns, using, uses, circuit) and loads their circuits, each app its own fail point (`APP_INVALID`): a built-in's part stays the built-in's, a part two of a person's apps claim is owned by neither, a language that doesn't match keeps the app out, apps that use each other in a ring each lose the use that closes it, at most 64 apps. Nothing on screen changes yet; loading the records from the repos is phase 2. `docs/circuit-language.md` "Owners and shared write functions" and "Apps in the atlas". |
| 1.8.133 | The apps platform's second phase (2026-11-29): apps are read from the repos. The built-in apps ship in the lean as data (the new `builtin-apps` block, empty until the composer and Budget join it); a person's own apps are the files `apps/ID.json` in their data repo, read on every sync while GitHub is connected, only changed files read again. Each file is its own fail point (`APP_INVALID`): not a file, not named `ID.json`, over 2 MiB, unreadable, not JSON or holding another app, it is left out alone; at most 64 files. A failed read keeps the apps loaded last; no folder means no apps. The account panel says which apps loaded and which were left out. Nothing runs an app yet. `docs/circuit-language.md` "Where the apps are read from". |
| 1.8.129 | The Exp7 circuit language takes the rest of Verse's control flow (phase V5 of matching real Verse), Matthew's "Start V5" (2026-11-29): a body can be braces, a `:` and indented lines, or a `.` and one statement; `if (C) then A else B`, `if:` and `for:` with `then:` and `do:`; `case`; `loop` with `break`; `return`; `defer`; and `struct:` and `enum:` one member a line. Stricter than official Verse: a loop with no way out, a statement after `break` or `return`, an unreachable `_`, a `break` or `return` that would leave a failure context, a `defer` that can fail and a tab in an indent are each refused when the circuit loads. `docs/circuit-language.md` has the syntax and the table. Budget does not use the language yet, so nothing in Budget changes. |
| 1.8.105 | Design system phase 5, sixteenth part (`docs/design-system.md` section 10): a view draws what is saved. A view's next session keeps the state its last session gave each component, except each key the saved atlas changed since, where the saved value wins. The Exp7 demo's Board now shows a saved sort or show, and its buttons say it. Budget looks the same. |
| 1.8.104 | Design system phase 5, fifteenth part (`docs/design-system.md` section 10): a Calendar, Board or Plan view writes its atlas only through a proposal. The seven direct writes made when nothing took a write (sign, rename, prefer, unavailable, removing an alternative or a resource, sort and filter) are gone; such a write fails alone and the atlas stays as it was. Removing a resource proposes dropping its item too. Budget and the Exp7 demo look the same. |
| 1.8.103 | Design system phase 5, fourteenth part (`docs/design-system.md` section 10): the shared Calendar, Board and Plan code in views-host has no `||` defaults left (331). Nothing is named from an id, no month, risk, unit, stock, amount or kind is made up, and a new item, category or resource needs a name. Budget and the Exp7 demo look the same. |

The view architecture is unchanged: views are still built by the views host as view models and drawn by JRViews and JRender. Two shared scripts were added to the platform file (`budget-rules`, pure functions; `budget-flows`, controllers and view-model fragments). There is no second renderer and no separate app.

No new artwork or visual design was made. New controls reuse the existing form, button, row and table vocabulary. Budget Home keeps the approved journal layout.

## 2. First visit

**Superseded in 1.8.62.** There is no first-visit setup flow and no *Start here:* / *Enter assets and cash* / *Enter debts* links. People enter cash and owned items, debts, pay, and activities from a calendar day. Home may still list unfinished proposals as *Resume proposal*.

The 1.8.55–1.8.61 behaviour, kept here as history, was:

Home showed a quiet *Start here:* line until each step had something in it, in the document's order:

1. *Enter assets and cash* opens the asset Board.
2. *Enter debts* opens the debt Board. It stays until a debt exists or pay is scheduled, so a person with no debts is not asked forever.
3. *Schedule paydays* opens the Calendar with the pay form.
4. *Schedule activities and costs* opens the Calendar.

An activity is scheduled from the Calendar's *Add item* without creating a category first. Unfinished proposals are listed on the same line as *Resume proposal*.

## 3. Starting finances

**Assets.** An asset is a *cash balance* or an *owned item* (`values.assetKind`). Cash counts as money available and is the opening cash for the day colours. An owned item counts toward net worth only. An asset saved before 1.8.55 has no kind. **From 1.8.62, unmarked items are not treated as cash** and the kind is never inferred from the name. A new item added from a calendar day defaults to Cash, and the user can switch it to Owned. The as-of date is that day.

**Debts.** Fields: creditor, purpose, balance owed, as-of date, APR, payments remaining, days between payments. The payment is calculated, shown before saving, and can be put on the Calendar as a repeating entry that pays the debt.

The rule, shown in the form next to the result:

- Interest is simple on the balance for the days in a period, actual/365: periodic rate `r = APR/100 × days/365`. This is the same accrual the atlas already used for debts.
- Level payment over `n` periods: `P = B·r / (1 − (1+r)^−n)`, or `B/n` when APR is 0. `P` is rounded to the cent, half up.
- Each period: interest = round(balance × r), principal = P − interest. The last payment is the remaining balance plus that period's interest, so it can differ from `P` by the rounding carried through the schedule.
- The first payment falls one interval after the as-of date. Later payments follow the same interval.
- Not modelled: fees, compounding inside a period, payment holidays, rate changes, a creditor's own day-count convention.

This is one stated rule. It is **not** a claim to match any creditor's terms, and the form says so.

**Income.** Gross pay and a list of deductions, each a fixed amount or a percentage of gross. The pay put on the calendar is the take-home (from 1.8.71 also for pay added from a calendar day; before that the day form stored gross). Take-home = gross − fixed deductions − Σ round(gross × percent/100). Each percentage is of gross pay, never of what is left after other deductions, and is rounded to the cent on its own. Paydays are *dates each month* or *every X days*.

## 4. Calendar scheduling

An entry can be spending, income or a routine (schedule only, no money). It is one-time, on *dates each month*, or *every X days*.

- A monthly date that does not exist in a month uses that month's last day, and returns to the requested date in months that have it.
- A new entry's amount is per occurrence (`charge: 'per'`). Entries saved earlier keep the way they were charged.
- Every entry is added from a calendar day and has a date. Monthly expenses has no *No date set* group. An item saved without a date before 1.8.62 is listed under *Needs a date*, outside every total; a tap opens its edit page with the date picker open (1.8.71), and saving gives it the date.
- The journal's Repeat choices are stored in the evaluator's own terms (1.8.71): *Does not repeat* is `once`, *Specific dates each month* is `monthdays` with `on[]`, *Every X days* is `every`. Before 1.8.71 the journal stored `mdays`, which the evaluator did not know, so such an item occurred only on its first day.
- 1.8.71, found testing in Chrome: tapping an entry opened the sample item page (*Take an Uber*) whatever was tapped, because each date or tab refresh rebuilt the page state and dropped the tapped entry and any form draft. The refresh now keeps the rest of the state, and the item page shows the tapped item (name, day, time, repeat, amount) with Change, Alternatives and requirements, and Record. The journal's amount is the cost each time (`charge: 'per'`), a dated *Needs a date* item joins the calendar, *Record what happened* defaults to this occurrence only, and the live schedule no longer calls real values sample data.
- A month's occurrences are capped at that month's last valid day, never `month + '-31'` (1.8.62).

**Changing a repeating entry** offers two scopes:

- *This occurrence only* writes `values.ex[date]` (amount, time, moved, skip, outcome, note).
- *This occurrence and future* adds a phase that starts on that day (`values.then` with `cut`). Earlier occurrences are evaluated from the original values and are not rewritten.

From 1.8.71 the journal's *Change* page and *Record what happened* page write through these same two scopes. Before 1.8.71 the journal's *Change* replaced the item's values outright (rewriting earlier occurrences) and *Record what happened* showed a message but saved nothing.

## 5. Alternatives and requirements

- An entry stays a plain item until its first alternative is added. The user is then asked to name the category the choices share; the category takes the entry's place and holds both choices.
- A choice has its own cost, timing and requirements. A requirement is a scheduled entry marked with the choice it belongs to (`values.forAlt`) and is in force only while that choice is in use.
- Setting up a new choice reviews each requirement of the current one: *needs its own*, *reuse*, or *not needed*. A reused requirement is a **separate copy**; changing the copy does not change the original.
- *Preferred* is a mark (`alts.pref`). It starts a proposal. It does not select the choice. What is in use is the accepted choice (`state.userPick`).
- When a choice is accepted with a later start date, the displaced choice and its requirements stop the day before, and the new choice and its requirements run from that date.
- A proposal is **provisional** until every requirement under review has a scheduled replacement or a *not needed* answer. *Accept* is disabled until then.

## 6. Reviewing and accepting a proposal

The review is reached from the plan on Home (there is no separate Plan page). It shows the full dependencies and sequence before and after, not a cost summary, with changed rows marked. On the phone the before and after are stacked as sections; on a wide screen they may stand side by side. Budget has no what-if path and no *Clear what-if*; money columns are for the month the new choice starts. The current plan does not change until *Accept*.

Proposals are saved in the browser apart from the atlas (IndexedDB key `proposals`), including answers and unresolved requirements, and are restored after a restart. They are included in sync.

## 7. Home

**Superseded from 1.8.62.** Home is the single journal column: date heading with the shared picker, the mini month (the only month calendar; a second tap on the selected day opens its schedule), Today, the plan as *Step | Selected item*, then links to Monthly expenses and Cash and owned items. A tap on a schedule row opens the item's actions page (Change, Alternatives and requirements, Mark preferred, Mark unavailable, Record what happened); *Record what happened* is one choice there, not where a tap lands. A plan step's selected item opens its alternatives list; choosing one opens the requirement review and then the before/after plan review with *Accept* and *Keep current*.

The 1.8.55–1.8.61 behaviour, kept as history: the day schedule's entries opened *Record what happened*, and Plan rows had inline alternatives.

1.8.61 corrects one figure: the *Scheduled this month* group used to add pay to costs in its subtotal. When a group holds both, it now shows *Pay less costs*. The two balance lines below it were already right and are unchanged.

## 8. Recording what happened

In the day view each entry has *Record what happened*: happened as planned, cost was different, or did not happen, with an optional note. The record applies to that occurrence, or also updates future occurrences. A before/after plan comparison is shown during entry and after submission. *Hide comparison* only closes the comparison; it does not cancel or undo the record. There is no persistent planned-versus-actual display and no special flow when a record makes the rest of the plan impossible.

## 9. Day resilience colours

Every day is tested automatically against three set disruptions. Nothing is configured or run by the user.

1. **An unexpected cost that day.** Default $500; a larger one, default $1,500, tells green from yellow.
2. **The next pay arriving late.** Default 3 days.
3. **An item in use that day being unavailable**, when something depends on it: another step requires it, or it is a requirement of the choice in use.

Room to recover is only what the plan already holds: cash before the next pay, and alternatives that are viable that day. An alternative counts only if it is available, not blocked, already started, and affordable from that cash.

- **Green:** every disruption is absorbed.
- **Yellow:** one bites, and there is room to recover.
- **Red:** one bites and there is not.

The day view lists the reason for each test. Thresholds are data: `meta.riskHT` = `{hc: 500, hm: 1500, delay: 3, big: 200}` (`big` is the size at which a one-off is pinned to its own day in the cash path).

Assumptions and limits:

- The cash path starts from cash assets minus credit-card balances, puts pay and per-occurrence or large one-off costs on their days, and spreads the rest of a month's spending evenly.
- It looks ahead from the current month through two months after the month shown.
- An entry counts as "in use" on the days it is on the Calendar. Something used continuously is tested only on those days.
- An entry nothing depends on does not colour a day when it is unavailable.
- This is a test of three stated disruptions against the entered plan. It is not a forecast and not a guarantee, and the legend says so.

**Change from 1.8.53.** These colours replace the workbook cash-criticality rule that 1.8.53 used. The same letters are stored (`C/M/L`) and shown as `R/Y/G`. On an existing budget the colours of some days change: for example a large one-off no longer makes its day red when cash absorbs it, and a step that others require and that has no usable alternative that day is now red.

## 10. Saving, encryption and sync

**Local.** Every change is written to IndexedDB at once, as before. This does not depend on GitHub.

**Data repo.** Once GitHub access works and no usable data repo exists (default name `exp7-app-data`), Budget creates it, **private**, by itself; there is no create button (1.8.62). An existing repo the account owns and the key can see is used as it is, private or public, and is never overwritten or changed in visibility. From 1.8.71 the repo name box checks and creates only when the name is committed (Enter or leaving the box), so a half-typed name never creates a repo. If creation or access fails, the account menu says so with what GitHub reports (fine-grained keys need Administration write on all repositories to create one), and local saving continues. The managed key and transfer code below apply whether the repo is private or public.

**Key.** A random 256-bit AES-GCM key is made on the device (`crypto.getRandomValues`) and kept in IndexedDB (`syncKey`). It is not shown or typed in normal use. A key is made only when there is no saved budget it would have to open.

**Transfer code.** *Copy transfer code* gives `exp7-budget-key-1.<key>.<check>`. Another device enters it once and keeps the key. The code is the key: anyone with it and the saved file can read the budget, and the interface says so.

**File.** `exp7-sealed/2`: header (format, app, key id, cipher, iv, optional `z`) and ciphertext; the header is bound as authenticated data. From 1.8.61 the content is gzip-compressed before sealing (`z: "gzip"`). A file without `z` still opens.

**Sync.** With GitHub connected, a change is pushed after 10 quiet seconds, or when the page is hidden, and the saved file is checked every 15 seconds. Offline, changes stay local and are pushed when the connection returns.

**Conflicts.** When this device and the saved file both changed since the last sync, nothing is overwritten. Both versions are kept (`syncConflict`), the review names what differs, and the user chooses. The version not kept stays in the browser as a backup until the next conflict.

**Existing passphrase copy (1.8.47 to 1.8.54, `exp7-sealed/1`).** It is never overwritten unread. The device asks for the passphrase once. If the device also has a budget that differs, this is a conflict and both are kept. Once resolved, the file is re-saved under the managed key; the old copy remains in the repo's history under its passphrase.

**Limits, stated in the interface.** There is no recovery service. If every device loses the key and no transfer code was kept, the saved copy cannot be opened. The key lives in one browser profile on one origin: clearing site data removes it, and the same launcher opened from a different address is a different device. Each push is a commit in the data repo.

## 11. Launchers

| File | Opens | Other apps |
|---|---|---|
| `launcher/exp7-launcher.html` | Last app, with the picker | Yes (unchanged, byte-identical) |
| `launcher/budget-launcher.html` | Budget | No |
| `launcher/demo-launcher.html` | Demo | No |

A dedicated launcher sets `window.__exp7Launch = {app, only: true}` before writing the platform, requires platform 1.8.60 or later, and closes the page if the platform does not acknowledge the limit. In the platform the limit is applied where apps mount (`mountAppFresh`), not only on buttons: the picker, the saved last app, app routes and direct mounts are all refused and recorded. Back steps inside Budget (day, month, Home) and stops there.

The two dedicated launchers are new files outside the two-file release rule. They are generated from the universal launcher.

## Data model additions

All additive. Nothing existing is renamed or removed.

- Asset: `values.assetKind`.
- Debt: `values.creditor`, `purpose`, `asOf`, `apr`, `terms`, `every`, `payment`. Its payment entry: `values.payTo`, `values.autoFor`.
- Income: `values.gross`, `values.deductions[]`.
- Recurrence: `repeat: 'every'` + `values.every`; `repeat: 'monthdays'` + `on[]`.
- Occurrence overrides: `values.ex{date: {...}}`. This-and-future: `values.then` chain with `cut`.
- Requirements: `values.forAlt`, `values.reqs[]`. Category made by the user: `values.isCategory`, `state.prev`.
- Selection: `meta.selModel = 2`.
- Browser storage (IndexedDB `budget-app-v1`, store `kv`): `proposals`, `proposalsAt`, `syncKey`, `syncState`, `syncDevice`, `syncConflict`, `syncConflict.kept`, `atlasState.beforeLoad`.

## Migration of an existing budget

On first open in 1.8.57 or later, a budget without `meta.selModel` is migrated once: for each category, the choice that was in use (its preferred choice if available, else its recorded pick) becomes the accepted choice. The preference mark is kept. No proposals are created. Nothing else is rewritten.

**Check on a real budget [MEAS 2026-11-11, Chromium in the Claude app on Matthew's Mac].** A private copy of his existing budget (694 items, 104 plan steps) was opened in 1.8.54 and in 1.8.60 inside his browser, with the app's database redirected to the copy and all non-GET requests blocked. The saved budget itself was not opened by the new build and was unchanged afterwards. Result: the same selected choice for all 104 categories, the same charge and occurrence count for all 1,792 item-months over 14 months, and the same monthly living, debt-payment and surplus figures for all 14 months. No page errors. Day colours differ, as described in section 9.

## How this was checked

| Check | What is real | What is not | Class |
|---|---|---|---|
| `unit-a`, `unit-b` (72) | Shipped `eval` and `budget-rules` scripts, loaded from the built file | Node, no browser | **[MOCK]** |
| `int-a` … `int-h`, `int-legacy` (231) | The built platform file in Chromium; JRender's wasm core painting through WebGPU; real pointer and key events through JRender hit testing; real IndexedDB; restart = page reload | Cloud VM, software GPU (SwiftShader), not a Mac, not Safari | **[MOCK]** |
| Sync (`int-e`) | App, Web Crypto, IndexedDB, three browser contexts as three devices | GitHub is a test double | **[MOCK]** |
| Launchers (`int-f`) | The three launcher files and the platform | The release read from GitHub is a test double | **[MOCK]** |
| Existing-budget migration | Real budget, real browser on the Mac | A copy, with network writes blocked | **[MEAS]** |

## Not verified

- Anything on Matthew's own hardware as his own report: **[USER-HW][OPEN]**. Safari in particular.
- Real GPU rendering and visual fidelity. The cloud runs use a software GPU; screenshots from them are development signal only.
- Sync against the real GitHub API: rate limits, real 409 timing, token scopes, large files.
- Transfer between two real devices, and the passphrase-copy migration against the real data repo.
- The dedicated launchers fetching the real release from GitHub.
- Accessibility (screen reader, keyboard-only use of the new forms beyond Tab and Enter), performance and frame timing, small and touch screens.
- Long histories: a budget with years of occurrence overrides, and a data repo with thousands of sync commits.
- Whether the debt rule matches any particular creditor.

## Where the sources are

The platform file is built from the pinned base by ordered patches. From 1.8.62 the Budget scripts (`budget-rules`, `budget-flows`, `journal-views`, `eval`) and a new unit suite are delivered as a sidecar archive outside this repository, so a release PR stays within docs, the platform file, `release.json`, and the launchers. 1.8.63 keeps that layout and only renames the 44 pt typography constant so it cannot overwrite `hit()`. 1.8.64 updates those journal presentations to the study tokens and embeds Source Sans 3 for Budget journal text. 1.8.65 keeps that two-file release and extends the journal presentations to every remaining phone-study screen. 1.8.66 removes the legacy three-column Home and the Budget calendar, plan, timeline, and board frames so only the journal column remains at every width. 1.8.67 draws that column in a viewport-sized canvas on the shared JRViews device so a tall page cannot exceed Safari's 8192 px texture limit or take down the platform bar. 1.8.68 keeps that viewport canvas and fixes the journal itself: drawn chevron backs, no-overlap rows, a visible Add to <day> path, a reachable add-alternative and plan-switch review, a complete scrollable monthly ledger, Cash rows that open the as-of day, and CSS pt equal to design pt. 1.8.69 keeps that two-file release and makes the day schedule and the full Plan reachable from Home, places every form text overlay on the drawn field, and wires date/time pickers, Repeat, deductions, and debt fields so a saved item appears on the day. 1.8.71 keeps that two-file release (only the platform file, `release.json`, and docs change) and fixes the logic listed in the release table. Its unit checks (rules, the month cap, and the journal's save logic, run in Node on the scripts embedded in the shipped file) are kept outside the repository and reported in the pull request. 1.8.70 keeps that two-file release and narrows Home so a day schedule opens only from a second tap on the selected mini-month day, expands date pickers inline, reflows Repeat subrows, uses 24-hour time, shows one Amount label and the long weekday date (Sunday, November 1), keeps Plan on Home with wrapped step text, and returns Back from a plan step's alternatives page to Home scrolled to that step. New alternatives and requirements have the same date, time, and repeat fields. The original 72 unit + 231 integration checks from 1.8.55–1.8.61 were delivered as a separate archive and are not in this repository.
