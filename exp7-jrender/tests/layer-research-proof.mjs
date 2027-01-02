/* Layer researchproof (Matthew 2027-01-02, on the research rounds: proof, "I'm not going to accept that pr without 2"): a research finding stays in docs/research only
 * when building with it changed the result for the better. Each proof is a folder of tests/research-proofs/:
 *   proof.mjs        decided before anything is built: finding (its file in docs/research), topic, criterion in words, and scenarios, each with the shared data
 *                    the box starts with and check({ shared, doc }) -> null, or why it failed (doc: the page, once the box has settled)
 *   brief.md         the brief every build was made from, the same for all
 *   found.json       what find_prior_work gave for the topic, as the builds with the finding were given it
 *   without-N.html   built by agents who never saw the finding; with-N.html: by agents given found.json. The same number of each, 2 to 8
 * Each build runs in jsdom with a stand-in for exp7 (get, set, watch, on, send, page, show, ask, box), once a scenario, with nothing of the network; it passes when
 * every scenario passes. What fails in one build or one scenario fails alone: the rest still run. The finding is kept when more builds with it pass than without it.
 * A proof whose finding was not kept stays, as the record of why its note is not in docs/research; the test checks that it still does not keep it.
 * Every note in docs/research but README.md and the two of round 1, which came before this rule, must be the finding of a proof that kept it.
 * Bounds: a build 1 MiB at most, 2 seconds to load and 300 ms to settle a scenario, 20 proofs. */
import { Checks } from './lib/check.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MCP_DIR } from './layer-composer-mcp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), PROOFS = path.join(HERE, 'research-proofs'), REPO = path.resolve(HERE, '../..');
const BEFORE_PROOFS = ['README.md', '2027-01-02-finding-prior-work.md', '2027-01-02-set-structures-review.md'];
const MOST_PROOFS = 20, BUILD = 1048576, WAIT = 2000, SETTLE = 300, FEWEST = 2, MOST_BUILDS = 8;

/* run(JSDOM, html, data, check) -> null when the check passes on the box once it has settled, or why not. check({ shared, doc }) sees the shared data and the page */
async function run(JSDOM, html, data, check) {
  const shared = JSON.parse(JSON.stringify(data)), watch = {}, errors = [];
  const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const exp7 = { box: 'box1', get: k => copy(shared[k]),
    set: (k, v) => { if (v === undefined) delete shared[k]; else shared[k] = copy(v); (watch[k] || []).forEach(f => { try { f(copy(shared[k])); } catch (e) { errors.push(e.message); } }); },
    watch: (k, f) => { (watch[k] ||= []).push(f); try { f(copy(shared[k])); } catch (e) { errors.push(e.message); } },
    on: () => {}, send: () => {}, page: () => {}, show: () => {}, ask: async () => ({ why: 'not in this test' }) };
  let dom;
  try {
    dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://box.invalid/',
      beforeParse(w) { Object.defineProperty(w, 'exp7', { value: Object.freeze(exp7) }); w.addEventListener('error', e => errors.push(e.message)); w.fetch = () => Promise.reject(new Error('no network in a box'));
        /* browser parts jsdom lacks, that a box may use to fit itself: they observe nothing here, since jsdom lays nothing out */
        w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
        w.Element.prototype.scrollIntoView = function () {};
        /* a canvas measures text as 0.6 em a character, the one use a box makes of it to fit text; it draws nothing */
        w.HTMLCanvasElement.prototype.getContext = function (kind) { if (kind !== '2d') return null; const c = { font: '10px sans-serif', canvas: this, measureText: t => ({ width: String(t).length * 0.6 * (parseFloat(c.font.match(/([\d.]+)px/)?.[1]) || 10) }) };
          for (const f of ['fillText', 'strokeText', 'fillRect', 'clearRect', 'strokeRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'fill', 'stroke', 'save', 'restore', 'scale', 'translate', 'rotate', 'setTransform']) c[f] = () => {}; return c; };
        if (!w.matchMedia) w.matchMedia = q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }); } });
  } catch (e) { return 'it did not load: ' + e.message; }
  const w = dom.window;
  /* settled: loaded, and SETTLE ms for frames and timers, within WAIT */
  await Promise.race([new Promise(ok => w.document.readyState === 'complete' ? ok() : w.addEventListener('load', ok)), new Promise(ok => setTimeout(ok, WAIT))]);
  await new Promise(ok => setTimeout(ok, SETTLE));
  let why = errors.length ? 'it failed: ' + errors[0] : null;
  if (!why) { try { why = check({ shared, doc: w.document }); } catch (e) { why = 'the check failed: ' + e.message; } }
  w.close(); return why;
}

