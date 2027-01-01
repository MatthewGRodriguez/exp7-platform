/* GitHub through its own program gh and the sign-in this computer has already: no key of GitHub's is seen, asked for or kept here. */
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { GitHub, LIMIT, MAX, REPO, WAIT, type Ask, type Got, type Method } from './github.js';

export class Gh extends GitHub {
  constructor(repo: string, private gh: string) {
    super(repo); if (!REPO.test(repo)) throw new Error('--platform is the app repo, as owner/name');
    if (!fs.statSync(gh, { throwIfNoEntry: false })?.isFile()) throw new Error('--gh is where GitHub\'s program gh is: ' + gh + ' is not a file');
  }
  protected async send(method: Method, path: string, { jq, raw, body, repo, etag }: Ask & { repo: string }): Promise<Got> {
    /* with an etag gh gives the headers too, in front of the answer, also when it is a refusal */
    if (etag !== undefined) return await this.spawn(['api', '--hostname', 'github.com', '-i', ...(etag ? ['-H', 'If-None-Match: ' + etag] : []), 'repos/' + repo + path], undefined, false, true);
    return await this.spawn(['api', '--hostname', 'github.com', ...(method === 'GET' ? [] : ['--method', method]), ...(body === undefined ? [] : ['--input', '-']), ...(raw ? ['-H', 'Accept: application/vnd.github.raw+json'] : jq !== undefined ? ['--jq', jq] : []), 'repos/' + repo + path], body, !raw);
  }
  private spawn(args: string[], body: unknown, trim: boolean, headed = false): Promise<Got> {
    return new Promise(done => {
      const p = spawn(this.gh, args, { stdio: ['pipe', 'pipe', 'pipe'], timeout: WAIT, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1' } });
      const out: Buffer[] = []; let size = 0, err = '';
      p.stdout.on('data', (d: Buffer) => { size += d.length; if (size <= MAX) out.push(d); else p.kill(); }); p.stderr.on('data', d => { if (err.length < 4096) err += d; });
      p.on('error', e => done({ ok: false, status: 0, why: 'gh did not start: ' + e.message }));
      p.on('close', (code, signal) => {
        if (size > MAX) return done({ ok: false, status: 0, why: 'the answer is over 12 MB' });
        let t = Buffer.concat(out).toString('utf8'), status = Number(/\(HTTP (\d{3})\)/.exec(err)?.[1] || 0), etag = '';
        const head = headed ? /^HTTP\/\S+ (\d{3})[^\n]*\n([\s\S]*?)\r?\n\r?\n/.exec(t) : null;
        if (head) {
          const h = new Map(head[2].split(/\r?\n/).map(l => { const i = l.indexOf(':'); return [l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()] as [string, string]; })); status = Number(head[1]); t = t.slice(head[0].length); etag = h.get('etag') ?? '';
          this.heard(n => h.get(n), status === 429 || (status === 403 && /rate limit/i.test(err + t))); if (status === 304) return done({ ok: false, status, why: 'nothing changed' });
        } else if (headed && code === 0) return done({ ok: false, status: 0, why: 'GitHub\'s answer did not read' });
        if (code === 0) return done({ ok: true, out: trim ? t.trim() : t, ...(etag ? { etag } : {}) });
        done({ ok: false, status, why: status === 401 || /gh auth login/.test(err) ? 'this computer is not signed in to GitHub: run gh auth login there' : (status === 403 || status === 429) && /rate limit/i.test(err) ? LIMIT : status === 403 ? 'GitHub did not allow it' : status ? 'GitHub said ' + status : signal ? 'GitHub did not answer in time' : 'GitHub was not reached' });
      });
      p.stdin.on('error', () => { /* it ended before it read it: close says why */ }); p.stdin.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }
}
