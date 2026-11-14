# Design system tests

Tests for the Exp7 design system (`docs/design-system.md` in exp7-platform, section 9). They load the shared scripts of an
exp7-platform lean HTML into Node with the real `jrender.wasm` Core, so they need no GPU and no browser. Fixtures are made-up
data, never Matthew's.

```
node tests/run.mjs                    # layer 1 (static), layer 2 (bounds) and glyphs
node tests/run.mjs parity             # phase 1 gate: Budget Home against 1.8.76
EXP7_LEAN=/path/to/exp7-platform-lean.html node tests/run.mjs
```

By default the lean file is `../exp7-platform/exp7-platform/exp7-platform-lean.html`, an exp7-platform checkout next to this
one. Exit code 1 means a check failed; each failure names the case and what it found.

- `layer1-static.mjs`: components registered with bounds, slots, states and fixtures, and each fixture lays out at 320 and
  390; both token sets complete and above the floors, and broken sets fail with the right code; no `throw`, `try`/`catch`
  or `|| default` in design code; no literal colours or sizes in components or Home's layout; every failable result
  checked; every failure context has fail logic; contexts roll back, nest and can be forced to fail; no text width
  estimate and no substitute journal font. Mentions of "fallback" left in the lean are listed, not failed.
- `layer2-bounds.mjs`: Budget Home, both fixtures (ordinary, stress) x six states x seven widths (320 to 1440): no
  failure records, views inside the page and apart, component rects nest or stay apart, tap targets inside their
  component and at least 44 px, text inside its box, its view and the column, one centred column on wide screens, the same
  layout twice; and fault injection (forced failure, missing data, missing font).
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
- `lib/lean.mjs` loads a lean file; `lib/check.mjs` holds the result list; `fixtures/budget.mjs` the Budget fixtures.
