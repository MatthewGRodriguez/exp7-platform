/* Layouts on disk: one folder per layout, under the data folder the server was started with.
 *   DIR/<layout id>/layout.json   (exp7-composer-layout/1)
 *   DIR/<layout id>/<box id>/images/<name>   a box's reference images; a group's are under its id the same way
 *   DIR/<layout id>/<box id>/result.json     what was built for the box (exp7-composer-result/1), naming one file beside it,
 *                                            result-<what is in it>.<kind>
 *   DIR/<layout id>/<layout id>.exp7-app.json   the layout finished: one file the platform runs as an app
 *   DIR/<layout id>/data.json     what its built boxes share (exp7-composer-data/1), one value a key; only the screen reads it
 *   DIR/<layout id>/opened.json   the app it was opened from (exp7-composer-opened/1), when it was
 *   DIR/<layout id>/<box id>/errors.json     what failed in that file when the composer ran it (exp7-composer-errors/1)
 * The fields follow the composer's view drafts (exp7-view-draft/6): a box is { id, name, box, depth } as a layer is, plus its
 * brief, and, when it has them, its group and its images. A layout with groups lists them. A layout with pages lists their ids, in
 * order, and each of its boxes names the one it is on; a layout without is one page.
 * A group or a page can have a brief of its own, for all its boxes together: a group's is in it, the pages' are in briefs, by page id. Runs and stages are left out. Every check is the composer's own (Exp7ComposerGeometry): boardWhy, boxWhy, depthWhy.
 * Strict fail and carry on: a box that fails is left out of what is read and named with why; the rest is read. A write that
 * fails changes nothing on disk. A write keeps each box the file holds that failed to read, as it is, and is refused when the
 * file is no longer the one its writer read (rev). Writes are atomic (a file beside the target, then a rename) and never leave the layout's
 * folder. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { model, pieces, type Geometry, type Box, type Board, type Part, type State, apps } from './geometry.js';

export const FORMAT = 'exp7-composer-layout/1';
/* bound driven: one layout file is at most 1 MiB, as the composer's bridge holds a draft (BRIDGE.MAX_FILE) */
export const MAX_FILE = 1048576;

/* bound driven: a box has at most 6 reference images of at most 1 MiB, named by what is in them */
/* and at most 12 changes asked for, in the order they were asked. A change and a brief are as long as they need to be (Matthew 2026-12-31: "can we change that so there is no limit?"); only the whole file is held to MAX_FILE */
export const CHANGES = 12;
export const IMAGES = 6, MAX_IMAGE = 1048576, IMAGE = /^[0-9a-f]{16}\.(png|jpg|webp)$/;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

export interface LayoutBox { id: string; name: string; box: Box; depth: number; brief: string; group?: string; images?: string[]; page?: string; changes?: string[]; from?: From; state?: string; by?: string; all?: true; but?: string[]; like?: string }
/* all: it is on every page, but those in but, as one box (page is the one it was made on). like: this box is its page's own version of that shared one (screen/model.js) */
/* by: the box that draws this one, inside its page (screen/pieces.js): a piece of it */
/* a group's states, one shown at a time: a box of the group is in one of them, or in every one */
export interface GroupState { id: string; name: string; brief?: string }
/* from: the box a group, or a box in a group, was made of by splitting it, which is not in the layout any more; its folder stays, with its reference images (named here) and what was built */
/* images: reference images for all its boxes together, in DIR/<layout id>/<group id>/images */
export interface Group { id: string; name: string; brief?: string; images?: string[]; from?: From; states?: GroupState[] }
export interface From { box: string; images?: string[] }
export interface Layout { format: string; id: string; name: string; board: Board; boxes: LayoutBox[]; groups?: Group[]; pages?: string[]; briefs?: Record<string, string>; shape?: 'keep' }
export interface Failed { box: string; why: string }
/* one built file fills its box: a page of its own, a drawing or a picture. ask names what it was built from (askOf) */
export const RESULT_FORMAT = 'exp7-composer-result/1', MAX_RESULT = 1048576;
export type Kind = 'html' | 'svg' | 'png' | 'jpg' | 'webp';
export interface Built { kind: Kind; file: string; ask: string }
/* what a read gives: the layout with every box that passed, each box that failed with why, which file it was (rev, the sha256
 * of its bytes), what each box asks for now (asks), what is built, for every box folder that holds a result (results), and, for a box whose result only lacks the last
 * changes asked for, those changes (changes) */
/* results are those of the layout's boxes and of the boxes these were split from; taken: the ids of the other boxes there were, whose folders stay, so no new box gets one.
 * errors: what failed in the file built for a box when the composer ran it */
/* what is in a finished app: its boxes, the pieces inside them, what was left out or is older than its brief, and the other apps it works with */
export interface Finished { boxes: string[]; pieces: string[]; left: string[]; older: string[]; uses: string[]; kinds: string[] }
/* circuit: true when the layout has one of its own (circuit.txt) */
/* opened: the app of the platform the layout was opened from: its id there, whose it is (by) when it is another person's, how they gave it: a copy, or together (one app with them); or change, what that person would have different in an app of one's own.
 * base: the owner's file it was opened from, for together. is: which change it is, name: the app's name in it, and part: not all of it could be opened, for change */
export interface Opened { app: string; by?: string; how: 'own' | 'copy' | 'together' | 'change'; base?: string; is?: string; name?: string; part?: true }
const OPENED = 'exp7-composer-opened/1';
export interface Read { opened?: Opened; circuit?: true; layout: Layout; failed: Failed[]; rev: string; asks: Record<string, string>; results: Record<string, Built>; changes: Record<string, string[]>; errors: Record<string, string[]>; taken: string[] }
const ERRORS = 'exp7-composer-errors/1';
/* as the platform reads an app: what is in one box is at most this long */
const MAX_IN_APP = 1398104;
/* bound driven, as screen/link.js has them: a name is at most 80 characters, and all of a layout's shared data at most 1 MiB as
 * JSON; the file, laid out on lines and in UTF-8, at most 16 */
export const APP_FORMAT = 'exp7-layout-app/1', MAX_APP = 8 * 1048576;
export const MAX_CIRCUIT = 262144;
export const DATA_FORMAT = 'exp7-composer-data/1', MAX_DATA = 1048576, MAX_FILE_DATA = 16 * MAX_DATA;
const KEY = /^[A-Za-z][A-Za-z0-9_.]{0,79}$/;
/* passed: the entries of the file's list that passed, as the file has them */
type Checked = Pick<Read, 'layout' | 'failed'> & { passed: unknown[] };
const RESULT = /^result-[0-9a-f]{16}\.(html|svg|png|jpg|webp)$/, ASK = /^[0-9a-f]{12}$/;

/* askOf(b, l) -> a name for what a box asks for: its brief, its reference images and its group's own, the briefs of its group, its state and its page when
 * they have one, that another box draws it, and the changes asked for when there are any. Its name, place and size are not in it */
export function askOf(b: LayoutBox, l: Layout): string {
  const of = l.groups?.find(x => x.id === b.group), g = of?.brief || '', s = of?.states?.find(x => x.id === b.state)?.brief?.trim() || '', p = (b.page !== undefined && l.briefs && Object.hasOwn(l.briefs, b.page) ? l.briefs[b.page] : '') || '';
  return createHash('sha256').update(JSON.stringify([b.brief.trim(), b.images || [], ...(g || p ? [g.trim(), p.trim()] : []), ...(s ? [{ state: s }] : []), ...(b.by !== undefined ? [{ by: b.by }] : []), ...(of?.images?.length ? [{ group: of.images }] : []), ...(b.changes?.length ? [{ changes: b.changes }] : [])])).digest('hex').slice(0, 12);
}
/* waiting(b, l, ask) -> the changes asked for since the result with this ask was built, when they are all that sets it apart from what the
 * box asks for now; null when it is built from that already, or when more than changes is new (its brief, an image, a change taken back) */
