/* GitHub through its own program gh and the sign-in this computer has already: no key of GitHub's is seen, asked for or kept here. */
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { GitHub, LIMIT, MAX, REPO, WAIT, type Ask, type Got, type Method } from './github.js';

export class Gh extends GitHub {
  constructor(repo: string, private gh: string) {
    super(repo); if (!REPO.test(repo)) throw new Error('--platform is the app repo, as owner/name');
    if (!fs.statSync(gh, { throwIfNoEntry: false })?.isFile()) throw new Error('--gh is where GitHub\'s program gh is: ' + gh + ' is not a file');
  }
  protected send(method: Method, path: string, { jq, raw, body, repo }: Ask & { repo: string }): Promise<Got> {
    return this.spawn(['api', '--hostname', 'github.com', ...(method === 'GET' ? [] : ['--method', method]), ...(body === undefined ? [] : ['--input', '-']), ...(raw ? ['-H', 'Accept: application/vnd.github.raw+json'] : jq !== undefined ? ['--jq', jq] : []), 'repos/' + repo + path], body, !raw);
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
        done({ ok: false, status, why: status === 401 || /gh auth login/.test(err) ? 'this computer is not signed in to GitHub: run gh auth login there' : (status === 403 || status === 429) && /rate limit/i.test(err) ? LIMIT : status === 403 ? 'GitHub did not allow it' : status ? 'GitHub said ' + status : signal ? 'GitHub did not answer in time' : 'GitHub was not reached' });
      });
      p.stdin.on('error', () => { /* it ended before it read it: close says why */ }); p.stdin.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }
}
