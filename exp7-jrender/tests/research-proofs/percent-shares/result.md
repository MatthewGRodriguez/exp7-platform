# Result: kept

Round 14's note, percent shares that add up to 100, is kept. Proof run again by the research task on 2027-01-02, after the hourly round's own run (0 of 3 without, 3 of 3 with).

- **Criterion, decided before building** (`proof.mjs`, committed in 85906f5 before any build): the four whole percents shown add up to exactly 100, and each is within 1 of its exact share (31.82 three times, 4.55). The checker was tried first: per-row rounding fails (101), largest remainder passes.
- **Builds**: six agents, each on its own, built `brief.md`, which says nothing about adding up to 100. Three never saw the finding; three were given what `find_prior_work` gave (`found.json`).
- **What happened**: 2 of 3 with the finding pass, 0 of 3 without.
  - All three without it show 32 + 32 + 32 + 5 = 101.
  - with-1 and with-3 show 32 + 32 + 32 + 4 = 100.
  - with-2 never drew its rows: it tries to add a property to `exp7`, which is frozen, on the platform as in the test. That failure has nothing to do with the finding, and it counts against the finding all the same.
- **Not tested**: a real browser.
