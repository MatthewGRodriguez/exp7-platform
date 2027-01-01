/* GitHub, through its own program gh and the sign-in this computer has already: no key of GitHub's is seen, asked for or kept here. What is pushed (platform.ts) and the sealed layouts
 * (sealed.ts) go through it. What is written goes one at a time, since GitHub takes one change to a branch at a time. */
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';

export const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
/* bound driven: one call to GitHub has 30 seconds, an answer is at most 12 MiB, and at most 6 run at once; a write another change to the repo came before is tried 4 times */
const WAIT = 30000, MAX = 12582912, ATONCE = 6, TRIES = 4;
export type Got = { ok: true; out: string } | { ok: false; status: number; why: string };
/* changed: the file there is not the one with that sha any more, so nothing was written */
export type Put = { ok: true } | { ok: false; why: string; changed?: true };
/* jq: what of the answer is wanted; raw: the file itself; else the whole answer, as JSON. repo: another one than this person's */
export interface Ask { jq?: string; raw?: true; body?: unknown; repo?: string }
export const shaOf = (t: string | Buffer) => { const b = Buffer.from(t as string); return createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex'); };
export const sleep = (ms: number) => new Promise<void>(ok => { setTimeout(ok, ms); });

export class Gh {
  private busy = 0; private waiting: (() => void)[] = []; private turn: Promise<unknown> = Promise.resolve();
  constructor(readonly repo: string, private gh: string) {
    if (!REPO.test(repo)) throw new Error('--platform is the app repo, as owner/name');
    if (!fs.statSync(gh, { throwIfNoEntry: false })?.isFile()) throw new Error('--gh is where GitHub\'s program gh is: ' + gh + ' is not a file');
  }
  /* api(method, path, ask) -> what GitHub said, or the status it refused with (0: it was not reached) */
  api(method: 'GET' | 'PUT' | 'POST' | 'PATCH', path: string, ask: Ask = {}): Promise<Got> {
    if (method === 'GET') return this.run(method, path, ask);
    const r = this.turn.then(() => this.run(method, path, ask)); this.turn = r; return r;
  }
  private async run(method: string, path: string, { jq, raw, body, repo = this.repo }: Ask): Promise<Got> {
    if (this.busy >= ATONCE) await new Promise<void>(ok => { this.waiting.push(ok); }); else this.busy++;
    try { return await this.spawn(['api', '--hostname', 'github.com', ...(method === 'GET' ? [] : ['--method', method]), ...(body === undefined ? [] : ['--input', '-']), ...(raw ? ['-H', 'Accept: application/vnd.github.raw+json'] : jq !== undefined ? ['--jq', jq] : []), 'repos/' + repo + path], body, !raw); }
    finally { const next = this.waiting.shift(); if (next) next(); else this.busy--; }
  }
  private spawn(args: string[], body: unknown, trim: boolean): Promise<Got> {
    return new Promise(done => {
      const p = spawn(this.gh, args, { stdio: ['pipe', 'pipe', 'pipe'], timeout: WAIT, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1' } });
      const out: Buffer[] = []; let size = 0, err = '';
      p.stdout.on('data', (d: Buffer) => { size += d.length; if (size <= MAX) out.push(d); else p.kill(); }); p.stderr.on('data', d => { if (err.length < 4096) err += d; });
      p.on('error', e => done({ ok: false, status: 0, why: 'gh did not start: ' + e.message }));
      p.on('close', (code, signal) => {
        if (size > MAX) return done({ ok: false, status: 0, why: 'the answer is over 12 MB' });
        if (code === 0) { const t = Buffer.concat(out).toString('utf8'); return done({ ok: true, out: trim ? t.trim() : t }); }
        const status = Number(/\(HTTP (\d{3})\)/.exec(err)?.[1] || 0);
        done({ ok: false, status, why: status === 401 || /gh auth login/.test(err) ? 'this computer is not signed in to GitHub: run gh auth login there' : (status === 403 || status === 429) && /rate limit/i.test(err) ? 'GitHub takes no more from this sign-in for now (its limit for a minute, or an hour): wait a while' : status === 403 ? 'GitHub did not allow it' : status ? 'GitHub said ' + status : signal ? 'GitHub did not answer in time' : 'GitHub was not reached' });
      });
      p.stdin.on('error', () => { /* it ended before it read it: close says why */ }); p.stdin.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }

  /* put(path, text, message, sha, branch) -> the file there, over the one with that sha, or new without one. GitHub refuses with the same words when only another file of the repo changed at that
   * moment: then this one is as it was, and it is sent again. No answer is not a no: it may be there all the same */
  async put(path: string, text: string | Buffer, message: string, sha?: string, branch?: string): Promise<Put> {
    const bytes = Buffer.from(text as string), mine = shaOf(bytes), body = { message, content: bytes.toString('base64'), ...(branch === undefined ? {} : { branch }), ...(sha ? { sha } : {}) };
    for (let n = 1; ; n++) {
      const r = await this.api('PUT', '/contents/' + path, { jq: '.content.sha', body }); if (r.ok) return r.out === mine ? { ok: true } : { ok: false, changed: true, why: 'GitHub has another file than the one sent' };
      /* 404 is also a file that went, when there was one */
      const clash = r.status === 409 || r.status === 422, went = r.status === 404 && !!sha; if (!clash && !went && r.status && r.status < 500) return { ok: false, why: r.why };
      const now = await this.api('GET', '/contents/' + path + (branch === undefined ? '' : '?ref=' + encodeURIComponent(branch)), { jq: '.sha' });
      if (now.ok && now.out === mine) return { ok: true }; if (!clash && !(went && now.ok === false && now.status === 404)) return { ok: false, why: r.why }; if (!now.ok && now.status !== 404) return { ok: false, why: now.why };
      if ((now.ok ? now.out : undefined) !== sha) return { ok: false, changed: true, why: 'the file changed in the repo meanwhile' };
      if (n === TRIES) return { ok: false, why: 'the repo kept changing meanwhile' }; await sleep(150 * n + Math.random() * 150);
    }
  }
}