function waiting(b: LayoutBox, l: Layout, ask: string): string[] | null {
  const all = b.changes || [];
  for (let n = 0; n < all.length; n++) if (askOf({ ...b, changes: all.slice(0, n) }, l) === ask) return all.slice(n);
  return null;
}
/* kindOf(bytes) -> the picture it is, by its first bytes, or null */
function kindOf(bytes: Buffer): 'png' | 'jpg' | 'webp' | null {
  const head = bytes.subarray(0, 12);
  return head.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'png' : head[0] === 255 && head[1] === 216 && head[2] === 255 ? 'jpg' :
    head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;
}

/* changed: the write was refused because the file is another one than its writer read */
export type Result<T> = { ok: true; value: T } | { ok: false; why: string; changed?: true };
const fail = (why: string): { ok: false; why: string } => ({ ok: false, why });

/* exactKeys(o, want, may): o has every key of want, any of may, and no other */
function exactKeys(o: unknown, want: string[], may: string[] = []): o is Record<string, unknown> {
  if (o === null || typeof o !== 'object' || Array.isArray(o)) return false;
  const k = Object.keys(o);
  return want.every(w => k.includes(w)) && k.every(x => want.includes(x) || may.includes(x));
}

export class Layouts {
  readonly root: string;
  /* trash: the program that puts a folder in the Trash (macOS 15 has this one); with another, it is given the same words */
  constructor(readonly G: Geometry, dir: string, readonly trash = '/usr/bin/trash') {
    /* the data folder must already be there: the server makes no folder of its own choosing */
    const st = fs.statSync(dir, { throwIfNoEntry: false });
    if (!st || !st.isDirectory()) throw new Error('the data folder ' + dir + ' is not a folder that exists');
    this.root = fs.realpathSync(dir);
  }

  /* idWhy(id) -> null for a layout or box id the composer takes (IDS: a letter, then letters, digits or _, 40 at most) */
  idWhy(id: unknown, what: string): string | null {
    return typeof id === 'string' && this.G.IDS.test(id) ? null : what + ' id is a letter followed by letters, digits or _, 40 characters at most';
  }
  nameWhy(n: unknown, what: string): string | null {
    return typeof n === 'string' && n.trim().length > 0 && n.length <= this.G.NAME ? null : what + ' name is 1 to ' + this.G.NAME + ' characters';
  }

  /* folder(id) -> the layout's folder, checked to be a real folder directly inside the data folder (no link out) */
  private folder(id: string): Result<string> {
    const w = this.idWhy(id, 'a layout'); if (w) return fail(w);
    const p = path.join(this.root, id), st = fs.lstatSync(p, { throwIfNoEntry: false });
    if (!st) return fail('there is no layout ' + id);
    if (st.isSymbolicLink() || !st.isDirectory()) return fail('layout ' + id + ' is not a plain folder in the data folder');
    if (path.dirname(fs.realpathSync(p)) !== this.root) return fail('layout ' + id + ' is outside the data folder');
    return { ok: true, value: p };
  }

  /* groupsWhy(g) -> null when the layout's groups are a list of { id, name }, with a brief and the box it was made of (from) or without, each id once */
  groupsWhy(g: unknown): string | null {
    if (!Array.isArray(g) || g.length > this.G.MAX) return 'a layout\'s groups are a list of at most ' + this.G.MAX;
    const seen = new Set<string>();
    for (const x of g as unknown[]) {
      if (!exactKeys(x, ['id', 'name'], ['brief', 'from', 'states', 'images'])) return 'a group is exactly { id, name }, and brief, from, states and images when it has them';
      if ('images' in x && !this.isImages(x.images)) return 'a group\'s images are 1 to ' + IMAGES + ' image names';
      const sw = 'states' in x ? this.statesWhy(x.states) : null; if (sw) return sw;
      if ('from' in x && !this.isFrom(x.from)) return 'a group\'s from is exactly { box }, and images when that box had them';
      if ('brief' in x && !this.isBrief(x.brief)) return 'a group\'s brief is a text, and not an empty one';
      const w = this.idWhy(x.id, 'a group') || this.nameWhy(x.name, 'a group\'s') || (seen.has(x.id as string) ? 'group ' + x.id + ' is in the layout twice' : null);
      if (w) return w; seen.add(x.id as string);
    }
    return null;
  }
  /* statesWhy(s) -> null when s is a list of 2 states or more, each { id, name }, with a brief or without, each id once */
  private statesWhy(s: unknown): string | null {
    if (!Array.isArray(s) || s.length < 2 || s.length > this.G.MAX) return 'a group\'s states are a list of 2 to ' + this.G.MAX;
    const bad = (s as unknown[]).map(x => !exactKeys(x, ['id', 'name'], ['brief']) || ('brief' in x && !this.isBrief(x.brief)) ? 'a state is exactly { id, name }, and brief when it has one' : this.idWhy(x.id, 'a state') || this.nameWhy(x.name, 'a state\'s')).find(w => w);
    return bad || (new Set((s as GroupState[]).map(x => x.id)).size === s.length ? null : 'a state is in the group twice');
  }
  private isFrom(f: unknown): boolean { return exactKeys(f, ['box'], ['images']) && !this.idWhy(f.box, 'a box') && (!('images' in f) || this.isImages(f.images)); }
  private isImages(n: unknown): boolean { return Array.isArray(n) && n.length > 0 && n.length <= IMAGES && new Set(n).size === n.length && n.every(x => typeof x === 'string' && IMAGE.test(x)); }
  private isBrief(b: unknown): boolean { return typeof b === 'string' && b.trim().length > 0; }
  /* briefsWhy(b, pages) -> null when b gives some of these pages, one or more, a brief each */
  briefsWhy(b: unknown, pages: unknown): string | null {
    return b !== null && typeof b === 'object' && !Array.isArray(b) && Array.isArray(pages) && Object.keys(b).length > 0 && Object.entries(b).every(([p, t]) => pages.includes(p) && this.isBrief(t)) ? null : 'a layout\'s briefs are by page id, for pages it has, each a text, and none empty';
  }
  /* pagesWhy(p) -> null when the layout's pages are a list of page ids, each once */
  pagesWhy(p: unknown): string | null {
    if (!Array.isArray(p) || p.length < 1 || p.length > this.G.MAX) return 'a layout\'s pages are a list of 1 to ' + this.G.MAX;
    return (p as unknown[]).map(x => this.idWhy(x, 'a page')).find(w => w) || (new Set(p).size === p.length ? null : 'a page is in the layout twice');
  }
  /* boxWhy(b, groups, pages) -> null when b is { id, name, box, depth, brief }, with a group of these and images or without, on
   * one of these pages (with none when the layout has none), and passes the composer's own box check */
  boxWhy(b: unknown, groups: Map<string, Group>, pages: string[] | undefined): string | null {
    if (!exactKeys(b, ['id', 'name', 'box', 'depth', 'brief'], ['group', 'images', 'page', 'changes', 'from', 'state', 'by', 'all', 'but', 'like'])) return 'a box is exactly { id, name, box, depth, brief }, and group, images, page, changes, from, state, by, all, but and like when it has them';
    if ('all' in b && !(b.all === true && pages)) return 'a box is on every page (all: true) of a layout with pages, or all is not there';
    if ('but' in b && !(b.all === true && Array.isArray(b.but) && b.but.length > 0 && b.but.every((p, i, l) => typeof p === 'string' && pages!.includes(p) && l.indexOf(p) === i))) return 'its but is some of the layout\'s pages, each once, for a box on every page';
    if ('like' in b && (b.all === true || !pages || this.idWhy(b.like, 'a box'))) return 'a box of one page is like a box on every page, by its id';
    if ('by' in b && this.idWhy(b.by, 'a box')) return 'a box is by a box, by its id';
    if ('from' in b && !this.isFrom(b.from)) return 'a box\'s from is exactly { box }, and images when that box had them';
    if ('changes' in b && !(Array.isArray(b.changes) && b.changes.length > 0 && b.changes.length <= CHANGES && b.changes.every(c => typeof c === 'string' && c.trim().length > 0))) return 'a box\'s changes are 1 to ' + CHANGES + ' texts, none empty';
    if (pages ? !(typeof b.page === 'string' && pages.includes(b.page)) : 'page' in b) return 'its page is not one of the layout\'s pages';
    if ('group' in b && !(typeof b.group === 'string' && groups.has(b.group))) return 'its group is not one of the layout\'s groups';
    if ('state' in b && !(typeof b.group === 'string' && groups.get(b.group)?.states?.some(s => s.id === b.state))) return 'its state is not one of its group\'s';
    if ('images' in b && !this.isImages(b.images)) return 'a box\'s images are 1 to ' + IMAGES + ' image names';
    return this.idWhy(b.id, 'a box') || this.nameWhy(b.name, 'a box\'s') || this.G.boxWhy(b.box) ||
      (Number.isInteger(b.depth) && (b.depth as number) >= 1 ? null : 'a box\'s depth is a whole number from 1') ||
      (typeof b.brief === 'string' ? null : 'a box\'s brief is a text');
  }

