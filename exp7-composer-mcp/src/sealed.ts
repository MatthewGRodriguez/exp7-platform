/* Layouts in the person's own data repo on GitHub, sealed as every app's data is: the same key (exp7-apps-mcp's --home folder), the same file (exp7-sealed/2 over exp7-app-backup/1, its
 * sealBackup and openBackup), under the same folder of the repo. Any composer, on any computer, and the platform itself read and write the same place.
 *   exp7-app-v1/composer/<c…>/atlas.sealed.json    one layout: { format, id, files: { name: text }, kept: { name: bytes } }. files: every small file of it (store.ts has the names), whole
 *   exp7-app-v1/composer/<c…>/<f…>.sealed.json     one big file of it, a reference image or a built file: { text } or { base64 }
 *   exp7-app-v1/composer/<t…>/                     a deleted one, the same files under another name, where there is no Trash of a computer to put it in (the app's). It can be put back
 * A name there says nothing: it is made from the key and the layout's id (and the file's name), so only who has the key can tell which layout it is, and two writers mean the same one. Each file
 * is sealed as app composer_<c…>, or composer_<c…>_<f…>, so none opens in another's place. What can be seen without the key: how many there are, how large, and when they change.
 * Conflicts: a change is made from the atlas as it was read, and GitHub takes it only over that very file (its sha). When only the atlas changed that is one conditional write. When big files come
 * or go it is one commit, all of it or none, as the platform does it (its repoCommit): the branch moves on only from where the atlas was looked at. Refused, the layout is read again and the change
 * is run again on it; a save made from an older layout.json (rev) then fails, and says so.
 * Live: whoever waits for what others change looks again and again (refresh, every). One look is the list of what is in exp7-app-v1, which GitHub gives only when it is another one than before (etag);
 * then what is in the composer's folder, and the atlases that are other files than before. What is pushed by GitHub itself, a hook or a stream, would need a server of ours that is always on.
 * Strict fail: with no key, no repo or no GitHub each call says why. Nothing is read from or written to a folder here in its place.
 * The server and the platform's app run this same code. What differs, the key, how a file is sealed and where a deleted one goes, is given to it (Ground): computer.ts and app.ts. */
import { createHash, hkdfSync } from 'node:crypto';
import { type GitHub, shaOf, sleep } from './github.js';
import { fail, Folder, ruleOf, type Binned, type Result, type Store, type Work } from './store.js';

export interface Key { raw: Uint8Array; id: string }
export interface Ground {
  /* the key as it is here now; noKey, otherKey: what its owner does when there is none, or another one */
  key(): Key | null; readonly noKey: string; readonly otherKey: string;
  /* an app's data sealed and opened, as the platform does it; each throws, saying why */
  seal(app: string, data: unknown, key: Key): Promise<string>; open(app: string, text: string, key: Key): Promise<unknown>;
  /* the Trash of this computer: why it can't be used, and a whole copy put in it. null: there is none, so a deleted layout stays in the repo, aside */
  readonly trash: { why(): string | null; take(id: string, files: Map<string, Buffer>): string | null } | null;
  /* a file made of a layout, put on this computer for the person to take */
  out(name: string, text: string): Result<string>;
}

const ROOT = 'exp7-app-v1', DIR = 'composer', AT = ROOT + '/' + DIR + '/', ATLAS = 'atlas.sealed.json', FORMAT = 'exp7-composer-atlas/1';
/* bound driven, beside what each file may be (store.ts): a layout's sealed atlas is at most 8 MiB, its big files at most 400 and 64 MiB; there are at most 200 layouts, and all there is of them
 * in the repo, sealed, is at most 10,000 files and 512 MiB, with the deleted ones that are kept aside, of which there are at most 50. What was there before stays in the repo's history, as with any
 * file in git, and is not counted */
