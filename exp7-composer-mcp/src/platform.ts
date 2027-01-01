/* Pushing an app: a finished layout, put in the person's own app repo, where the platform reads it (layouts/<id>.json; its Exp7LayoutApps).
 * Matthew 2026-12-29: "it needs to be a composer feature to be able to actually push an app to the users app repo for the platform".
 * GitHub's own program, gh, does it with the sign-in this computer has already, and in the platform's app the platform does, with the person's. The composer never sees, asks for or keeps a key. It reaches the
 * one repo it was started with (--platform owner/name), and in it writes one file a push, by the layout's id. What is written is what
 * finish_layout makes: no brief, reference image or shared data. Nothing is taken away or written anywhere else.
 * Opening one (Matthew 2026-12-31: "opening platform apps into your composer, that means apps shared to you too") is the other way: the apps in that repo, and those another person
 * shares with this one, which are read from that person's repo, and only read.
 * Sending a change back (Matthew 2026-12-31): only the owner can write an app, so who uses it with them puts what they would have different in their own app repo, CHANGES/SID.json, and the owner's
 * composer finds it there. The owner opens it as a layout, and takes it (it is pushed over their app) or not; what they said is in theirs, CHANGES/SID.answers.json. Both are as open as the apps. */
import { createHash } from 'node:crypto';
import { type GitHub, REPO, shaOf } from './github.js';
import { APP_FORMAT, MAX_APP, type Failed, type Layouts, type Opened, type Read } from './layouts.js';
import type { Result } from './store.js';

export interface Pushed { repo: string; file: string; name: string; was: 'new' | 'updated' | 'same'; public: boolean; boxes: string[]; left: string[]; older: string[]; uses: string[]; kinds: string[]; parts?: string[] }
/* The app platform is Exp7's own screens (Matthew 2027-01-01: "we make the platform an app that doesn't show on the app list and still stored in the app-data"): the top bar, the Apps list and the
 * Account page. The platform lays its own things over some of its boxes, by their ids: where they have to be. Its platWhy asks the same. */
/* The app composer is the composer's own screen (Matthew 2027-01-01), so far the parts in PARTS, each the box of that id on its first page and what is on it (screen/bar.js). A part whose boxes do not name what the composer tells it is a picture, and the composer uses its own. Neither is in the Apps list. */
export const SCREENS = 'platform', COMPOSER = 'composer';
const PARTS: [string, string, string][] = [['box8', 'toolbar', 'composer.now'], ['status', 'bottom line', 'composer.line'], ['boxes', 'box list', 'composer.list'], ['brief', 'name and brief', 'composer.brief'], ['images', 'images', 'composer.images'], ['change', 'Change this', 'composer.change'], ['fresh', 'New layout', 'composer.fresh'], ['push', 'Push app', 'composer.push'], ['position', 'position numbers', 'composer.position'], ['artboard', 'artboard marks', 'composer.board']];
/* partsOf(text) -> the parts a finished composer has boxes for, in words */
export function partsOf(text: string): string[] {
  const a = JSON.parse(text) as { pages?: string[]; boxes: { id: string; page?: string; all?: boolean; state?: string; kind: string; content: string; box: { x: number; y: number; w: number; h: number } }[] }, on = a.boxes.filter(b => b.kind === 'html' && (b.page === undefined || b.page === a.pages?.[0] || b.all));
  return PARTS.filter(([id, , told]) => { const base = on.find(b => b.id === id), r = base?.box; return !!r && on.some(({ box: b, content, id: i, state }) => content.includes(told) && (i === id || (!PARTS.some(p => p[0] === i) && (state === undefined || state === base!.state) && b.x + b.w / 2 >= r.x && b.x + b.w / 2 <= r.x + r.w && b.y + b.h / 2 >= r.y && b.y + b.h / 2 <= r.y + r.h))); }).map(p => p[1]);
}
export type Original = (id: string) => string;
const NEEDS: [string, string][] = [['box1', 'page2'], ['box20', 'page2'], ['box18', 'page3'], ['box16', 'page3']];
export function screensWhy(text: string, id = SCREENS): string | null {
  const a = JSON.parse(text) as { pages?: string[]; boxes: { id: string; page?: string; kind: string }[] };
  if (id === COMPOSER) return partsOf(text).length ? null : 'none of its parts (' + PARTS.map(p => p[1] + ', box ' + p[0]).join('; ') + ') is made of boxes that ask the composer';
  for (const p of ['page1', 'page2', 'page3']) if (!a.pages?.includes(p)) return 'it has no page ' + p;
  for (const [b, p] of NEEDS) if (!a.boxes.some(x => x.id === b && x.page === p)) return 'nothing is built in a box ' + b + ' on ' + p; return null;
}
/* one app that can be opened. original: the platform's screens as Exp7 comes with them. how: own; copy, their own copy of one by another person; together, one app with another person, whose file it is. people: who else has this own app together with them */
export interface Theirs extends Opened { id: string; name: string; people?: string[];
  /* changes: what they would have different in this own app, not answered yet; older: made from another version than the app is now. sent: what became of the change this person sent the owner */
  changes?: { by: string; note: string; older: boolean }[]; sent?: 'waiting' | 'accepted' | 'declined' }
