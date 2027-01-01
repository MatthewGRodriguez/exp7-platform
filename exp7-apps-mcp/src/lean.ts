/* The platform's own code, out of its lean file (build/build-lean.mjs), in a context of its own with nothing of this process in it but what is named here.
 * What goes in and comes out of it is JSON, or is called by it. */
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

const file = (name: string) => new URL('./lean/' + name, import.meta.url);
export type Json = unknown;
export type Msg = Record<string, unknown>;
export interface App { id: string; name: string; uses: string[]; kinds: string[]; circuit?: string; boxes: { id: string; name: string; kind: string; content: string }[] }
export interface Desk { ask(app: string, name: string, value: Json): Promise<Json>; look(key: string, f: (v: Json, why?: string) => void): void }
export interface Host { desk: Desk; data(): Record<string, Json>; free(): void }
export interface Box { post(m: Msg): void; free(): void }
export interface On {
  apart(frame: unknown, html: string, box: string, data: Json, on: { said(m: Msg): void; failed(why: string): void }): Box;
  ask(what: string, x: Json): Promise<Json>; other(id: string, kind?: string): Promise<{ desk: Desk } | { why: string }>; kind(kind: string): Json;
  changed(): void; said(line: string): void; turned(): void; unseen: boolean;
}
/* one app's data, changed by more than one person (the platform's Exp7Together): what it holds is said there */
export interface Doc { data: Record<string, unknown> }
export interface Pair { x: string; y: string; d: string }
export interface Note { sid: string; app: string; by: string; id?: string; repo?: string; n?: number; people?: { login: string; repo: string; key: unknown }[] }
export interface Whose { sid: string; by: string; n: number }
interface Together {
  paths: { me: string; sealed: string; dir: string; note(sid: string): string; folder(sid: string): string; doc(sid: string): string };
  noteOk(v: unknown): boolean; edit(d: Doc, data: unknown, by: string): Doc; merge(a: Doc, b: Doc): { doc: Doc }; unwrap(w: unknown, me: Pair, sid: string, login: string): Promise<Uint8Array>;
  seal(d: Doc, key: Uint8Array, h: Whose, z: (u: Uint8Array) => Uint8Array): Promise<string>; open(t: string, key: Uint8Array, h: Whose, z: (u: Uint8Array) => Uint8Array): Promise<Doc>;
}
interface Platform {
  Exp7Together: Together;
  Exp7Lang: { ready: Promise<boolean> }; Exp7Fail: { FAIL: unknown };
  Exp7Codec: { stored: { read(schema: string, bytes: unknown): unknown; body(schema: string, v: unknown): unknown } };
  Exp7LayoutApps: { FOLDER: string; IDS: RegExp; read(id: string, v: unknown): unknown; host(el: unknown, app: App, data: unknown, on: On): Host; gives(app: App): string[] };
  Exp7ComposerLink: { wrap(html: string, box: string, data: unknown): string };
  Exp7Planner: { ask(L: unknown, F: unknown, what: string, x: unknown, src?: string): Json };
  Exp7Apart: { attrOk(tag: string, name: string, value: string): boolean; TAGS: RegExp };
}

/* el(): as much of an element as the host of an app asks of one, since nothing is drawn here */
function el(): unknown {
  const win = { setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {} };
  const make = () => ({ style: {}, dataset: {}, className: '', firstChild: null as unknown, setAttribute() {}, appendChild(c: unknown) { this.firstChild = c; }, contentWindow: {} });
  return { ...make(), ownerDocument: { defaultView: win, createElement: make }, textContent: '' };
}

