/* Pushing an app: a finished layout, put in the person's own app repo, where the platform reads it (layouts/<id>.json; its Exp7LayoutApps).
 * Matthew 2026-12-29: "it needs to be a composer feature to be able to actually push an app to the users app repo for the platform".
 * GitHub's own program, gh, does it with the sign-in this computer has already. The composer never sees, asks for or keeps a key. It reaches the
 * one repo it was started with (--platform owner/name), and in it writes one file a push, by the layout's id. What is written is what
 * finish_layout makes: no brief, reference image or shared data. Nothing is taken away or written anywhere else.
 * Opening one (Matthew 2026-12-31: "opening platform apps into your composer, that means apps shared to you too") is the other way: the apps in that repo, and those another person
 * shares with this one, which are read from that person's repo, and only read.
 * Sending a change back (Matthew 2026-12-31): only the owner can write an app, so who uses it with them puts what they would have different in their own app repo, CHANGES/SID.json, and the owner's
 * composer finds it there. The owner opens it as a layout, and takes it (it is pushed over their app) or not; what they said is in theirs, CHANGES/SID.answers.json. Both are as open as the apps. */
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { APP_FORMAT, MAX_APP, type Failed, type Layouts, type Opened, type Read, type Result } from './layouts.js';

export const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
export interface Pushed { repo: string; file: string; name: string; was: 'new' | 'updated' | 'same'; public: boolean; boxes: string[]; left: string[]; older: string[]; uses: string[]; kinds: string[] }
/* one app that can be opened. how: own; copy, their own copy of one by another person; together, one app with another person, whose file it is. people: who else has this own app together with them */
export interface Theirs extends Opened { id: string; name: string; people?: string[];
  /* changes: what they would have different in this own app, not answered yet; older: made from another version than the app is now. sent: what became of the change this person sent the owner */
  changes?: { by: string; note: string; older: boolean }[]; sent?: 'waiting' | 'accepted' | 'declined' }
