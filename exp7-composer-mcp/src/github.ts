/* GitHub, as the composer asks it, wherever it runs. What is pushed (platform.ts) and the sealed layouts (sealed.ts) go through it, and so does a write that another change to the repo came before.
 * How a call gets there is its own: through GitHub's program gh on a computer (gh.ts), or by the platform's own sign-in in the app (app.ts). What is written goes one at a time, since GitHub
 * takes one change to a branch at a time. Nothing here needs more than JavaScript has, so it is the same code in both. */
import { createHash } from 'node:crypto';

export const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
/* bound driven: one call to GitHub has 30 seconds, an answer is at most 12 MiB, and at most 6 run at once; a write another change to the repo came before is tried 4 times */
export const WAIT = 30000, MAX = 12582912;
const ATONCE = 6, TRIES = 4;
/* and a look for what others changed, again and again (live): every 3 s. It says which answer it had last (etag), and GitHub answers 304, which takes nothing off the 5,000 calls an hour a sign-in has,
 * till something changed. With fewer than 1,000 of those left, one in 30 s, so that saving goes on. After one that failed the next is 6 s later, then 12, 24, 48 and 60. When GitHub takes no more, none
 * till it said it does again: a minute at least, an hour at most */
export const LIVE = { look: 3000, slow: 30000, most: 60000, left: 1000, hour: 3600000 };
/* etag: what GitHub calls that answer, when it was asked for with one */
export type Got = { ok: true; out: string; etag?: string } | { ok: false; status: number; why: string };
/* changed: the file there is not the one with that sha any more, so nothing was written */
export type Put = { ok: true } | { ok: false; why: string; changed?: true };
/* what of an answer is wanted, in the words of jq, which gh knows; PICKS says the same for where there is no gh */
type J = { [k: string]: J } & J[] & string;
export const PICKS = {
  '.default_branch': (v: J) => v.default_branch, '.sha': (v: J) => v.sha, '.content.sha': (v: J) => v.content.sha, '.object.sha': (v: J) => v.object.sha, '.tree.sha': (v: J) => v.tree.sha,
  '[.default_branch, .private] | @json': (v: J) => JSON.stringify([v.default_branch, v.private]),
  '[.[] | select(.type == "file") | {name, sha}]': (v: J) => JSON.stringify(v.filter(x => x.type === 'file').map(x => ({ name: x.name, sha: x.sha })))
};
/* jq: what of the answer is wanted; raw: the file itself; else the whole answer, as JSON. repo: another one than this person's. etag: the whole answer, but only when it is another one than that, or else
 * status 304; '' when there is none yet */
export interface Ask { jq?: keyof typeof PICKS; raw?: true; body?: unknown; repo?: string; etag?: string }
export type Method = 'GET' | 'PUT' | 'POST' | 'PATCH';
export const shaOf = (t: string | Buffer) => { const b = Buffer.from(t as string); return createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex'); };
export const sleep = (ms: number) => new Promise<void>(ok => { setTimeout(ok, ms); });
export const LIMIT = 'GitHub takes no more from this sign-in for now (its limit for a minute, or an hour): wait a while';

export abstract class GitHub {
  private busy = 0; private waiting: (() => void)[] = []; private turn: Promise<unknown> = Promise.resolve();
  private left = Infinity; private anew = 0; private shut = 0;
  constructor(readonly repo: string) {}
  /* heard(of, limited): what GitHub's answer said of its limit, by the names of its headers. limited: it took the call no more */
  protected heard(of: (header: string) => string | null | undefined, limited = false): void {
    const n = (h: string) => { const v = of(h); return v === null || v === undefined || !/^\d{1,12}$/.test(v) ? null : Number(v); }, now = Date.now(), left = n('x-ratelimit-remaining'), reset = n('x-ratelimit-reset'), after = n('retry-after');
    if (left !== null) this.left = left; if (reset !== null) this.anew = reset * 1000;
    if (limited) this.shut = now + Math.min(LIVE.hour, Math.max(LIVE.most, after !== null ? after * 1000 : left === 0 && reset !== null ? reset * 1000 - now : 0));
  }
  /* pace(look, misses) -> in how many ms what is there may be looked at again, when the last so many looks failed */
  pace(look = LIVE.look, misses = 0): number {
    const now = Date.now(); if (this.shut > now) return this.shut - now; if (misses) return Math.min(LIVE.most, look * 2 ** Math.min(misses, 10)); return this.left < LIVE.left && this.anew > now ? Math.max(look, LIVE.slow) : look;
  }
  /* send: one call, to repos/<repo><path> */
  protected abstract send(method: Method, path: string, ask: Ask & { repo: string }): Promise<Got>;
  /* api(method, path, ask) -> what GitHub said, or the status it refused with (0: it was not reached) */
  api(method: Method, path: string, ask: Ask = {}): Promise<Got> {
    if (method === 'GET') return this.run(method, path, ask);
    const r = this.turn.then(() => this.run(method, path, ask)); this.turn = r; return r;
  }
  private async run(method: Method, path: string, ask: Ask): Promise<Got> {
    if (this.busy >= ATONCE) await new Promise<void>(ok => { this.waiting.push(ok); }); else this.busy++;
    try { return await this.send(method, path, { ...ask, repo: ask.repo ?? this.repo }); } finally { const next = this.waiting.shift(); if (next) next(); else this.busy--; }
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
