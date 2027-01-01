/* What the screen asks, and what it is answered. Over MCP these are tools (composer.ts says what each is, and who may call it); in the Exp7 app the screen calls them straight (app.ts). So both
 * answer alike. Here too is what an answer looks like: text for who reads it, and the same as structured content for the screen. */
import type { Layouts, Read } from './layouts.js';
import type { Geometry } from './parts.js';
import { COMPOSER, SCREENS, type Platform } from './platform.js';
import type { RealApps } from './real.js';
import type { Result } from './store.js';

type Part = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };
export interface Said { [k: string]: unknown; content: Part[]; structuredContent?: Record<string, unknown>; isError?: boolean }
export const text = (t: string) => ({ type: 'text' as const, text: t });
export const failed = (why: string, changed?: true): Said => ({ isError: true, content: [text(why)], ...(changed ? { structuredContent: { changed } } : {}) });
/* readResult(r) -> a tool result for a read: the layout as structured content, and the same as JSON text for the model */
export function readResult(r: Read, lead: string): Said {
  return { content: [text(lead + '\n' + JSON.stringify(r))], structuredContent: r as unknown as Record<string, unknown> };
}

/* platform, real: what is only there when it is, null when not. ask: what a built box asks of Exp7 itself (planner.ts, or the platform) */
export interface From { G: Geometry; layouts: Layouts; platform?: Platform | null; real?: RealApps | null; online?: boolean; ask(what: string, value: unknown, circuit?: string): Promise<Record<string, unknown>> }
export function screenTools({ G, layouts, platform = null, real = null, online = false, ask }: From) {
  return {
    read_layout: async ({ layout }: { layout: string }): Promise<Said> => {
      const r = await layouts.read(layout);
      return r.ok ? readResult(r.value, 'Layout ' + layout + ':') : failed(r.why);
    },
    create_layout: async ({ layout, name }: { layout: string; name: string }): Promise<Said> => {
      const a = G.boardRect(G.BOARD.first), w = (a[2] - a[0]) / 2;
      const r: Result<Read> = await layouts.create(layout, name, { id: 'box1', name: 'Box 1', box: { x: a[0] + w / 2, y: a[1] + w / 2, w, h: w, turn: 0 }, depth: 1, brief: '' });
      return r.ok ? readResult(r.value, 'Made layout ' + layout + '.') : failed(r.why);
    },
    delete_layout: async ({ layout, rev }: { layout: string; rev: string }): Promise<Said> => { const r = await layouts.remove(layout, rev); return r.ok ? readResult(r.value, 'Layout ' + layout + ' is in the Trash. Beside it: ' + r.value.layout.id + '.') : failed(r.why, r.changed); },
    save_layout: async ({ layout, rev }: { layout: unknown; rev: string }): Promise<Said> => {
      const r = await layouts.write(layout, rev);
      return r.ok ? readResult(r.value, 'Saved layout ' + r.value.layout.id + '.') : failed(r.why, r.changed);
    },
    read_image: async ({ layout, box, image }: { layout: string; box: string; image: string }): Promise<Said> => {
      const r = await layouts.readImage(layout, box, image);
      return r.ok ? { content: [{ type: 'image' as const, data: r.value.data, mimeType: r.value.mimeType }, text(r.value.file)] } : failed(r.why);
    },
    push_app: async ({ layout }: { layout: string }): Promise<Said> => {
      const r = await platform!.push(layouts, layout); if (!r.ok) return failed(r.why);
      const v = r.value, list = (a: string[]) => a.join(', ') + '.';
      return { content: [text((v.was === 'same' ? v.name + ' is on the platform already, as it is now.' : layout === COMPOSER ? 'Your composer is in your data repo (' + v.repo + '). From the next time it opens, wherever you open it, the composer uses its ' + v.parts!.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.' : layout === SCREENS ? 'Your platform screens are in your data repo. Exp7 uses them from its next sync, and asks whether to keep them. To share them, people paste this on their Account page, under People: exp7-app:' + v.repo + '/' + SCREENS : v.name + (v.was === 'new' ? ' is on the platform: it shows in Apps at the next sync.' : ' is updated on the platform, at its next sync.')) + (v.uses.length ? ' It works with these apps, which must be on the platform too: ' + list(v.uses) : '') + (v.kinds.length ? ' It works with any app that gives ' + v.kinds.join(', ') + '.' : '') + (v.left.length ? ' Left out, with nothing built: ' + list(v.left) : '') + (v.older.length ? ' Built from an older brief: ' + list(v.older) : ''))], structuredContent: v as unknown as Record<string, unknown> };
    },
    list_apps: async (): Promise<Said> => { const r = await platform!.apps(); if (!r.ok) return failed(r.why); const all: object[] = []; for (const a of r.value.apps) { const h = await platform!.here(layouts, a); if (!h.ok) return failed(h.why); all.push(h.value === null ? a : { ...a, here: h.value }); } const v = { left: r.value.left, apps: all }; return { content: [text(JSON.stringify(v))], structuredContent: v }; },
    open_app: async ({ app, by }: { app: string; by?: string | undefined }): Promise<Said> => {
      const r = await platform!.open(layouts, app, by); if (!r.ok) return failed(r.why); const v = r.value, said = v.left.map(f => f.box + ' (' + f.why + ')').join(', ');
      return { content: [text((v.was === 'here' ? 'It is in the composer already' : 'Opened') + ', as layout ' + v.read.layout.id + '.' + (said ? ' Not opened: ' + said + '.' : '') + '\n' + JSON.stringify(v.read))], structuredContent: { read: v.read, left: v.left, was: v.was } as unknown as Record<string, unknown> };
    },
    send_change: async ({ layout, note }: { layout: string; note: string }): Promise<Said> => { const r = await platform!.send(layouts, layout, note); if (!r.ok) return failed(r.why); const v = r.value; return { content: [text(v.was === 'same' ? v.to + ' has this change already, and has not answered yet.' : 'Sent to ' + v.to + ', who sees it in their composer under New layout.')], structuredContent: v }; },
    answer_change: async ({ layout, accept, over }: { layout: string; accept: boolean; over?: boolean | undefined }): Promise<Said> => { const r = await platform!.answer(layouts, layout, accept, over); if (!r.ok) return failed(r.why, r.changed); const v = r.value; return { content: [text((v.take ? v.name + ' has the change by ' + v.by + ' now, on the platform at its next sync.' : 'Declined: ' + v.name + ' stays as it is, and ' + v.by + ' can see that.') + (v.said ? ' ' + v.said : ''))], structuredContent: { read: v.read } as unknown as Record<string, unknown> }; },
    read_result: async ({ layout, box }: { layout: string; box: string }): Promise<Said> => {
      const r = await layouts.readResult(layout, box); if (!r.ok) return failed(r.why);
      const pic = r.value.kind !== 'html' && r.value.kind !== 'svg';
      return { content: [pic ? { type: 'image' as const, data: r.value.content, mimeType: r.value.kind === 'jpg' ? 'image/jpeg' : 'image/' + r.value.kind } : text(r.value.content)], structuredContent: r.value as unknown as Record<string, unknown> };
    },
    read_screens: async (): Promise<Said> => { const r = platform ? await platform.toolbar() : { ok: true as const, value: null }; return r.ok ? { content: [text(r.value ? 'Your own.' : 'None of your own.')], structuredContent: { own: r.value } } : failed(r.why); },
    list_layouts: async (): Promise<Said> => { const r = await layouts.list(); if (!r.ok) return failed(r.why); const l = r.value; return { content: [text(l.length + ' layouts.')], structuredContent: { layouts: l, platform: platform ? platform.repo : null, real: real ? online ? 'online' : 'here' : null } }; },
    save_errors: async ({ layout, box, file, errors }: { layout: string; box: string; file: string; errors: string[] }): Promise<Said> => { const r = await layouts.writeErrors(layout, box, file, errors); return r.ok ? { content: [text('Noted.')], structuredContent: {} } : failed(r.why); },
    read_data: async ({ layout }: { layout: string }): Promise<Said> => { const r = await layouts.readData(layout); return r.ok ? { content: [text('The shared data.')], structuredContent: { data: r.value } } : failed(r.why); },
    read_real: async ({ app }: { app: string }): Promise<Said> => { const r = await real!.data(app); return r.ok ? { content: [text('The real data.')], structuredContent: { data: r.data, saved: r.saved } } : r.no ? { content: [text(r.why)], structuredContent: { no: r.no, why: r.why } } : failed(r.why); },
    save_data: async ({ layout, set, gone }: { layout: string; set: Record<string, unknown>; gone: string[] }): Promise<Said> => { const r = await layouts.writeData(layout, set, gone); return r.ok ? { content: [text('Saved.')], structuredContent: {} } : failed(r.why); },
    read_app: async ({ layout }: { layout: string }): Promise<Said> => { const r = await layouts.app(layout); return r.ok ? { content: [text('The app.')], structuredContent: { app: JSON.parse(r.value.text) } } : failed(r.why); },
    apps_of_kind: async ({ layout, kind }: { layout: string; kind: string }): Promise<Said> => { const r = await layouts.ofKind(kind, layout); if (!r.ok) return failed(r.why); const l = r.value; return { content: [text(l.length + ' of them.')], structuredContent: { apps: l } }; },
    ask_exp7: async ({ layout, what, value }: { layout?: string | undefined; what: string; value?: unknown }): Promise<Said> => {
      const own = what === 'circuit' && layout !== undefined ? await layouts.circuit(layout) : null;
      return { content: [text('Answered.')], structuredContent: { answer: own && !own.ok ? { why: own.why } : await ask(what, value, own ? own.value : undefined) } };
    },
    add_image: async ({ layout, box, data }: { layout: string; box: string; data: string }): Promise<Said> => {
      const r = await layouts.addImage(layout, box, Buffer.from(data, 'base64'));
      return r.ok ? { content: [text('Added ' + r.value + '.')], structuredContent: { image: r.value } } : failed(r.why);
    }
  };
}