interface Offer { by: string; note: string; base: string; is: string; file: Record<string, unknown> }
interface Found extends Theirs { repo: string; sha: string; sid?: string; offers?: Offer[] }
const CHANGES = 'exp7-app-v1/changes', CHANGE = 'exp7-app-change/1', ANSWERS = 'exp7-app-answers/1', SHA = /^[0-9a-f]{40}$/;
/* bound driven: a note is at most 500 characters */
export const MAX_NOTE = 500;
const shaOf = (t: string) => { const b = Buffer.from(t); return createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex'); };
/* as(text, id, name) -> a finished app under another id, as finish_layout writes it */
const as = (text: string, id: string, name?: string): Result<string> => { const o = JSON.parse(text) as Record<string, unknown>; return Array.isArray(o.uses) && o.uses.includes(id) ? no('it works with the app ' + id + ', so it can\'t be that app') : { ok: true, value: JSON.stringify({ ...o, id, ...(name === undefined ? {} : { name }) }, null, 1) + '\n' }; };
/* bound driven: one call to GitHub has 30 seconds, and an answer at most 12 MiB (an app's file is at most 8) */
const WAIT = 30000, MAX = 12582912;
const APP = /^[A-Za-z][A-Za-z0-9_]{0,59}\.json$/;
export interface Answered { read: Read; name: string; by: string; take: boolean; said: string }
export interface Open { read: Read; left: Failed[]; was: 'here' | 'new' }
const no = (why: string): { ok: false; why: string } => ({ ok: false, why });

export class Platform {
  private busy: Promise<unknown> = Promise.resolve();
  constructor(readonly repo: string, private gh: string) {
    if (!REPO.test(repo)) throw new Error('--platform is the app repo, as owner/name');
    if (!fs.statSync(gh, { throwIfNoEntry: false })?.isFile()) throw new Error('--gh is where GitHub\'s program gh is: ' + gh + ' is not a file');
  }

  /* api(path, jq, body) -> what GitHub said, or the status it refused with (0: it was not reached) */
  private api(path: string, jq: string | null, body?: unknown, repo = this.repo): Promise<{ ok: true; out: string } | { ok: false; status: number; why: string }> {
    return new Promise(done => {
      const p = spawn(this.gh, ['api', '--hostname', 'github.com', ...(body === undefined ? [] : ['--method', 'PUT', '--input', '-']), ...(jq === null ? ['-H', 'Accept: application/vnd.github.raw+json'] : ['--jq', jq]), 'repos/' + repo + path], { stdio: ['pipe', 'pipe', 'pipe'], timeout: WAIT, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1' } });
      const out: Buffer[] = []; let size = 0, err = '';
      p.stdout.on('data', (d: Buffer) => { size += d.length; if (size <= MAX) out.push(d); else p.kill(); }); p.stderr.on('data', d => { if (err.length < 4096) err += d; });
      p.on('error', e => done({ ok: false, status: 0, why: 'gh did not start: ' + e.message }));
      p.on('close', (code, signal) => {
        if (size > MAX) return done({ ok: false, status: 0, why: 'the answer is over 12 MB' });
        if (code === 0) { const t = Buffer.concat(out).toString('utf8'); return done({ ok: true, out: jq === null ? t : t.trim() }); }
        const status = Number(/\(HTTP (\d{3})\)/.exec(err)?.[1] || 0);
        done({ ok: false, status, why: status === 401 || /gh auth login/.test(err) ? 'this computer is not signed in to GitHub: run gh auth login there' : status === 403 ? 'GitHub did not allow it' : status ? 'GitHub said ' + status : signal ? 'GitHub did not answer in time' : 'GitHub was not reached' });
      });
      p.stdin.on('error', () => { /* it ended before it read it: close says why */ }); p.stdin.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }

  /* folder(path, repo) -> the plain files in a folder; one that is not there is empty */
  private async folder(path: string, repo = this.repo): Promise<Result<{ name: string; sha: string }[]>> {
    const r = await this.api('/contents/' + path, '[.[] | select(.type == "file") | {name, sha}]', undefined, repo); if (!r.ok) return r.status === 404 ? { ok: true, value: [] } : no(r.why);
    try { return { ok: true, value: JSON.parse(r.out) as { name: string; sha: string }[] }; } catch { return no('GitHub\'s answer did not read'); }
  }
  /* files, by what is in them (the sha GitHub names them by): one that did not change is not read again */
  private had = new Map<string, string>();
  private async text(path: string, sha: string, repo = this.repo): Promise<string | null> {
    const h = this.had.get(sha); if (h !== undefined) return h; const r = await this.api('/contents/' + path, null, undefined, repo); if (!r.ok) return null;
    const b = Buffer.from(r.out); if (createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex') !== sha) return null;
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
    return { ok: true, value: { left, apps: [...own, ...joined].sort((a, b) => a.name.localeCompare(b.name)) } };
  }
  /* here(layouts, a) -> the layout that is this app already: the one its owner's push comes from, or the one opened from it before */
  here(layouts: Layouts, a: Theirs): string | null { return a.how !== 'together' ? layouts.list().some(l => l.id === a.app) ? a.app : null : layouts.list().find(l => { const r = layouts.read(l.id); return r.ok && r.value.opened?.how === 'together' && r.value.opened.app === a.app && r.value.opened.by === a.by; })?.id ?? null; }
  /* open(layouts, id, by) -> the app as a layout here. One that is here already is opened as it is here, and nothing is written over it. by: the change that person sent to it, instead */
  open(layouts: Layouts, id: string, by?: string): Promise<Result<Open>> { const r = this.busy.then(() => by === undefined ? this.take(layouts, id) : this.look(layouts, id, by)); this.busy = r.catch(() => null); return r; }
  private async take(layouts: Layouts, id: string): Promise<Result<Open>> {
    const f = await this.find(); if (!f.ok) return f; const a = f.value.apps.find(x => x.id === id); if (!a) return no(f.value.left.includes(id) ? 'the app ' + id + ' did not read' : 'there is no app ' + id + ' on the platform');
    const at = this.here(layouts, a); if (at !== null) { const r = layouts.read(at); return r.ok ? { ok: true, value: { read: r.value, left: [], was: 'here' } } : r; }
    const t = await this.text('layouts/' + a.app + '.json', a.sha, a.repo); if (t === null) return no('the app ' + id + ' could not be read');
    /* theirs gets an id none of his own apps has, so a push never lands on one */
    const r = layouts.open(t, { app: a.app, how: a.how, ...(a.by ? { by: a.by } : {}), ...(a.how === 'together' ? { base: a.sha } : {}) }, a.how === 'together' ? f.value.apps.filter(x => x.how !== 'together').map(x => x.app) : []); return r.ok ? { ok: true, value: { ...r.value, was: 'new' } } : r;
  }

  private async look(layouts: Layouts, id: string, by: string): Promise<Result<Open>> {
    const f = await this.find(); if (!f.ok) return f; const a = f.value.apps.find(x => x.id === id), o = a?.offers?.find(x => x.by.toLowerCase() === by.toLowerCase()); if (!a || !o) return no('there is no change to ' + id + ' by ' + by + ' waiting');
    for (const l of layouts.list()) { const r = layouts.read(l.id); if (r.ok && r.value.opened?.how === 'change' && r.value.opened.is === o.is) return { ok: true, value: { read: r.value, left: [], was: 'here' } }; }
    const end = ', by ' + o.by, r = layouts.open(JSON.stringify({ ...o.file, name: (o.file.name as string).slice(0, 60 - end.length) + end }), { app: a.app, how: 'change', by: o.by, is: o.is, name: o.file.name as string }, f.value.apps.map(x => x.app)); if (!r.ok) return r;
    if (r.value.left.length) { const p = layouts.partly(r.value.read.layout.id); if (!p.ok) return p; r.value.read = p.value; } return { ok: true, value: { ...r.value, was: 'new' } };
  }
  /* write(path, text, message, sha) -> the file put there, over the one with that sha, or null */
  private async write(path: string, text: string, message: string, sha?: string): Promise<string | null> {
    const put = await this.api('/contents/' + path, '.content.sha', { message, content: Buffer.from(text).toString('base64'), ...(sha ? { sha } : {}) });
    return !put.ok ? put.status === 409 || put.status === 422 ? 'the file changed in the repo meanwhile: do it again' : put.why : put.out === shaOf(text) ? null : 'GitHub has another file than the one sent: do it again';
  }
  /* send(layouts, id, note) -> the layout, opened from an app used together with its owner, sent to the owner as a change to it. Sent again, it takes the place of the one before */
  send(layouts: Layouts, id: string, note: string): Promise<Result<{ to: string; name: string; was: 'sent' | 'same' }>> { const r = this.busy.then(() => this.offer(layouts, id, note)); this.busy = r.catch(() => null); return r; }
  private async offer(layouts: Layouts, id: string, note: string): Promise<Result<{ to: string; name: string; was: 'sent' | 'same' }>> {
    const l = layouts.read(id); if (!l.ok) return l; const from = l.value.opened; if (from?.how !== 'together' || !from.by) return no('layout ' + id + ' was not opened from an app used together with its owner, so there is nobody to send it to');
    const f = await this.find(); if (!f.ok) return f; const a = f.value.apps.find(x => x.how === 'together' && x.app === from.app && x.by === from.by); if (!a) return no(from.by + ' does not share that app with you any more');
    const mine = layouts.app(id); if (!mine.ok) return mine; const t = as(mine.value.text, a.app); if (!t.ok) return t; const theirs = await this.text('layouts/' + a.app + '.json', a.sha, a.repo); if (theirs === null) return no('the app of ' + from.by + ' could not be read');
    if (t.value === theirs) return no('it is the same as the app of ' + from.by + ' is now');
    const all = await this.folder(CHANGES); if (!all.ok) return all; const path = a.sid + '.json', had = all.value.find(x => x.name === path), last = had ? await this.note(CHANGES + '/' + path, had.sha) : null;
    /* when what was sent before is what the owner has now, this one goes on from there */
    let base = from.base ?? ''; if (last && base !== a.sha && JSON.stringify(last.file, null, 1) + '\n' === theirs) { base = a.sha; layouts.rebase(id, base); }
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
    const l = layouts.read(id); if (!l.ok) return l; const c = l.value.opened; if (c?.how !== 'change' || !c.by) return no('layout ' + id + ' is not a change somebody sent');
    const f = await this.find(); if (!f.ok) return f; const a = f.value.apps.find(x => x.how !== 'together' && x.app === c.app), o = a?.offers?.find(x => x.is === c.is); if (!a || !o || !a.sid) return no('that change is not waiting any more: ' + c.by + ' sent another one, or it is answered already');
    const has = layouts.list().some(x => x.id === a.app); let said = '';
    if (take) {
      if (c.part) return no('a part of the change could not be opened here, so it can\'t be accepted'); if (l.value.failed.length) return no('a box of the change does not read, so it can\'t be accepted');
      if (o.base !== a.sha && !over) return { ok: false, changed: true, why: o.by + ' made it from another version of ' + a.name + ' than yours is now. What you changed since would be lost' };
      const mine = layouts.app(id); if (!mine.ok) return mine; const t = as(mine.value.text, a.app, c.name); if (!t.ok) return t; const now = await this.text('layouts/' + a.app + '.json', a.sha); if (now === null) return no('the app could not be read');
      if (has) { const h = layouts.app(a.app); if (!h.ok || h.value.text !== now) return no(a.name + ' in your composer is not what is on the platform, and accepting would lose the difference. Push it first, or delete that layout'); }
      if (t.value !== now) { const w = await this.write('layouts/' + a.app + '.json', t.value, 'exp7 layout ' + a.app + ', a change by ' + o.by, a.sha); if (w) return no(w); }
      if (has) { const r = layouts.takeIn(a.app, id, c.name ?? a.name); if (!r.ok) said = ' It is on the platform, but the layout here could not be changed: ' + r.why + '. Delete that layout and open the app again.'; }
    }
    const all = await this.folder(CHANGES); if (!all.ok) return all; const path = a.sid + '.answers.json', had = all.value.find(x => x.name === path), old = had ? await this.note(CHANGES + '/' + path, had.sha) : null;
    const w = await this.write(CHANGES + '/' + path, JSON.stringify({ format: ANSWERS, sid: a.sid, app: a.app, answers: { ...(old?.answers as object | undefined), [o.by.toLowerCase()]: { is: o.is, said: take ? 'accepted' : 'declined' } } }, null, 1) + '\n', 'exp7 answer to a change to ' + a.app, had?.sha);
    if (w) return no((take ? 'the change is in the app, but ' : '') + o.by + ' could not be told: ' + w);
    const gone = layouts.remove(id, l.value.rev), show = has ? layouts.read(a.app) : gone.ok ? gone : layouts.read(id); if (!gone.ok) said += ' Its layout is still here: ' + gone.why + '.';
    return show.ok ? { ok: true, value: { read: show.value, name: a.name, by: o.by, take, said: said.trim() } } : show;
  }

  /* push(layouts, id) -> the layout finished and put in the repo, one push after another. The same app again writes nothing. */
  push(layouts: Layouts, id: string): Promise<Result<Pushed>> { const r = this.busy.then(() => this.now(layouts, id)); this.busy = r.catch(() => null); return r; }
  private async now(layouts: Layouts, id: string): Promise<Result<Pushed>> {
    const from = layouts.read(id); if (from.ok && from.value.opened?.how === 'change') return no('this is a change ' + from.value.opened.by + ' sent to ' + from.value.opened.app + ': accept or decline it, in Preview');
    const f = layouts.finish(id); if (!f.ok) return f;
    const bytes = fs.readFileSync(f.value.file), sha = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex'), file = 'layouts/' + id + '.json';
    const name = (JSON.parse(bytes.toString('utf8')) as { name: string }).name;
    const repo = await this.api('', '[.default_branch, .private] | @json'); if (!repo.ok) return no(repo.status === 404 ? 'there is no repo ' + this.repo + ' that this computer\'s GitHub sign-in can see' : repo.why);
    const [branch, hidden] = JSON.parse(repo.out) as [string, boolean];
    const there = await this.api('/contents/' + file + '?ref=' + encodeURIComponent(branch), '.sha'); if (!there.ok && there.status !== 404) return no(there.why);
    const done = (was: Pushed['was']): Result<Pushed> => ({ ok: true, value: { repo: this.repo, file, name, was, public: !hidden, boxes: f.value.boxes, left: f.value.left, older: f.value.older, uses: f.value.uses, kinds: f.value.kinds } });
    if (there.ok && there.out === sha) return done('same');
    const put = await this.api('/contents/' + file, '.content.sha', { message: 'exp7 layout ' + id, content: bytes.toString('base64'), branch, ...(there.ok ? { sha: there.out } : {}) });
    if (!put.ok) return no(put.status === 409 || put.status === 422 ? 'the file changed in the repo meanwhile: push again' : put.why);
    return put.out === sha ? done(there.ok ? 'updated' : 'new') : no('GitHub has another file than the one sent: push again');
  }
}
