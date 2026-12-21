/* Compares two pictures of one Exp7 view, pixel for pixel (step 1 of the composer's UE6 integration, Matthew 2026-12-21: "Do
 * these"): the view drawn by JRender through Unreal's renderer in the UE6 editor, and the same view drawn by the lean in
 * Chrome, both PNG at the same size. Node only, no packages. Made-up content only.
 *   node tools/ue/compare_views.mjs UE.png CHROME.png [--diff OUT.png]
 * Prints one JSON line: the sizes, how many pixels differ by more than 8 of 255 in a channel, the largest difference, and how
 * many of those differing pixels are off an edge. A pixel is on an edge only when both pictures change colour within one
 * pixel of it, so softened or slightly moved edges are excused (the browser draws with 4x MSAA) but a shape or line that
 * only one picture has is not. The view matches when no pixel off an edge differs. --diff writes the
 * differing pixels in red over a faded Chrome picture. Exit code 1 when the sizes differ or a pixel off an edge differs. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const TOLERANCE = 8;   // of 255, per channel
export const EDGE = 32;       // a neighbourhood whose colours span more than this in a channel is an edge

export function decodePng(buf) {
  const sig = '89504e470d0a1a0a';
  if (buf.subarray(0, 8).toString('hex') !== sig) throw new Error('not a PNG');
  let pos = 8, w = 0, h = 0, depth = 0, type = 0, inter = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), kind = buf.toString('ascii', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
    if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; inter = data[12]; }
    else if (kind === 'IDAT') idat.push(data);
    else if (kind === 'IEND') break;
    pos += 12 + len;
  }
  if (depth !== 8 || (type !== 6 && type !== 2) || inter !== 0) throw new Error('only 8-bit RGB or RGBA PNGs without interlace are read (depth ' + depth + ', type ' + type + ')');
  const ch = type === 6 ? 4 : 3, stride = w * ch, raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * 4);
  let prev = Buffer.alloc(stride), p = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[p++], line = Buffer.from(raw.subarray(p, p + stride)); p += stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? line[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0;
      let v = line[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      else if (f !== 0) throw new Error('bad PNG filter ' + f);
      line[i] = v & 255;
    }
    for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; out[o] = line[x * ch]; out[o + 1] = line[x * ch + 1]; out[o + 2] = line[x * ch + 2]; out[o + 3] = ch === 4 ? line[x * ch + 3] : 255; }
    prev = line;
  }
  return { w, h, px: out };
}

const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
export function encodePng(w, h, px) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const chunk = (k, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const kd = Buffer.concat([Buffer.from(k, 'ascii'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(kd)); return Buffer.concat([l, kd, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

export function compare(a, b) {
  const out = { size: [a.w, a.h], sizeOther: [b.w, b.h], sameSize: a.w === b.w && a.h === b.h, pixels: a.w * a.h, differ: 0, offEdge: 0, largest: 0, diff: null };
  if (!out.sameSize) return out;
  const { w, h } = a, diff = Buffer.alloc(w * h * 4);
  const edgeIn = (p, x, y) => {   // does this picture's 3x3 neighbourhood change colour?
    for (let c = 0; c < 4; c++) {
      let lo = 255, hi = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy)), v = p.px[(yy * w + xx) * 4 + c];
        if (v < lo) lo = v; if (v > hi) hi = v;
      }
      if (hi - lo > EDGE) return true;
    }
    return false;
  };
  const edge = (x, y) => edgeIn(a, x, y) && edgeIn(b, x, y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    let d = 0; for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(a.px[o + c] - b.px[o + c]));
    for (let c = 0; c < 3; c++) diff[o + c] = 255 - ((255 - b.px[o + c]) >> 2); diff[o + 3] = 255;
    if (d > out.largest) out.largest = d;
    if (d > TOLERANCE) { out.differ++; diff[o] = 255; diff[o + 1] = 0; diff[o + 2] = 0; if (!edge(x, y)) out.offEdge++; }
  }
  out.diff = diff;
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [ue, chrome] = process.argv.slice(2).filter(s => !s.startsWith('--'));
  const di = process.argv.indexOf('--diff'), diffOut = di > 0 ? process.argv[di + 1] : null;
  const r = compare(decodePng(fs.readFileSync(ue)), decodePng(fs.readFileSync(chrome)));
  if (diffOut && r.diff) fs.writeFileSync(diffOut, encodePng(r.size[0], r.size[1], r.diff));
  const { diff, ...shown } = r;
  console.log(JSON.stringify(Object.assign(shown, { matches: r.sameSize && r.offEdge === 0 })));
  process.exit(r.sameSize && r.offEdge === 0 ? 0 : 1);
}
