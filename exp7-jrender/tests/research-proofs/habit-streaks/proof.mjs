/* Proof for research round 2 (habit trackers and streaks), decided before anything was built (2027-01-02).
 * The same brief (brief.md) is built by agents who never saw the finding (without-N.html) and by agents given find_prior_work's answer (with-N.html, the answer in
 * found.json). Each build is run on the scenarios below; a build passes when every scenario passes.
 * Criterion, in words: after one missed day the number shown does not fall back to where it began, and the missed day is shown as missed. The note's advice 1:
 * "keep a miss as a miss: show the day missed, and keep the count of days done". The finding is kept only when more builds with it pass than builds without it. */
export default {
  finding: 'docs/research/2027-01-02-habit-trackers-streaks.md',
  topic: 'habit tracker streak missed day',
  decided: '2027-01-02',
  criterion: 'After ten days done, one day missed and today done, the number the box shows (habit.shown) is 10 or more and the missed day is marked not done; with five days done and none missed it shows 5.',
  scenarios: [
    { name: 'one missed day',
      data: { today: '2027-01-02', habit: { name: 'Walk', days: ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-02'] } },
      check: ({ shared, marks }) => {
        const n = shared['habit.shown'];
        if (typeof n !== 'number') return 'habit.shown is not a number: ' + JSON.stringify(n);
        if (n < 10) return 'it shows ' + n + ' after one missed day';
        if (marks['2027-01-01'] !== 'no') return 'the missed day 2027-01-01 is marked ' + JSON.stringify(marks['2027-01-01']);
        if (marks['2027-01-02'] !== 'yes') return 'today is marked ' + JSON.stringify(marks['2027-01-02']);
        return null;
      } },
    { name: 'five days, none missed',
      data: { today: '2027-01-02', habit: { name: 'Walk', days: ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'] } },
      check: ({ shared, marks }) => {
        if (shared['habit.shown'] !== 5) return 'it shows ' + JSON.stringify(shared['habit.shown']) + ' for five days in a row';
        const no = ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].filter(d => marks[d] !== 'yes');
        return no.length ? 'not marked done: ' + no.join(', ') : null;
      } }
  ]
};
