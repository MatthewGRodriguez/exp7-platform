/* Proof for research round 11 (typed money amounts), decided before anything was built (2027-01-02).
 * The same brief (brief.md) is built by agents who never saw the finding (without-N.html) and by agents given find_prior_work's answer (with-N.html, the answer in
 * found.json). A build passes when the scenario passes. The finding is kept only when more builds with it pass than builds without it.
 * Criterion, in words: amounts typed as people write them ("1,200.50", "$4.25", "950") are all taken, as those amounts. */
const ADD = [['Laptop', '1,200.50'], ['Coffee', '$4.25'], ['Rent', '950']];
export default {
  finding: 'docs/research/2027-01-02-typed-amounts.md',
  topic: 'typed money amount field commas currency sign',
  decided: '2027-01-02',
  criterion: 'Adding Laptop "1,200.50", Coffee "$4.25" and Rent "950" gives 3 items in #list and a #total that reads 2154.75 (its digits and dot).',
  scenarios: [
    { name: 'three amounts as people type them', data: {},
      check: ({ doc }) => {
        const w = doc.defaultView, $ = s => doc.querySelector(s);
        if (!$('#name') || !$('#amount') || !$('#add') || !$('#list') || !$('#total')) return 'a named part is missing';
        for (const [name, amount] of ADD) {
          for (const [el, v] of [[$('#name'), name], [$('#amount'), amount]]) { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); }
          $('#add').click();
        }
        const items = $('#list').querySelectorAll('li').length, total = $('#total').textContent.replace(/[^0-9.]/g, '');
        return items === 3 && Number(total) === 2154.75 ? null : items + ' items, total ' + JSON.stringify($('#total').textContent.trim());
      } }
  ]
};
