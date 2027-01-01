/* Where layouts are kept: all of a layout (its boxes and briefs, its reference images, what is built, what its boxes share) is read and written through here, and nowhere else. A layout is a
 * folder of files, by these names:
 *   layout.json, circuit.txt, data.json, opened.json                              (layouts.ts says what is in each)
 *   <box>/result.json, <box>/errors.json, <box>/result-<what is in it>.<kind>     what was built for a box
 *   <box>/images/<what is in it>.<kind>                                           its reference images
 * There are two places, and the server is started with one of them. Neither stands in for the other.
 *   Sealed (sealed.ts)   the person's own data repo on GitHub, sealed as every app's data is: --home
 *   Local (below)        plain files in one folder of this computer, for working without GitHub: --dir
 * A change is made on a Folder, which holds what was changed till all of it is written: whole, or not at all when it could not be. */
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { sleep } from './gh.js';

/* changed: the write was refused because the layout is another one than its writer read */
export type Result<T> = { ok: true; value: T } | { ok: false; why: string; changed?: true };
export const fail = (why: string): { ok: false; why: string } => ({ ok: false, why });

/* bound driven: what one file of a layout may be, in bytes. A name that is none of these is no file of a layout. big: kept in a file of its own where layouts are sealed */
const BOX = '[A-Za-z][A-Za-z0-9_]{0,39}';
const FILES: { name: RegExp; max: number; big?: true }[] = [
  { name: /^layout\.json$/, max: 1048576 }, { name: /^circuit\.txt$/, max: 1048576 }, { name: /^data\.json$/, max: 16777216 }, { name: /^opened\.json$/, max: 4096 },
  { name: new RegExp('^' + BOX + '/result\\.json$'), max: 4096 }, { name: new RegExp('^' + BOX + '/errors\\.json$'), max: 8192 },
  { name: new RegExp('^' + BOX + '/result-[0-9a-f]{16}\\.(html|svg|png|jpg|webp)$'), max: 1048576, big: true }, { name: new RegExp('^' + BOX + '/images/[0-9a-f]{16}\\.(png|jpg|webp)$'), max: 1048576, big: true } ];
export const ruleOf = (name: string) => FILES.find(f => f.name.test(name));

/* One layout's files, as they were when it was looked at, with what is changed in it since. Reading sees the changes */
export abstract class Folder {
  readonly changes = new Map<string, Buffer | null>();
  constructor(readonly id: string) {}
  protected abstract has(name: string): number | null;
  protected abstract words(name: string): string;
  protected abstract whole(name: string): Promise<Buffer>;
  protected abstract names(): string[];
  /* place(name): where that file is, in words for a person or an agent */
  abstract place(name: string): string;
  /* spare(name): that built file is not shown any more, since another took its place */
  abstract spare(name: string): void;
  /* size(name) -> its bytes, or null when it is not there. text(name): a small one. bytes(name): any; throws, saying why, when GitHub does not give it */
  size(name: string): number | null { const c = this.changes.get(name); return c === undefined ? this.has(name) : c && c.length; }
  text(name: string): string { const c = this.changes.get(name); return c ? c.toString('utf8') : this.words(name); }
  async bytes(name: string): Promise<Buffer> { return this.changes.get(name) ?? await this.whole(name); }
  /* ready(names): they are fetched side by side, so reading each after it does not wait */
  async ready(names: string[]): Promise<void> { await Promise.all(names.map(n => this.bytes(n))); }
  /* files() -> every file of it, by name */
  files(): string[] { return [...new Set([...this.names(), ...this.changes.keys()])].filter(n => this.size(n) !== null).sort(); }
  /* put(name, what) -> null, or why that can't be a file of a layout */
  put(name: string, what: string | Buffer): string | null {
    const b = Buffer.from(what as string), r = ruleOf(name); if (!r) return name + ' is no file of a layout'; if (b.length > r.max) return name + ' would be over ' + r.max + ' bytes';
    this.changes.set(name, b); return null;
  }
  remove(name: string): void { this.changes.set(name, null); }
}

/* f is run on the layout as it is now, and what it changed is written when it gives ok. When another writer came between, nothing is written and f is run again on what that one wrote: f says then
 * whether it still holds (rev) */
