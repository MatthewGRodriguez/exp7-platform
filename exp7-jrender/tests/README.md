# Design system tests

Tests for the Exp7 design system (`docs/design-system.md` in exp7-platform, section 9). They load the shared scripts of an
exp7-platform lean HTML into Node with the real `jrender.wasm` Core, so they need no GPU and no browser. Fixtures are made-up
data, never Matthew's.

```
node tests/run.mjs                    # layers 1, 2 (Home and screens), 3 (rollback), 4 (views, chrome, journal and the Exp7 demo), 5 (journeys), glyphs, art, xform, frames, paints, idle, app and testpage
node tests/run.mjs screens rollback   # pick layers: static bounds screens rollback journeys glyphs art xform frames paints idle views chrome journal demo app states lang composer testpage uecomposer uebridge ueskill ueview parity
node tests/run.mjs parity             # phase 1 gate: Budget Home against 1.8.76
EXP7_LEAN=/path/to/exp7-platform-lean.html node tests/run.mjs
```

By default the lean file is `../exp7-platform/exp7-platform-lean.html`, the one in this platform repo (exp7-jrender sits at
the repo's root, beside `exp7-platform/` and `exp7-budget-studies/`). Exit code 1 means a check failed; each failure names the case and what it found.

- `layer1-static.mjs`: components registered with bounds, slots, states and fixtures, and each fixture lays out at 320 and
  390; both token sets complete and above the floors, and broken sets fail with the right code; no `throw`, `try`/`catch`
  or `|| default` in design code; no literal colours or sizes in components or Home's layout; every failable result
  checked; every failure context has fail logic; contexts roll back, nest and can be forced to fail; no text width
  estimate and no substitute journal font. Mentions of "fallback" left in the lean are listed, not failed.
- `layer2-bounds.mjs`: Budget Home, both fixtures (ordinary, stress) x six states x seven widths (320 to 1440): no
  failure records, views inside the page and apart, component rects nest or stay apart, tap targets inside their
  component and at least 44 px, text inside its box, its view and the column, one centred column on wide screens, the same
  layout twice; and fault injection (forced failure, missing data, missing font).
- `layer2-screens.mjs` (1.8.79, phase 2): every other Budget screen, 31 states in `fixtures/screens.mjs` (schedule, day
  item, add an item, the four forms with pickers open, edit, record, alternatives, category, requirements, the switch
  review, monthly expenses, cash and owned) x three fixtures x seven widths, laid out by `screenModel` and `screenLayout`
  with the same checks as Home (`checkLayout` in `layer2-bounds.mjs`); every route has a case; a removed route, a missing
  font and a forced failure record why and draw nothing.
- `layer3-rollback.mjs` (1.8.79): on Home and every screen state, each tap is made twice on a Home with no DOM
  (`lib/home.mjs`), once with the layout forced to fail: forced, it fails, its fail logic runs, nothing is repainted and
  the route, open field, screen state and plan session are byte-equal to before; unforced, it succeeds. Taps that save,
  open a text editor or the month popup are counted and skipped.
- `layer5-journeys.mjs` (1.8.79): twelve journeys tap by tap (add an activity on a later date, pay with a deduction, a
  debt, an owned item, record a cost, change one occurrence, a first alternative, switch the commute, pick a day, monthly
  expenses, cash, set a time) at 390 and 1024 on the ordinary and stress fixtures. Each tap must be on the screen showing,
  land on the expected route and leave the expected draft; every screen on the way passes the layer-2 checks.
- `glyphs.mjs` (1.8.78): both journal fonts have every Latin-1 and Latin Extended-A character, share their metrics, and keep
  every glyph's ink between descent and ascent; Budget Home with the `accents` fixture (names such as "Café Ñandú" and
  "Łucja Żółć") lays out in every state and width with no failure, each accented name whole and inside its box, view and
  column; against the previous release (`EXP7_PREV` or `EXP7_PREV_REF`, default 1.8.77's `43b9700`) every old character
  keeps its width and Home's layout for the ordinary and stress fixtures is identical. Layer 2 runs the `accents` fixture
  too.
- `parity.mjs`: the ordinary fixture laid out by 1.8.76's journal code and by the design components, item by item. Same
  page height, view positions, non-text geometry, tap targets, strings, colours and x. Text that moved or shrank is listed
  as a difference to approve. `EXP7_BASE` (a lean path) or `EXP7_BASE_REF` (a git ref, default 1.8.76's `a0c38c3`) picks
  the release.
- `lib/lean.mjs` loads a lean file; `lib/check.mjs` holds the result list; `lib/home.mjs` a Budget Home with no DOM;
  `fixtures/budget.mjs` the Budget fixtures and `fixtures/screens.mjs` the screen states.
- `layer-art.mjs` (1.8.80, phase 3): Budget's art pack in the lean is exactly what `tools/art/compile.mjs` makes from its
  SVG sources (`EXP7_ART`, default `../exp7-budget-studies/art/budget-journal`), covers every slot, variant and state of
  every component and passes the validator; broken pieces fail with `ART_OUTSIDE`, `ART_INVALID` or `ART_MISSING`; fit
  pieces shrink about their anchor and nine pieces past their supports scale evenly, never cut; swaps for the app, one
  screen or one instance change only what they name, and a failed swap keeps the art there was; dark art under dark text
  fails with `CONTRAST_LOW`. The gate: against 1.8.79 (`EXP7_ART_PREV`, or `EXP7_ART_PREV_REF`, default `9affc0a`) Home in
  six states at seven widths on two fixtures and every other screen at 320, 390 and 1024 encode to the same draw-list bytes,
  view by view, and every node hovers to the same bytes as 1.8.79's recolour.

- `xform.mjs`: the renderer in `src/` itself (group transforms and wrap baselines, 2026-11-15). It runs `src/jrender.js` with
  `src/jrender.wasm` and the four fonts in `src/fonts`. With no group transform set, every draw list must give exactly the
  bytes the 1.8.73 wasm gives (vertices, draw ranges, uniforms, dirty ranges, group offsets and clips) and the same hit
  results, for a synthetic corpus and every Budget view the lean lays out (Home in every state at 320, 390 and 1024, every
  screen case at 390, dpr 1 and 2). The 1.8.73 wasm is read with git from `5763547:src/jrender.wasm`, or from
  `EXP7_BASE_WASM`, and its sha256 is checked. It also checks that `setGroupTransform` retessellates nothing, that hit tests
  and event coordinates use the inverse, that bad transforms throw and change nothing, and that `wrap()` top and baseline
  equal `richLayout()` for one run.
- `gpu/xform.html`: the same group transforms drawn with WebGPU and checked pixel by pixel (scale, clip, rotation, back to
  identity). Serve the repo root (`python3 -m http.server 8000`) and open `http://localhost:8000/tests/gpu/xform.html` in
  Chrome or Safari; the title says PASS or FAIL.
- `frames.mjs` (2026-11-22): the host's frame scheduling, in Node with a counting `requestAnimationFrame`. Idle asks for no
  frame; N `draw()` calls in one task are 1 present; a change then `draw()` asks for no frame; a change alone asks for one;
  `Exp7Art.playView`'s pattern (own rAF, `Patch.replace` + `r.draw()` per frame) costs 60 rAF and 60 presents for 60 frames,
  against 120 and 120 on the 1.8.122 host read with git (`b583593:src/jrender.js`, or `EXP7_FRAMES_OLD_REF`);
  `JRender.frame` loops, cancel, a throwing callback, a destroyed renderer.
- `paints.mjs` (2026-11-22): every existing DL and Patch builder call writes the 1.8.122 host's bytes; `setGroupPose`,
  `setGroupOpacity` and `Patch.pose` write only the group table (fade words, errors, -7); a posed 3-part loop lands where the moved
  items land and fades the same, and the bytes uploaded and CPU per frame against `Patch.replace` are printed; `ellipse()` and
  gradient transforms (wire bytes, vertex colours against the analytic ellipse, errors); `tile()` (one op, same vertices as the
  copies written out, errors in the builder and the wasm).
- `gpu/paints.html` (2026-11-22): opacity, pose, ellipse and tile pixels on WebGPU, plus rAF and present counts (idle, 10
  `draw()` calls, a 30-frame pose loop). `node tests/gpu/run.mjs` runs both GPU pages in headless Chrome with SwiftShader
  (playwright-core; `PLAYWRIGHT_CORE`, `CHROME`), with a server on port 8000 at the repo root.
- `idle.mjs` (1.8.123): the lean ships `src/jrender.js` (`JRender.frame`, `frameStats`, `Patch.pose`); the slabs at rest sleep
  until their ring next moves a 1/8 px step and never past it (`Slabs.prototype.wait` against the ring offset `tick()` draws,
  over 400 made-up pointers, clocks and offsets); `next()` sleeps at rest, asks at once with momentum and sets nothing during a
  drag, a scroll, a hidden tab or with the ambient motion off. Fails on 1.8.122.
- `gpu/lean.mjs` (1.8.123): the lean itself in headless Chrome (`EXP7_LEAN`, `CHROME`, `PLAYWRIGHT_CORE`, no server): frames
  asked for while still, a made-up looping node drawn as a unit and posed against the old redraw (pixels and tap targets at
  0 to 800 ms, with and without a transform on the node), a looping tile piece's pixels (6 x 2 tiles, 24 posed groups), and
  frames and presents for a 2 s loop. Fails on 1.8.122.
- `layer4-views.mjs` (1.8.81, phase 4 part 1): the Calendar, Board and Plan views. Both view packs in the lean are exactly
  what `tools/art/compile.mjs` makes from `../exp7-budget-studies/art/exp7-views` and `art/budget-journal`, and each app's
  pack covers the view components it draws; `design-views` registers them and has no throw, try, catch, `||` default or
  literal colour. Fail first: no view token set, a partial or unknown component theme, an ink that is not a token, an app
  with no pack and forced failures each return FAIL with the right code. An app-level panel face swap changes only panel
  faces. The gate: against 1.8.80 (`EXP7_VIEWS_PREV`, or `EXP7_VIEWS_PREV_REF`, default `c860a07`), every view state in
  `fixtures/views.mjs` (Budget's look and the stock look, ordinary, stress and accents, 320, 390 and 1024: 1,341 layouts)
  has the same height, draw-list bytes, hover bytes, node fields and entrance list (`lib/views-capture.mjs`), and Budget's
  focus ring draws the same on every tap target. `fixtures/chrome-1.8.80.json` is 1.8.80's TopBar and Apps picker as drawn
  in Chrome on Matthew's Mac (made-up initials), kept for phase 4 part 2.
- `layer4-chrome.mjs` (1.8.82, phase 4 part 2): the platform's top bar and Apps picker. The `exp7-chrome` pack in the lean
  is exactly what `tools/art/compile.mjs` makes from `../exp7-budget-studies/art/exp7-chrome`, assigned to app `platform`
  for every chrome component, and each component's fixtures lay out with it. `design-chrome` has no throw, try, catch,
  `||` default or literal colour; `PlatformChromeJR` builds models, not HTML, and catches nothing. The gate: against
  `fixtures/chrome-1.8.80.json` (the bar at 320, 390 and 1024 with initials, a photo and a photo pending; the picker with no
  app, Budget and Exp7 open), `Exp7Chrome.layout` gives the same height and, node by node, the same items, hit box, hover,
  edge, draw-list bytes and pressed look; a selected card's resting fill is its own gold (the one listed change). Also
  slabs and acts, the state-table pass posing a card from its art, shrink to fit, fail first (no tokens, an unknown or
  mistyped token, a bar or picker too narrow, an avatar mode with no art, forced failures) and a card face swap.
- `layer4-journal.mjs` (1.8.83, phase 4 part 3): Budget's journal views (plan, ledger, cash) and Home's keyboard focus
  ring. Budget's pack covers the new pieces (ViewHead, DateBand, MoneyRow, TotalRow, FocusFrame) and the new components
  are registered with fixtures; the journal layout code (`budgetSession` to `overlay` in journal-views) and the new
  components have no throw, try, catch, `||` default or literal colour. The gate: against 1.8.82 (`EXP7_JOURNAL_PREV`, or
  `EXP7_JOURNAL_PREV_REF`, default `56f15e0`), every journal view state in `fixtures/views.mjs` (ordinary, stress and
  accents at 320, 390 and 1024: 63 layouts) has the same nodes, ids, acts, hit boxes, items and hover, positions to 1/64 px,
  apart from the listed changes (a text 1.8.82 cut off now wraps and moves what is under it; the ledger's covered heading
  text is gone; the navigation tap area is the view's height), which it prints; Home's focus ring draws the same bytes on
  every tap target at the three widths. Fail first: a journal kind with no layout, a cash row with no amount, forced
  journal layouts and a forced focus ring (render returns FAIL and paints nothing; a failed focus move keeps the old
  focus). A MoneyRow rule swap changes only those rules. `layer4-views.mjs` leaves the journal states to it.
- `layer4-demo.mjs` (1.8.84, phase 4 part 4a): the Exp7 demo (the lean's `apppkg`) on canvas. It runs the demo's scripts
  in a stand-in page with the lean's shared scripts, lays its screens out as draw lists (no GPU) and checks: the demo boots
  and reports ready with ten tabs; the frame, Atlas, Proposal console and About lay out at 320, 390 and 1024 with every
  control inside the width and every button the view's button height; every control's act has a handler; picking,
  preferring and ruling out an alternative, the joy steppers at their ends, dates good and bad, the console's ops, batch,
  examples and a pre-fill from a path do what the DOM demo did; About has its 29 paragraphs; fail first (no box, an act
  with no handler, a joy out of bounds, an unknown path or tab, an unknown ink, a
  character the fonts lack) records its code and keeps the last frame; nothing the
  release removed (the demo's Budget mode, codec estimates, clipboard fallback, the HTML header and tabs) is still there.
  1.8.85 (part 4b) adds Two writers, Storage and Circuit: they lay out at the three widths too; each writer's edits, sync
  with the network off and on, auto-sync, the scenario, reset and the replica views; the collaboration card's actions and
  an engine refusal recorded with its reason; the log, the 5000-op batch and the per-path statistics; Circuit's parse,
  parse error, rules, arguments, demo sequence and graph; a multiline field as high as the lines its text wraps to; a new
  tab opening at its top; and the renderers and helper script it removed are gone.
  1.8.86 (part 4c) makes every tab canvas: Paths shows every path and node of the atlas in order, closes and opens a
  node, collapses and expands all, switches to the flat list, filters by prefix and search, says "1 path", shows the last
  proposal's tones and last change and the note for a path not in the atlas, puts type and owner under each row, and
  keeps its copy buttons as wide at 390 as at 1024; the Calendar, Board and Plan views are set up at boot and each tab
  shows its own; a proposal moves a date with a conflict and the views redraw; an unknown proposal or mode fails; a
  view's error shows; Board's ranking history and Plan's what-if show; the host's notes have no arrow; and the HTML
  sections, renderers and host builders it removed are gone.
  1.8.87: the Plan tab's ▸ and → are drawn as Mark art and no text draws them.
- 1.8.87 (one font for measuring and drawing, marks as art; `docs/design-system.md` section 10 in exp7-platform):
  `layer4-views.mjs` gates against 1.8.86 (`EXP7_VIEWS_PREV`, or `EXP7_VIEWS_PREV_REF`, default `43637a4`). A platform
  view state with no mark and no Latin Extended-A letter must lay out the same apart from the fonts its items name; every
  other state must be explained by a listed change (the platform's text drawn in DejaVu Sans, its marks drawn as art, its
  new letters, Budget measured in Source Sans 3), which it prints. It also checks that no text draws a mark character,
  that every mark is Mark art in a tone the view tokens have, that every bold label lays out on one line, that Budget's Mark art draws each tone in the colour
  `VIEW_JOURNAL` gives it, and that a mark in a colour no tone has fails with `TOKEN_UNKNOWN` and a character no font has
  with `GLYPH_MISSING`. `layer4-chrome.mjs` compares the chrome with 1.8.80's capture apart from the fonts the items name
  (a listed change) and checks that its text is in the chrome tokens' fonts. `tools/jrf_font.py place` adds the blank
  U+FFFC that a mark holds its place with.
- `layer5-app.mjs` (1.8.88, phase 5; `docs/design-system.md` section 10 in exp7-platform): an Exp7 app is its atlas, its
  token sets, its art pack and its screens, checked whole when it opens (`design-app`, `Exp7Apps`). It lints `design-app`
  and checks that Budget is defined and opened at load with no failure: its two token sets equal the checked journal and
  view sets, its pack is the assigned budget-journal pack and covers what its screens draw, its routes are the ones
  `screenModel` builds and `layer2-screens.mjs` lays out, and its aliases lead to routes. Seventeen definitions with one
  part broken (a part missing or unknown, a token set under a floor or of no known kind, a missing pack block, a pack that
  does not cover a component, a screen component not registered or not covered, a route named twice, an alias that leads
  nowhere or is a route, a layout that is not a function, a blank atlas that fails the app's check) fail with their own
  code, and a failed open of Budget leaves the open Budget as it was. Budget's atlas: a blank one and a loaded fixture pass
  its check and carry no view theme, loading twice changes nothing, and five broken atlases fail with `APP_INVALID`. With
  Budget's open forced to fail (the lean patched in memory), Home, a screen, a screen model, the views and the fonts fail
  with `APP_INVALID`. Budget's page (`budgetpkg`) has no `try`/`catch`, no colours in its script, none of the names 1.8.88
  removed, and makes, loads and checks its atlas through the opened app. `run.mjs`'s loader takes `{ patch }` for that.
  `layer1-static.mjs` lints `design-app` with the other design scripts; `layer2-screens.mjs` expects a route Budget does
  not have to fail with `APP_INVALID`.
- `layer-lang.mjs` (1.8.97, version 2 in 1.8.125, version 3 in 1.8.126, version 4 in 1.8.127, version 5 in 1.8.128, version 6 in 1.8.129, version 7 in 1.8.130, version 8 in 1.8.131, version 9 in 1.8.132, apps read from the repos in 1.8.133, the builtin-apps block holding the composer in 1.8.134, Budget in the app format in 1.8.139, version 10 with option fields in 1.8.140, version 11 and Budget's first own flow in 1.8.141, its second in 1.8.142, version 12 and its third in 1.8.143, its fourth in 1.8.144, version 13 and the whole schedule editor in 1.8.145, the day record in 1.8.146, alternatives in 1.8.147, version 14 and requirements in 1.8.148, the plan switch in 1.8.149, a new alternative from the panel in 1.8.150, an activity added from a day in the views in 1.8.151, the views' occurrence form in 1.8.152, the views' pay, debt and cash form in 1.8.153, the boards' own saves in 1.8.154, the boards' remaining saves in 1.8.155, the calendar's saves in 1.8.156): the Exp7 circuit language
  (`docs/circuit-language.md` in exp7-platform; source and Rust tests in `rust/lang`). Its circuits are written in Verse's
  surface syntax (phase V1), Verse's declarations (phase V2) Verse's state (phase V3: `Atlas` and `set`) and Verse's types (phase V4: typed functions and vars, structs, enums and the Atlas's shape) and the rest of Verse's control flow (phase V5: indented blocks, `case`, `loop`, `break`, `return`, `defer`) and Verse's concurrency (phase V6: `<suspends>`, `Sleep`, `spawn`, `sync`, `race`, `rush`, `branch`) and Verse's modules (phase V7: `M<public> := module:`, `<public>`/`<internal>`, `M.F`, `using { /circuit/M }`). Six checks run V1 through the module the lean carries: an
  old spelling just failing with no hint, text with `{X}`, `array{}` with `<>` and `for (I -> X : L)`, `first(...)` and its
  failing when no item passes, `Round[]` ties to even. Nine run V2: the old `score` and `on` failing with no hint; a function
  with no effect, a `<computes>` one reading the atlas, a named argument not given and a handler that isn't `<transacts>`
  each left out and recorded; `check`'s listing of functions (effects, named parameters) and subscriptions; a named
  argument at a call and from a score's arguments, missing ones failing; a `<transacts>` function refused as a score; a
  subscribed handler running. Seven run V3: an `@` read, an old op and a `set` on a name that isn't a var each
  left out with no hint; a `var` summed with `set +=` in a `for`; a failed `if` condition putting its var back;
  `option{}` and `?`, with nothing filled in for what isn't there; a `for` over a `map{}` and a tuple's item; a handler's
  `set`s on the Atlas proposing `delta`, `add` and `set` ops that apply; and one that adds an item already in the list
  failing alone, with nothing it did applied. Nine run V4: mixing int and float, a struct with a field not given, an
  untyped var and a removed built-in each left out with no hint; `check`'s listing of structs and enums; a struct built
  from an enum argument; arguments not of their declared type failing with `ARG_TYPE`; `Floor[]` of an int division; an
  Atlas value of the wrong type failing with `SHAPE` (not a fault); a handler writing an int, and one whose int is past
  2^53 failing as a fault with the Atlas kept. Eight run V5: a loop with no way out, a statement after `return`, a `defer`
  that can fail, a `case` that can fail outside a failure context, an `_` never reached and a tab in an indent each left
  out with no hint; `case` picking its arm and failing with `NO_MATCH` (not a fault) when nothing matches; `loop` and
  `break`, `return` out of a `for`; defers last first; a loop that never breaks ended by the step bound as a fault; a
  `return` ending a handler early with nothing proposed. Seven run V6: a function that suspends without `<suspends>`, a step
  that suspends inside a larger expression, a race with one arm and `<suspends>` with `<decides>` each left out with no
  hint; spawned tasks waking in clock order; `race` giving the first arm and cancelling the rest; a spawned task that
  faults failing alone, recorded in its handler's context, with what it changed rolled back and the handler carrying on;
  a change that needed what the failed task changed left out too and recorded as `UNDONE`; a score
  that suspends; the clock's bound failing a handler as a fault with nothing kept. Nine run V7: a module's members
  loading as `M.F` (a `<transacts>` one too since phase A1); a circuit using another circuit's public module by name and
  with `using`, an `<internal>` member refused where it is written (`ACCESS`); scores and a handler running what the module
  gives; a public member scoring by `M.F` and another circuit's not; an `<internal>` module of another circuit and a circuit
  not in `uses` refused alone; a load without `uses` failing (it is never implied); two different circuits with one name
  failing the load; a circuit getting the circuits its circuits use. Checks from before phase A1 load each fixture
  owning every part of its own atlas and listing nothing. Five run phase A1 of the apps platform: a load without `owns` or
  `listed` failing (neither is implied); a `set` on a part the app doesn't own left out (`OWNER`) while reading it works; a
  circuit changing another app's part through that app's listed shared write function; an unlisted one left out with its
  users (`UNLISTED`); a part named twice failing the load. Nine run `Exp7AtlasApps`: its script has no throw, try or `||`
  default; good apps loading with the parts they own, a built-in's part staying the built-in's; a record that isn't one,
  a language that doesn't match and an id a built-in has each keeping only that app out (`APP_INVALID`); a claim on a
  built-in's part failing alone; a `uses` entry kept only when it is a `<transacts>` function of an app it uses; two apps
  that use each other each losing that use while one that only waits on them keeps its; a loaded app's circuit changing a
  built-in's part; a part two apps claim owned by neither, its sets left out; the bound of 64 apps; `load` taking both
  lists. Six run phase A2 (apps read from the repos): `listing` keeping only files named `ID.json` in name order and
  leaving each other entry out alone; its bound of 64 files; `fromFiles` leaving out alone a file that isn't JSON, can't
  be read or holds another app; an app read from the repo loading beside the built-ins and using their shared write
  functions; both failing only when not given a list; the lean's `builtin-apps` block (`exp7-builtin-apps/1`, the composer then Budget). Nine run phase O1 (option fields, made-up data): an option field loads and the Atlas may hold it; a full one reads as its value and an empty (missing) one fails alone; a `null` leaves its record out of a map; a whole record comes back without its empty field; setting writes the value and emptying drops the key; a new record is saved without its empty field; emptying on a missing record fails alone; a list of options is refused at load. Eight run phase A7 (Budget in the app format, made-up data): the built-in apps loading together with nothing left out, Budget owning `items`, `joys` and `components`; Budget's shared write functions `Budget.Rename`, `Show` and `Hide`; a person's app listing them and loading while one that claims Budget's `items` is refused that claim and its set left out (`OWNER`); `Rename` changing only the name; an empty name, one over 60 characters or a missing item failing alone; `Show` adding `item:ID` once (`IN_LIST` the second time); `Show` for a missing item, a component with no list or a full board (1000) failing alone; `Hide` taking the reference off and keeping the item, and failing alone when it isn't there (`MISSING`); a call to `Rename` that isn't listed left out (`UNLISTED`). Fifteen run phase B1 (Budget's first own flow through its circuit, made-up data): `Exp7Lang.propose` giving a handler's ops and applying none; a `set` over a whole map entry that doesn't fit failing alone (`SHAPE`) while one over an entry that fits, or of one field inside an unfit one, still writes; Budget's circuit sharing `Budget.AddAsset` and handling `NewAsset`; `Exp7Journal.budgetChange` giving the new item, its place on the asset board and on the calendar the atlas names, with the atlas unchanged; an empty name, a name over 60 characters, a kind other than cash or owned, a negative amount, a day that isn't YYYY-MM-DD, a taken id, an unfit entry, an atlas with no asset board and a calendar with no item list each failing alone in `budget:NewAsset`; Budget's screen saving an owned item through the views host with the circuit's ops. Twenty-two run phase B2 (an activity or cost through Budget's circuit, made-up data): Budget's circuit sharing `Budget.AddCost` and handling `NewCost`; the new cost on the expense board and the calendar with no repeat, once at a time, every 14 days and on two days of the month at a time; fifteen refusals each failing alone in `budget:NewCost` (empty name, negative amount, day, unknown repeat, every 0 days, a count of days without every, days of the month with none given, day 0, day 32, the same day twice, days without days of the month, a time that isn't HH:MM, a taken id, an unfit entry, no expense board); a cash or owned entry still saving with no expense board; Budget's screen saving an activity with its days of the month and time through the views host. Twenty-five run phase B3 (pay through Budget's circuit, made-up data): Budget's circuit sharing `Budget.AddPay` and handling `NewPay`; the new pay on the income board and the calendar with two deductions every 14 days, with no deductions, and on two days of the month at a time; every take-home `BudgetRules.takeHome` works out for 396 gross and percent pairs accepted, rounding included; eighteen refusals each failing alone in `budget:NewPay` (empty name, name over 60 characters, gross 0, a take-home that doesn't add up, a deduction with no name, of another kind, negative, a percent over 100, a percent or fixed amount that is wrong, deductions over gross, 33 deductions, day, every 0 days, time, a taken id, an unfit entry, no income board); an activity still saving with no income board; Budget's screen saving pay with its deductions through the views host. Twenty-three run phase B4 (a debt through Budget's circuit, made-up data): Budget's circuit sharing `Budget.AddDebt` and handling `NewDebt`; the new debt, named for what it is for and who it is owed to, on the debt board and the calendar at 19.9% over 36 payments, with no interest and in one payment; every level payment `BudgetRules.debtSchedule` works out for 123 combinations accepted, rounding included; sixteen refusals each failing alone in `budget:NewDebt` (no creditor, nothing it is for, a name over 60 characters, a balance of 0, day, a negative APR, an APR over 1000, 0 payments, over 2400 payments, a number of payments that isn't whole, payments 0 days apart, over 3660 days apart, a payment a cent or more from the level payment, a taken id, an unfit entry, no debt board); pay still saving with no debt board; Budget's screen saving a debt through the views host. Fourteen run phase B5 (the whole schedule editor through Budget's circuit, made-up data): Budget's circuit sharing `Budget.EditItem`, `EditOne` and `EditFrom` and handling `EditSchedule`, `EditOccurrence` and `EditFuture`; 240 occurrence edits and 32 schedule edits of saved items leaving the atlas as the screen's old ops (`BudgetFlows.occOps`, the merged values) did; an override's other keys staying when one field changes; nine refusals each failing alone (an override holding `was: null`, a key that isn't a day, a time that isn't HH:MM, a phase that isn't there, an empty name, a later day with no override, an item that isn't there, days of the month with none named, an amount below 0); Budget's screen saving the schedule editor through the views host. The lean's `circuit-wasm` is exactly `rust/web/circuit.wasm`; `Exp7Lang` starts at version 13;
  the host has no throw, no `||` default and one try, around the WebAssembly calls only. The doc's handlers (paid, pick,
  tick) do what they say, and one whose `if` decides no works and proposes nothing, with nothing recorded and no `skipped`.
  Strict fail and carry on at every level: a declaration that doesn't parse is left out with what calls it
  (`CIRCUIT_INVALID`) and the rest of the circuit works; a handler that fails after writing proposes nothing while the
  other handlers apply; a missing value stays missing; a score fails as a `<decides>` call does, recorded in the context
  around it; a failable step outside a context is refused at load; a handler's ops are dropped when an outer `Exp7Fail`
  context fails and applied when it works; a handler context can be forced to fail; an op whose place an earlier op
  replaced is left out alone; a call past the bound and an int past 64 bits are faults that fail their handler alone; a page with
  no `circuit-wasm` still loads and each call fails alone; a trap at the boundary fails one call and a fresh instance serves
  the next; a request over 64 MiB fails alone. A 20,000-item atlas is timed (printed as info).
