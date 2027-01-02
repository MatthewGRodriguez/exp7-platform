/* Proof for research round 14 (percent shares that add up to 100), decided before anything was built (2027-01-02).
 * The same brief (brief.md) is built by agents who never saw the finding (without-N.html) and by agents given find_prior_work's answer (with-N.html, the answer in
 * found.json). A build passes when the scenario passes. The finding is kept only when more builds with it pass than builds without it.
 * Criterion, in words: the four percents shown add up to exactly 100, and each is within 1 of its exact share (31.82 three times, 4.55). */
const EXACT = { Rent: 700 / 2200 * 100, Groceries: 700 / 2200 * 100, Transport: 700 / 2200 * 100, Fun: 100 / 2200 * 100 };
export default {
  finding: 'docs/research/2027-01-02-percent-shares.md',
  topic: 'percent shares add up to 100 rounding breakdown',
  decided: '2027-01-02',
  criterion: 'The .pct of the four [data-category] rows, read as whole numbers, add up to exactly 100, and each is within 1 of its exact share.',
  scenarios: [
    { name: 'three equal shares and a small one', data: {},
      check: ({ doc }) => {
        const got = {};
        for (const row of doc.querySelectorAll('[data-category]')) { const p = row.querySelector('.pct'); if (p) got[row.getAttribute('data-category')] = p.textContent.trim(); }
        const names = Object.keys(EXACT); if (names.some(n => got[n] === undefined)) return 'rows found: ' + JSON.stringify(got);
        const nums = names.map(n => (/^(\d+)\s*%?$/.exec(got[n]) || [])[1]); if (nums.some(x => x === undefined)) return 'not whole percents: ' + JSON.stringify(got);
        const sum = nums.reduce((a, x) => a + Number(x), 0), far = names.filter((n, i) => Math.abs(Number(nums[i]) - EXACT[n]) >= 1);
        return sum === 100 && !far.length ? null : 'shows ' + nums.join(' + ') + ' = ' + sum + (far.length ? '; too far: ' + far.join(', ') : '');
      } }
  ]
};
