/* Where layouts are kept: all of a layout (its boxes and briefs, its reference images, what is built, what its boxes share) is read and written through here, and nowhere else. A layout is a
 * folder of files, by these names:
 *   layout.json, circuit.txt, data.json, opened.json, sent.json                   (layouts.ts says what is in each)
 *   <box>/result.json, <box>/errors.json, <box>/result-<what is in it>.<kind>     what was built for a box
 *   <box>/images/<what is in it>.<kind>                                           its reference images
 * There are two places, and the server is started with one of them. Neither stands in for the other.
 *   Sealed (sealed.ts)   the person's own data repo on GitHub, sealed as every app's data is: --home
 *   Local (local.ts)     plain files in one folder of this computer, for working without GitHub: --dir
 * A change is made on a Folder, which holds what was changed till all of it is written: whole, or not at all when it could not be. */
/* changed: the write was refused because the layout is another one than its writer read. gone: there is no such layout */
export type Result<T> = { ok: true; value: T } | { ok: false; why: string; changed?: true; gone?: true };
export const fail = (why: string): { ok: false; why: string } => ({ ok: false, why });

/* bound driven: what one file of a layout may be, in bytes. A name that is none of these is no file of a layout. big: kept in a file of its own where layouts are sealed */
const BOX = '[A-Za-z][A-Za-z0-9_]{0,39}';
const FILES: { name: RegExp; max: number; big?: true }[] = [
  { name: /^layout\.json$/, max: 1048576 }, { name: /^circuit\.txt$/, max: 1048576 }, { name: /^data\.json$/, max: 16777216 }, { name: /^opened\.json$/, max: 4096 }, { name: /^sent\.json$/, max: 32768 },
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
/* name: what stands for it there; id, title: the layout's own id and name */
export interface Binned { name: string; id: string; title: string }
export interface Store {
  /* ids() -> what is taken as a layout's id there */
  ids(): Promise<Result<string[]>>;
  look(id: string): Promise<Result<Folder>>;
  /* often: a change that comes again and again by itself (what a built box saves) */
  change<T>(id: string, f: Work<T>, often?: boolean): Promise<Result<T>>;
  /* make(id, f): a new layout; one that is there is never written over */
  make<T>(id: string, f: Work<T>): Promise<Result<T>>;
  /* drop(id, may): the layout goes, when may says so of it as it is now; a whole copy is in this computer's Trash first, or, where there is none, in bin */
  drop(id: string, may: Work<null>): Promise<Result<null>>;
  /* the deleted layouts that are kept beside the others, when they are: each can be put back (its id comes), or all of them go for good (how many) */
  readonly bin?: { list(): Promise<Result<Binned[]>>; back(name: string): Promise<Result<string>>; empty(): Promise<Result<number>> } | undefined;
  /* refresh(): the next look is at what is there then, however lately it was looked at. every(misses): in how many ms it may be looked at again, when somebody waits for a change and the last so many looks failed */
  refresh(): void; every(misses?: number): number;
  /* out(id, name, text) -> where on this computer a file made of it is put, for the person to take */
  out(id: string, name: string, text: string): Promise<Result<string>>;
}