interface Offer { by: string; note: string; base: string; is: string; file: Record<string, unknown> }
interface Found extends Theirs { repo: string; sha: string; sid?: string; offers?: Offer[] }
const CHANGES = 'exp7-app-v1/changes', CHANGE = 'exp7-app-change/1', ANSWERS = 'exp7-app-answers/1', SHA = /^[0-9a-f]{40}$/;
/* bound driven: a note is at most 500 characters */
export const MAX_NOTE = 500;
/* as(text, id, name) -> a finished app under another id, as finish_layout writes it */
const as = (text: string, id: string, name?: string): Result<string> => { const o = JSON.parse(text) as Record<string, unknown>; return Array.isArray(o.uses) && o.uses.includes(id) ? no('it works with the app ' + id + ', so it can\'t be that app') : { ok: true, value: JSON.stringify({ ...o, id, ...(name === undefined ? {} : { name }) }, null, 1) + '\n' }; };
const APP = /^[A-Za-z][A-Za-z0-9_]{0,59}\.json$/;
export interface Answered { read: Read; name: string; by: string; take: boolean; said: string }
export interface Open { read: Read; left: Failed[]; was: 'here' | 'new' }
const no = (why: string): { ok: false; why: string } => ({ ok: false, why });

export class Platform {
  private busy: Promise<unknown> = Promise.resolve();
  readonly repo: string;
  /* original: the platform's own screens as Exp7 comes with them, a finished app, which can be opened like any other as long as this person has none of their own */
  constructor(private gh: GitHub, private original: Original | null = null) { this.repo = gh.repo; }

