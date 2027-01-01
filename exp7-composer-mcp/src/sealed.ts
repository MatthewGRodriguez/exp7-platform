/* Layouts in the person's own data repo on GitHub, sealed as every app's data is: the same key (exp7-apps-mcp's --home folder), the same file (exp7-sealed/2 over exp7-app-backup/1, its
 * sealBackup and openBackup), under the same folder of the repo. Any composer, on any computer, and the platform itself read and write the same place.
 *   exp7-app-v1/composer/<c…>/atlas.sealed.json    one layout: { format, id, files: { name: text }, kept: { name: bytes } }. files: every small file of it (store.ts has the names), whole
 *   exp7-app-v1/composer/<c…>/<f…>.sealed.json     one big file of it, a reference image or a built file: { text } or { base64 }
 * A name there says nothing: it is made from the key and the layout's id (and the file's name), so only who has the key can tell which layout it is, and two writers mean the same one. Each file
 * is sealed as app composer_<c…>, or composer_<c…>_<f…>, so none opens in another's place. What can be seen without the key: how many there are, how large, and when they change.
 * Conflicts: a change is made from the atlas as it was read, and GitHub takes it only over that very file (its sha). When only the atlas changed that is one conditional write. When big files come
 * or go it is one commit, all of it or none, as the platform does it (its repoCommit): the branch moves on only from where the atlas was looked at. Refused, the layout is read again and the change
 * is run again on it; a save made from an older layout.json (rev) then fails, and says so.
 * Strict fail: with no key, no repo or no GitHub each call says why. Nothing is read from or written to a folder here in its place. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash, hkdfSync } from 'node:crypto';
import { beside, type Beside, type Key, type Keys } from './beside.js';
import { Gh, shaOf, sleep } from './gh.js';
import { atomicWrite, fail, Folder, noTrash, ruleOf, toTrash, TRASH, writeAll, type Result, type Store, type Work } from './store.js';

const ROOT = 'exp7-app-v1', DIR = 'composer', AT = ROOT + '/' + DIR + '/', ATLAS = 'atlas.sealed.json', FORMAT = 'exp7-composer-atlas/1', SHELL = 'exp7-composer-mcp';
/* bound driven, beside what each file may be (store.ts): a layout's sealed atlas is at most 8 MiB, its big files at most 400 and 64 MiB; there are at most 200 layouts, and all there is of them
 * in the repo, sealed, is at most 10,000 files and 512 MiB. What was there before stays in the repo's history, as with any file in git, and is not counted */
export const BOUNDS = { atlas: 8 * 1048576, files: 400, bytes: 64 * 1048576, layouts: 200, most: 10000, all: 512 * 1048576 };
/* and in time: what the repo said holds for 3 s when it is only read; a change is tried 5 times, in 45 s; what a built box saves goes at most every 5 s, as the platform sends an app's data;
 * many big files go one a second, since GitHub takes 80 a minute. What is kept in memory of what was read is at most 64 MiB */
export interface Pace { fresh: number; often: number; each: number }
const PACE: Pace = { fresh: 3000, often: 5000, each: 1000 }, TRIES = 5, WHOLE = 45000, KEPT = 64 * 1048576, FEW = 10;

interface File { sha: string; size: number }
/* the composer's folder in the repo as it was at one moment: its own sha, and each layout's folder by name */
interface Tip { sha: string; dirs: Map<string, Map<string, File>> }
interface Atlas { id: string; files: Map<string, { text: string; size: number }>; kept: Map<string, number> }
/* GitHub did not give it, which says nothing of what is there */
class Away extends Error {}
const AGAIN = Symbol('again');

