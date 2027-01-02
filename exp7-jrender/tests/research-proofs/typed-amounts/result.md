# Result: kept

Round 11's note, typed money amounts, is kept. Proof run again by the research task on 2027-01-02, after the hourly round's own run (0 of 3 without, 3 of 3 with).

- **Criterion, decided before building** (`proof.mjs`, committed in 55d895b before any build): adding Laptop "1,200.50", Coffee "$4.25" and Rent "950" gives 3 items and a total of 2154.75.
- **Builds**: six agents, each on its own, built `brief.md`, which says nothing about number formats. Three never saw the finding (`without-1.html` to `without-3.html`); three were given what `find_prior_work` gave (`found.json`).
- **What happened**: 3 of 3 with the finding pass, 0 of 3 without.
  - without-1 and without-2 take only "950": their check for a valid amount allows digits and a dot and nothing else, so "1,200.50" and "$4.25" are turned away.
  - without-3 takes "1,200.50" and "950" and turns away "$4.25".
  - All three with the finding take out commas, currency signs and spaces before reading the number, and still turn away what is not a number.
- **Harness, changed after the builds and the same for all six**: jsdom has no `ResizeObserver`, `scrollIntoView` or canvas text measuring, which boxes use to fit their text. Before these were stood in for, those calls threw and hid the result (1 of 3 against 0 of 3). The stand-ins do nothing but let the page run; the criterion is as committed.
- **Not tested**: a real browser. jsdom empties a `type="number"` field holding "1,200.50" as Chrome does, but no build here used one.
