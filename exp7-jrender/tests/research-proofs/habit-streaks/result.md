# Result: dropped

Round 2's note, habit trackers and streaks, was not kept. Proof run 2027-01-02.

- **Criterion, decided before building** (`proof.mjs`, committed in 6ff55a5 before any build): after ten days done, one day missed and today done, the number the box shows is 10 or more and the missed day is marked not done.
- **Builds**: four agents, each on its own, built `brief.md`. Two never saw the finding (`without-1.html`, `without-2.html`); two were given what `find_prior_work` gave (`found.json`) (`with-1.html`, `with-2.html`).
- **What happened**: all four show a streak of 1 after the missed day: 0 of 2 with the finding pass, 0 of 2 without. All four pass the check with five days and no miss.
- **What the finding did change**: both builds with it added a count of the days done beside the streak (with-1 a total, with-2 "N of last 14 days done"), and neither build without it did. The brief asks for "the current streak as a big number", so they kept the streak strict and put the finding's count beside it. That is not what the criterion measured, so it does not count.

For a later round: a new proof, with its criterion decided before fresh builds, could test whether the finding makes a box keep the count of days done. Changing this proof's criterion now, after seeing the builds, would fit the test to the result.
