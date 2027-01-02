/* Layer research (composer 0.43.0, find_prior_work; Matthew 2027-01-02: "a better optional search ... so when it's doing it's work in search for references
 * or whatever it'll find that some research has already been done in that field"). Needs exp7-composer-mcp built. The web is a stand-in here, and gh a
 * stand-in script: nothing leaves this computer.
 * - Exp7's own findings (skills/ and docs/research/) are read on this computer: a paragraph or one item of a list is one finding, with the heading over it;
 *   the best first; none when no word fits; a folder that is not there fails alone, and with none there the place says why;
 * - OpenAlex: the topic goes out in the address and nothing else; the abstract is put back in order; what it refuses (429, 500), a wait past 10 seconds,
 *   an answer over 2 MB or one that does not read fails that place alone, and says why;
 * - GitHub: through gh, the topic as one argument (never through a shell); no gh, not signed in, a refusal: that place alone fails;
 * - each place answers on its own and none stands in for another: one failing leaves the others' results as they are; a place that is not there fails alone;
 * - bounds: 5 results a place at most, 600 characters of each. */
import { Checks } from './lib/check.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { MCP_DIR } from './layer-composer-mcp.mjs';

const REPO = path.resolve(MCP_DIR, '..');

export async function layerResearch() {
  const C = Checks('research'), file = path.join(MCP_DIR, 'dist', 'research.js');
  if (!C.ok('exp7-composer-mcp is built, with research.js', fs.existsSync(file), 'run npm install and npm run build in ' + MCP_DIR)) return C;
  const R = await import(pathToFileURL(file).href), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-research-'));
  const here = { folders: [path.join(MCP_DIR, 'skills'), path.join(REPO, 'docs', 'research')], root: REPO, fetch: () => { throw new Error('no web in this test'); }, gh: null };

  /* ---- Exp7's own findings ---- */
  { const v = await R.findPriorWork({ ...here, folders: [path.join(MCP_DIR, 'skills')] }, 'stylized 3D character idle breathing', ['exp7'], 3), f = v.found.exp7;
    C.ok('the finding on idle breathing comes first, with its heading and file', f.length === 3 && /^6\. \*\*Make idle breathing visible/.test(f[0].says) && f[0].heading === 'What held up in exp7 boxes' && f[0].where === 'exp7-composer-mcp/skills/3d-characters/SKILL.md', JSON.stringify(f).slice(0, 400));
    C.ok('each finding is 600 characters at most', f.every(x => x.says.length <= R.SNIPPET), f.map(x => x.says.length).join()); }
  { const v = await R.findPriorWork(here, 'eyes lids iris', ['exp7']); C.ok('the faces paragraph answers a question on eyes', /\*\*Faces\.\*\*/.test(v.found.exp7[0].says), JSON.stringify(v).slice(0, 300)); }
  { const v = await R.findPriorWork(here, 'find prior work OpenAlex', ['exp7']); C.ok('the research notes here are found too', v.found.exp7.some(x => x.where.startsWith('docs/research/')), JSON.stringify(v).slice(0, 300)); }
  { const v = await R.findPriorWork(here, 'zzqx vvbn', ['exp7']); C.ok('none found is none, not a failure', Array.isArray(v.found.exp7) && v.found.exp7.length === 0 && !v.failed.exp7, JSON.stringify(v)); }
  { const v = await R.findPriorWork({ ...here, folders: [path.join(tmp, 'nope'), path.join(MCP_DIR, 'skills')] }, 'idle breathing', ['exp7']);
    C.ok('a folder that is not there is left out, and the other still answers', v.found.exp7.length > 0, JSON.stringify(v).slice(0, 300)); }
  { const v = await R.findPriorWork({ ...here, folders: [path.join(tmp, 'nope')] }, 'idle breathing', ['exp7']);
    C.ok('with no findings here at all, the place says why', /no findings to look in here: .*nope is not there/.test(v.failed.exp7) && !v.found.exp7, JSON.stringify(v)); }
  { const d = path.join(tmp, 'notes'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'a.md'), '# Code\n\n```\nfenced sample about idle breathing that is long enough to count\n```\n\nA paragraph outside the fence about idle breathing, long enough to count.\n');
    const v = await R.findPriorWork({ ...here, folders: [d], root: tmp }, 'idle breathing', ['exp7']);
    C.ok('what is inside a code fence is no finding', v.found.exp7.length === 1 && /outside the fence/.test(v.found.exp7[0].says), JSON.stringify(v)); }

  /* ---- OpenAlex, through a stand-in for the web ---- */
  const asked = [], web = answer => ({ ...here, fetch: async (url, o) => { asked.push(String(url)); return answer(url, o); } });
  const ok = body => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: 200 });
  const works = { results: [{ id: 'https://openalex.org/W1', doi: 'https://doi.org/10.1/x', display_name: 'Designing Game Feel: A Survey', publication_year: 2021, cited_by_count: 74, abstract_inverted_index: { feel: [1], Game: [0], matters: [2] } },
    { id: 'https://openalex.org/W2', display_name: 'No abstract', publication_year: 2018, cited_by_count: 41, abstract_inverted_index: null }, { id: 'https://openalex.org/W3' }] };
  { const v = await R.findPriorWork(web(() => ok(works)), 'game feel juice', ['openalex'], 5), f = v.found.openalex;
    C.ok('papers come with title, year, times cited, link and the abstract in order', f.length === 2 && f[0].title === 'Designing Game Feel: A Survey' && f[0].says === 'Game feel matters' && f[0].year === 2021 && f[0].cited === 74 && f[0].where === 'https://doi.org/10.1/x' && f[1].where === 'https://openalex.org/W2' && f[1].says === '', JSON.stringify(f));
    const u = new URL(asked.at(-1)); C.ok('only the topic goes out, with the bound on results', u.origin === 'https://api.openalex.org' && u.searchParams.get('search') === 'game feel juice' && u.searchParams.get('per_page') === '5' && [...u.searchParams.keys()].sort().join() === 'per_page,search,select', asked.at(-1)); }
  const why = async (answer, topic = 'game feel') => (await R.findPriorWork(web(answer), topic, ['openalex'])).failed.openalex || '';
  C.ok('a 429 fails that place and says the budget is small', /429/.test(await why(() => new Response('', { status: 429 }))));
  C.ok('a 500 fails that place and says so', /said 500/.test(await why(() => new Response('', { status: 500 }))));
  C.ok('no answer in time fails that place', /did not answer in 10 seconds/.test(await why(() => { const e = new Error('t'); e.name = 'TimeoutError'; throw e; })));
  C.ok('an answer over 2 MB fails that place', /over 2 MB/.test(await why(() => ok('x'.repeat(R.BYTES + 1)))));
  C.ok('an answer that does not read fails that place', /did not read/.test(await why(() => ok('<html>'))));
  C.ok('an answer with no results fails that place', /no results/.test(await why(() => ok({}))));
  { const n = asked.length; await R.findPriorWork(web(() => ok(works)), 'x'.repeat(10), ['openalex'], 99); C.ok('more than 5 results are never asked for', new URL(asked[n]).searchParams.get('per_page') === '5', asked[n]); }

  /* ---- GitHub, through a stand-in for gh ---- */
  const gh = (script) => { const p = path.join(tmp, 'gh-' + Math.random().toString(36).slice(2)); fs.writeFileSync(p, '#!/bin/sh\n' + script + '\n', { mode: 0o755 }); return p; };
  const args = path.join(tmp, 'args'), topic = 'firefly "game" $HOME';
  const good = gh('printf "%s\\n" "$@" > ' + args + '; cat <<\'J\'\n' + JSON.stringify({ items: [{ full_name: 'a/b', html_url: 'https://github.com/a/b', description: 'a firefly game', stargazers_count: 12, license: { spdx_id: 'MIT' }, pushed_at: '2026-05-01T00:00:00Z' }, { full_name: 'c/d' }] }) + '\nJ');
  { const v = await R.findPriorWork({ ...here, gh: good }, topic, ['github'], 3), f = v.found.github;
    C.ok('projects come with name, link, description, stars, licence and year', f.length === 1 && f[0].title === 'a/b' && f[0].where === 'https://github.com/a/b' && f[0].stars === 12 && f[0].license === 'MIT' && f[0].year === 2026, JSON.stringify(v));
    const a = fs.readFileSync(args, 'utf8').split('\n'); C.ok('gh is asked for search/repositories alone, with the topic as one argument, as written', a.includes('search/repositories') && a.includes('q=' + topic) && a.includes('per_page=3') && a.includes('GET'), a.join(' | ')); }
  C.ok('with no gh, GitHub alone says why', /without gh/.test((await R.findPriorWork(here, 'firefly', ['github'])).failed.github));
  C.ok('not signed in: GitHub alone says so', /gh auth login/.test((await R.findPriorWork({ ...here, gh: gh('echo "To get started with GitHub CLI, please run:  gh auth login" >&2; exit 4') }, 'firefly', ['github'])).failed.github));
  C.ok('a refusal by GitHub is said', /GitHub said no: HTTP 502/.test((await R.findPriorWork({ ...here, gh: gh('echo "HTTP 502" >&2; exit 1') }, 'firefly', ['github'])).failed.github));

  /* ---- strict fail and carry on, across places ---- */
  { const v = await R.findPriorWork({ ...web(() => new Response('', { status: 503 })), gh: good }, 'idle breathing firefly', ['exp7', 'openalex', 'github', 'nowhere']);
    C.ok('one place failing leaves the others\' results as they are, and none stands in for it', v.found.exp7.length > 0 && v.found.github.length === 1 && /503/.test(v.failed.openalex) && /no such place/.test(v.failed.nowhere) && !v.found.openalex && Object.keys(v.found).sort().join() === 'exp7,github', JSON.stringify(v).slice(0, 500)); }
  { const v = await R.findPriorWork(here, '  idle   breathing  '); C.ok('all places are looked in when none are named, and the topic is tidied', Object.keys(v.found).concat(Object.keys(v.failed)).sort().join() === 'exp7,github,openalex' && v.topic === 'idle breathing', JSON.stringify(v).slice(0, 300)); }
  fs.rmSync(tmp, { recursive: true, force: true });
  return C;
}
