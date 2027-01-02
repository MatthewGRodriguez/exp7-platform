/* find_prior_work: an optional look for work already done on a topic, for an agent to learn from before it builds a box. It is advice to read, never a step
 * that must come first, and nothing it finds is a rule. Each place is looked in on its own: one that fails says why and the others still answer (strict fail
 * and carry on); none stands in for another. Nothing is kept. Only the topic the agent gives goes out, never a layout, a brief or anyone's data.
 *   exp7      this repo's own findings, on this computer: the composer's optional skills (skills/) and docs/research/. What Exp7's own tests showed comes first
 *   openalex  papers, from OpenAlex (api.openalex.org, no key: it gives a small budget a day without one)
 *   github    open projects, from GitHub's repository search, through gh and the sign-in this computer has
 * Bounds: a topic of 3 to 200 characters, 5 results a place at most, 600 characters of each, 10 seconds and 2 MB an answer, 200 files of 256 KiB here. */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

export const PLACES = ['exp7', 'openalex', 'github'] as const;
export const MOST = 5, SNIPPET = 600, WAIT = 10000, BYTES = 2 * 1024 * 1024, FILES = 200, FILE = 256 * 1024, TOPIC = 200;

export interface Found { title: string; where: string; says: string; year?: number; cited?: number; stars?: number; license?: string; file?: string; heading?: string }
export interface Looked { topic: string; found: Record<string, Found[]>; failed: Record<string, string> }
/* what the look is given: the folders of findings here, how to reach the web (fetch, for a test a stand-in), and gh, when the composer has one */
export interface Reach { folders: string[]; root: string; fetch: typeof fetch; gh: string | null }

const STOP = new Set('a an and are as at be by for from how in into is it of on or that the this to with what when where which who why will can do does make made use using box boxes app apps page'.split(' '));
/* words(s) -> the words of it that say something, lower case */
export const words = (s: string) => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => w.length > 2 && !STOP.has(w));
const cut = (s: string) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > SNIPPET ? t.slice(0, SNIPPET - 1) + '…' : t; };

/* the markdown files of a folder and the folders in it, to FILES at most; a folder that is not there fails alone */
function markdown(dir: string, into: string[]): string | null {
  if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return dir + ' is not there';
  const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (into.length >= FILES) return; const p = path.join(d, e.name);
    if (e.isDirectory() && !e.name.startsWith('.')) walk(p); else if (e.isFile() && e.name.endsWith('.md') && fs.statSync(p).size <= FILE) into.push(p); } };
  walk(dir); return null;
}