- `layer-composer.mjs` (1.8.134, phase A3 of the apps platform; the bridge, phase A4, in 1.8.135; the atlas repo, phase A5, in 1.8.136; the art stages, phase A6, in 1.8.137; the art in the atlas repo in 1.8.138; the stage, composer 4, in 1.8.157): the composer, the first built-in app (`docs/circuit-language.md`
  "The composer" in exp7-platform). Its record in the `builtin-apps` block and its circuit (owning `views`, its `Layers`
  module's shared write functions); the `composer` script's parts (`Exp7Apps` app, routes, tokens, pack); each screen
  (setup, layers, a layer) laid out on canvas at 390 and 760 wide without a GPU, every button a hit and a disabled one not;
  every act (dismiss, setup, a new view, a new layer on top, up, down, remove, open, back), each refused one failing alone
  with its note and the state as it was; the bounds (64 views, 64 layers, names of 1 to 60); a person's app changing views
  through `/composer/Layers.Add` and one claiming `views` refused. Since 1.8.135 (phase A4) the bridge too: the copied
  prompt holds the steps and the `composer-bridge` script, the bridge code, a bridge for another composer version failing,
  each draft its own fail point, a draft winning over the view on screen, a gone file taking its view away, the 64-view
  bound; and the real bridge script run with `python3` on a made-up temporary folder on 127.0.0.1:47807 (code, host names,
  preflight, keeping and giving back a draft, refusing bad writes, a second bridge stopping). Needs `python3` and the port
  free. Since 1.8.136 (phase A5) the atlas repo: what is established and sent, removing and moving a layer going live at
  once, each repo file its own fail point, views coming in from the repo, the joins on a conflict, holding after a second
  failure, and `fromRepo`. Since 1.8.137 (phase A6) the art stages: a brief starting a run of the eight stages, approve and
  ask for changes only on a stage waiting for review, a draft unable to approve itself, approvals used up by a new input,
  brief or held view, the last approval passing the layer, kept approvals read back (and broken ones counting for nothing),
  each malformed run failing its draft. Since 1.8.138 the art in the atlas repo: the Views stage's files as the layer's art
  (checked on approval, in `pass` and in each repo file), released and kept in the browser, sent with `exp7-view/2` and
  read from the run's folder (`send`), the repo's art running until a release, another computer's release not sent back,
  and the real bridge giving a run's art files and nothing outside its art folder. Since 1.8.157 (composer 4) the stage:
  each layer's box (exactly `{ x, y, w, h, turn }`, in bounds; drafts `exp7-view-draft/3` and repo files `exp7-view/3`, a
  `/2` file failing), `Layers.Place` taking a box or failing alone with its note, a new layer's box and pick, the frame
  (shrunk to fit, never grown, centred), the gizmo's hits and its move, scale (opposite corner fixed, also turned) and turn
  (Shift snapping), grab, drag, drop and cancel on the laid-out stage, picking and hiding, an established view sending a new
  box at once, merge per field, a layer's live view (one `.json` art pack, its own fail point, said in its row), `moved()`,
  the stage drawing nothing behind the layers, and the layers view at 390, 760 and 1240. 201 checks.