class Sheaf extends Folder {
  constructor(id: string, readonly dir: string, readonly atlas: Atlas, readonly sha: string | undefined, readonly there: Map<string, File>, private at: string, private fileOf: (name: string) => string, private get: (name: string) => Promise<Buffer>) { super(id); }
  place(name: string) { return this.at + ', sealed: ' + this.id + '/' + name; }
  spare(name: string) { this.remove(name); }
  protected has(name: string): number | null { const f = this.atlas.files.get(name); if (f) return f.size; const n = this.atlas.kept.get(name); return n !== undefined && this.there.has(this.fileOf(name)) ? n : null; }
  protected words(name: string) { return this.atlas.files.get(name)!.text; }
  protected whole(name: string) { const f = this.atlas.files.get(name); return f ? Promise.resolve(Buffer.from(f.text)) : this.get(name); }
  protected names() { return [...this.atlas.files.keys(), ...this.atlas.kept.keys()]; }
}

export class Sealed implements Store {
  private last: Tip | null = null; private at = 0; private gen = 0; private asking: Promise<Result<Tip>> | null = null; private main: string | null = null; private ours = '';
  private memory = new Map<string, { v: unknown; size: number }>(); private held = 0; private coming = new Map<string, Promise<unknown>>(); private said = new Set<string>(); private turn: Promise<unknown> = Promise.resolve(); private saved = new Map<string, number>();
  private constructor(private B: Beside, private lean: unknown, readonly home: Keys, private gh: Gh, readonly trash: string, private log: (s: string) => void, private pace: Pace) {}
  /* open(home, gh) -> the place; throws, saying why, when it can't be used. home: the folder with the key, exp7-apps-mcp's own */
  static async open(home: string, gh: Gh, { trash = TRASH, log = () => { /* nobody hears */ }, pace = PACE }: { trash?: string; log?: (s: string) => void; pace?: Pace } = {}): Promise<Sealed> {
    const B = await beside('--home'), lean = await B.Lean.load(), key = { raw: new Uint8Array(32), id: createHash('sha256').update(new Uint8Array(32)).digest('hex').slice(0, 16) };
    /* an older one seals all it is given as an app's own data */
    if ((JSON.parse((await B.sealBackup(lean, '', {}, key, SHELL, 'composer')).text) as { app: string }).app !== 'userapp:composer') throw new Error('exp7-apps-mcp beside this one is older than 0.5.1: build it again');
    return new Sealed(B, lean, new B.Home(home), gh, trash, log, pace);
  }

  /* anew() -> the same place, with nothing known of it yet */
  anew(): Sealed { return new Sealed(this.B, this.lean, this.home, this.gh, this.trash, this.log, this.pace); }

  private key(): Key { const k = this.home.key(); if (!k) throw new Error('there is no key here for ' + this.gh.repo + ', so its layouts can\'t be opened. Its owner types the key code in a terminal on this computer, with --set-key'); return k; }
  /* nameOf(key, letter, of): what stands for it in the repo */
  private nameOf(key: Key, letter: string, of: string) { return letter + Buffer.from(hkdfSync('sha256', key.raw, '', 'exp7-composer-name/1|' + of, 8)).toString('hex'); }
  private fileOf(key: Key, id: string, name: string) { return this.nameOf(key, 'f', id + '|' + name) + '.sealed.json'; }