/* exp7: each paragraph of the findings here, with the heading over it, scored by the topic's words weighted by how rare each is among them */
export function lookHere(topic: string, reach: Reach, limit: number): { found: Found[] } | { why: string } {
  const files: string[] = [], gone: string[] = [];
  for (const f of reach.folders) { const w = markdown(f, files); if (w) gone.push(w); }
  if (!files.length) return { why: 'no findings to look in here' + (gone.length ? ': ' + gone.join('; ') : '') };
  const paras: { file: string; heading: string; text: string; w: Set<string> }[] = [];
  for (const file of files) {
    let heading = '', fence = false; const name = path.relative(reach.root, file);
    const body = fs.readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, m => { const d = /description:\s*(.*)/.exec(m); return d ? d[1] + '\n\n' : ''; });
    /* a paragraph, or one item of a list, is one finding */
    for (const block of body.split(/\n\s*\n|\n(?=\s{0,3}(?:\d+\.|[-*])\s)/)) {
      const ticks = (block.match(/^\s*```/gm) || []).length;
      if (fence || /^\s*```/.test(block)) { if (ticks % 2) fence = !fence; continue; } if (ticks % 2) fence = true;
      const h = /^#{1,4}\s+(.*)$/m.exec(block); if (h) heading = h[1].trim();
      const text = block.replace(/^#{1,4}\s+.*$/gm, '').trim(); if (text.length < 40) continue;
      paras.push({ file: name, heading, text, w: new Set(words(heading + ' ' + text)) });
    }
  }
  const want = [...new Set(words(topic))]; if (!want.length) return { why: 'the topic has no word to look for' };
  const df = new Map(want.map(t => [t, paras.filter(p => p.w.has(t)).length]));
  const scored = paras.map(p => ({ p, s: want.reduce((a, t) => a + (p.w.has(t) ? Math.log(1 + paras.length / (df.get(t) || 1)) : 0), 0) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  return { found: scored.slice(0, limit).map(({ p }) => ({ title: p.heading || p.file, where: p.file, file: p.file, heading: p.heading, says: cut(p.text) })) };
}

/* get(url) -> the answer as text, or why not; 10 seconds and 2 MB at most */
async function get(reach: Reach, url: string): Promise<{ text: string } | { why: string }> {
  let r: Response; try { r = await reach.fetch(url, { signal: AbortSignal.timeout(WAIT), headers: { accept: 'application/json' } }); }
  catch (e) { return { why: (e as Error).name === 'TimeoutError' ? 'it did not answer in ' + WAIT / 1000 + ' seconds' : 'it was not reached: ' + (e as Error).message }; }
  if (!r.ok) return { why: r.status === 429 ? 'it says too many looks for now (429): its budget without a key is small' : 'it said ' + r.status };
  const b = await r.arrayBuffer(); if (b.byteLength > BYTES) return { why: 'its answer is over 2 MB' };
  return { text: Buffer.from(b).toString('utf8') };
}

/* openalex: works by relevance; the abstract comes as words by place, and is put back in order */
export async function lookOpenAlex(topic: string, reach: Reach, limit: number): Promise<{ found: Found[] } | { why: string }> {
  const a = await get(reach, 'https://api.openalex.org/works?search=' + encodeURIComponent(topic) + '&per_page=' + limit + '&select=id,doi,display_name,publication_year,cited_by_count,abstract_inverted_index');
  if ('why' in a) return a;
  let j: { results?: { id?: string; doi?: string | null; display_name?: string; publication_year?: number; cited_by_count?: number; abstract_inverted_index?: Record<string, number[]> | null }[] };
  try { j = JSON.parse(a.text); } catch { return { why: 'its answer did not read' }; }
  if (!Array.isArray(j.results)) return { why: 'its answer has no results' };
  return { found: j.results.slice(0, limit).filter(w => typeof w.display_name === 'string' && typeof w.id === 'string').map(w => {
    const spots: string[] = []; for (const [word, at] of Object.entries(w.abstract_inverted_index || {})) for (const i of at) if (i < 400) spots[i] = word;
    return { title: cut(w.display_name!), where: w.doi || w.id!, says: cut(spots.filter(Boolean).join(' ')), ...(typeof w.publication_year === 'number' ? { year: w.publication_year } : {}), ...(typeof w.cited_by_count === 'number' ? { cited: w.cited_by_count } : {}) };
  }) };
}

/* github: repositories by relevance, through gh; a topic is given as one argument, never through a shell */
export function lookGitHub(topic: string, reach: Reach, limit: number): Promise<{ found: Found[] } | { why: string }> {
  if (!reach.gh) return Promise.resolve({ why: 'the composer was started without gh (--gh), so GitHub is not looked in' });
  return new Promise(done => {
    const p = spawn(reach.gh!, ['api', '--hostname', 'github.com', '-X', 'GET', 'search/repositories', '-f', 'q=' + topic, '-f', 'per_page=' + limit], { stdio: ['ignore', 'pipe', 'pipe'], timeout: WAIT, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1' } });
    const out: Buffer[] = []; let size = 0, err = '';
    p.stdout.on('data', (d: Buffer) => { size += d.length; if (size <= BYTES) out.push(d); else p.kill(); }); p.stderr.on('data', d => { if (err.length < 4096) err += d; });
    p.on('error', e => done({ why: 'gh did not start: ' + e.message }));
    p.on('close', (code, signal) => {
      if (size > BYTES) return done({ why: 'its answer is over 2 MB' });
      if (code !== 0) return done({ why: /gh auth login/.test(err) ? 'this computer is not signed in to GitHub: run gh auth login there' : /rate limit/i.test(err) ? 'GitHub says too many searches for now' : signal ? 'GitHub did not answer in ' + WAIT / 1000 + ' seconds' : 'GitHub said no: ' + err.trim().slice(0, 200) });
      let j: { items?: { full_name?: string; html_url?: string; description?: string | null; stargazers_count?: number; license?: { spdx_id?: string } | null; pushed_at?: string }[] };
      try { j = JSON.parse(Buffer.concat(out).toString('utf8')); } catch { return done({ why: 'its answer did not read' }); }
      if (!Array.isArray(j.items)) return done({ why: 'its answer has no items' });
      done({ found: j.items.slice(0, limit).filter(r => typeof r.full_name === 'string' && typeof r.html_url === 'string').map(r => ({
        title: r.full_name!, where: r.html_url!, says: cut(r.description || ''), ...(typeof r.stargazers_count === 'number' ? { stars: r.stargazers_count } : {}),
        ...(r.license?.spdx_id ? { license: r.license.spdx_id } : {}), ...(r.pushed_at ? { year: Number(r.pushed_at.slice(0, 4)) } : {}) })) });
    });
  });
}

/* find(topic, where, limit) -> what each place found, and why each that failed did; all places are looked in side by side */
export async function findPriorWork(reach: Reach, topic: string, where: readonly string[] = PLACES, limit = MOST): Promise<Looked> {
  const t = topic.replace(/\s+/g, ' ').trim(), n = Math.max(1, Math.min(MOST, Math.floor(limit))), found: Record<string, Found[]> = {}, failed: Record<string, string> = {};
  const look: Record<string, () => Promise<{ found: Found[] } | { why: string }>> = {
    exp7: async () => lookHere(t, reach, n), openalex: () => lookOpenAlex(t, reach, n), github: () => lookGitHub(t, reach, n) };
  await Promise.all([...new Set(where)].map(async w => {
    if (!look[w]) { failed[w] = 'there is no such place here: it looks in ' + PLACES.join(', '); return; }
    const r = await look[w]().catch((e: Error) => ({ why: 'it failed: ' + e.message }));
    if ('why' in r) failed[w] = r.why; else found[w] = r.found;
  }));
  return { topic: t, found, failed };
}