  /* folder(path, repo) -> the plain files in a folder; one that is not there is empty */
  private async folder(path: string, repo = this.repo): Promise<Result<{ name: string; sha: string }[]>> {
    const r = await this.gh.api('GET', '/contents/' + path, { jq: '[.[] | select(.type == "file") | {name, sha}]', repo }); if (!r.ok) return r.status === 404 ? { ok: true, value: [] } : no(r.why);
    try { return { ok: true, value: JSON.parse(r.out) as { name: string; sha: string }[] }; } catch { return no('GitHub\'s answer did not read'); }
  }
  /* files, by what is in them (the sha GitHub names them by): one that did not change is not read again */
  private had = new Map<string, string>();
  private async text(path: string, sha: string, repo = this.repo): Promise<string | null> {
    const h = this.had.get(sha); if (h !== undefined) return h; const r = await this.gh.api('GET', '/contents/' + path, { raw: true, repo }); if (!r.ok) return null;
    const b = Buffer.from(r.out); if (shaOf(b) !== sha) return null;
    /* bound driven: what is kept is at most 32 MB */
    let n = b.length; for (const v of this.had.values()) n += v.length; if (n > 4 * MAX_APP) this.had.clear(); this.had.set(sha, r.out); return r.out;
  }
  private async note(path: string, sha: string, repo?: string): Promise<Record<string, unknown> | null> { const t = await this.text(path, sha, repo); try { const v: unknown = JSON.parse(t || ''); return v !== null && typeof v === 'object' ? v as Record<string, unknown> : null; } catch { return null; } }
  /* apps() -> the apps this person can open, and left: the ones that did not read. Strict fail and carry on: one that fails is left out alone */
  async apps(): Promise<Result<{ apps: Theirs[]; left: string[] }>> { const f = await this.find(); return f.ok ? { ok: true, value: { left: f.value.left, apps: f.value.apps.map(({ repo: _r, sha: _s, sid: _i, offers, ...a }) => offers?.length ? { ...a, changes: offers.map(o => ({ by: o.by, note: o.note, older: o.base !== _s })) } : a) } } : f; }
  private async find(): Promise<Result<{ apps: Found[]; left: string[] }>> {
    const [mine, from, withs] = await Promise.all([this.folder('layouts'), this.folder('exp7-app-v1/from'), this.folder('exp7-app-v1/with')]); if (!mine.ok) return mine; if (!from.ok) return from; if (!withs.ok) return withs;
    const me = this.repo.split('/')[0].toLowerCase(), left: string[] = [], str = (v: unknown): v is string => typeof v === 'string', rows = <T>(l: T[], f: (x: T) => Promise<Found | null>, name: (x: T) => string) => Promise.all(l.map(async x => { const a = await f(x); if (!a) left.push(name(x)); return a; })).then(l => l.filter((a): a is Found => a !== null));
    const nameOf = async (app: string, sha: string, repo?: string): Promise<string | null> => { const v = await this.note('layouts/' + app + '.json', sha, repo); return v && v.format === APP_FORMAT && v.id === app && str(v.name) ? v.name : null; };
    const notes = (await Promise.all(withs.value.filter(f => /^w[0-9a-f]{16}\.json$/.test(f.name)).map(async f => ({ f, v: await this.note('exp7-app-v1/with/' + f.name, f.sha) })))), people = new Map<string, string[]>(), shares = new Map<string, { sid: string; people: { login: string; repo: string }[] }>();
    const logins = (v: Record<string, unknown> | null) => (v && Array.isArray(v.people) ? v.people as { login?: unknown }[] : []).map(p => p && p.login).filter(str);
    for (const { f, v } of notes) if (v && Array.isArray(v.people) && str(v.app)) { people.set(v.app, logins(v).filter(l => l.toLowerCase() !== me)); shares.set(v.app, { sid: f.name.slice(0, -5), people: (v.people as { login: string; repo: string }[]).filter(p => p && str(p.login) && str(p.repo) && p.login.toLowerCase() !== me && REPO.test(p.login + '/' + p.repo)) }); }
    const said = shares.size || notes.some(n => n.v && !n.v.people) ? await this.folder(CHANGES) : null; if (said && !said.ok) return said; const mineSaid = said?.ok ? said.value : [];
    /* the changes to one of his own apps: the one each person has in their repo now, when it is not answered. One that does not read is not there */
    const offersOf = async (app: string): Promise<Offer[]> => {
      const s = shares.get(app); if (!s) return []; const f = mineSaid.find(x => x.name === s.sid + '.answers.json'), answers = f ? ((await this.note(CHANGES + '/' + f.name, f.sha))?.answers ?? {}) as Record<string, { is?: unknown }> : {};
      return (await Promise.all(s.people.map(async p => {
        const repo = p.login + '/' + p.repo, l = await this.folder(CHANGES, repo), c = l.ok ? l.value.find(x => x.name === s.sid + '.json') : undefined; if (!c || answers[p.login.toLowerCase()]?.is === c.sha) return null;
        const v = await this.note(CHANGES + '/' + c.name, c.sha, repo), o = v?.file as Record<string, unknown> | undefined;
        return v && v.format === CHANGE && v.sid === s.sid && v.app === app && str(v.note) && v.note.length <= MAX_NOTE && str(v.base) && o && typeof o === 'object' && o.format === APP_FORMAT && o.id === app && str(o.name) ? { by: p.login, note: v.note, base: v.base, is: c.sha, file: o } : null;
      }))).filter((x): x is Offer => x !== null);
    };
    const own = await rows(mine.value.filter(f => APP.test(f.name)), async f => {
      const app = f.name.slice(0, -5), n = from.value.find(x => x.name === f.name), [name, v] = await Promise.all([nameOf(app, f.sha), n ? this.note('exp7-app-v1/from/' + n.name, n.sha) : null]); if (name === null) return null;
      const by = v && str(v.from) && v.from.toLowerCase() !== me ? v.from : null, who = people.get(app), offers = await offersOf(app); return { ...(offers.length ? { offers } : {}), ...(shares.has(app) ? { sid: shares.get(app)!.sid } : {}), id: app, app, name, how: by ? 'copy' as const : 'own' as const, ...(by ? { by } : {}), ...(who?.length ? { people: who } : {}), repo: this.repo, sha: f.sha };
    }, f => f.name.slice(0, -5));
    const joined = await rows(notes.filter(n => !n.v || !n.v.people), async ({ f, v }) => {
      if (!v || !str(v.app) || !str(v.by) || !str(v.repo) || !str(v.id) || !APP.test(v.app + '.json') || !APP.test(v.id + '.json') || !REPO.test(v.by + '/' + v.repo)) return null; const repo = v.by + '/' + v.repo;
      /* the owner's own note says whether they still share it with this person */
      const [there, files] = await Promise.all([this.folder('exp7-app-v1/with', repo), this.folder('layouts', repo)]), n = there.ok ? there.value.find(x => x.name === f.name) : undefined, a = files.ok ? files.value.find(x => x.name === v.app + '.json') : undefined; if (!n || !a) return null;
      if (!logins(await this.note('exp7-app-v1/with/' + f.name, n.sha, repo)).some(l => l.toLowerCase() === me)) return null; const name = await nameOf(v.app, a.sha, repo), sid = f.name.slice(0, -5), mineOf = mineSaid.find(x => x.name === f.name); let sent: Theirs['sent'];
      if (mineOf) { const l = await this.folder(CHANGES, repo), t = l.ok ? l.value.find(x => x.name === sid + '.answers.json') : undefined, w = t ? ((await this.note(CHANGES + '/' + t.name, t.sha, repo))?.answers as Record<string, { is?: unknown; said?: unknown }> | undefined)?.[me] : undefined; sent = w && w.is === mineOf.sha ? w.said === 'accepted' ? 'accepted' : 'declined' : 'waiting'; }
      return name === null ? null : { sid, ...(sent ? { sent } : {}), id: v.id, app: v.app, name, how: 'together' as const, by: v.by, repo, sha: a.sha };
    }, ({ f, v }) => v && str(v.app) ? v.app + (str(v.by) ? ' (with ' + v.by + ')' : '') : f.name);
    const first: Found[] = (this.original ? [[SCREENS, 'Platform'], [COMPOSER, 'Composer']] : []).filter(([id]) => !mine.value.some(f => f.name === id + '.json')).map(([id, name]) => ({ id, app: id, name, how: 'original', repo: this.repo, sha: '' }));
    return { ok: true, value: { left, apps: [...first, ...own, ...joined].sort((a, b) => a.name.localeCompare(b.name)) } };
  }
  /* toolbar() -> the app composer as this person pushed it, which the composer's screen takes its parts from, or null. A copy of another person's, as it came, is not used: the note beside it
   * says which file that was (is), and once this person changed it and pushed it, it is another one */
  async toolbar(): Promise<Result<Record<string, unknown> | null>> {
    const l = await this.folder('layouts'); if (!l.ok) return l; const f = l.value.find(x => x.name === COMPOSER + '.json'); if (!f) return { ok: true, value: null };
    const from = await this.folder('exp7-app-v1/from'); if (!from.ok) return from; const n = from.value.find(x => x.name === COMPOSER + '.json'), copy = n ? await this.note('exp7-app-v1/from/' + n.name, n.sha) : null; const t = await this.text('layouts/' + f.name, f.sha); if (t === null) return no('layouts/composer.json could not be read');
    if (n && (!copy || copy.is === createHash('sha256').update(t).digest('hex'))) return { ok: true, value: null };
    const v = await this.note('layouts/' + f.name, f.sha); return v && v.format === APP_FORMAT && v.id === COMPOSER && Array.isArray(v.boxes) && !screensWhy(JSON.stringify(v), COMPOSER) ? { ok: true, value: v } : no('layouts/composer.json is not a finished composer');
  }
  /* here(layouts, a) -> the layout that is this app already: the one its owner's push comes from, or the one opened from it before */
  async here(layouts: Layouts, a: Theirs): Promise<Result<string | null>> {
    const all = await layouts.list(); if (!all.ok) return all; if (a.how !== 'together') return { ok: true, value: all.value.some(l => l.id === a.app) ? a.app : null };
    for (const l of all.value) { const r = await layouts.read(l.id); if (r.ok && r.value.opened?.how === 'together' && r.value.opened.app === a.app && r.value.opened.by === a.by) return { ok: true, value: l.id }; }
    return { ok: true, value: null };
  }
  /* open(layouts, id, by) -> the app as a layout here. One that is here already is opened as it is here, and nothing is written over it. by: the change that person sent to it, instead */
  open(layouts: Layouts, id: string, by?: string): Promise<Result<Open>> { const r = this.busy.then(() => by === undefined ? this.take(layouts, id) : this.look(layouts, id, by)); this.busy = r.catch(() => null); return r; }
  private async take(layouts: Layouts, id: string): Promise<Result<Open>> {
    const f = await this.find(); if (!f.ok) return f; const a = f.value.apps.find(x => x.id === id); if (!a) return no(f.value.left.includes(id) ? 'the app ' + id + ' did not read' : 'there is no app ' + id + ' on the platform');
    const h = await this.here(layouts, a); if (!h.ok) return h; if (h.value !== null) { const r = await layouts.read(h.value); return r.ok ? { ok: true, value: { read: r.value, left: [], was: 'here' } } : r; }
    const t = a.how === 'original' ? this.original!(a.app) : await this.text('layouts/' + a.app + '.json', a.sha, a.repo); if (t === null) return no('the app ' + id + ' could not be read');
    /* theirs gets an id none of his own apps has, so a push never lands on one */
    const r = await layouts.open(t, { app: a.app, how: a.how, ...(a.by ? { by: a.by } : {}), ...(a.how === 'together' ? { base: a.sha } : {}) }, a.how === 'together' ? f.value.apps.filter(x => x.how !== 'together').map(x => x.app) : []); return r.ok ? { ok: true, value: { ...r.value, was: 'new' } } : r;
  }