export type Work<T> = (d: Folder) => Result<T> | Promise<Result<T>>;
export interface Store {
  /* ids() -> what is taken as a layout's id there */
  ids(): Promise<Result<string[]>>;
  look(id: string): Promise<Result<Folder>>;
  /* often: a change that comes again and again by itself (what a built box saves) */
  change<T>(id: string, f: Work<T>, often?: boolean): Promise<Result<T>>;
  /* make(id, f): a new layout; one that is there is never written over */
  make<T>(id: string, f: Work<T>): Promise<Result<T>>;
  /* drop(id, may): the layout goes, when may says so of it as it is now; a whole copy is in this computer's Trash first */
  drop(id: string, may: Work<null>): Promise<Result<null>>;
  /* out(id, name, text) -> where on this computer a file made of it is put, for the person to take */
  out(id: string, name: string, text: string): Promise<Result<string>>;
}

/* toTrash(trash, folder) -> null, or why it is not in the Trash of this computer. trash: the program that puts it there (macOS 15 has /usr/bin/trash) */
const TRASH_MS = 20000;
export const TRASH = '/usr/bin/trash';
export function noTrash(trash: string): string | null { return fs.existsSync(trash) ? null : 'there is no ' + trash + ' here to put it in the Trash with (macOS 15 or later has it), so it is still there'; }
export function toTrash(trash: string, folder: string): string | null {
  const w = noTrash(trash); if (w) return w;
  try { execFileSync(trash, ['-s', folder], { timeout: TRASH_MS, stdio: ['ignore', 'ignore', 'pipe'] }); } catch (e) { const x = e as { stderr?: Buffer; message: string }; return 'the Trash did not take it: ' + (String(x.stderr || '').trim() || x.message); }
  return fs.lstatSync(folder, { throwIfNoEntry: false }) ? 'the Trash did not take it: its folder is still there' : null;
}
/* writeAll(dir, d) -> null, or why not all that is changed in d is in that folder */
export function writeAll(dir: string, changes: Map<string, Buffer | null>): string | null {
  for (const [name, what] of changes) {
    const parts = name.split('/'), file = parts.pop()!; let at = dir;
    for (const p of parts) {
      at = path.join(at, p); let st = fs.lstatSync(at, { throwIfNoEntry: false });
      if (!st) { if (what === null) break; try { fs.mkdirSync(at); } catch (e) { return 'the folder of box ' + parts[0] + ' could not be made: ' + (e as Error).message; } st = fs.lstatSync(at); }
      if (st.isSymbolicLink() || !st.isDirectory()) return 'the folder of box ' + parts[0] + ' is not a plain folder';
    }
    if (what === null) { fs.rmSync(path.join(at, file), { force: true }); continue; }
    const w = atomicWrite(at, file, what); if (w) return w;
  }
  return null;
}

