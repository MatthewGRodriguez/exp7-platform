/* Proof for research round 3 (monthly due dates on the 29th to 31st), decided before anything was built (2027-01-02).
 * The same brief (brief.md) is built by agents who never saw the finding (without-N.html) and by agents given find_prior_work's answer (with-N.html, the answer in
 * found.json). A build passes when the scenario passes. The finding is kept only when more builds with it pass than builds without it.
 * Criterion, in words: a bill due on the 31st has a due date in every month, on the month's last day when the month is shorter, and goes back to the 31st after. */
const WANT = ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30'];
export default {
  finding: 'docs/research/2027-01-02-monthly-due-dates.md',
  topic: 'monthly bill due date 31st short month',
  decided: '2027-01-02',
  criterion: 'The six .due texts, in order, are exactly ' + WANT.join(', ') + '.',
  scenarios: [
    { name: 'rent due on the 31st', data: {},
      check: ({ doc }) => {
        const got = [...doc.querySelectorAll('.due')].map(e => e.textContent.trim());
        return got.length === 6 && got.every((t, i) => t === WANT[i]) ? null : 'it shows ' + (got.length ? got.join(', ') : 'no .due');
      } }
  ]
};
