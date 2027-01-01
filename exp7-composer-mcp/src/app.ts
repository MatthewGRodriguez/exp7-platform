/* The composer in the Exp7 app: the same screen, asked and answered by the same code as over MCP, in the platform's own page and not on a computer with a server. What the server has of that
 * computer the platform gives here: GitHub by the person's own sign-in, and the key and the sealing of their apps' backups. build/build-app.mjs makes one plain script of this and what it uses,
 * which is packed in the platform as it is (exp7-jrender/tools/pack_composer.py): globalThis.Exp7ComposerKept. */
import { GitHub, LIMIT, MAX, PICKS, WAIT, type Ask, type Got, type Method } from './github.js';
import { failed, readResult, screenTools, text, type Said } from './handlers.js';
import { Layouts } from './layouts.js';
import type { Geometry } from './parts.js';
import { Platform } from './platform.js';
import { Sealed, type Ground, type Key } from './sealed.js';
import { fail } from './store.js';

/* call: one call to api.github.com with the person's sign-in; data: the answer as JSON, or as text when it is asked for raw. status 0: it was not reached; late: nor answered in time. tag: what GitHub
 * calls that answer, and, asked with, only another one is given (304). rate: what it said of its limit */
type Call = (method: Method, path: string, o: { raw?: true; body?: unknown; wait: number; tag?: string }) => Promise<{ ok: boolean; status: number; data: unknown; limit?: boolean; late?: boolean; tag?: string | null; rate?: Record<string, string> | string }>;
class Signed extends GitHub {
  constructor(repo: string, private call: Call) { super(repo); }
  protected async send(method: Method, path: string, { jq, raw, body, repo, etag }: Ask & { repo: string }): Promise<Got> {
    const r = await this.call(method, '/repos/' + repo + path, { ...(raw ? { raw } : {}), ...(body === undefined ? {} : { body }), wait: WAIT, ...(etag ? { tag: etag } : {}) }), rate = r.rate !== null && typeof r.rate === 'object' ? r.rate : {};
    this.heard(h => rate[h.replace('x-ratelimit-', '')], !!r.limit || r.status === 429); if (r.status === 304) return { ok: false, status: 304, why: 'nothing changed' };
    if (!r.ok) return { ok: false, status: r.status, why: r.status === 401 ? 'GitHub did not take your key: sign in again' : r.limit || r.status === 429 ? LIMIT : r.status === 403 ? 'GitHub did not allow it' : r.status ? 'GitHub said ' + r.status : r.late ? 'GitHub did not answer in time' : 'GitHub was not reached' };
    const no = (why: string): Got => ({ ok: false, status: 0, why }); let out: string;
    try { out = raw ? String(r.data) : jq !== undefined ? String(PICKS[jq](r.data as never)) : JSON.stringify(r.data); } catch { return no('GitHub\'s answer did not read'); }
    return out.length > MAX ? no('the answer is over 12 MB') : { ok: true, out, ...(r.tag ? { etag: r.tag } : {}) };
  }
}

/* real(app, of): that app's own data as this device has it, for Preview on real data, or why not (none: it has none here). of: the open layout, and the other apps its built file names; the platform
 * gives the data of no other app */