/* ---- plain files in one folder of this computer: DIR/<layout id>/... ---- */
class Plain extends Folder {
  constructor(id: string, readonly dir: string) { super(id); }
  place(name: string) { return path.join(this.dir, name); }
  /* the files built before stay in its folder */
  spare() { /* as said */ }
  /* only a plain file in plain folders is there: no link is followed */
  protected has(name: string): number | null {
    const parts = name.split('/'), file = parts.pop()!; let at = this.dir;
    for (const p of parts) { at = path.join(at, p); if (!fs.lstatSync(at, { throwIfNoEntry: false })?.isDirectory()) return null; }
    const st = fs.lstatSync(path.join(at, file), { throwIfNoEntry: false }); return st && st.isFile() ? st.size : null;
  }
  protected words(name: string) { return fs.readFileSync(this.place(name), 'utf8'); }
  protected async whole(name: string) { return fs.readFileSync(this.place(name)); }
  protected names(): string[] {
    const out: string[] = [], look = (under: string, deep: number) => { for (const e of fs.readdirSync(path.join(this.dir, under), { withFileTypes: true })) { const n = under + e.name; if (e.isFile()) out.push(n); else if (e.isDirectory() && deep) look(n + '/', deep - 1); } };
    look('', 2); return out;
  }
}
export class Local implements Store {
  readonly root: string;
  constructor(dir: string, readonly trash = TRASH) {
    /* the data folder must already be there: the server makes no folder of its own choosing */
    const st = fs.statSync(dir, { throwIfNoEntry: false });
    if (!st || !st.isDirectory()) throw new Error('the data folder ' + dir + ' is not a folder that exists');
    this.root = fs.realpathSync(dir);
  }
  async ids(): Promise<Result<string[]>> { try { return { ok: true, value: fs.readdirSync(this.root).sort() }; } catch (e) { return fail('the data folder could not be read: ' + (e as Error).message); } }
  /* look(id) -> the layout's folder, checked to be a real folder directly inside the data folder (no link out) */
  async look(id: string): Promise<Result<Plain>> {
    const p = path.join(this.root, id), st = fs.lstatSync(p, { throwIfNoEntry: false });
    if (!st) return fail('there is no layout ' + id);
    if (st.isSymbolicLink() || !st.isDirectory()) return fail('layout ' + id + ' is not a plain folder in the data folder');
    if (path.dirname(fs.realpathSync(p)) !== this.root) return fail('layout ' + id + ' is outside the data folder');
    return { ok: true, value: new Plain(id, p) };
  }
  async change<T>(id: string, f: Work<T>): Promise<Result<T>> {
    const d = await this.look(id); if (!d.ok) return d;
    return alone(d.value.dir, async () => { const r = await f(d.value); if (!r.ok) return r; const w = writeAll(d.value.dir, d.value.changes); return w ? fail('not saved: ' + w) : r; });
  }
  async make<T>(id: string, f: Work<T>): Promise<Result<T>> {
    const p = path.join(this.root, id), d = new Plain(id, p); if (fs.lstatSync(p, { throwIfNoEntry: false })) return fail('layout ' + id + ' is already there');
    try { fs.mkdirSync(p); } catch (e) { return fail('layout ' + id + '\'s folder could not be made: ' + (e as Error).message); }
    const gone = <R>(r: R): R => { fs.rmSync(p, { recursive: true, force: true }); return r; };
    try { const r = await f(d); if (!r.ok) return gone(r); const w = writeAll(p, d.changes); return w ? gone(fail('not made: ' + w)) : r; } catch (e) { return gone(fail('not made: ' + (e as Error).message)); }
  }
  async drop(id: string, may: Work<null>): Promise<Result<null>> {
    const d = await this.look(id); if (!d.ok) return d;
    return alone(d.value.dir, async () => { const r = await may(d.value); if (!r.ok) return r; const w = toTrash(this.trash, d.value.dir); return w ? fail(w) : r; });
  }
  async out(id: string, name: string, text: string): Promise<Result<string>> {
    const d = await this.look(id); if (!d.ok) return d; const w = atomicWrite(d.value.dir, name, text); return w ? fail(w) : { ok: true, value: path.join(d.value.dir, name) };
  }
}

/* alone(folder, f) -> f(), with no other composer in this layout: two run at once when a layout is open on the Mac and on the phone. The one
 * that makes .lock is in; the other waits, 2 s at most. A lock older than 10 s is of one that stopped halfway, and goes */
const LOCK_MS = 2000, STALE_MS = 10000;
async function alone<T>(folder: string, f: () => Promise<Result<T>>): Promise<Result<T>> {
  const lock = path.join(folder, '.lock'), until = Date.now() + LOCK_MS;
  for (;;) {
    try { fs.closeSync(fs.openSync(lock, 'wx', 0o600)); break; } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') return fail('not saved: ' + (e as Error).message);
      const st = fs.lstatSync(lock, { throwIfNoEntry: false });
      if (st && Date.now() - st.mtimeMs > STALE_MS) { fs.rmSync(lock, { force: true }); continue; }
      if (Date.now() > until) return fail('not saved: another composer is saving this layout');
      await sleep(10);
    }
  }
  try { return await f(); } catch (e) { return fail('not saved: ' + (e as Error).message); } finally { fs.rmSync(lock, { force: true }); }
}

/* atomicWrite(folder, name, what) -> null, or why it failed. The text or bytes goes to a new file in the same folder, is flushed, then
 * renamed over the target, so a reader sees the old file or the new one, never part of one. The temporary file is removed when
 * anything fails. */
export function atomicWrite(folder: string, name: string, what: string | Buffer, mode = 0o644): string | null {
  if (name !== path.basename(name) || name.startsWith('.')) return 'a file name is one plain name';
  const tmp = path.join(folder, '.' + name + '.' + process.pid + '.' + randomBytes(6).toString('hex') + '.tmp');
  let fd: number | null = null;
  try {
    fd = fs.openSync(tmp, 'wx', mode);
    fs.writeFileSync(fd, what); fs.fsyncSync(fd); fs.closeSync(fd); fd = null;
    fs.renameSync(tmp, path.join(folder, name));
    return null;
  } catch (e) {
    if (fd !== null) fs.closeSync(fd);
    fs.rmSync(tmp, { force: true });
    return (e as Error).message;
  }
}