  /* ---- what is read ---- */
  private async keep<T>(name: string, get: () => Promise<{ v: T; size: number }>): Promise<T> {
    const had = this.memory.get(name); if (had) { this.memory.delete(name); this.memory.set(name, had); return had.v as T; }
    /* asked for twice at once, it is fetched once */
    const on = this.coming.get(name); if (on) return await on as T;
    const p = get().then(got => { this.memory.set(name, got); this.held += got.size; for (const [n, x] of this.memory) { if (this.held <= KEPT) break; this.memory.delete(n); this.held -= x.size; } return got.v; }).finally(() => { this.coming.delete(name); }); this.coming.set(name, p); return await p;
  }
  /* blob(sha) -> a file by what is in it, so it is the one the tip named whatever came after */
  private async blob(sha: string): Promise<string> {
    const r = await this.gh.api('GET', '/git/blobs/' + sha, { raw: true }); if (!r.ok) throw new Away('a layout\'s file in ' + this.gh.repo + ' could not be read: ' + r.why); if (shaOf(r.out) !== sha) throw new Away('GitHub gave another file than the one asked for'); return r.out;
  }
  private async branch(again = false): Promise<Result<string>> {
    if (this.main !== null && !again) return { ok: true, value: this.main }; const r = await this.gh.api('GET', '', { jq: '.default_branch' });
    return r.ok ? { ok: true, value: this.main = r.out } : fail(r.status === 404 ? 'there is no repo ' + this.gh.repo + ' that this computer\'s GitHub sign-in can see' : this.gh.repo + ' could not be read: ' + r.why);
  }
  /* look1(ref) -> the composer's folder as it is on that branch or commit */
  private async look1(ref: string): Promise<Result<Tip>> {
    const no = (why: string) => fail('your layouts in ' + this.gh.repo + ' could not be read: ' + why), l = await this.gh.api('GET', '/contents/' + ROOT + '?ref=' + encodeURIComponent(ref)), none: Tip = { sha: 'none', dirs: new Map() };
    /* not there is an answer only from a repo that is */
    if (!l.ok) { if (l.status !== 404) return no(l.why); const b = await this.branch(true); return b.ok ? { ok: true, value: none } : b; }
    try {
      const e = (JSON.parse(l.out) as { name: string; type: string; sha: string }[]).find(x => x.name === DIR && x.type === 'dir'); if (!e) return { ok: true, value: none }; if (this.last && this.last.sha === e.sha) return { ok: true, value: this.last };
      const t = await this.gh.api('GET', '/git/trees/' + e.sha + '?recursive=1'); if (!t.ok) return no(t.why); const v = JSON.parse(t.out) as { truncated: boolean; tree: { path: string; type: string; sha: string; size: number }[] }; if (v.truncated) return no('there are too many files');
      const dirs = new Map<string, Map<string, File>>(); for (const f of v.tree) { const m = /^(c[0-9a-f]{16})\/([a-z0-9]+\.sealed\.json)$/.exec(f.path); if (!m || f.type !== 'blob') continue; if (!dirs.has(m[1])) dirs.set(m[1], new Map()); dirs.get(m[1])!.set(m[2], { sha: f.sha, size: f.size }); }
      for (const [n, d] of dirs) if (!d.has(ATLAS)) dirs.delete(n); return { ok: true, value: { sha: e.sha, dirs } };
    } catch { return no('GitHub\'s answer did not read'); }
  }
  /* tip(age, key) -> the newest known, at most age ms old, when it is sealed with the key here */
  private async tip(age: number, key: Key): Promise<Result<Tip>> {
    if (!this.last || Date.now() - this.at >= age) {
      this.asking ??= (async () => { const b = await this.branch(); if (!b.ok) return b; const g = this.gen, t = await this.look1(b.value); if (g !== this.gen) return { ok: true as const, value: this.last! }; if (t.ok) { this.last = t.value; this.at = Date.now(); } return t; })().finally(() => { this.asking = null; });
      const t = await this.asking; if (!t.ok) return t;
    }
    /* another key gives other names, and all of it would seem to be gone: so at least one layout must be sealed with this one */
    const tip = this.last!, mark = tip.sha + key.id; if (!tip.dirs.size || this.ours === mark) return { ok: true, value: tip };
    for (const d of tip.dirs.values()) if (await this.sealedWith(d.get(ATLAS)!.sha) === key.id) { this.ours = mark; return { ok: true, value: tip }; }
    return fail('the layouts in ' + this.gh.repo + ' are sealed with another key than the one here. Its owner types the key code they were made with, with --set-key');
  }
  private sealedWith(sha: string): Promise<string> { return this.keep('key ' + sha, async () => { let id = ''; try { id = String((JSON.parse(await this.raw(sha)) as { key: { id: string } }).key.id); } catch (e) { if (e instanceof Away) throw e; } return { v: id, size: 64 }; }); }
  private raw(sha: string): Promise<string> { return this.keep('raw ' + sha, async () => { const v = await this.blob(sha); return { v, size: v.length }; }); }
  /* atlas(key, dir, sha) -> one layout; throws, saying why, when it does not open or read whole */
  private atlas(key: Key, dir: string, sha: string): Promise<Atlas> {
    return this.keep('atlas ' + key.id + ' ' + dir + ' ' + sha, async () => {
      const v = (await this.B.openBackup(this.lean, '', await this.raw(sha), key, DIR + '_' + dir)).data as { format?: unknown; id?: unknown; files?: Record<string, unknown>; kept?: Record<string, unknown> };
      const is = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x), a: Atlas = { id: String(v.id), files: new Map(), kept: new Map() }; let size = 0;
      if (v.format !== FORMAT || typeof v.id !== 'string' || !is(v.files) || !is(v.kept) || this.nameOf(key, 'c', v.id) !== dir) throw new Error('it is not a layout this composer knows (' + FORMAT + ')');
      for (const [n, text] of Object.entries(v.files)) { const r = ruleOf(n), b = typeof text === 'string' ? Buffer.byteLength(text) : -1; if (!r || r.big || b < 0 || b > r.max) throw new Error('its ' + n + ' does not read'); a.files.set(n, { text: text as string, size: b }); size += b; }
      for (const [n, b] of Object.entries(v.kept)) { const r = ruleOf(n); if (!r?.big || !Number.isInteger(b) || (b as number) < 0 || (b as number) > r.max) throw new Error('its ' + n + ' does not read'); a.kept.set(n, b as number); }
      return { v: a, size };
    });
  }
  private sheaf(key: Key, id: string, dir: string, atlas: Atlas, there: Map<string, File>): Sheaf {
    const fileOf = (name: string) => this.fileOf(key, id, name);
    return new Sheaf(id, dir, atlas, there.get(ATLAS)?.sha, there, this.gh.repo, fileOf, name => {
      const f = fileOf(name), sha = there.get(f)?.sha; if (sha === undefined) throw new Error(name + ' is not in ' + this.gh.repo);
      return this.keep('file ' + key.id + ' ' + dir + ' ' + sha, async () => {
        let v; try { v = (await this.B.openBackup(this.lean, '', await this.blob(sha), key, DIR + '_' + dir + '_' + f.slice(0, -12))).data as { text?: string; base64?: string }; } catch (e) { throw e instanceof Away ? e : new Error(name + ' of layout ' + id + ' does not open: ' + (e as Error).message); }
        const b = typeof v.text === 'string' ? Buffer.from(v.text) : Buffer.from(String(v.base64), 'base64'); if (!name.includes(createHash('sha256').update(b).digest('hex').slice(0, 16))) throw new Error(name + ' of layout ' + id + ' is another file than it says'); return { v: b, size: b.length };
      });
    });
  }
  /* find(key, tip, id) -> that layout, or null when it is not there */
  private async find(key: Key, tip: Tip, id: string): Promise<Result<Sheaf | null>> {
    const dir = this.nameOf(key, 'c', id), there = tip.dirs.get(dir); if (!there) return { ok: true, value: null };
    try { return { ok: true, value: this.sheaf(key, id, dir, await this.atlas(key, dir, there.get(ATLAS)!.sha), there) }; } catch (e) { return fail(e instanceof Away ? e.message : 'layout ' + id + ' in ' + this.gh.repo + ' does not open: ' + (e as Error).message); }
  }
  private async safe<T>(f: () => Promise<Result<T>>): Promise<Result<T>> { try { return await f(); } catch (e) { return fail((e as Error).message); } }

  ids(): Promise<Result<string[]>> {
    return this.safe(async () => {
      const key = this.key(), t = await this.tip(this.pace.fresh, key); if (!t.ok) return t;
      /* one that does not open is left out alone, and said in the log: what its id is can't be told */
      const all = await Promise.all([...t.value.dirs].map(async ([dir, d]) => { const sha = d.get(ATLAS)!.sha; try { return (await this.atlas(key, dir, sha)).id; } catch (e) { if (e instanceof Away) throw e; if (!this.said.has(sha) && this.said.size < 1000) { this.said.add(sha); this.log(AT + dir + ' in ' + this.gh.repo + ' is left out: ' + (e as Error).message); } return null; } }));
      return { ok: true, value: all.filter((x): x is string => x !== null).sort() };
    });
  }
  look(id: string): Promise<Result<Folder>> {
    return this.safe(async () => { const key = this.key(), t = await this.tip(this.pace.fresh, key); if (!t.ok) return t; const d = await this.find(key, t.value, id); return !d.ok ? d : d.value ? { ok: true, value: d.value } : fail('there is no layout ' + id); });
  }

  /* ---- what is written: one change at a time ---- */
  private next<T>(f: () => Promise<Result<T>>): Promise<Result<T>> { const r = this.turn.then(() => this.safe(f)); this.turn = r; return r; }
  async change<T>(id: string, f: Work<T>, often = false): Promise<Result<T>> {
    if (often) { const wait = (this.saved.get(id) ?? 0) + this.pace.often - Date.now(); if (wait > 0) await sleep(wait); this.saved.set(id, Date.now()); if (this.saved.size > BOUNDS.layouts) this.saved.delete(this.saved.keys().next().value!); }
    return this.next(() => this.work(id, d => d ? f(d) : fail('there is no layout ' + id), 'saved'));
  }
  make<T>(id: string, f: Work<T>): Promise<Result<T>> {
    return this.next(() => this.work(id, (d, tip, key) => {
      if (d) return fail('layout ' + id + ' is already there'); if (tip.dirs.size >= BOUNDS.layouts) return fail('not made: ' + this.gh.repo + ' has ' + BOUNDS.layouts + ' layouts, which is the most');
      const dir = this.nameOf(key, 'c', id), blank = this.sheaf(key, id, dir, { id, files: new Map(), kept: new Map() }, new Map()); return [blank, f(blank)];
    }, 'made'));
  }
  /* work(id, f, done) -> f of the layout as it is now, once what it changed is in the repo. f is run again when another writer came between */
  private async work<T>(id: string, f: (d: Sheaf | null, tip: Tip, key: Key) => Result<T> | Promise<Result<T>> | [Sheaf, Result<T> | Promise<Result<T>>], done: string): Promise<Result<T>> {
    const key = this.key(), end = Date.now() + WHOLE, sent = new Map<string, string>();
    for (let n = 0; n < TRIES && Date.now() < end; n++) {
      if (n) await sleep(150 * n + Math.random() * 150); const t = await this.tip(0, key); if (!t.ok) return t; const had = await this.find(key, t.value, id); if (!had.ok) return had;
      const g = f(had.value, t.value, key), [d, of] = Array.isArray(g) ? g : [had.value, g], r = await of; if (!r.ok || !d) return r;
      const w = await this.commit(key, d, t.value, sent); if (w === null) return r; if (w !== AGAIN) return fail('not ' + done + ': ' + w);
    }
    return fail('not ' + done + ': layout ' + id + ' keeps changing in ' + this.gh.repo + '. Do it again');
  }
  private async seal(key: Key, app: string, data: unknown): Promise<string> { return (await this.B.sealBackup(this.lean, '', data, key, SHELL, DIR + '_' + app)).text; }
  /* commit(key, d, tip, sent) -> null once what is changed in d is in the repo, AGAIN when the layout there is another one by now, or why not. sent: the big files GitHub has from a try before */
  private async commit(key: Key, d: Sheaf, tip: Tip, sent: Map<string, string>): Promise<string | null | typeof AGAIN> {
    const files = new Map([...d.atlas.files].map(([n, f]) => [n, f.text])), kept = new Map(d.atlas.kept), up: { file: string; name: string; what: Buffer }[] = [], gone: string[] = []; let moved = false;
    for (const [name, what] of d.changes) {
      const big = ruleOf(name)!.big, file = big ? this.fileOf(key, d.id, name) : '';
      if (!big) { const text = what?.toString('utf8'); if (files.get(name) === text) continue; moved = true; if (text === undefined) files.delete(name); else { if (!Buffer.from(text).equals(what!)) return name + ' is not text'; files.set(name, text); } }
      /* a big file is named by what is in it, so one that is there is the same */
      else if (what === null) { if (kept.delete(name)) moved = true; if (d.there.has(file)) gone.push(file); } else if (!kept.has(name) || !d.there.has(file)) { moved = true; kept.set(name, what.length); up.push({ file, name, what }); }
    }
    if (!moved && !gone.length) return null; const bytes = [...kept.values()].reduce((a, b) => a + b, 0);
    if (kept.size > BOUNDS.files || bytes > BOUNDS.bytes) return 'layout ' + d.id + ' would have ' + kept.size + ' images and built files of ' + bytes + ' bytes, and ' + BOUNDS.files + ' of ' + BOUNDS.bytes + ' bytes are the most';
    const atlas = await this.seal(key, d.dir, { format: FORMAT, id: d.id, files: Object.fromEntries(files), kept: Object.fromEntries(kept) }); if (atlas.length > BOUNDS.atlas) return 'layout ' + d.id + ' would be over ' + BOUNDS.atlas + ' bytes, sealed';
    let all = atlas.length - (d.sha === undefined ? 0 : d.there.get(ATLAS)!.size); for (const x of tip.dirs.values()) for (const f of x.values()) all += f.size; for (const g of gone) all -= d.there.get(g)!.size;
    const now = new Map(d.there), put = new Map<string, string>(); for (const u of up) {
      const text = sent.get(u.file) ?? await this.seal(key, d.dir + '_' + u.file.slice(0, -12), Buffer.from(u.what.toString('utf8')).equals(u.what) ? { text: u.what.toString('utf8') } : { base64: u.what.toString('base64') }); all += text.length; put.set(u.file, text); now.set(u.file, { sha: shaOf(text), size: text.length });
    }
    const many = [...tip.dirs.values()].reduce((a, x) => a + x.size, 0) + up.length - gone.length; if (many > BOUNDS.most) return 'all layouts in ' + this.gh.repo + ' would be ' + many + ' files, and ' + BOUNDS.most + ' are the most';
    if (all > BOUNDS.all) return 'all layouts in ' + this.gh.repo + ' would be over ' + BOUNDS.all + ' bytes, sealed'; now.set(ATLAS, { sha: shaOf(atlas), size: atlas.length }); gone.forEach(g => now.delete(g)); const b = await this.branch(); if (!b.ok) return b.why;
    let w: string | null | typeof AGAIN;
    if (!up.length && !gone.length) { const p = await this.gh.put(AT + d.dir + '/' + ATLAS, atlas, 'exp7 composer layout (sealed)', d.sha, b.value); w = p.ok ? null : p.changed ? AGAIN : p.why; } else {
      for (const [file, text] of put) {
        if (sent.has(file)) continue; const r = await this.gh.api('POST', '/git/blobs', { jq: '.sha', body: { content: text, encoding: 'utf-8' } }); if (!r.ok) return r.why; if (r.out !== shaOf(text)) return 'GitHub has another file than the one sent'; sent.set(file, text); if (put.size > FEW) await sleep(this.pace.each);
      }
      w = await this.whole(d, b.value, 'exp7 composer layout (sealed)', [{ name: ATLAS, content: atlas }, ...[...put].map(([name, text]) => ({ name, sha: shaOf(text) })), ...gone.map(name => ({ name, sha: null }))], shaOf(atlas));
    }
    if (w === null) this.took(d.dir, now); return w;
  }
  /* whole(d, branch, message, files, is) -> null once all these files of d's folder are in one commit: on the branch as it is, as long as the layout is the one d was read from. is: what its atlas is
   * then, or nothing when it goes */
  private async whole(d: Sheaf, branch: string, message: string, files: { name: string; content?: string; sha?: string | null }[], is: string | undefined): Promise<string | null | typeof AGAIN> {
    const at = branch.split('/').map(encodeURIComponent).join('/'), shaNow = async (ref: string): Promise<Result<string | undefined>> => { const t = await this.look1(ref); return t.ok ? { ok: true, value: t.value.dirs.get(d.dir)?.get(ATLAS)?.sha } : t; };
    for (let n = 0; n < TRIES; n++) {
      if (n) await sleep(150 * n + Math.random() * 150); const ref = await this.gh.api('GET', '/git/ref/heads/' + at, { jq: '.object.sha' }); if (!ref.ok) return ref.why;
      const now = await shaNow(ref.out); if (!now.ok) return now.why; if (now.value !== d.sha) return AGAIN; const was = await this.gh.api('GET', '/git/commits/' + ref.out, { jq: '.tree.sha' }); if (!was.ok) return was.why;
      const tree = await this.gh.api('POST', '/git/trees', { jq: '.sha', body: { base_tree: was.out, tree: files.map(({ name, ...x }) => ({ path: AT + d.dir + '/' + name, mode: '100644', type: 'blob', ...x })) } }); if (!tree.ok) return tree.why;
      const c = await this.gh.api('POST', '/git/commits', { jq: '.sha', body: { message, tree: tree.out, parents: [ref.out] } }); if (!c.ok) return c.why;
      const m = await this.gh.api('PATCH', '/git/refs/heads/' + at, { jq: '.object.sha', body: { sha: c.out, force: false } }); if (m.ok) return null; if (m.status === 409 || m.status === 422) continue;
      /* no answer is not a no: it may be there all the same */
      if (m.status && m.status < 500) return m.why; const then = await shaNow(branch); return then.ok && then.value === is ? null : m.why;
    }
    return AGAIN;
  }
  /* took(dir, files): what is in the repo after a change of ours, so it need not be asked for */
  private took(dir: string, files: Map<string, File> | null): void { const dirs = new Map(this.last!.dirs); if (files) dirs.set(dir, files); else dirs.delete(dir); this.last = { sha: '', dirs }; this.at = Date.now(); this.gen++; }

  drop(id: string, may: Work<null>): Promise<Result<null>> {
    return this.next(async () => {
      const key = this.key(), w0 = noTrash(this.trash); if (w0) return fail(w0);
      for (let n = 0, binned = ''; n < TRIES; n++) {
        const t = await this.tip(0, key); if (!t.ok) return t; const f = await this.find(key, t.value, id); if (!f.ok) return f; const d = f.value; if (!d) return fail('there is no layout ' + id); const r = await may(d); if (!r.ok) return r;
        /* a copy of all of it, opened, goes to the Trash first, as a folder of an own layouts folder (--dir, --import) */
        if (binned !== d.sha) {
          const tmp = fs.mkdtempSync(path.join(this.home.dir, 'trash-')), at = path.join(tmp, id);
          try { const names = d.files(), all = new Map<string, Buffer>(); await d.ready(names); for (const x of names) all.set(x, await d.bytes(x)); fs.mkdirSync(at, { mode: 0o700 }); const w = writeAll(at, all) || toTrash(this.trash, at); if (w) return fail(w); binned = d.sha!; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
        }
        const b = await this.branch(); if (!b.ok) return b; const w = await this.whole(d, b.value, 'exp7 composer layout deleted', [...d.there.keys()].map(name => ({ name, sha: null })), undefined);
        if (w === null) { this.took(d.dir, null); return r; } if (w !== AGAIN) return fail('a copy of it is in the Trash, but it is still in ' + this.gh.repo + ': ' + w);
      }
      return fail('layout ' + id + ' keeps changing in ' + this.gh.repo + ', so it is still there');
    });
  }
  /* out(id, name, text): in the key's folder, in finished/ */
  async out(_id: string, name: string, text: string): Promise<Result<string>> {
    const dir = path.join(this.home.dir, 'finished'); try { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); } catch (e) { return fail((e as Error).message); } const w = atomicWrite(dir, name, text); return w ? fail(w) : { ok: true, value: path.join(dir, name) };
  }
}