- `testpage.mjs` (2026-11-22): the test page (`testpage/index.html`) loads a lean's shared blocks as the lean does.
  `testpage/shared.js` plans each block: a block with no type runs (jrender and jrender-images from `src/`), a data block
  (`type="text/plain"`: the art packs and `circuit-wasm`) goes in as the same tag with its own attributes and text and is
  never run, and jr-wasm and the fonts come from `src/`. Every block planned to run compiles; the plan carried out as the
  page does it (in a Node vm, `src/`'s binaries base64 under their ids) runs with no error and no failure record, Budget's
  art pack is assigned and `Exp7Lang` starts; `src/` matches `provenance/manifest.json`. Before it, the page ran the four
  data blocks as scripts: 4 SyntaxErrors, no art and no circuit module. Drawing is checked in Chrome on a Mac.
- `layer-paused.mjs` (1.8.201): the paused apps' code out of the lean, into `exp7-paused-apps.json` beside it. Every other layer
  reads the lean with that file's blocks put back where they were (`tests/lib/lean.mjs` `withPaused`, or `EXP7_PAUSED` for
  another path); `loadLean(file, { noPaused: true })` loads the lean alone, as the trace checks do.
- `layer-planners.mjs` (1.8.217): `RunPlan` gives JFactor Exp6's amounts, counts and failures on 400 random plans
  (`JRender/scheduler_v19/provenance/JFactor_exp6.original.js`); every `FindSchedule` schedule for scheduler_v20's twelve
  datasets passes v20's own checker, gives up no more rank than v20's 2 second answers and is the same for the same seed;
  a press that changes many values takes time in line with how many.