  /* check(x) -> the layout as read: the layout's own fields must pass, or nothing is read; each box passes or fails alone */
  check(x: unknown, id: string): Result<Checked> {
    if (!exactKeys(x, ['format', 'id', 'name', 'board', 'boxes'], ['groups', 'pages', 'briefs', 'shape'])) return fail('a layout is exactly { format, id, name, board, boxes }, and groups, pages, briefs and shape when it has them');
    if ('shape' in x && x.shape !== 'keep') return fail('a layout\'s shape is keep, or not there');
    if (x.format !== FORMAT) return fail('a layout\'s format is ' + FORMAT + ' (this file says ' + JSON.stringify(x.format) + ')');
    if (x.id !== id) return fail('the layout in folder ' + id + ' says its id is ' + JSON.stringify(x.id));
    const w = this.nameWhy(x.name, 'a layout\'s') || this.G.boardWhy(x.board) || ('groups' in x ? this.groupsWhy(x.groups) : null) || ('pages' in x ? this.pagesWhy(x.pages) : null) || ('briefs' in x ? this.briefsWhy(x.briefs, x.pages) : null) ||
      (Array.isArray(x.boxes) ? null : 'a layout\'s boxes are a list') ||
      ((x.boxes as unknown[]).length <= this.G.MAX ? null : 'a layout holds at most ' + this.G.MAX + ' boxes');
    if (w) return fail(w);
    const groups = new Map(((x.groups as Group[] | undefined) || []).map(g => [g.id, g]));
    const pages = x.pages as string[] | undefined, pageOfGroup = new Map<string, string>(), where = (b: LayoutBox) => JSON.stringify(b.all ? [true, [...(b.but || [])].sort()] : b.page ?? '');
    const failed: Failed[] = [], boxes: LayoutBox[] = [], seen = new Set<string>();
    (x.boxes as unknown[]).forEach((b, i) => {
      const bid = b !== null && typeof b === 'object' && typeof (b as { id?: unknown }).id === 'string' ? (b as { id: string }).id : '#' + (i + 1);
      const { group: g } = (b || {}) as LayoutBox;
      const own = this.boxWhy(b, groups, pages), p = own ? '' : where(b as LayoutBox), why = own || (seen.has(bid) ? 'box ' + bid + ' is in the layout twice' : null) || (g !== undefined && pageOfGroup.has(g) && pageOfGroup.get(g) !== p ? 'its group is on another page' : null);
      if (why) failed.push({ box: bid, why }); else { boxes.push(b as LayoutBox); seen.add(bid); if (g !== undefined) pageOfGroup.set(g, p); }
    });
    /* a piece is by a box on its page that passed and is no piece itself */
    const stray = boxes.filter(b => b.by !== undefined && !boxes.some(h => h.id === b.by && h.by === undefined && where(h) === where(b)));
    stray.forEach(b => { failed.push({ box: b.id, why: 'the box that draws it, ' + b.by + ', is not one on its page that shows itself' }); boxes.splice(boxes.indexOf(b), 1); });
    /* depths across the boxes that passed, by the composer's rule (highest first, 1 to K, no overlap on one depth) */
    const passed: unknown[] = boxes.slice();
    /* a box that failed leaves no gap in them: the ones that passed close up, in the order they have */
    if (failed.length) { const ds = [...new Set(boxes.map(b => b.depth))].sort((m, n) => m - n); boxes.forEach((b, i) => { boxes[i] = { ...b, depth: ds.indexOf(b.depth) + 1 }; }); }
    const dw = boxes.length ? this.G.depthWhy(boxes) : null;
    if (dw) return fail('the boxes\' depths: ' + dw);
    return { ok: true, value: { layout: { format: FORMAT, id, name: x.name as string, board: x.board as Board, boxes, ...('groups' in x ? { groups: x.groups as Group[] } : {}), ...(pages ? { pages } : {}), ...('briefs' in x ? { briefs: x.briefs as Record<string, string> } : {}), ...('shape' in x ? { shape: 'keep' as const } : {}) }, failed, passed } };
  }

