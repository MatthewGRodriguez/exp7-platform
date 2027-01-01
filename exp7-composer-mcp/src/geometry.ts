/* The composer's own box and artboard functions (Exp7ComposerGeometry), screen/geometry.js, which the build copies to
 * dist/composer-geometry.js. The server checks every box with them; the screen moves boxes with them. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface Box { x: number; y: number; w: number; h: number; turn: number }
export interface Board { w: number; h: number }
export interface Frame { s: number; ox: number; oy: number }
export interface View { name: string; layers: { id: string; box: Box; depth: number }[]; board: Board }
export interface Geometry {
  ID: string; VERSION: number; MAX: number; NAME: number; IDS: RegExp;
  BOARD: { across: number; columns: number; part: number; tall: number; first: Board; presets: { id: string; name: string; w: number; h: number }[] };
  BOX: { max: number };
  boardWhy(b: unknown): string | null;
  boardRect(b: Board): [number, number, number, number];
  boxWhy(b: unknown): string | null;
  depthWhy(layers: { id: string; box: Box; depth: number }[]): string | null;
  newBox(v: { board: Board }): Box;
  snap(v: number, step: number): number;
  frameOf(v: View, rect: [number, number, number, number]): Frame | null;
  moveBox(b0: Box, f: Frame, from: [number, number], to: [number, number], step: number): Box;
}

export const GEOMETRY_FILE = fileURLToPath(new URL('./composer-geometry.js', import.meta.url));

/* loadGeometry() -> the functions, or a thrown error saying the build is missing (the server does not start without them) */
export async function loadGeometry(): Promise<Geometry> {
  if (!fs.existsSync(GEOMETRY_FILE)) throw new Error(GEOMETRY_FILE + ' is missing: run npm run build');
  await import(new URL('./composer-geometry.js', import.meta.url).href); await import(new URL('./composer-model.js', import.meta.url).href); await import(new URL('./composer-pieces.js', import.meta.url).href); await import(new URL('./composer-apps.js', import.meta.url).href);
  const G = (globalThis as { Exp7ComposerGeometry?: Geometry }).Exp7ComposerGeometry;
  if (!G) throw new Error(GEOMETRY_FILE + ' did not set Exp7ComposerGeometry: run npm run build');
  return G;
}
/* what the server uses of the screen's own model (screen/model.js, copied to dist/composer-model.js): the one change the agent can make to a layout */
export interface Part { name: string; box: { x: number; y: number; w: number; h: number }; brief: string; every?: boolean; by?: string }
export interface State { name: string; brief: string; boxes: Part[]; of?: 'page' | 'group' }
export interface Model { split(l: unknown, b: unknown, boxes: Part[], states: State[], taken: string[], first?: string, stays?: boolean): { own: { id: string; name: string; boxes: { id: string }[] }[]; boxes: { id: string }[]; states: { page: string; group: { name: string }; boxes: { id: string }[] }[] }; run(G: Geometry, l: unknown, op: unknown): unknown }
export function model(): Model { const m = (globalThis as { Exp7ComposerModel?: Model }).Exp7ComposerModel; if (!m) throw new Error('composer-model.js is missing: run npm run build'); return m; }
/* and of screen/pieces.js: what is a piece's script, and a built page with its pieces in it */
interface Placed { id: string; box: Box }
export interface Piece { place: { id: string; name: string; x: number; y: number; w: number; h: number; turn: number; state?: string }; html: string }
export interface Pieces { apart(html: string): { html: string; list: Piece[] } | null; back(h: Box, p: Piece['place']): Box; source(html: string): string | null; draws(html: string): boolean; place(h: Placed, b: Placed): unknown; page(html: string, id: string, list: { place: unknown; html: string }[]): string }
export function pieces(): Pieces { const p = (globalThis as { Exp7ComposerPieces?: Pieces }).Exp7ComposerPieces; if (!p) throw new Error('composer-pieces.js is missing: run npm run build'); return p; }
/* and of screen/apps.js: the other apps a built page works with */
export interface Apps { uses(content: string): string[]; kinds(content: string): string[]; gives(content: string): string[]; MOST: number }
export function apps(): Apps { const a = (globalThis as { Exp7ComposerApps?: Apps }).Exp7ComposerApps; if (!a) throw new Error('composer-apps.js is missing: run npm run build'); return a; }