export class Lean {
  private constructor(private g: Platform, private inside: (json: string) => unknown, readonly page: string) {}
  static async load(): Promise<Lean> {
    for (const n of ['platform.js', 'circuit.wasm', 'page.js']) if (!fs.existsSync(file(n))) throw new Error('dist/lean/' + n + ' is missing: run npm run build');
    const wasm = fs.readFileSync(file('circuit.wasm'));
    const c = vm.createContext({ TextEncoder, TextDecoder, performance, setTimeout, clearTimeout, atob, btoa, crypto: webcrypto, document: { getElementById: () => ({}) }, JRender: { embedded: () => wasm } });
    vm.runInContext(fs.readFileSync(file('platform.js'), 'utf8'), c, { filename: 'platform.js' });
    const g = c as unknown as Platform; if (!await g.Exp7Lang.ready) throw new Error('the circuit language did not start');
    return new Lean(g, vm.runInContext('JSON.parse', c) as (json: string) => unknown, fs.readFileSync(file('page.js'), 'utf8'));
  }
  private put(v: unknown): unknown { return this.inside(JSON.stringify(v === undefined ? null : v)); }
  get folder() { return this.g.Exp7LayoutApps.FOLDER; }
  get paths() { return this.g.Exp7Together.paths; }
  /* note(text) -> who shares an app, as a data repo says it, or null when it does not read whole */
  note(text: string): Note | null { let v; try { v = this.inside(text); } catch { return null; } return this.g.Exp7Together.noteOk(v) ? v as Note : null; }
  unwrap(w: unknown, me: Pair, sid: string, login: string) { return this.g.Exp7Together.unwrap(w, me, sid, login); }
  openDoc(text: string, key: Uint8Array, h: Whose) { return this.g.Exp7Together.open(text, key, h, u => new Uint8Array(gunzipSync(u, { maxOutputLength: 33554432 }))); }
  sealDoc(d: Doc, key: Uint8Array, h: Whose) { return this.g.Exp7Together.seal(d, key, h, u => new Uint8Array(gzipSync(u))); }
  merge(a: Doc, b: Doc): Doc { return this.g.Exp7Together.merge(a, b).doc; }
  edit(d: Doc, data: Json, by: string): Doc { return this.g.Exp7Together.edit(d, this.put(data), by); }
  isId(id: string) { return this.g.Exp7LayoutApps.IDS.test(id); }
  /* app(id, text) -> the app in a file of the repo, as the platform reads it, or null */
  app(id: string, text: string): App | null { let v; try { v = this.inside(text); } catch { return null; } const a = this.g.Exp7LayoutApps.read(id, v); return a === this.g.Exp7Fail.FAIL ? null : a as App; }
  gives(a: App): string[] { return [...this.g.Exp7LayoutApps.gives(a)]; }
  /* record(schema, bytes) -> what was written as E7C2 or before it, or null when it does not read whole */
  record(schema: string, bytes: Uint8Array): Json { const r = this.g.Exp7Codec.stored.read(schema, bytes); if (r === this.g.Exp7Fail.FAIL) return null; const v = r as { value: unknown; skipped: unknown[] }; return v.skipped.length ? null : v.value; }
  /* bytes(schema, v): v as the platform writes it, E7C2, or null when it can't be */
  bytes(schema: string, v: Json): Uint8Array | null { const b = this.g.Exp7Codec.stored.body(schema, this.put(v)); return b === this.g.Exp7Fail.FAIL ? null : new Uint8Array(b as Uint8Array); }
  host(a: App, data: Json, on: On): Host { return this.g.Exp7LayoutApps.host(el(), a, this.put(data), on); }
  wrap(html: string, box: string, data: Json): string { return this.g.Exp7ComposerLink.wrap(html, box, data); }
  /* ask(what, x, src): exp7.ask, answered as the platform does */
  ask(what: string, x: Json, src?: string): Json { return JSON.parse(JSON.stringify(this.g.Exp7Planner.ask(this.g.Exp7Lang, this.g.Exp7Fail, what, this.put(x), src))); }
  attrOk(tag: string, n: string, v: string) { return this.g.Exp7Apart.attrOk(tag, n, v); }
  tagOk(tag: string) { return this.g.Exp7Apart.TAGS.test(tag); }
}