  /* load(id) -> the layout's folder, its file as parsed JSON, and its rev */
  private load(id: string): Result<{ folder: string; x: unknown; rev: string }> {
    const f = this.folder(id); if (!f.ok) return f;
    const file = path.join(f.value, 'layout.json'), st = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!st || !st.isFile()) return fail('layout ' + id + ' has no layout.json');
    if (st.size > MAX_FILE) return fail('layout ' + id + '\'s layout.json is over ' + MAX_FILE + ' bytes');
    try {
      const bytes = fs.readFileSync(file);
      return { ok: true, value: { folder: f.value, x: JSON.parse(bytes.toString('utf8')), rev: createHash('sha256').update(bytes).digest('hex') } };
    } catch (e) { return fail('layout ' + id + '\'s layout.json is not JSON: ' + (e as Error).message); }
  }
  read(id: string): Result<Read> {
    const l = this.load(id); if (!l.ok) return l;
    const c = this.check(l.value.x, id); if (!c.ok) return c;
    const asks: Record<string, string> = {}, changes: Record<string, string[]> = {}, all = this.results(l.value.folder), L = c.value.layout, errors: Record<string, string[]> = {};
    const mine = new Set([...L.boxes.flatMap(b => [b.id, ...(b.from ? [b.from.box] : [])]), ...(L.groups || []).flatMap(g => g.from ? [g.from.box] : [])]), results = Object.fromEntries(Object.entries(all).filter(([k]) => mine.has(k)));
    L.boxes.forEach(b => { const e = Object.hasOwn(results, b.id) ? this.errors(l.value.folder, b.id, results[b.id].file) : []; if (e.length) errors[b.id] = e; });
    c.value.layout.boxes.forEach(b => { asks[b.id] = askOf(b, c.value.layout); const w = Object.hasOwn(results, b.id) ? waiting(b, c.value.layout, results[b.id].ask) : null; if (w) changes[b.id] = w; });
    const own = this.circuit(id);
    return { ok: true, value: { layout: c.value.layout, failed: c.value.failed, rev: l.value.rev, asks, results, changes, errors, taken: Object.keys(all).filter(k => !mine.has(k)), ...(own.ok && own.value ? { circuit: true as const } : {}), ...this.opened(l.value.folder) } };
  }
  /* circuit(id) -> the layout's own circuit, circuit.txt in its folder, or '' when it has none. writeCircuit: over it; an empty text takes it away */
  circuit(id: string): Result<string> {
    const f = this.folder(id); if (!f.ok) return f; const at = path.join(f.value, 'circuit.txt'), st = fs.lstatSync(at, { throwIfNoEntry: false });
    if (!st) return { ok: true, value: '' }; if (!st.isFile() || st.size > 4 * MAX_CIRCUIT) return fail('the circuit of ' + id + ' is not a plain file of at most ' + MAX_CIRCUIT + ' characters');
    const text = fs.readFileSync(at, 'utf8'); return text.length > MAX_CIRCUIT ? fail('the circuit of ' + id + ' is over ' + MAX_CIRCUIT + ' characters') : { ok: true, value: text.trim() ? text : '' };
  }
  writeCircuit(id: string, text: string): Result<null> {
    const l = this.read(id); if (!l.ok) return l; const f = this.folder(id); if (!f.ok) return f; if (text.length > MAX_CIRCUIT) return fail('a circuit is at most ' + MAX_CIRCUIT + ' characters');
    if (!text.trim()) { fs.rmSync(path.join(f.value, 'circuit.txt'), { force: true }); return { ok: true, value: null }; }
    const w = atomicWrite(f.value, 'circuit.txt', text); return w ? fail(w) : { ok: true, value: null };
  }

  /* write(layout, rev) -> the layout as read back; it must pass whole (no failed box) to be written, over the file that rev
   * names and no other: a screen that shows an older file can't write over what came after it. A box in the file that failed to
   * read is kept as it is, since no screen was shown it. */
  write(x: unknown, rev: string): Result<Read> {
    const id = x !== null && typeof x === 'object' ? (x as { id?: unknown }).id : undefined;
    if (typeof id !== 'string') return fail('a layout to save names its id');
    const f = this.folder(id); if (!f.ok) return f;
    return alone(f.value, () => this.writeNow(x, id, rev));
  }
  private writeNow(x: unknown, id: string, rev: string): Result<Read> {
    const now = this.load(id); if (!now.ok) return now;
    const c = this.check(x, id); if (!c.ok) return c;
    if (now.value.rev !== rev) return { ok: false, why: 'layout ' + id + ' was changed after it was shown here.', changed: true };
    if (c.value.failed.length) return fail('not saved: ' + c.value.failed.map(b => 'box ' + b.box + ': ' + b.why).join('; '));
    const held = this.check(now.value.x, id); if (!held.ok) return held;
    const boxes = held.value.failed.length ? keepFailed(c.value.layout.boxes, (now.value.x as Layout).boxes, held.value.passed) : c.value.layout.boxes;
    const whole = { ...c.value.layout, boxes }, back = this.check(whole, id);
    if (!back.ok || JSON.stringify(back.value.layout) !== JSON.stringify(c.value.layout)) return fail('not saved: a box that failed to read gets in the way of this layout');
    const text = JSON.stringify(whole, null, 2) + '\n';
    if (Buffer.byteLength(text) > MAX_FILE) return fail('not saved: the layout would be over ' + MAX_FILE + ' bytes');
    const w = atomicWrite(now.value.folder, 'layout.json', text); if (w) return fail('not saved: ' + w);
    this.alike(id, held.value.layout, c.value.layout); return this.read(id);
  }
  /* split(id, box, boxes, states, first, stays) -> the layout with what is in that box made boxes, pieces, states and pages (the model's split), and what each page got */
  split(id: string, box: string, boxes: Part[], states: State[] = [], first?: string, stays = false): Result<{ read: Read; ids: string[]; pages: { page: string; name: string; ids: string[] }[]; own: { id: string; name: string; ids: string[] }[] }> {
    const f = this.folder(id); if (!f.ok) return f;
    return alone(f.value, () => {
      const l = this.read(id); if (!l.ok) return l; const L = l.value.layout, b = L.boxes.find(x => x.id === box); if (!b) return fail('layout ' + id + ' has no box ' + box);
      const M = model(), op = M.split(L, b, boxes, states, [...l.value.failed.map(x => x.box), ...Object.keys(l.value.results), ...l.value.taken], first, stays), next = M.run(this.G, L, op);
      if (typeof next === 'string') return fail('not split: ' + next);
      const w = this.writeNow(next, id, l.value.rev); return w.ok ? { ok: true, value: { read: w.value, ids: op.boxes.map(x => x.id), pages: op.states.map(s => ({ page: s.page, name: s.group.name, ids: s.boxes.map(x => x.id) })), own: op.own.map(s => ({ id: s.id, name: s.name, ids: s.boxes.map(x => x.id) })) } } : w;
    });
  }

  /* create(id, name, box) -> a new layout folder holding a phone portrait artboard and one box (step 1 proves the host with
   * one box). An id already taken is refused: nothing is written over. */
  create(id: string, name: string, first: LayoutBox): Result<Read> {
    const w = this.idWhy(id, 'a layout') || this.nameWhy(name, 'a layout\'s'); if (w) return fail(w);
    const p = path.join(this.root, id);
    if (fs.lstatSync(p, { throwIfNoEntry: false })) return fail('layout ' + id + ' is already there');
    const layout: Layout = { format: FORMAT, id, name, board: { w: this.G.BOARD.first.w, h: this.G.BOARD.first.h }, boxes: [first] };
    const c = this.check(layout, id); if (!c.ok) return c;
    if (c.value.failed.length) return fail('not made: ' + c.value.failed.map(b => 'box ' + b.box + ': ' + b.why).join('; '));
    try { fs.mkdirSync(p); } catch (e) { return fail('layout ' + id + '\'s folder could not be made: ' + (e as Error).message); }
    const aw = atomicWrite(p, 'layout.json', JSON.stringify(layout, null, 2) + '\n');
    if (aw) { fs.rmSync(p, { recursive: true, force: true }); return fail('not made: ' + aw); }
    return this.read(id);
  }

  private opened(folder: string): { opened?: Opened } {
    const at = path.join(folder, 'opened.json'), st = fs.lstatSync(at, { throwIfNoEntry: false }); if (!st || !st.isFile() || st.size > 4096) return {};
    try { const { format, ...o } = JSON.parse(fs.readFileSync(at, 'utf8')) as Opened & { format: string }; return format === OPENED ? { opened: o } : {}; } catch { return {}; }
  }
  /* open(text, from, taken) -> a new layout from an app of the platform (what app, above, writes): its pages, groups, states, circuit and boxes, each with what is built in it, and the pieces
   * taken out of the page of the box that draws them. An app has no brief, reference image or name of a group in it, so there are none; its shared data is not in it either. The layout has the
   * app's id, or the next that is free (not a layout here, and not in taken). left: the boxes that did not pass, each with why; the others are there */
  open(text: string, from: Opened, taken: string[]): Result<{ read: Read; left: Failed[] }> {
    let x: Record<string, unknown>; try { x = JSON.parse(text) as Record<string, unknown>; } catch { return fail('the app\'s file is not JSON'); }
    if (Buffer.byteLength(text) > MAX_APP || !exactKeys(x, ['format', 'id', 'name', 'board', 'boxes'], ['pages', 'shape', 'groups', 'uses', 'kinds', 'circuit']) || x.format !== APP_FORMAT || !Array.isArray(x.boxes) || !Array.isArray(x.groups ?? []) || !['string', 'undefined'].includes(typeof x.circuit)) return fail('the app\'s file is not one this composer knows (' + APP_FORMAT + ')');
    const w = this.idWhy(x.id, 'an app'); if (w) return fail(w); const P = pieces(), left: Failed[] = [], made = new Map<string, { kind: Kind; content: string }>();
    const groups: Group[] = []; for (const g of (x.groups ?? []) as { id: string; states: string[] }[]) { if (!exactKeys(g, ['id', 'states']) || !Array.isArray(g.states)) return fail('a group of the app does not read'); groups.push({ id: g.id, name: 'Group ' + (groups.length + 1), states: g.states.map((s, i) => ({ id: s, name: 'State ' + (i + 1) })) }); }
    /* levels: the boxes of one depth, and before them, in front, the pieces they draw, each on a depth of its own */
    const levels: Omit<LayoutBox, 'depth'>[][] = []; let depth: unknown, at = 0;
    for (const b of x.boxes as (LayoutBox & { kind: Kind; content: string })[]) {
      const bid = b !== null && typeof b === 'object' && typeof b.id === 'string' ? b.id : '#' + (left.length + levels.length + 1);
      if (!exactKeys(b, ['id', 'name', 'box', 'depth', 'kind', 'content'], ['group', 'page', 'all', 'but', 'state']) || typeof b.content !== 'string' || !['html', 'svg', 'png', 'jpg', 'webp'].includes(b.kind)) { left.push({ box: bid, why: 'it does not read' }); continue; }
      const { depth: d, kind, content, ...rest } = b, bad = this.G.boxWhy(b.box); if (bad) { left.push({ box: bid, why: bad }); continue; }
      let own: ReturnType<typeof P.apart> = null; if (kind === 'html') try { own = P.apart(content); } catch (e) { left.push({ box: bid, why: (e as Error).message }); continue; }
      if (b.group !== undefined && !groups.some(g => g.id === b.group)) groups.push({ id: b.group, name: 'Group ' + (groups.length + 1) });
      if (!levels.length || d !== depth) { levels.push([]); at = levels.length - 1; depth = d; }
      made.set(b.id, { kind, content: own ? own.html : content });
      for (const p of own ? own.list : []) {
        const g = p.place.state === undefined ? undefined : groups.find(k => k.id === b.group && k.states?.some(s => s.id === p.place.state)) || groups.find(k => k.states?.some(s => s.id === p.place.state)), { id: _i, name: _n, box: _b, state: _s, group, ...where } = rest;
        levels.splice(at++, 0, [{ ...where, id: p.place.id, name: p.place.name, box: P.back(b.box, p.place), brief: '', by: b.id, ...(g || group !== undefined ? { group: g ? g.id : group } : {}), ...(g ? { state: p.place.state } : {}) }]); made.set(p.place.id, { kind: 'html', content: p.html });
      }
      levels[at].push({ ...rest, brief: '' });
    }
    const boxes = levels.flatMap((l, i) => l.map(b => ({ ...b, depth: levels.length - i }))); if (!boxes.length) return fail('no box of the app could be opened' + (left.length ? ': ' + left[0].why : ''));
    const no = new Set([...taken, ...fs.readdirSync(this.root)].map(t => t.toLowerCase())); let id = x.id as string; for (let n = 2; no.has(id.toLowerCase()); n++) id = (x.id as string).slice(0, 36) + '_' + n;
    const c = this.check({ format: FORMAT, id, name: x.name, board: x.board, boxes, ...(groups.length ? { groups } : {}), ...(x.pages ? { pages: x.pages } : {}), ...(x.shape ? { shape: x.shape } : {}) }, id); if (!c.ok) return fail('the app does not open as a layout: ' + c.why);
    left.push(...c.value.failed); const L = c.value.layout, p = path.join(this.root, id); if (L.groups) { L.groups = L.groups.filter(g => L.boxes.some(b => b.group === g.id)); if (!L.groups.length) delete L.groups; }
    if (!L.boxes.length) return fail('no box of the app could be opened: ' + left[0].why);
    const file = JSON.stringify(L, null, 2) + '\n'; if (Buffer.byteLength(file) > MAX_FILE) return fail('the layout would be over ' + MAX_FILE + ' bytes');
    try { fs.mkdirSync(p); } catch (e) { return fail('layout ' + id + '\'s folder could not be made: ' + (e as Error).message); }
    const gone = (why: string) => { fs.rmSync(p, { recursive: true, force: true }); return fail('not opened: ' + why); };
    const aw = atomicWrite(p, 'layout.json', file) || atomicWrite(p, 'opened.json', JSON.stringify({ format: OPENED, ...from }) + '\n'); if (aw) return gone(aw);
    if (x.circuit) { const r = this.writeCircuit(id, x.circuit as string); if (!r.ok) return gone(r.why); }
    for (const b of L.boxes) { const m = made.get(b.id)!, r = this.writeResult(id, b.id, askOf(b, L), m.kind, m.content); if (!r.ok) left.push({ box: b.id, why: r.why }); }
    const r = this.read(id); return r.ok ? { ok: true, value: { read: r.value, left } } : gone(r.why);
  }

  /* partly(id): not all of the change it was opened from is in it */
  partly(id: string): Result<Read> { const f = this.folder(id); if (!f.ok) return f; const { opened } = this.opened(f.value), w = atomicWrite(f.value, 'opened.json', JSON.stringify({ format: OPENED, ...opened, part: true }) + '\n'); return w ? fail(w) : this.read(id); }
  /* rebase(id, base): the owner's file a layout goes on from now */
  rebase(id: string, base: string): void { const f = this.folder(id); if (!f.ok) return; const { opened } = this.opened(f.value); if (opened) atomicWrite(f.value, 'opened.json', JSON.stringify({ format: OPENED, ...opened, base }) + '\n'); }
  /* takeIn(id, from, name) -> layout id with what layout from has: its boxes, groups, pages, circuit and what is built. A box, group, state or page that was there keeps its brief, its name in
   * the composer and its reference images, which an app does not hold */
  takeIn(id: string, from: string, name: string): Result<Read> {
    const a = this.read(id); if (!a.ok) return a; const b = this.read(from); if (!b.ok) return b; const A = a.value.layout, B = b.value.layout, own = this.circuit(from); if (!own.ok) return own;
    const only = (o: object | undefined, keys: string[]) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => keys.includes(k)));
    const boxes = B.boxes.map(({ images: _i, ...x }) => { const o = A.boxes.find(y => y.id === x.id); return { ...only(o, ['images', 'changes', 'from']), ...x, brief: x.brief || o?.brief || '' }; });
    const groups = B.groups?.map(({ images: _i, ...x }) => { const o = A.groups?.find(y => y.id === x.id); return { ...x, ...only(o, ['name', 'brief', 'images', 'from']), ...(x.states ? { states: x.states.map(s => ({ ...s, ...only(o?.states?.find(y => y.id === s.id), ['name', 'brief']) })) } : {}) }; });
    const briefs = Object.fromEntries(Object.entries({ ...A.briefs, ...B.briefs }).filter(([p]) => B.pages?.includes(p)));
    const { briefs: _b, groups: _g, ...rest } = B, w = this.write({ ...rest, id, name, boxes, ...(groups ? { groups } : {}), ...(Object.keys(briefs).length ? { briefs } : {}) }, a.value.rev); if (!w.ok) return w;
    const c = this.writeCircuit(id, own.value); if (!c.ok) return c;
    for (const x of B.boxes) if (Object.hasOwn(b.value.results, x.id)) { const r = this.readResult(from, x.id); if (!r.ok) return r; const d = this.writeResult(id, x.id, w.value.asks[x.id], r.value.kind, r.value.content); if (!d.ok) return d; }
    return this.read(id);
  }

  /* remove(id, rev) -> the layout beside it, read, once this one's whole folder is in the Trash of this computer: nothing is erased here. Only the
   * layout that was shown (rev) goes, and never the last one, since the screen always has one open */
  remove(id: string, rev: string): Result<Read> {
    const f = this.folder(id); if (!f.ok) return f;
    return alone(f.value, () => {
      const now = this.load(id); if (!now.ok) return now;
      if (now.value.rev !== rev) return { ok: false, why: 'layout ' + id + ' was changed after it was shown here, so it is still there.', changed: true };
      const all = this.list().map(l => l.id), i = all.indexOf(id), beside = all[i + 1] ?? all[i - 1]; if (beside === undefined) return fail('it is the only layout, so it stays');
      const next = this.read(beside); if (!next.ok) return next;
      if (!fs.existsSync(this.trash)) return fail('there is no ' + this.trash + ' here to put it in the Trash with (macOS 15 or later has it), so it is still there');
      try { execFileSync(this.trash, ['-s', f.value], { timeout: TRASH_MS, stdio: ['ignore', 'ignore', 'pipe'] }); } catch (e) { const x = e as { stderr?: Buffer; message: string }; return fail('the Trash did not take it: ' + (String(x.stderr || '').trim() || x.message)); }
      return fs.lstatSync(f.value, { throwIfNoEntry: false }) ? fail('the Trash did not take it: its folder is still there') : next;
    });
  }

  /* alike(id, was, layout): a page's new version of a shared box begins with what is built in that one, its names for the boxes and groups that went with it now their versions'. What can't be copied is just not
   * built yet, and Send asks for it */
  private alike(id: string, was: Layout, layout: Layout): void {
    const old = new Set(was.boxes.map(b => b.id)), fresh = layout.boxes.filter(b => b.like !== undefined && !old.has(b.id)); if (!fresh.length) return;
    const l = this.read(id); if (!l.ok) return; const to = new Map<string, string>();
    for (const b of fresh) { const s = layout.boxes.find(x => x.id === b.like); to.set(b.like!, b.id); if (s?.group !== undefined && b.group !== undefined) to.set(s.group, b.group); }
    /* and with the same reference images, each in its own folder */
    const same = (a: string, b: string, names: string[] | undefined) => (names || []).forEach(n => { const i = this.readImage(id, a, n), f = i.ok ? this.images(id, b, true) : i; if (i.ok && f.ok) atomicWrite((f as { value: string }).value, n, Buffer.from(i.value.data, 'base64')); });
    const at = new Set<string>(); for (const b of fresh) { same(b.like!, b.id, b.images); const g = layout.boxes.find(x => x.id === b.like)?.group; if (g !== undefined && b.group !== undefined && !at.has(g)) { at.add(g); same(g, b.group, layout.groups?.find(x => x.id === g)?.images); } }
    for (const b of fresh) {
      if (Object.hasOwn(l.value.results, b.id)) continue; const r = Object.hasOwn(l.value.results, b.like!) ? this.readResult(id, b.like!) : null; if (!r || !r.ok || !r.value) continue;
      const own = l.value.results[b.like!].ask === l.value.asks[b.like!] ? l.value.asks[b.id] : l.value.results[b.like!].ask;
      this.writeResult(id, b.id, own, r.value.kind, r.value.kind === 'html' ? r.value.content.replace(/(['"`])([A-Za-z][A-Za-z0-9_]{0,39})\1/g, (m, q: string, n: string) => to.has(n) ? q + to.get(n)! + q : m) : r.value.content);
    }
  }
  /* list() -> every layout that reads, by id, with its name */
  list(): { id: string; name: string }[] {
    return fs.readdirSync(this.root).filter(n => this.G.IDS.test(n)).sort().flatMap(id => { const r = this.read(id); return r.ok ? [{ id, name: r.value.layout.name }] : []; });
  }

  /* results(folder) -> what is built, by box id; a result that does not read is not there */
  private results(folder: string): Record<string, Built> {
    const out: Record<string, Built> = {};
    for (const box of fs.readdirSync(folder).filter(n => this.G.IDS.test(n))) { const r = this.result(folder, box); if (r) out[box] = r; }
    return out;
  }
  private result(folder: string, box: string): Built | null {
    const dir = path.join(folder, box), st = fs.lstatSync(dir, { throwIfNoEntry: false }), at = path.join(dir, 'result.json');
    if (!st || !st.isDirectory()) return null;
    const f = fs.lstatSync(at, { throwIfNoEntry: false }); if (!f || !f.isFile() || f.size > 4096) return null;
    let x: unknown; try { x = JSON.parse(fs.readFileSync(at, 'utf8')); } catch { return null; }
    if (!exactKeys(x, ['format', 'file', 'ask']) || x.format !== RESULT_FORMAT || typeof x.file !== 'string' || !RESULT.test(x.file) || typeof x.ask !== 'string' || !ASK.test(x.ask)) return null;
    const r = fs.lstatSync(path.join(dir, x.file), { throwIfNoEntry: false });
    return r && r.isFile() && r.size <= MAX_RESULT ? { kind: x.file.slice(x.file.lastIndexOf('.') + 1) as Kind, file: x.file, ask: x.ask } : null;
  }
  /* writeResult(id, box, ask, kind, content) -> what is built for one box of the layout. It writes in that box's folder and nowhere
   * else: the file first, then result.json naming it, so a reader sees the result before or the new one. Files of results
   * before stay. */
  writeResult(id: string, box: string, ask: string, kind: Kind, content: string): Result<Built> {
    const l = this.read(id); if (!l.ok) return l;
    const b = l.value.layout.boxes.find(x => x.id === box); if (!b) return fail('layout ' + id + ' has no box ' + box);
    if (b.by !== undefined && (kind !== 'html' || pieces().source(content) === null)) return fail('box ' + box + ' is a piece that box ' + b.by + ' draws, so its result is html: one <script> that calls exp7.piece({ look(c, w, h, t, o) { ... } }), and nothing beside it');
    if (!ASK.test(ask)) return fail('ask is the box\'s value in asks, from read_layout');
    const bytes = Buffer.from(content, kind === 'html' || kind === 'svg' ? 'utf8' : 'base64');
    if (bytes.length > MAX_RESULT) return fail('a result is at most ' + MAX_RESULT + ' bytes');
    if (kind === 'html' ? !/<[a-z!][^>]*>/i.test(content) : kind === 'svg' ? !/<svg[\s>]/i.test(content) : kindOf(bytes) !== kind) return fail('that is not ' + kind);
    const f = this.boxFolder(id, box, [], true); if (!f.ok) return f;
    const file = 'result-' + createHash('sha256').update(bytes).digest('hex').slice(0, 16) + '.' + kind;
    const w = atomicWrite(f.value, file, bytes) || atomicWrite(f.value, 'result.json', JSON.stringify({ format: RESULT_FORMAT, file, ask }, null, 2) + '\n');
    return w ? fail('not written: ' + w) : { ok: true, value: { kind, file, ask } };
  }
  /* errors(folder, box, file) -> what failed in that built file. writeErrors: the composer's screen says so, for the file it ran; at most 5 texts of 300 characters */
  private errors(folder: string, box: string, file: string): string[] {
    const at = path.join(folder, box, 'errors.json'), st = fs.lstatSync(at, { throwIfNoEntry: false }); if (!st || !st.isFile() || st.size > 8192) return [];
    let x: unknown; try { x = JSON.parse(fs.readFileSync(at, 'utf8')); } catch { return []; }
    return exactKeys(x, ['format', 'file', 'errors']) && x.format === ERRORS && x.file === file && Array.isArray(x.errors) && x.errors.every(e => typeof e === 'string') ? (x.errors as string[]).slice(0, 5) : [];
  }
  writeErrors(id: string, box: string, file: string, errors: string[]): Result<null> {
    const l = this.read(id); if (!l.ok) return l; if (!l.value.layout.boxes.some(b => b.id === box) || l.value.results[box]?.file !== file) return fail('that is not what is built for box ' + box);
    const f = this.boxFolder(id, box, [], false); if (!f.ok) return f;
    const w = atomicWrite(f.value, 'errors.json', JSON.stringify({ format: ERRORS, file, errors: errors.slice(0, 5).map(e => e.slice(0, 300)) }, null, 2) + '\n'); return w ? fail(w) : { ok: true, value: null };
  }
  /* undrawn(id, box) -> the box that should draw this piece and has a page that does not draw its pieces, or null */
  undrawn(id: string, box: string): string | null {
    const l = this.read(id); if (!l.ok) return null; const by = l.value.layout.boxes.find(b => b.id === box)?.by; if (by === undefined) return null;
    const h = this.readResult(id, by); return h.ok && h.value.kind === 'html' && pieces().draws(h.value.content) ? null : by;
  }
  readResult(id: string, box: string): Result<Built & { content: string }> {
    const f = this.boxFolder(id, box, [], false); if (!f.ok) return f;
    const r = this.result(path.dirname(f.value), box); if (!r) return fail('nothing is built for box ' + box);
    return { ok: true, value: { ...r, content: fs.readFileSync(path.join(f.value, r.file), r.kind === 'html' || r.kind === 'svg' ? 'utf8' : 'base64') } };
  }

  /* data(folder) -> data.json's keys and values as they are, {} when there is none yet, or why it does not read */
  private data(folder: string): Result<Record<string, unknown>> {
    const at = path.join(folder, 'data.json'), st = fs.lstatSync(at, { throwIfNoEntry: false });
    if (!st) return { ok: true, value: {} };
    if (!st.isFile() || st.size > MAX_FILE_DATA) return fail('data.json is not a plain file of at most ' + MAX_FILE_DATA + ' bytes');
    let x: unknown; try { x = JSON.parse(fs.readFileSync(at, 'utf8')); } catch (e) { return fail('data.json is not JSON: ' + (e as Error).message); }
    if (!exactKeys(x, ['format', 'data']) || x.format !== DATA_FORMAT || x.data === null || typeof x.data !== 'object' || Array.isArray(x.data)) return fail('data.json is not exactly { format: ' + DATA_FORMAT + ', data }');
    return { ok: true, value: x.data as Record<string, unknown> };
  }
  readData(id: string): Result<Record<string, unknown>> {
    const f = this.folder(id); if (!f.ok) return f; const d = this.data(f.value); if (!d.ok) return d;
    /* a value under a name that can't be one is not given; it stays in the file */
    return { ok: true, value: Object.fromEntries(Object.entries(d.value).filter(([k]) => KEY.test(k))) };
  }
  /* writeData(id, set, gone) -> these keys set and those taken away, in the data as it is on disk now: every other key stays, so
   * two composers open at once lose nothing of each other's but a key they both set (the later one is kept). A data.json that
   * does not read is not written over. */
  writeData(id: string, set: Record<string, unknown>, gone: string[]): Result<null> {
    const f = this.folder(id); if (!f.ok) return f;
    return alone(f.value, () => this.writeDataNow(f.value, set, gone));
  }
  private writeDataNow(folder: string, set: Record<string, unknown>, gone: string[]): Result<null> {
    const d = this.data(folder); if (!d.ok) return d;
    if (![...Object.keys(set), ...gone].every(k => KEY.test(k))) return fail('a shared value\'s name is a letter, then letters, digits, _ or ., 80 characters at most');
    const data = { ...d.value, ...set }; gone.forEach(k => { delete data[k]; });
    if (JSON.stringify(data).length > MAX_DATA) return fail('the shared data would be over ' + MAX_DATA + ' characters');
    const w = atomicWrite(folder, 'data.json', JSON.stringify({ format: DATA_FORMAT, data }, null, 2) + '\n');
    return w ? fail(w) : { ok: true, value: null };
  }

  /* finish(id) -> the layout as one file the platform runs as an app (exp7-layout-app/1), beside layout.json: its pages, and each box
   * that has a result with what is built in it. No brief, reference image or shared data goes in it. left: the boxes with nothing
   * built; pieces: the ones that are in the page of the box that draws them; older: the ones built from a brief that has changed since */
  finish(id: string): Result<{ file: string } & Finished> {
    const a = this.app(id); if (!a.ok) return a; const { text, ...more } = a.value;
    const f = this.folder(id); if (!f.ok) return f; const name = id + '.exp7-app.json', w = atomicWrite(f.value, name, text);
    return w ? fail(w) : { ok: true, value: { file: path.join(f.value, name), ...more } };
  }
  /* app(id) -> that file's text, and what is in it, with nothing written. uses: the other apps its boxes name (screen/apps.js) */
  app(id: string): Result<{ text: string } & Finished> {
    const l = this.read(id); if (!l.ok) return l; const { layout, asks, results } = l.value;
    const boxes: Record<string, unknown>[] = [], left: string[] = l.value.failed.map(f => f.box), older: string[] = [], inside: string[] = [], P = pieces();
    const of = (b: LayoutBox) => { const r = Object.hasOwn(results, b.id) ? this.readResult(id, b.id) : null; return r && r.ok ? r.value : null; }, isPiece = (r: { kind: Kind; content: string } | null) => !!r && r.kind === 'html' && P.source(r.content) !== null;
    for (const b of layout.boxes) {
      const r = of(b), h = b.by === undefined ? undefined : layout.boxes.find(x => x.id === b.by)!;
      if (!r) { left.push(b.id); continue; }
      /* a piece is in the page of the box that draws it; one whose box has none, or one that draws no pieces, is by itself, as in Preview */
      const hr = h && isPiece(r) ? of(h) : null;
      if (hr && hr.kind === 'html' && P.draws(hr.content)) { inside.push(b.id); if (r.ask !== asks[b.id]) older.push(b.id); continue; }
      if (r.ask !== asks[b.id]) older.push(b.id);
      const its = layout.boxes.filter(x => x.by === b.id).flatMap(x => { const c = of(x); return c && isPiece(c) ? [{ place: P.place(b, x), html: c.content }] : []; });
      boxes.push({ id: b.id, name: b.name, box: b.box, depth: b.depth, ...(b.group !== undefined ? { group: b.group } : {}), ...(b.page !== undefined ? { page: b.page } : {}), ...(b.all ? { all: true } : {}), ...(b.but ? { but: b.but } : {}), ...(b.state !== undefined ? { state: b.state } : {}), kind: r.kind, content: r.kind === 'html' ? P.page(r.content, b.id, P.draws(r.content) ? its : []) : r.content });
      const long = (boxes[boxes.length - 1].content as string).length;
      if (long > MAX_IN_APP) return fail('not finished: what is built in ' + b.name + (its.length ? ', with its ' + its.length + ' pieces,' : '') + ' is ' + long + ' characters, and the platform takes ' + MAX_IN_APP + ' in one box');
    }
    if (!boxes.length) return fail('nothing is built in layout ' + id + ' yet');
    /* the groups with states, and those in order: the first is shown to begin with */
    const stated = (layout.groups || []).filter(g => g.states).map(g => ({ id: g.id, states: g.states!.map(s => s.id) }));
    const uses = [...new Set(boxes.flatMap(b => b.kind === 'html' ? apps().uses(b.content as string) : []))];
    const kinds = [...new Set(boxes.flatMap(b => b.kind === 'html' ? apps().kinds(b.content as string) : []))];
    if (kinds.length > apps().MOST) return fail('not finished: it works with ' + kinds.length + ' kinds of app, and ' + apps().MOST + ' is the most');
    if (uses.includes(id)) return fail('not finished: a box of ' + id + ' asks its own app with exp7.app: its boxes share data as they are'); if (uses.length > apps().MOST) return fail('not finished: it works with ' + uses.length + ' other apps, and ' + apps().MOST + ' is the most');
    const own = this.circuit(id); if (!own.ok) return fail('not finished: ' + own.why);
    const text = JSON.stringify({ format: APP_FORMAT, id, name: layout.name, board: layout.board, ...(layout.pages ? { pages: layout.pages } : {}), ...(layout.shape ? { shape: layout.shape } : {}), ...(stated.length ? { groups: stated } : {}), ...(uses.length ? { uses } : {}), ...(kinds.length ? { kinds } : {}), ...(own.value ? { circuit: own.value } : {}), boxes }, null, 1) + '\n';
    if (Buffer.byteLength(text) > MAX_APP) return fail('the app would be over ' + MAX_APP + ' bytes');
    return { ok: true, value: { text, boxes: boxes.map(b => b.id as string), pieces: inside, left, older, uses, kinds } };
  }
  /* ofKind(kind, not) -> the layouts that offer that kind by a name written out in a box (exp7.offer), but for one: what an app that names the kind may ask. One that does not read is left out alone */
  ofKind(kind: string, not: string): { id: string; name: string }[] {
    return this.list().filter(l => { if (l.id === not) return false; const r = this.read(l.id); return r.ok && Object.keys(r.value.results).some(b => { const c = this.readResult(l.id, b); return c.ok && c.value !== null && c.value.kind === 'html' && apps().gives(c.value.content).includes(kind); }); }).map(l => ({ id: l.id, name: l.name }));
  }

  /* images(id, box, make) -> the folder of a box's reference images, checked to be plain folders inside the layout's */
  private images(id: string, box: string, make: boolean): Result<string> { return this.boxFolder(id, box, ['images'], make); }
  private boxFolder(id: string, box: string, under: string[], make: boolean): Result<string> {
    const f = this.folder(id); if (!f.ok) return f;
    const w = this.idWhy(box, 'a box'); if (w) return fail(w);
    let p = f.value;
    for (const part of [box, ...under]) {
      p = path.join(p, part);
      let st = fs.lstatSync(p, { throwIfNoEntry: false });
      if (!st && make) { try { fs.mkdirSync(p); } catch (e) { return fail('the folder of box ' + box + ' could not be made: ' + (e as Error).message); } st = fs.lstatSync(p); }
      if (!st) return fail(box + ' has no ' + (under[0] || 'folder'));
      if (st.isSymbolicLink() || !st.isDirectory()) return fail('the folder of box ' + box + ' is not a plain folder');
    }
    return { ok: true, value: p };
  }
  /* addImage(id, box, bytes) -> the image's name. What it is comes from its bytes; the box lists it when the layout is saved */
  addImage(id: string, box: string, bytes: Buffer): Result<string> {
    const kind = kindOf(bytes);
    if (!kind) return fail('an image is a PNG, a JPEG or a WebP');
    if (bytes.length > MAX_IMAGE) return fail('an image is at most ' + MAX_IMAGE + ' bytes');
    const f = this.images(id, box, true); if (!f.ok) return f;
    const name = createHash('sha256').update(bytes).digest('hex').slice(0, 16) + '.' + kind, w = atomicWrite(f.value, name, bytes);
    return w ? fail('not added: ' + w) : { ok: true, value: name };
  }
  readImage(id: string, box: string, name: string): Result<{ data: string; mimeType: string; file: string }> {
    if (!IMAGE.test(name)) return fail('that is not an image name');
    const f = this.images(id, box, false); if (!f.ok) return f;
    const file = path.join(f.value, name), st = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!st || !st.isFile()) return fail('box ' + box + ' has no image ' + name);
    if (st.size > MAX_IMAGE) return fail('image ' + name + ' is over ' + MAX_IMAGE + ' bytes');
    return { ok: true, value: { data: fs.readFileSync(file).toString('base64'), mimeType: MIME[name.slice(name.lastIndexOf('.') + 1)], file } };
  }
}

/* keepFailed(boxes, was, read) -> boxes with every entry of was that is not in read (it failed) put back, untouched: before the
 * box it stood before, and always after a box of its own id, so the one that read before still reads. */
function keepFailed(boxes: LayoutBox[], was: unknown[], read: unknown[]): LayoutBox[] {
  const out: unknown[] = boxes.slice(), passed = new Set<unknown>(read);
  const at = (id: unknown) => out.findIndex(b => boxes.includes(b as LayoutBox) && (b as LayoutBox).id === id);
  was.forEach((b, i) => {
    if (passed.has(b)) return;
    const next = was.slice(i + 1).find(n => passed.has(n) && at((n as LayoutBox).id) >= 0) as LayoutBox | undefined;
    const own = b !== null && typeof b === 'object' ? at((b as { id?: unknown }).id) : -1;
    out.splice(Math.max(next ? at(next.id) : out.length, own + 1), 0, b);
  });
  return out as LayoutBox[];
}

/* alone(folder, f) -> f(), with no other composer in this layout: two run at once when a layout is open on the Mac and on the phone. The one
 * that makes .lock is in; the other waits, 2 s at most. A lock older than 10 s is of one that stopped halfway, and goes */
const LOCK_MS = 2000, STALE_MS = 10000, TRASH_MS = 20000;
function alone<T>(folder: string, f: () => Result<T>): Result<T> {
  const lock = path.join(folder, '.lock'), until = Date.now() + LOCK_MS;
  for (;;) {
    try { fs.closeSync(fs.openSync(lock, 'wx', 0o600)); break; } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') return fail('not saved: ' + (e as Error).message);
      const st = fs.lstatSync(lock, { throwIfNoEntry: false });
      if (st && Date.now() - st.mtimeMs > STALE_MS) { fs.rmSync(lock, { force: true }); continue; }
      if (Date.now() > until) return fail('not saved: another composer is saving this layout');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
  try { return f(); } finally { fs.rmSync(lock, { force: true }); }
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
