/* The person's app repo, through GitHub's own program gh and the sign-in this computer has already. No key of GitHub's is seen, asked for or kept here.
 * It is read; and one kind of file is written, an app's sealed backup (put), this person's copy of an app they share too, over the one it was made from and no other. Other people's app repos
 * are read (of), when they share an app with this person. */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';

export const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
/* bound driven: one call has 30 seconds, and an answer at most 12 MiB (an app's file is at most 8); a write that another change to the repo came before is tried 4 times */
const WAIT = 30000, MAX = 12582912, TRIES = 4;
export type Got = { ok: true; text: string } | { ok: false; status: number; why: string };
export interface Entry { name: string; path: string; sha: string; type: string }

export class Repo {
  constructor(readonly name: string, private gh: string) {
    if (!REPO.test(name)) throw new Error('--platform is your app repo, as owner/name');
    if (!fs.statSync(gh, { throwIfNoEntry: false })?.isFile()) throw new Error('--gh is where GitHub\'s program gh is: ' + gh + ' is not a file');
  }
  /* of(name) -> another person's app repo, which is read alone */
  of(name: string): Repo { return new Repo(name, this.gh); }
  private get(path: string, args: string[]): Promise<Got> { return this.api('GET', path, args); }
  private api(method: string, path: string, args: string[], body?: string): Promise<Got> {
    return new Promise(done => {
      const p = spawn(this.gh, ['api', '--hostname', 'github.com', '--method', method, ...args, 'repos/' + this.name + '/contents/' + path], { stdio: ['pipe', 'pipe', 'pipe'], timeout: WAIT, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1' } });
      p.stdin.on('error', () => { /* it ended before it read it: close says why */ }); p.stdin.end(body); const out: Buffer[] = []; let size = 0, err = '';
      p.stdout.on('data', (d: Buffer) => { size += d.length; if (size <= MAX) out.push(d); else p.kill(); }); p.stderr.on('data', d => { if (err.length < 4096) err += d; });
      p.on('error', e => done({ ok: false, status: 0, why: 'gh did not start: ' + e.message }));
      p.on('close', (code, signal) => {
        if (size > MAX) return done({ ok: false, status: 0, why: 'the file is over 12 MB' });
        if (code === 0) return done({ ok: true, text: Buffer.concat(out).toString('utf8') });
        const status = Number(/\(HTTP (\d{3})\)/.exec(err)?.[1] || 0);
        done({ ok: false, status, why: status === 401 || /gh auth login/.test(err) ? 'this computer is not signed in to GitHub: run gh auth login there' : status === 404 ? 'it is not in ' + this.name : status === 403 ? 'GitHub did not allow it' : status ? 'GitHub said ' + status : signal ? 'GitHub did not answer in time' : 'GitHub was not reached' });
      });
    });
  }
  /* put(path, text, sha) -> the file's sha now; changed: it is not the one with that sha any more, so nothing was written. GitHub refuses with the same words when only another file of the repo
   * changed at that moment, such as a layout the composer saved: then this one is as it was, and it is sent again */
  async put(path: string, text: string, sha: string): Promise<{ ok: true; sha: string } | { ok: false; changed: boolean; why: string }> {
    const which = /^exp7-app-v1\/(?:apps\/(layout_[A-Za-z][A-Za-z0-9_]{0,39})\/atlas|with\/(w[0-9a-f]{16})\/data)\.sealed\.json$/.exec(path); if (!which) throw new Error('only an app\'s backup is written');
    const bytes = Buffer.from(text), mine = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
    const now = async () => { const l = await this.list(path.slice(0, path.lastIndexOf('/'))); return l.ok ? { sha: l.files.find(f => f.path === path)?.sha } : { why: l.why }; };
    for (let n = 1; ; n++) {
      const r = await this.api('PUT', path, ['--input', '-', '--jq', '.content.sha'], JSON.stringify({ message: 'exp7 app ' + (which[1] || which[2]) + ' data (sealed' + (which[2] ? ', shared)' : ')'), content: bytes.toString('base64'), sha }));
      if (r.ok) return r.text.trim() === mine ? { ok: true, sha: mine } : { ok: false, changed: false, why: 'GitHub has another file than the one sent' };
      /* no answer is not a no: it may be there all the same */
      const at = await now(); if (at.sha === mine) return { ok: true, sha: mine }; if (r.status !== 409 && r.status !== 422) return { ok: false, changed: false, why: r.why };
      if (at.why !== undefined) return { ok: false, changed: false, why: at.why }; if (at.sha !== sha) return { ok: false, changed: true, why: 'its backup changed meanwhile' };
      if (n === TRIES) return { ok: false, changed: false, why: 'the repo kept changing meanwhile' }; await new Promise(ok => setTimeout(ok, 150 * n + Math.random() * 150));
    }
  }
  text(path: string): Promise<Got> { return this.get(path, ['-H', 'Accept: application/vnd.github.raw+json']); }
  /* list(path) -> what is in a folder, by name; a folder that is not there is empty */
  async list(path: string): Promise<{ ok: true; files: Entry[] } | { ok: false; why: string }> {
    const r = await this.get(path, ['--jq', '[.[] | {name, path, sha, type}]']); if (!r.ok) return r.status === 404 ? { ok: true, files: [] } : { ok: false, why: r.why };
    try { return { ok: true, files: JSON.parse(r.text) as Entry[] }; } catch { return { ok: false, why: 'GitHub\'s answer did not read' }; }
  }
}
