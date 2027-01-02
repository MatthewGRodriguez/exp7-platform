/* A person's own Exp7 (Matthew 2027-01-01: "the composer and platform itself is stored locally, except the launcher, but can be modified in whatever way"): the platform's one file, as it is in the
 * folder this server is in, put in their own data repo as engine/exp7-platform.html, with engine/release.json, which names its version and SHA-256. The launcher looks there first after the sign-in,
 * asks them before it opens one it has not opened before, and can always go back to the original (docs/distribution-launcher.md). Both files go in one commit, so there is never one without the other. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { shaOf, sleep, type GitHub } from './github.js';
import type { Result } from './store.js';

const FILE = 'engine/exp7-platform.html', RELEASE = 'engine/release.json', LEAN = 'exp7-platform/exp7-platform-lean.html';
/* bound driven: the file is at most 12 MB, as GitHub's answers are here; a commit another one came before is tried 4 times */
const MOST = 12582912, TRIES = 4;
export interface Engine { repo: string; version: string; was: 'new' | 'updated' | 'same' | 'gone' | 'none'; public: boolean }
const no = (why: string): { ok: false; why: string } => ({ ok: false, why });

/* pushEngine(gh, root, back) -> the platform's file under root in the repo; back: it is taken out again, and the original opens */
export async function pushEngine(gh: GitHub, root: string, back: boolean): Promise<Result<Engine>> {
  let bytes: Buffer | null = null, version = '', major = 1;
  if (!back) {
    try { bytes = fs.readFileSync(path.join(root, LEAN)); } catch { return no('there is no ' + LEAN + ' in ' + root); }
    const t = bytes.toString('utf8'), v = [...t.matchAll(/\bconst SHELL_VERSION="(\d+\.\d+\.\d+)",SHELL_MAJOR=(\d+);/g)]; if (bytes.length > MOST) return no('the platform\'s file is over 12 MB');
    if (v.length !== 1 || !/<!doctype html/i.test(t.slice(0, 4096))) return no(LEAN + ' is not the platform: its SHELL_VERSION is not there, once'); version = v[0][1]; major = Number(v[0][2]);
  }
  const at = await gh.api('GET', '', { jq: '[.default_branch, .private] | @json' }); if (!at.ok) return no(at.status === 404 ? 'there is no repo ' + gh.repo + ' that this GitHub sign-in can see' : at.why);
  const [branch, hidden] = JSON.parse(at.out) as [string, boolean], done = (was: Engine['was']): Result<Engine> => ({ ok: true, value: { repo: gh.repo, version, was, public: !hidden } });
  const release = bytes && JSON.stringify({ format: 'exp7-platform-release/1', version, file: FILE, sha256: createHash('sha256').update(bytes).digest('hex'), minLauncherMajor: major }, null, 2) + '\n';
  let sent = false;
  for (let n = 1; n <= TRIES; n++) {
    if (n > 1) await sleep(150 * n + Math.random() * 150);
    const ref = await gh.api('GET', '/git/ref/heads/' + branch, { jq: '.object.sha' }); if (!ref.ok) return no(ref.why);
    const had = await gh.api('GET', '/contents/engine?ref=' + ref.out, { jq: '[.[] | select(.type == "file") | {name, sha}]' }); if (!had.ok && had.status !== 404) return no(had.why);
    const files = had.ok ? JSON.parse(had.out) as { name: string; sha: string }[] : [], sha = (p: string) => files.find(f => 'engine/' + f.name === p)?.sha;
    if (bytes ? sha(FILE) === shaOf(bytes) && sha(RELEASE) === shaOf(release!) : !sha(FILE) && !sha(RELEASE)) return done(bytes ? 'same' : 'none');
    if (bytes && !sent) for (const b of [bytes, Buffer.from(release!)]) { const r = await gh.api('POST', '/git/blobs', { jq: '.sha', body: { content: b.toString('base64'), encoding: 'base64' } }); if (!r.ok) return no(r.why); if (r.out !== shaOf(b)) return no('GitHub has another file than the one sent'); } sent = true;
    const was = await gh.api('GET', '/git/commits/' + ref.out, { jq: '.tree.sha' }); if (!was.ok) return no(was.why);
    const tree = await gh.api('POST', '/git/trees', { jq: '.sha', body: { base_tree: was.out, tree: [[FILE, bytes], [RELEASE, release]].filter(([p]) => bytes || sha(p as string)).map(([p, b]) => ({ path: p, mode: '100644', type: 'blob', sha: b ? shaOf(b) : null })) } }); if (!tree.ok) return no(tree.why);
    const c = await gh.api('POST', '/git/commits', { jq: '.sha', body: { message: bytes ? 'exp7 own platform ' + version : 'exp7 back to the original platform', tree: tree.out, parents: [ref.out] } }); if (!c.ok) return no(c.why);
    const m = await gh.api('PATCH', '/git/refs/heads/' + branch, { jq: '.object.sha', body: { sha: c.out, force: false } }); if (m.ok) return done(bytes ? sha(RELEASE) ? 'updated' : 'new' : 'gone'); if (m.status !== 409 && m.status !== 422) return no(m.why);
  }
  return no('the repo kept changing meanwhile');
}