export const BOUNDS = { atlas: 8 * 1048576, files: 400, bytes: 64 * 1048576, layouts: 200, most: 10000, all: 512 * 1048576, trash: 50 };
/* and in time: what the repo said holds for 3 s when it is only read; a change is tried 5 times, in 45 s; what a built box saves goes at most every 5 s, as the platform sends an app's data;
 * many big files go one a second, since GitHub takes 80 a minute. What is kept in memory of what was read is at most 64 MiB */
/* look: how often it is looked at live (LIVE in github.ts) */
export interface Pace { fresh: number; often: number; each: number; look?: number }
const PACE: Pace = { fresh: 3000, often: 5000, each: 1000 }, TRIES = 5, WHOLE = 45000, KEPT = 64 * 1048576, FEW = 10, LATE = 30000;

interface File { sha: string; size: number }
type Dirs = Map<string, Map<string, File>>;
/* the composer's folder in the repo as it was at one moment: its own sha, each layout's folder by name, and the deleted ones' */
interface Tip { sha: string; dirs: Dirs; bin: Dirs }
const every = (t: Tip) => [...t.dirs.values(), ...t.bin.values()];
interface Entry { name: string; dir?: string; content?: string; sha?: string | null }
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
  private last: Tip | null = null; private at = 0; private gen = 0; private tagged: { etag: string; tip: Tip } | null = null; private asking: Promise<Result<Tip>> | null = null; private main: string | null = null; private ours = '';
  private memory = new Map<string, { v: unknown; size: number }>(); private held = 0; private coming = new Map<string, Promise<unknown>>(); private said = new Set<string>(); private turn: Promise<unknown> = Promise.resolve(); private saved = new Map<string, number>();
  constructor(readonly ground: Ground, private gh: GitHub, private log: (s: string) => void = () => { /* nobody hears */ }, private pace: Pace = PACE) {}
  /* anew() -> the same place, with nothing known of it yet */
  anew(): Sealed { return new Sealed(this.ground, this.gh, this.log, this.pace); }

  private key(): Key { const k = this.ground.key(); if (!k) throw new Error('there is no key here for ' + this.gh.repo + ', so its layouts can\'t be opened. ' + this.ground.noKey); return k; }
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
    return r.ok ? { ok: true, value: this.main = r.out } : fail(r.status === 404 ? 'there is no repo ' + this.gh.repo + ' that this GitHub sign-in can see' : this.gh.repo + ' could not be read: ' + r.why);
  }
  /* look1(ref) -> the composer's folder as it is on that branch or commit */
  private async look1(ref: string): Promise<Result<Tip>> {
    const no = (why: string) => fail('your layouts in ' + this.gh.repo + ' could not be read: ' + why), had = this.tagged, l = await this.gh.api('GET', '/contents/' + ROOT + '?ref=' + encodeURIComponent(ref), ref === this.main ? { etag: had?.etag ?? '' } : {}), none: Tip = { sha: 'none', dirs: new Map(), bin: new Map() };
    const as = (tip: Tip): Result<Tip> => { if (ref === this.main && l.ok) this.tagged = l.etag ? { etag: l.etag, tip } : null; return { ok: true, value: tip }; }; if (!l.ok && l.status === 304 && had) return { ok: true, value: had.tip };
    /* not there is an answer only from a repo that is */
    if (!l.ok) { if (l.status !== 404) return no(l.why); const b = await this.branch(true); return b.ok ? { ok: true, value: none } : b; }
    try {
      const e = (JSON.parse(l.out) as { name: string; type: string; sha: string }[]).find(x => x.name === DIR && x.type === 'dir'); if (!e) return as(none); for (const t of [had?.tip, this.last]) if (t && t.sha === e.sha) return as(t);
      const t = await this.gh.api('GET', '/git/trees/' + e.sha + '?recursive=1'); if (!t.ok) return no(t.why); const v = JSON.parse(t.out) as { truncated: boolean; tree: { path: string; type: string; sha: string; size: number }[] }; if (v.truncated) return no('there are too many files');
      const dirs: Dirs = new Map(), bin: Dirs = new Map(); for (const f of v.tree) { const m = /^([ct][0-9a-f]{16})\/([a-z0-9]+\.sealed\.json)$/.exec(f.path); if (!m || f.type !== 'blob') continue; const to = m[1][0] === 'c' ? dirs : bin; if (!to.has(m[1])) to.set(m[1], new Map()); to.get(m[1])!.set(m[2], { sha: f.sha, size: f.size }); }
      for (const of of [dirs, bin]) for (const [n, d] of of) if (!d.has(ATLAS)) of.delete(n); return as({ sha: e.sha, dirs, bin });
    } catch { return no('GitHub\'s answer did not read'); }
  }
  /* tip(age, key) -> the newest known, at most age ms old, when it is sealed with the key here */
  private async tip(age: number, key: Key): Promise<Result<Tip>> {
    /* a clock that was set back makes it no newer */
    if (!this.last || Math.abs(Date.now() - this.at) >= age) {
      this.asking ??= (async () => { const b = await this.branch(); if (!b.ok) return b; const g = this.gen, t = await this.look1(b.value); if (g !== this.gen) return { ok: true as const, value: this.last! }; if (t.ok) { this.last = this.ahead(t.value); this.at = Date.now(); } return t; })().finally(() => { this.asking = null; });
      const t = await this.asking; if (!t.ok) return t;
    }
    /* another key gives other names, and all of it would seem to be gone: so at least one layout must be sealed with this one */
    const tip = this.last!, mark = tip.sha + key.id, all = every(tip); if (!all.length || this.ours === mark) return { ok: true, value: tip };
    for (const d of all) if (await this.sealedWith(d.get(ATLAS)!.sha) === key.id) { this.ours = mark; return { ok: true, value: tip }; }
    return fail('the layouts in ' + this.gh.repo + ' are sealed with another key than the one here. ' + this.ground.otherKey);
  }
  /* ahead(t) -> t with what was written here: for a moment after a write GitHub can still give the list from before it, and that is known by the atlas the write was over. For 30 s at most */
  private wrote = new Map<string, { over: Set<string>; files: Map<string, File> | null; until: number }>();
  private ahead(t: Tip): Tip {
    let dirs: Dirs | null = null; for (const [dir, w] of this.wrote) { if (Date.now() > w.until) { this.wrote.delete(dir); continue; } if (!w.over.has(t.dirs.get(dir)?.get(ATLAS)?.sha ?? '')) continue; dirs ??= new Map(t.dirs); if (w.files) dirs.set(dir, w.files); else dirs.delete(dir); }
    return dirs ? { ...t, sha: '', dirs } : t;
  }
  private sealedWith(sha: string): Promise<string> { return this.keep('key ' + sha, async () => { let id = ''; try { id = String((JSON.parse(await this.raw(sha)) as { key: { id: string } }).key.id); } catch (e) { if (e instanceof Away) throw e; } return { v: id, size: 64 }; }); }
  private raw(sha: string): Promise<string> { return this.keep('raw ' + sha, async () => { const v = await this.blob(sha); return { v, size: v.length }; }); }
  /* atlas(key, dir, sha) -> one layout; throws, saying why, when it does not open or read whole */
  private atlas(key: Key, dir: string, sha: string): Promise<Atlas> {
    return this.keep('atlas ' + key.id + ' ' + dir + ' ' + sha, async () => {
      const v = await this.ground.open(DIR + '_' + dir, await this.raw(sha), key) as { format?: unknown; id?: unknown; files?: Record<string, unknown>; kept?: Record<string, unknown> };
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
        let v; try { v = await this.ground.open(DIR + '_' + dir + '_' + f.slice(0, -12), await this.blob(sha), key) as { text?: string; base64?: string }; } catch (e) { throw e instanceof Away ? e : new Error(name + ' of layout ' + id + ' does not open: ' + (e as Error).message); }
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
    return this.safe(async () => { const key = this.key(), t = await this.tip(this.pace.fresh, key); if (!t.ok) return t; const d = await this.find(key, t.value, id); return !d.ok ? d : d.value ? { ok: true, value: d.value } : { ...fail('there is no layout ' + id), gone: true }; });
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
  private seal(key: Key, app: string, data: unknown): Promise<string> { return this.ground.seal(DIR + '_' + app, data, key); }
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
    let all = atlas.length - (d.sha === undefined ? 0 : d.there.get(ATLAS)!.size); for (const x of every(tip)) for (const f of x.values()) all += f.size; for (const g of gone) all -= d.there.get(g)!.size;
    const now = new Map(d.there), put = new Map<string, string>(); for (const u of up) {
      const text = sent.get(u.file) ?? await this.seal(key, d.dir + '_' + u.file.slice(0, -12), Buffer.from(u.what.toString('utf8')).equals(u.what) ? { text: u.what.toString('utf8') } : { base64: u.what.toString('base64') }); all += text.length; put.set(u.file, text); now.set(u.file, { sha: shaOf(text), size: text.length });
    }
    const many = every(tip).reduce((a, x) => a + x.size, 0) + up.length - gone.length; if (many > BOUNDS.most) return 'all layouts in ' + this.gh.repo + ' would be ' + many + ' files, and ' + BOUNDS.most + ' are the most';
    if (all > BOUNDS.all) return 'all layouts in ' + this.gh.repo + ' would be over ' + BOUNDS.all + ' bytes, sealed'; now.set(ATLAS, { sha: shaOf(atlas), size: atlas.length }); gone.forEach(g => now.delete(g)); const b = await this.branch(); if (!b.ok) return b.why;
    let w: string | null | typeof AGAIN;
    if (!up.length && !gone.length) { const p = await this.gh.put(AT + d.dir + '/' + ATLAS, atlas, 'exp7 composer layout (sealed)', d.sha, b.value); w = p.ok ? null : p.changed ? AGAIN : p.why; } else {
      for (const [file, text] of put) {
        if (sent.has(file)) continue; const r = await this.gh.api('POST', '/git/blobs', { jq: '.sha', body: { content: text, encoding: 'utf-8' } }); if (!r.ok) return r.why; if (r.out !== shaOf(text)) return 'GitHub has another file than the one sent'; sent.set(file, text); if (put.size > FEW) await sleep(this.pace.each);
      }
      w = await this.whole(d, b.value, 'exp7 composer layout (sealed)', [{ name: ATLAS, content: atlas }, ...[...put].map(([name, text]) => ({ name, sha: shaOf(text) })), ...gone.map(name => ({ name, sha: null }))], shaOf(atlas));
    }
    /* it need not be read back to be shown */
    if (w === null) { this.took(d.dir, now, d.sha); await this.keep('raw ' + now.get(ATLAS)!.sha, async () => ({ v: atlas, size: atlas.length })); } return w;
  }
  /* whole(d, branch, message, files, is) -> null once all these files of d's folder are in one commit: on the branch as it is, as long as the layout is the one d was read from. is: what its atlas is
   * then, or nothing when it goes */
  private whole(d: Sheaf, branch: string, message: string, files: Entry[], is: string | undefined): Promise<string | null | typeof AGAIN> {
    const now = (t: Tip) => t.dirs.get(d.dir)?.get(ATLAS)?.sha; return this.once(branch, message, files.map(f => ({ ...f, dir: f.dir ?? d.dir })), t => now(t) === d.sha, t => now(t) === is);
  }
  /* once(branch, message, files, holds, done) -> null once all these files are in one commit, AGAIN when what it was made from does not hold any more. done: it is there all the same. What came
   * meanwhile to other files of the repo is kept, and is no reason not to */
  private async once(branch: string, message: string, files: Entry[], holds: (t: Tip) => boolean, done: (t: Tip) => boolean): Promise<string | null | typeof AGAIN> {
    const at = branch.split('/').map(encodeURIComponent).join('/');
    for (let n = 0; n < TRIES; n++) {
      if (n) await sleep(150 * n + Math.random() * 150); const ref = await this.gh.api('GET', '/git/ref/heads/' + at, { jq: '.object.sha' }); if (!ref.ok) return ref.why;
      const now = await this.look1(ref.out); if (!now.ok) return now.why; if (!holds(now.value)) return AGAIN; const was = await this.gh.api('GET', '/git/commits/' + ref.out, { jq: '.tree.sha' }); if (!was.ok) return was.why;
      const tree = await this.gh.api('POST', '/git/trees', { jq: '.sha', body: { base_tree: was.out, tree: files.map(({ name, dir, ...x }) => ({ path: AT + dir + '/' + name, mode: '100644', type: 'blob', ...x })) } }); if (!tree.ok) return tree.why;
      const c = await this.gh.api('POST', '/git/commits', { jq: '.sha', body: { message, tree: tree.out, parents: [ref.out] } }); if (!c.ok) return c.why;
      const m = await this.gh.api('PATCH', '/git/refs/heads/' + at, { jq: '.object.sha', body: { sha: c.out, force: false } }); if (m.ok) return null; if (m.status === 409 || m.status === 422) continue;
      /* no answer is not a no: it may be there all the same */
      if (m.status && m.status < 500) return m.why; const then = await this.look1(branch); return then.ok && done(then.value) ? null : m.why;
    }
    return AGAIN;
  }
  /* took(dir, files, over): what is in the repo after a change of ours, so it need not be asked for. over: the atlas that was there */
  private took(dir: string, files: Map<string, File> | null, over = ''): void { const w = this.wrote.get(dir)?.over ?? new Set<string>(); w.add(over); this.wrote.set(dir, { over: w, files, until: Date.now() + LATE }); const dirs = new Map(this.last!.dirs); if (files) dirs.set(dir, files); else dirs.delete(dir); this.last = { ...this.last!, sha: '', dirs }; this.at = Date.now(); this.gen++; }
  /* refresh(): what is there is asked for again, however lately it was. forget(): and what is on its way was asked before a change of ours */
  refresh(): void { this.at = 0; }
  every(misses = 0): number { return this.gh.pace(this.pace.look, misses); }
  /* all(): which layouts there were at the last look, by what stands for them */
  all(): string { return this.last ? [...this.last.dirs.keys()].sort().join() : ''; }
  private forget(): void { this.refresh(); this.gen++; }

  drop(id: string, may: Work<null>): Promise<Result<null>> {
    return this.next(async () => {
      const key = this.key(), trash = this.ground.trash, w0 = trash?.why(); if (w0) return fail(w0);
      for (let n = 0, binned = ''; n < TRIES; n++) {
        const t = await this.tip(0, key); if (!t.ok) return t; const f = await this.find(key, t.value, id); if (!f.ok) return f; const d = f.value; if (!d) return fail('there is no layout ' + id); const r = await may(d); if (!r.ok) return r;
        /* a copy of all of it, opened, goes to the Trash first, as a folder of an own layouts folder (--dir, --import). Or, with no Trash here, it goes aside in the same commit, as it is */
        if (trash && binned !== d.sha) { const names = d.files(), all = new Map<string, Buffer>(); await d.ready(names); for (const x of names) all.set(x, await d.bytes(x)); const w = trash.take(id, all); if (w) return fail(w); binned = d.sha!; }
        if (!trash && t.value.bin.size >= BOUNDS.trash) return fail('the Trash has ' + BOUNDS.trash + ' layouts, which is the most: empty it first. This one is still there');
        const aside = trash ? [] : [...d.there].map(([name, x]) => ({ name, dir: this.nameOf(key, 't', id + '|' + d.sha), sha: x.sha }));
        const b = await this.branch(); if (!b.ok) return b; const w = await this.whole(d, b.value, 'exp7 composer layout deleted', [...aside, ...[...d.there.keys()].map(name => ({ name, sha: null }))], undefined);
        if (w === null) { this.took(d.dir, null, d.sha); if (!trash) this.forget(); return r; } if (w !== AGAIN) return fail((trash ? 'a copy of it is in the Trash, but ' : '') + 'it is still in ' + this.gh.repo + ': ' + w);
      }
      return fail('layout ' + id + ' keeps changing in ' + this.gh.repo + ', so it is still there');
    });
  }
  /* was1(key, files) -> the folder a deleted layout was in, its id and its name: its header says what it is sealed as */
  private async was1(key: Key, files: Map<string, File>): Promise<{ dir: string; id: string; title: string }> {
    const sha = files.get(ATLAS)!.sha, dir = /^userapp:composer_(c[0-9a-f]{16})$/.exec(String((JSON.parse(await this.raw(sha)) as { app?: unknown }).app))?.[1]; if (!dir) throw new Error('it is not a layout'); const a = await this.atlas(key, dir, sha);
    return { dir, id: a.id, title: String((JSON.parse(a.files.get('layout.json')?.text ?? '{}') as { name?: unknown }).name ?? a.id) };
  }
  /* the deleted ones that are aside in the repo */
  get bin(): Store['bin'] {
    if (this.ground.trash) return undefined; const again = () => fail('the Trash keeps changing in ' + this.gh.repo + '. Do it again');
    return {
      list: () => this.safe(async () => {
        const key = this.key(), t = await this.tip(this.pace.fresh, key); if (!t.ok) return t; const all = await Promise.all([...t.value.bin].map(async ([name, d]): Promise<Binned | null> => { try { const { id, title } = await this.was1(key, d); return { name, id, title }; } catch (e) { if (e instanceof Away) throw e; this.log(AT + name + ' in ' + this.gh.repo + ' is left out: ' + (e as Error).message); return null; } }));
        return { ok: true, value: all.filter((x): x is Binned => x !== null).sort((a, b) => a.title < b.title ? -1 : a.title > b.title ? 1 : 0) };
      }),
      back: name => this.next(async () => {
        const key = this.key(); for (let n = 0; n < TRIES; n++) {
          const t = await this.tip(0, key); if (!t.ok) return t; const files = t.value.bin.get(name); if (!files) return fail('it is not in the Trash any more'); const was = await this.was1(key, files);
          if (t.value.dirs.has(was.dir)) return fail('there is a layout ' + was.id + ' now, so this one stays in the Trash'); if (t.value.dirs.size >= BOUNDS.layouts) return fail(this.gh.repo + ' has ' + BOUNDS.layouts + ' layouts, which is the most');
          const b = await this.branch(); if (!b.ok) return b; const sha = files.get(ATLAS)!.sha, tree: Entry[] = [...files].flatMap(([f, x]) => [{ name: f, dir: was.dir, sha: x.sha }, { name: f, dir: name, sha: null }]);
          const w = await this.once(b.value, 'exp7 composer layout put back', tree, x => !x.dirs.has(was.dir) && x.bin.get(name)?.get(ATLAS)?.sha === sha, x => x.dirs.get(was.dir)?.get(ATLAS)?.sha === sha); this.forget(); this.wrote.delete(was.dir); if (w === null) return { ok: true, value: was.id }; if (w !== AGAIN) return fail('not put back: ' + w);
        }
        return again();
      }),
      empty: () => this.next(async () => {
        const key = this.key(); for (let n = 0; n < TRIES; n++) {
          const t = await this.tip(0, key); if (!t.ok) return t; const bin = t.value.bin; if (!bin.size) return { ok: true, value: 0 }; const b = await this.branch(); if (!b.ok) return b;
          const same = (x: Tip) => [...bin].every(([d, f]) => { const y = x.bin.get(d); return !!y && y.size === f.size; }), w = await this.once(b.value, 'exp7 composer Trash emptied', [...bin].flatMap(([dir, f]) => [...f.keys()].map(name => ({ name, dir, sha: null }))), same, x => ![...bin.keys()].some(d => x.bin.has(d))); this.forget(); if (w === null) return { ok: true, value: bin.size }; if (w !== AGAIN) return fail('not emptied: ' + w);
        }
        return again();
      })
    };
  }
  async out(_id: string, name: string, text: string): Promise<Result<string>> { return this.ground.out(name, text); }
}