  private async look(layouts: Layouts, id: string, by: string): Promise<Result<Open>> {
    const f = await this.find(); if (!f.ok) return f; const a = f.value.apps.find(x => x.id === id), o = a?.offers?.find(x => x.by.toLowerCase() === by.toLowerCase()); if (!a || !o) return no('there is no change to ' + id + ' by ' + by + ' waiting');
    const all = await layouts.list(); if (!all.ok) return all; for (const l of all.value) { const r = await layouts.read(l.id); if (r.ok && r.value.opened?.how === 'change' && r.value.opened.is === o.is) return { ok: true, value: { read: r.value, left: [], was: 'here' } }; }
    const end = ', by ' + o.by, r = await layouts.open(JSON.stringify({ ...o.file, name: (o.file.name as string).slice(0, 60 - end.length) + end }), { app: a.app, how: 'change', by: o.by, is: o.is, name: o.file.name as string }, f.value.apps.map(x => x.app)); if (!r.ok) return r;
    if (r.value.left.length) { const p = await layouts.partly(r.value.read.layout.id); if (!p.ok) return p; r.value.read = p.value; } return { ok: true, value: { ...r.value, was: 'new' } };
  }
  /* write(path, text, message, sha) -> the file put there, over the one with that sha, or null */
  private async write(path: string, text: string, message: string, sha?: string): Promise<string | null> {
    const put = await this.gh.put(path, text, message, sha); return put.ok ? null : put.changed ? put.why + ': do it again' : put.why;
  }
  /* send(layouts, id, note) -> the layout, opened from an app used together with its owner, sent to the owner as a change to it. Sent again, it takes the place of the one before */
  send(layouts: Layouts, id: string, note: string): Promise<Result<{ to: string; name: string; was: 'sent' | 'same' }>> { const r = this.busy.then(() => this.offer(layouts, id, note)); this.busy = r.catch(() => null); return r; }
  private async offer(layouts: Layouts, id: string, note: string): Promise<Result<{ to: string; name: string; was: 'sent' | 'same' }>> {
    const l = await layouts.read(id); if (!l.ok) return l; const from = l.value.opened; if (from?.how !== 'together' || !from.by) return no('layout ' + id + ' was not opened from an app used together with its owner, so there is nobody to send it to');
    const f = await this.find(); if (!f.ok) return f; const a = f.value.apps.find(x => x.how === 'together' && x.app === from.app && x.by === from.by); if (!a) return no(from.by + ' does not share that app with you any more');
    const mine = await layouts.app(id); if (!mine.ok) return mine; const t = as(mine.value.text, a.app); if (!t.ok) return t; const theirs = await this.text('layouts/' + a.app + '.json', a.sha, a.repo); if (theirs === null) return no('the app of ' + from.by + ' could not be read');
    if (t.value === theirs) return no('it is the same as the app of ' + from.by + ' is now');
    const all = await this.folder(CHANGES); if (!all.ok) return all; const path = a.sid + '.json', had = all.value.find(x => x.name === path), last = had ? await this.note(CHANGES + '/' + path, had.sha) : null;
    /* when what was sent before is what the owner has now, this one goes on from there */
    let base = from.base ?? ''; if (last && base !== a.sha && JSON.stringify(last.file, null, 1) + '\n' === theirs) { base = a.sha; const b = await layouts.rebase(id, base); if (!b.ok) return b; }
    const file = JSON.parse(t.value) as { name: string }, body = JSON.stringify({ format: CHANGE, sid: a.sid, app: a.app, by: this.repo.split('/')[0], base, note: note.trim().slice(0, MAX_NOTE), file }, null, 1) + '\n', value = { to: from.by, name: file.name };
    if (had && had.sha === shaOf(body) && a.sent === 'waiting') return { ok: true, value: { ...value, was: 'same' } };
    /* the same change after an answer is a new one: when it was sent makes it another file */
    const again = had && had.sha === shaOf(body) ? JSON.stringify({ ...JSON.parse(body) as object, at: new Date().toISOString() }, null, 1) + '\n' : body;
    const w = await this.write(CHANGES + '/' + path, again, 'exp7 change to ' + a.app + ' for ' + from.by, had?.sha); return w ? no(w) : { ok: true, value: { ...value, was: 'sent' } };
  }
  /* answer(layouts, id, take) -> the change a layout was opened from, taken or not. Taken: the layout as it is now is pushed over the app and is in the app's own layout here, which keeps its
   * briefs; then the other person is told. Its layout goes to the Trash. An app's layout with something not pushed is not written over: nothing is done, and it says so. One made from another version than the app
   * is now would take away what came since: that is refused, as changed, unless over says that it may */
  answer(layouts: Layouts, id: string, take: boolean, over = false): Promise<Result<Answered>> { const r = this.busy.then(() => this.say(layouts, id, take, over)); this.busy = r.catch(() => null); return r; }
  private async say(layouts: Layouts, id: string, take: boolean, over: boolean): Promise<Result<Answered>> {
    const l = await layouts.read(id); if (!l.ok) return l; const c = l.value.opened; if (c?.how !== 'change' || !c.by) return no('layout ' + id + ' is not a change somebody sent');
    const f = await this.find(); if (!f.ok) return f; const a = f.value.apps.find(x => x.how !== 'together' && x.app === c.app), o = a?.offers?.find(x => x.is === c.is); if (!a || !o || !a.sid) return no('that change is not waiting any more: ' + c.by + ' sent another one, or it is answered already');
    const all = await layouts.list(); if (!all.ok) return all; const has = all.value.some(x => x.id === a.app); let said = '';
    if (take) {
      if (c.part) return no('a part of the change could not be opened here, so it can\'t be accepted'); if (l.value.failed.length) return no('a box of the change does not read, so it can\'t be accepted');
      if (o.base !== a.sha && !over) return { ok: false, changed: true, why: o.by + ' made it from another version of ' + a.name + ' than yours is now. What you changed since would be lost' };
      const mine = await layouts.app(id); if (!mine.ok) return mine; const t = as(mine.value.text, a.app, c.name); if (!t.ok) return t; const now = await this.text('layouts/' + a.app + '.json', a.sha); if (now === null) return no('the app could not be read');
      if (has) { const h = await layouts.app(a.app); if (!h.ok || h.value.text !== now) return no(a.name + ' in your composer is not what is on the platform, and accepting would lose the difference. Push it first, or delete that layout'); }
      if (t.value !== now) { const w = await this.write('layouts/' + a.app + '.json', t.value, 'exp7 layout ' + a.app + ', a change by ' + o.by, a.sha); if (w) return no(w); }
      if (has) { const r = await layouts.takeIn(a.app, id, c.name ?? a.name); if (!r.ok) said = ' It is on the platform, but the layout here could not be changed: ' + r.why + '. Delete that layout and open the app again.'; }
    }
    const told = await this.folder(CHANGES); if (!told.ok) return told; const path = a.sid + '.answers.json', had = told.value.find(x => x.name === path), old = had ? await this.note(CHANGES + '/' + path, had.sha) : null;
    const w = await this.write(CHANGES + '/' + path, JSON.stringify({ format: ANSWERS, sid: a.sid, app: a.app, answers: { ...(old?.answers as object | undefined), [o.by.toLowerCase()]: { is: o.is, said: take ? 'accepted' : 'declined' } } }, null, 1) + '\n', 'exp7 answer to a change to ' + a.app, had?.sha);
    if (w) return no((take ? 'the change is in the app, but ' : '') + o.by + ' could not be told: ' + w);
    const gone = await layouts.remove(id, l.value.rev), show = has ? await layouts.read(a.app) : gone.ok ? gone : await layouts.read(id); if (!gone.ok) said += ' Its layout is still here: ' + gone.why + '.';
    return show.ok ? { ok: true, value: { read: show.value, name: a.name, by: o.by, take, said: said.trim() } } : show;
  }