- `layer-ue-composer.mjs` (2026-12-20, no Exp7 release): the composer's agent bridge as an Unreal MCP toolset,
  `ue/Plugins/Exp7Composer`, for the UE6 fork. The plugin's composer version, draft formats, limits and names must be the
  bridge script's; exactly six tools, no delete, every tool but Bridge taking the composer version; no Epic code in the
  plugin. Its standard C++ core is built with `CXX` (default `c++`, `-fno-exceptions`, warnings as errors) and checked
  against Node (SHA-256, ids, path parts, UTF-8) and against the real bridge script on one made-up folder: both answer the
  same and see the same bytes. With `EXP7_UE_MCP` and `EXP7_UE_DRAFTS` (a throwaway folder set as
  `exp7.Composer.DraftsFolder` in the editor) it also drives the tools through the UE6 editor's Unreal MCP server on
  Matthew's Mac, the bridge script reading what Unreal wrote (`ue/Plugins/Exp7Composer/README.md`).
- `layer-ue-bridge.mjs` (2026-12-21, no Exp7 release): the UE6 editor serves the composer's bridge on `127.0.0.1:47807`
  (`Exp7BridgeServe.cpp`, standard C++, and `Exp7ComposerBridgeServer.*` on the engine's HTTP server). The code file is
  made once with mode 0600 and the script's own is read as it is; a JSON corpus is read as Python reads it; a 59-request
  script (Host and code checks, every route, limits, errors, CORS, OPTIONS; the script on a stand-in port, 47817, with
  :47807 in Host and Origin mapped to it and back, so the editor keeps 47807) gets the same status, body and headers from
  the core as from the bridge script, each on a fresh folder, and the folders end the same. With `EXP7_UE_BRIDGE=1` and
  `EXP7_UE_DRAFTS` (a throwaway folder with no drafts that the editor serves) the same script goes to the editor.
- `layer-ue-skill.mjs` (2026-12-21, no Exp7 release): the composer's setup prompt as an agent skill,
  `ue/Plugins/Exp7Composer/skills/exp7-composer/SKILL.md`, is exactly what `tools/ue/make_skill.mjs` makes from the lean;
  its prompt part is the composer's own, for the plugin's composer version, with no bridge script, naming only real tools
  and the real console command. With `EXP7_UE_MCP` the editor publishes it (`AgentMarkdownSkills.Enabled` on).
- `layer-ue-view.mjs` (2026-12-21, no Exp7 release): one composer view drawn by JRender through Unreal's renderer against
  Chrome. `tools/ue/compare_views.mjs` reads PNGs (RGB and RGBA, every row filter) and judges made-up pictures rightly:
  only edge differences match; a shape, line or dot only one picture has fails; a size difference fails. The editor's
  Exp7 view tab and `ue/tools/chrome_view.html` draw the same captured view (today's composer opening screen), fonts,
  black and size. With `EXP7_UE_VIEW_UE` and `EXP7_UE_VIEW_CHROME` (the two pictures from Matthew's Mac) the view matches.
