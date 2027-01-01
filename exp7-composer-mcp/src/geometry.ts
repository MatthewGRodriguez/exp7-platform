/* The parts of the screen the server uses too (parts.ts), loaded from where the build copied them. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Geometry } from './parts.js';

export const GEOMETRY_FILE = fileURLToPath(new URL('./composer-geometry.js', import.meta.url));

/* loadGeometry() -> the functions, or a thrown error saying the build is missing (the server does not start without them) */
export async function loadGeometry(): Promise<Geometry> {
  if (!fs.existsSync(GEOMETRY_FILE)) throw new Error(GEOMETRY_FILE + ' is missing: run npm run build');
  await import(new URL('./composer-geometry.js', import.meta.url).href); await import(new URL('./composer-model.js', import.meta.url).href); await import(new URL('./composer-pieces.js', import.meta.url).href); await import(new URL('./composer-apps.js', import.meta.url).href);
  const G = (globalThis as { Exp7ComposerGeometry?: Geometry }).Exp7ComposerGeometry;
  if (!G) throw new Error(GEOMETRY_FILE + ' did not set Exp7ComposerGeometry: run npm run build');
  return G;
}
