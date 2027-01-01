/* An app that runs here, out of sight: the platform's own host of it (Exp7LayoutApps.host, in lean.ts), and its code in a process that has nothing (box.cts).
 * Strict fail: with no way to keep that process off the network, nothing is run. */
import fs from 'node:fs';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse, type DefaultTreeAdapterTypes as T } from 'parse5';
import { readAbout, type About } from './about.js';
import type { App, Box, Desk, Host, Json, Lean, Msg } from './lean.js';

const BOX = fs.realpathSync(fileURLToPath(new URL('./box.cjs', import.meta.url)));
/* bound driven: 512 MB for an app, and at most 16 MiB in one line from it */
const LINE = 16777216, START = 5000;
export function command(script = BOX): [string, string[]] {
  const node = [process.execPath, '--permission', '--allow-fs-read=' + script, '--max-old-space-size=512', '--no-warnings', script];
  if (process.platform === 'darwin') return ['/usr/bin/sandbox-exec', ['-p', '(version 1)(allow default)(deny network*)', ...node]];
  if (process.platform === 'linux') return ['unshare', ['--user', '--map-root-user', '--net', ...node]];
  throw new Error('an app can\'t be kept off the network on this computer yet, so it is not run (a Mac or Linux can)');
}

/* tree(lean, html) -> the page's markup as the platform gives it to an app's code, [id, tag, svg, attributes, children] or [id, text], and its scripts apart; the same rule for what may be in it */
export function tree(lean: Lean, html: string): { start: unknown; scripts: string[]; failed: string[] } {
  const scripts: string[] = [], failed: string[] = []; let next = 0; const SVG = 'http://www.w3.org/2000/svg';
  const words = (n: T.ParentNode): string => n.childNodes.map(k => k.nodeName === '#text' ? (k as T.TextNode).value : 'childNodes' in k ? words(k) : '').join('');
  const walk = (n: T.ChildNode): unknown => {
    if (n.nodeName === '#text') return [++next, (n as T.TextNode).value]; if (!('tagName' in n)) return null; const e = n as T.Element, t = e.tagName;
    if (t === 'script') {
      const at = (k: string) => e.attrs.find(a => a.name === k)?.value, ty = (at('type') || '').trim().toLowerCase();
      if (at('src') !== undefined) failed.push('a script from an address does not load'); else if (ty === 'module') failed.push('a module script does not run here'); else if (!ty || /javascript|ecmascript/.test(ty)) scripts.push(words(e));
      return null;
    }
    if (!lean.tagOk(t)) return null; const id = ++next, kids = 'content' in e ? (e as T.Template).content.childNodes : e.childNodes;
    return [id, t, e.namespaceURI === SVG ? 1 : 0, e.attrs.filter(a => lean.attrOk(t, a.name, a.value)).map(a => [a.name, a.value]), kids.map(walk).filter(Boolean)];
  };
  const root = parse(html).childNodes.find(n => n.nodeName === 'html') as T.Element; return { start: walk(root), scripts, failed };
}

/* it runs right after exp7 is made and before anything of the app's: an offer's third argument, what the app says of it, is told too. The platform's own exp7 is as it was */
const DESCRIBE = "(function () { var e = globalThis.exp7, offer = e.offer; globalThis.exp7 = Object.freeze(Object.assign({}, e, { offer: function (name, f, about) { if (about !== undefined) parent.postMessage({ exp7: 'about', name: String(name), about: about }, '*'); offer(name, f); } })); })()";

export interface Around { other(id: string, kind?: string): Promise<{ desk: Desk } | { why: string }>; kind(kind: string): Json }
export class Running {
  readonly host: Host; dead: string | null = null; changes = 0; readonly said: string[] = [];
  /* what its boxes have offered, by name, once their scripts have run (up); an app can offer in a loop, so its file alone does not say */
  readonly offers = new Set<string>(); readonly about = new Map<string, About | { why: string }>(); readonly up: Promise<void>; private waits = new Set<string>(); private isUp = () => {};
  private p: ChildProcessWithoutNullStreams; private boxes = new Map<string, { said(m: Msg): void; failed(why: string): void }>();
  constructor(lean: Lean, readonly app: App, data: Json, around: Around) {
    this.up = new Promise(ok => { this.isUp = ok; setTimeout(ok, START).unref(); });
    const [cmd, args] = command();
    this.p = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'], env: { TZ: Intl.DateTimeFormat().resolvedOptions().timeZone }, cwd: '/' }); let rest = '', err = '';
    this.p.on('error', e => this.end('it did not start: ' + e.message)); this.p.on('exit', () => this.end('it stopped' + (err ? ': ' + err.trim().split('\n').pop()!.slice(0, 200) : '')));
    this.p.stdin.on('error', () => { /* exit says it */ }); this.p.stderr.on('data', d => { if (err.length < 2000) err += d; });
    this.p.stdout.setEncoding('utf8'); this.p.stdout.on('data', (d: string) => {
      rest += d; if (rest.length > LINE && !rest.includes('\n')) return this.end('it said more than fits');
      for (let i; (i = rest.indexOf('\n')) >= 0;) {
        const line = rest.slice(0, i); rest = rest.slice(i + 1); let m: { box?: unknown; said?: unknown; failed?: unknown; up?: unknown }; try { m = JSON.parse(line) as typeof m; } catch { continue; }
        const b = m && typeof m.box === 'string' ? this.boxes.get(m.box) : undefined; if (!b) continue;
        if (typeof m.failed === 'string') b.failed(m.failed.slice(0, 300)); else if (m.said && typeof m.said === 'object') { const x = m.said as Msg; if (x.exp7 === 'about') { if (typeof x.name === 'string' && this.about.size < 200) this.about.set(x.name.slice(0, 80), readAbout(x.about)); continue; } if (x.exp7 === 'offer' && typeof x.name === 'string' && this.offers.size < 200) this.offers.add(x.name.slice(0, 80)); b.said(x); }
        else if (m.up === true) { this.waits.delete(m.box as string); if (!this.waits.size) this.isUp(); }
      }
    });
    this.tell({ page: lean.page });
    this.host = lean.host(app, data, {
      apart: (_f, html, box, d, on): Box => {
        this.boxes.set(box, on); this.waits.add(box); const t = tree(lean, lean.wrap(html, box, d)); t.failed.forEach(w => on.failed(w)); this.tell({ box, start: t.start, scripts: [t.scripts[0], DESCRIBE, ...t.scripts.slice(1)] });
        return { post: m => this.tell({ box, tell: m }), free: () => { this.boxes.delete(box); } };
      },
      ask: async (what, x) => lean.ask(what, x, app.circuit), other: (id, kind) => around.other(id, kind), kind: k => around.kind(k),
      changed: () => { this.changes++; }, said: l => { if (this.said.length < 20) this.said.push(l); }, turned() {}, unseen: true
    });
  }
  private tell(m: unknown) { if (this.dead === null) this.p.stdin.write(JSON.stringify(m) + '\n'); }
  end(why = 'it was ended') { if (this.dead !== null) return; this.dead = why; this.isUp(); this.boxes.clear(); this.p.kill('SIGKILL'); this.host?.free(); }
}