export type RealHere = (app: string, of: { layout: string; uses: string[]; kinds: string[] }) => Promise<{ ok: true; data: Record<string, unknown>; saved: string } | { ok: false; why: string; no?: 'none' }>;
export interface Given {
  repo: string; call: Call; key(): Key | null; seal(app: string, data: unknown): Promise<string>; open(app: string, text: string, key: Key): Promise<unknown>;
  ask(what: string, value: unknown, circuit?: string): Promise<Record<string, unknown>>; log?(s: string): void; pace?: ConstructorParameters<typeof Sealed>[3]; real?: RealHere;
  /* screens(id): the platform's own screens (platform) or the composer's (composer) as it comes with them, a finished app */
  screens?: (id: string) => string;
}
/* My real data in the app (1.8.244): at most this many bytes of it, as JSON, are handed to what runs in the boxes; as much as the boxes may share (screen/link.js) */
export const REAL_MAX = 1048576;
/* open(given) -> { tool(name, what) }: the answer to what the screen asks, as a tool's. It never fails: what does is said in the answer */
export function open(given: Given): { tool(name: string, what: unknown): Promise<Said> } {
  const G = (globalThis as unknown as { Exp7ComposerGeometry: Geometry }).Exp7ComposerGeometry, gh = new Signed(given.repo, given.call);
  const ground: Ground = { key: () => given.key(), noKey: 'Give it your key code', otherKey: 'Sign in with the account they belong to, or use the device whose key code opens them', seal: (app, data) => given.seal(app, data), open: (app, t, key) => given.open(app, t, key), trash: null, out: () => fail('a file can\'t be put on this device from here') };
  const sealed = new Sealed(ground, gh, given.log, given.pace), layouts = new Layouts(G, sealed); let misses = 0; const own = screenTools({ G, layouts, platform: new Platform(gh, given.screens), ask: given.ask }), T = {
    ...own,
    /* Refresh: the layout as it is this moment, and not as it was up to 3 s ago */
    look_again: (what: { layout: string }): Promise<Said> => { sealed.refresh(); return own.read_layout(what); },
    /* live: the same, asked for again and again by itself. next: in how many ms it may be asked for again. all: which layouts there are. gone: this one is not there any more */
    look_live: async ({ layout }: { layout: string }): Promise<Said> => {
      sealed.refresh(); const r = await layouts.read(layout); misses = r.ok || r.gone ? 0 : misses + 1; const next = sealed.every(misses);
      if (!r.ok) return { ...failed(r.why), structuredContent: { next, ...(r.gone ? { gone: true } : {}) } }; const s = readResult(r.value, 'Layout ' + layout + ':'); return { ...s, structuredContent: { ...s.structuredContent, next, all: sealed.all() } };
    },
    /* only in the app: no agent is listening here, so what is sent waits in the layout; and a deleted layout is beside the others */
    send_work: async ({ layout, what }: { layout: string; what: Parameters<Layouts['send']>[1] }): Promise<Said> => { const r = await layouts.send(layout, what); return r.ok ? { content: [text('Sent.')], structuredContent: r.value as unknown as Record<string, unknown> } : failed(r.why); },
    list_trash: async (): Promise<Said> => { const r = await layouts.binned(); return r.ok ? { content: [text(r.value.length + ' in the Trash.')], structuredContent: { layouts: r.value } } : failed(r.why); },
    put_back: async ({ name }: { name: string }): Promise<Said> => { const r = await layouts.putBack(name); return r.ok ? { content: [text('Put back.')], structuredContent: r.value as unknown as Record<string, unknown> } : failed(r.why); },
    empty_trash: async (): Promise<Said> => { const r = await layouts.emptyBin(); return r.ok ? { content: [text('The Trash is empty.')], structuredContent: { gone: r.value } } : failed(r.why); },
    /* My real data: there is a button for it when the platform gives it (real: 'app') */
    list_layouts: async (): Promise<Said> => { const r = await own.list_layouts(); return r.isError || !given.real ? r : { ...r, structuredContent: { ...r.structuredContent, real: 'app' } }; },
    /* read_real: only what the open layout's built file asks for: its own app, and the apps it names (uses), or of a kind it names. Nothing is written; the screen keeps what the boxes change in
     * memory till real data ends. Bound driven: REAL_MAX */
    read_real: async ({ app, layout }: { app: string; layout?: string }): Promise<Said> => {
      if (!given.real) return failed('this platform gives no real data'); if (typeof layout !== 'string') return failed('which layout it is for is not said');
      const a = await layouts.app(layout); if (!a.ok) return failed('it can\'t run on your data: ' + a.why); const { uses, kinds } = a.value;
      if (app !== layout && !uses.includes(app) && !kinds.length) return failed(layout + ' does not name ' + app + ' among the apps it uses');
      const r = await given.real(app, { layout, uses, kinds }); if (!r.ok) return r.no ? { content: [text(r.why)], structuredContent: { no: r.no, why: r.why } } : failed(r.why);
      let n: number; try { n = new TextEncoder().encode(JSON.stringify(r.data)).length; } catch { return failed('its data does not read as JSON'); }
      return n > REAL_MAX ? failed('its data is ' + n + ' bytes, and Preview takes ' + REAL_MAX + ' (1 MiB) at most') : { content: [text('The real data.')], structuredContent: { data: r.data, saved: r.saved } };
    },
    /* the finished app file (finish_layout's) for the person to take away: its text, and nothing is written. Bound driven: the app's own bound, 8 MiB */
    finished_file: async ({ layout }: { layout: string }): Promise<Said> => {
      const r = await layouts.app(layout); if (!r.ok) return failed(r.why); const { text: file, ...more } = r.value;
      return { content: [text('The finished app file of ' + layout + '.')], structuredContent: { name: layout + '.exp7-app.json', text: file, ...more } };
    }
  };
  return { async tool(name, what) { const f = Object.hasOwn(T, name) ? T[name as keyof typeof T] as (x: unknown) => Promise<Said> : null; if (!f) return failed('there is no ' + name + ' here'); try { return await f(what); } catch (e) { return failed(String(e && (e as Error).message || e)); } } };
}