  /* push(layouts, id) -> the layout finished and put in the repo, one push after another. The same app again writes nothing. */
  push(layouts: Layouts, id: string): Promise<Result<Pushed>> { const r = this.busy.then(() => this.now(layouts, id)); this.busy = r.catch(() => null); return r; }
  private async now(layouts: Layouts, id: string): Promise<Result<Pushed>> {
    const from = await layouts.read(id); if (from.ok && from.value.opened?.how === 'change') return no('this is a change ' + from.value.opened.by + ' sent to ' + from.value.opened.app + ': accept or decline it, in Preview');
    const f = await layouts.app(id); if (!f.ok) return f; const lacks = id === SCREENS || id === COMPOSER ? screensWhy(f.value.text, id) : null; if (lacks) return no('the app ' + id + ' is ' + (id === SCREENS ? 'Exp7\'s own screens' : 'the composer itself') + ', and ' + lacks + ', which it needs there');
    const { text } = f.value, sha = shaOf(text), file = 'layouts/' + id + '.json', name = (JSON.parse(text) as { name: string }).name;
    const repo = await this.gh.api('GET', '', { jq: '[.default_branch, .private] | @json' }); if (!repo.ok) return no(repo.status === 404 ? 'there is no repo ' + this.repo + ' that this GitHub sign-in can see' : repo.why);
    const [branch, hidden] = JSON.parse(repo.out) as [string, boolean];
    const there = await this.gh.api('GET', '/contents/' + file + '?ref=' + encodeURIComponent(branch), { jq: '.sha' }); if (!there.ok && there.status !== 404) return no(there.why);
    const done = (was: Pushed['was']): Result<Pushed> => ({ ok: true, value: { repo: this.repo, file, name, was, public: !hidden, boxes: f.value.boxes, left: f.value.left, older: f.value.older, uses: f.value.uses, kinds: f.value.kinds, ...(id === COMPOSER ? { parts: partsOf(f.value.text) } : {}) } });
    if (there.ok && there.out === sha) return done('same');
    const put = await this.gh.put(file, text, 'exp7 layout ' + id, there.ok ? there.out : undefined, branch);
    return put.ok ? done(there.ok ? 'updated' : 'new') : no(put.changed ? put.why + ': push again' : put.why);
  }
}