export async function layerResearchProof() {
  const C = Checks('researchproof');
  const req = createRequire(path.join(MCP_DIR, 'package.json'));
  let JSDOM; try { ({ JSDOM } = req('jsdom')); } catch { C.ok('jsdom is installed, in exp7-composer-mcp', false, 'run npm ci in ' + MCP_DIR); return C; }
  const names = fs.existsSync(PROOFS) ? fs.readdirSync(PROOFS, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort() : [];
  C.ok('there are proofs, ' + MOST_PROOFS + ' at most', names.length > 0 && names.length <= MOST_PROOFS, names.join());
  /* the harness itself: two made-up boxes, one that gets the check right and one that does not; it must tell them apart */
  { const box = n => '<!doctype html><body><p id=out></p><script>exp7.set("shown",' + n + ');document.getElementById("out").textContent=String(' + n + ');</script>';
    const check = ({ shared, doc }) => shared.shown === 3 && doc.getElementById('out').textContent === '3' ? null : 'shows ' + shared.shown;
    C.ok('the harness passes a box that meets its check and fails one that does not', await run(JSDOM, box(3), {}, check) === null && await run(JSDOM, box(2), {}, check) !== null); }
  const kept = new Set();
  for (const name of names.slice(0, MOST_PROOFS)) {
    const dir = path.join(PROOFS, name), at = f => path.join(dir, f);
    let P; try { P = (await import(pathToFileURL(at('proof.mjs')).href)).default; } catch (e) { C.ok(name + ': proof.mjs reads', false, e.message); continue; }
    const whole = P && typeof P.finding === 'string' && typeof P.topic === 'string' && typeof P.criterion === 'string' && /^\d{4}-\d\d-\d\d$/.test(P.decided || '') && Array.isArray(P.scenarios) && P.scenarios.length > 0 && P.scenarios.every(s => s.name && s.data && typeof s.check === 'function');
    if (!C.ok(name + ': the proof says its finding, topic, criterion, day and scenarios', whole, JSON.stringify(P && Object.keys(P)))) continue;
    if (!C.ok(name + ': its brief and what find_prior_work gave are there', fs.existsSync(at('brief.md')) && fs.existsSync(at('found.json')) && (() => { try { return !!JSON.parse(fs.readFileSync(at('found.json'), 'utf8')).found; } catch { return false; } })())) continue;
    if (!C.ok(name + ': its finding is named as a note of docs/research', /^docs\/research\/[^/]+\.md$/.test(P.finding), P.finding)) continue;
    const there = fs.existsSync(path.join(REPO, P.finding));
    const builds = side => fs.readdirSync(dir).filter(f => new RegExp('^' + side + '-\\d+\\.html$').test(f)).sort();
    const without = builds('without'), withIt = builds('with');
    if (!C.ok(name + ': as many builds with it as without, ' + FEWEST + ' to ' + MOST_BUILDS + ' each', without.length === withIt.length && without.length >= FEWEST && without.length <= MOST_BUILDS, without.length + ' without, ' + withIt.length + ' with')) continue;
    const passed = { with: 0, without: 0 }, said = [];
    for (const [side, files] of [['without', without], ['with', withIt]]) for (const f of files) {
      const html = fs.readFileSync(at(f)); if (html.length > BUILD) { said.push(f + ': over 1 MiB'); continue; }
      const fails = [];
      for (const s of P.scenarios) { const why = await run(JSDOM, html.toString('utf8'), s.data, s.check); if (why) fails.push(s.name + ': ' + why); }
      if (!fails.length) passed[side]++; said.push(f + ': ' + (fails.length ? fails.join('; ') : 'passes'));
    }
    const keep = passed.with > passed.without, tally = passed.with + ' of ' + withIt.length + ' with the finding against ' + passed.without + ' of ' + without.length + ' without';
    if (keep) kept.add(P.finding);
    C.info(name, (keep ? 'kept: ' : 'dropped: ') + tally + '. ' + said.join(' | '));
    /* a note stays only when its proof kept it; a proof that did not keep it stays as the record of why the note is not there */
    if (there) C.ok(name + ': building with the finding changed the result for the better (' + tally + ')', keep, said.join(' | '));
    else C.ok(name + ': the finding did not change the result for the better (' + tally + '), and its note is not in docs/research', !keep, 'it passes now, so its note can go back: ' + P.finding);
  }
  const notes = fs.readdirSync(path.join(REPO, 'docs/research')).filter(f => f.endsWith('.md') && !BEFORE_PROOFS.includes(f));
  const unproved = notes.filter(f => !kept.has('docs/research/' + f));
  C.ok('every research note since round 1 is the finding of a proof that kept it', unproved.length === 0, 'no passing proof: ' + unproved.join(', '));
  return C;
}
