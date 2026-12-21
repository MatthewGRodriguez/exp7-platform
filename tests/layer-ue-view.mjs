/* One composer view drawn by JRender through Unreal's renderer, against the same view drawn by the lean in Chrome (step 1 of
 * the composer's UE6 integration, Matthew 2026-12-21: "Do these"). tools/ue/compare_views.mjs compares the two pictures.
 * 1. Here: the compare tool reads PNGs as Chrome and Unreal write them (RGB and RGBA, every row filter), and it judges
 *    rightly on made-up pictures: the same picture matches, a difference only on edges matches, a difference inside a
 *    shape fails, a line or dot only one picture has fails, a size difference fails.
 * 2. The two halves draw the same thing: the editor's Exp7 view tab and ue/tools/chrome_view.html load the same captured
 *    draw list (today's composer opening screen), the same fonts in the same order, on the same opaque black, at the size
 *    the editor gave the view (saved beside its picture), both with 4x MSAA; and the editor saves exactly the rect the
 *    view drew into (Exp7.CaptureView).
 * 3. Live, only with EXP7_UE_VIEW_UE and EXP7_UE_VIEW_CHROME (the two PNGs, made on Matthew's Mac): the view matches.
 *   node tests/run.mjs ueview */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Checks } from './lib/check.mjs';
import { leanPath } from './lib/lean.mjs';
import { decodePng, encodePng, compare, TOLERANCE } from '../tools/ue/compare_views.mjs';

/* A made-up view: a transparent background with two filled boxes and a line, the kind of shapes the composer draws. */
function picture(w, h, paint) {
  const px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = paint(x, y); const o = (y * w + x) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = c[3]; }
  return { w, h, px };
}
const view = (x, y) => (x >= 10 && x < 40 && y >= 8 && y < 30) ? [40, 90, 200, 255] : (x >= 50 && x < 70 && y >= 20 && y < 44) ? [230, 120, 30, 255] : (y === 50 && x > 5 && x < 75) ? [20, 20, 20, 255] : [0, 0, 0, 0];

/* PNG writer that uses a chosen row filter, to check the reader on files it did not write. */
function pngWithFilters(w, h, px, ch) {
  const stride = w * ch, rows = [];
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const line = Buffer.alloc(stride);
    for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) line[x * ch + c] = px[(y * w + x) * 4 + c];
    const f = y % 5, out = Buffer.alloc(stride + 1); out[0] = f;
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? line[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0;
      let pr = 0;
      if (f === 1) pr = a; else if (f === 2) pr = b; else if (f === 3) pr = (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[i + 1] = (line[i] - pr) & 255;
    }
    rows.push(out); prev = line;
  }
  const base = encodePng(w, h, px);   // borrow its chunk layout: swap the IHDR colour type and the IDAT
  const ihdrAt = 8, ihdrLen = base.readUInt32BE(ihdrAt);
  const ihdr = Buffer.from(base.subarray(ihdrAt + 8, ihdrAt + 8 + ihdrLen)); ihdr[9] = ch === 4 ? 6 : 2;
  const table = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c; }
  const crc = b => { let c = -1; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (k, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const kd = Buffer.concat([Buffer.from(k, 'ascii'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(kd)); return Buffer.concat([l, kd, c]); };
  return Buffer.concat([base.subarray(0, 8), chunk('IHDR', ihdr), chunk('tEXt', Buffer.from('Software\0made-up')), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

export async function layerUeView() {
  const C = Checks('ueview');
  const a = picture(80, 60, view);
  const back = decodePng(encodePng(a.w, a.h, a.px));
  C.ok('a picture it writes reads back the same', back.w === 80 && back.h === 60 && back.px.equals(a.px));
  const rgba = decodePng(pngWithFilters(a.w, a.h, a.px, 4));
  C.ok('it reads RGBA PNGs with every row filter', rgba.px.equals(a.px));
  const opaque = picture(80, 60, (x, y) => { const c = view(x, y); return [c[0], c[1], c[2], 255]; });
  C.ok('it reads RGB PNGs, as fully opaque', decodePng(pngWithFilters(80, 60, opaque.px, 3)).px.equals(opaque.px));
  let refused = false; try { decodePng(Buffer.from('not a png')); } catch (e) { refused = /not a PNG/.test(e.message); }
  C.ok('it refuses a file that is not a PNG', refused);

  const same = compare(a, picture(80, 60, view));
  C.ok('the same picture matches', same.sameSize && same.differ === 0 && same.offEdge === 0 && same.largest === 0);
  const nearly = compare(picture(80, 60, (x, y) => view(x, y).map(v => Math.max(0, v - TOLERANCE))), a);
  C.ok('a difference within ' + TOLERANCE + ' of 255 is no difference', nearly.differ === 0);
  const aa = compare(picture(80, 60, (x, y) => (x === 10 || x === 39) && y >= 8 && y < 30 ? [20, 45, 100, 128] : view(x, y)), a);   // softened box edges, as MSAA draws them
  C.ok('a difference only on edges matches', aa.differ > 0 && aa.offEdge === 0, JSON.stringify({ differ: aa.differ, offEdge: aa.offEdge }));
  const inside = compare(picture(80, 60, (x, y) => x >= 20 && x < 26 && y >= 14 && y < 20 ? [40, 200, 90, 255] : view(x, y)), a);
  C.ok('a difference inside a shape fails', inside.offEdge === 36, String(inside.offEdge));
  const missing = compare(picture(80, 60, (x, y) => y === 50 ? [0, 0, 0, 0] : view(x, y)), a);
  C.ok('a line only one picture has fails', missing.offEdge > 0, String(missing.offEdge));
  const dot = compare(picture(80, 60, view), picture(80, 60, (x, y) => x === 60 && y === 5 ? [200, 0, 0, 255] : view(x, y)));
  C.ok('a single dot only one picture has fails', dot.offEdge === 1, String(dot.offEdge));
  const moved = compare(picture(80, 60, (x, y) => view(x - 1, y)), a);
  C.ok('shapes moved by one pixel are excused only on their edges', moved.differ > 0 && moved.offEdge === 0, JSON.stringify({ differ: moved.differ, offEdge: moved.offEdge }));
  const size = compare(picture(81, 60, () => [0, 0, 0, 0]), a);
  C.ok('a size difference fails', !size.sameSize && size.diff === null);
  const diffPng = decodePng(encodePng(80, 60, inside.diff));
  C.ok('the difference picture marks differing pixels red', diffPng.px[(16 * 80 + 22) * 4] === 255 && diffPng.px[(16 * 80 + 22) * 4 + 1] === 0);

  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const fixture = path.join(ROOT, 'ue/fixtures/composer-setup-390.dl'), tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-view-')), 'now.dl');
  let now = null; try { execFileSync(process.execPath, [path.join(ROOT, 'ue/tools/capture_view.mjs'), '390', tmp], { env: Object.assign({}, process.env, { EXP7_LEAN: leanPath() }), stdio: 'pipe' }); now = fs.readFileSync(tmp); } catch (e) { now = null; }
  C.ok('the captured view is today\'s composer opening screen (else run ue/tools/capture_view.mjs 390 ue/fixtures/composer-setup-390.dl)', !!now && fs.existsSync(fixture) && now.equals(fs.readFileSync(fixture)));
  const plug = path.join(ROOT, 'ue/Exp7UETest/Plugins/Exp7JRender/Source');
  const widget = fs.readFileSync(path.join(plug, 'Exp7JRender/Private/SExp7View.cpp'), 'utf8');
  const tab = fs.readFileSync(path.join(plug, 'Exp7JRenderEditor/Private/Exp7JRenderEditorModule.cpp'), 'utf8');
  const page = fs.readFileSync(path.join(ROOT, 'ue/tools/chrome_view.html'), 'utf8');
  const wf = [...(/Names\[\] = \{([^}]*)\}/.exec(widget) || ['', ''])[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  const pf = [...(/const fonts = \[([^\]]*)\]/.exec(page) || ['', ''])[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  C.ok('both halves load the same four fonts in the same order', wf.length === 4 && wf.join() === pf.join(), wf.join() + ' / ' + pf.join());
  C.ok('both halves draw on opaque black', /BorderBackgroundColor\(FLinearColor::Black\)/.test(tab) && /clear: \[0, 0, 0, 1\]/.test(page));
  C.ok('both halves draw the same view, at the size the editor gave it', /ViewFile\(TEXT\("composer-setup-390\.dl"\)\)\.ViewWidth\(390\.f\)/.test(tab) && /dl=\.\.\/fixtures\/composer-setup-390\.dl&w=390&h=/.test(page)
    && /\.png\.json|\+ TEXT\("\.json"\)/.test(tab) && /\\"width\\": %g, \\"height\\": %g, \\"dpr\\": %g/.test(tab));
  C.ok('the view sits on whole pixels with its scene sized from them (one point is Dpr pixels), and the editor saves exactly the rect it drew into, not the frame around it', /GetDrawRect\(\)/.test(tab) && /TakeScreenshot\(Window\.ToSharedRef\(\)/.test(tab) && /SaveImageAutoFormat\(/.test(tab)
    && /FloorToInt\(R\.Top \+ 0\.5f\)/.test(widget) && /DrawRect = FIntRect\(Min, Min \+ FIntPoint\(FMath::RoundToInt\(Local\.X \* Dpr\), FMath::RoundToInt\(Local\.Y \* Dpr\)\)\)/.test(widget)
    && /FVector2f\(DrawRect\.Width\(\) \/ Dpr, DrawRect\.Height\(\) \/ Dpr\)/.test(widget) && /jrd_resize\(Scene, Size\.X, Size\.Y, Dpr\)/.test(widget) && /Element->SetFrame\(Frame, DrawRect\)/.test(widget));
  C.ok('Unreal draws with 4x MSAA, as the browser does, cleared to transparent and laid over Slate premultiplied', /FRDGTextureDesc::Create2D\(Size, Format, FClearValueBinding::Transparent,\s*TexCreate_RenderTargetable \| Srgb, 1, 4\)/.test(widget)
    && /Pso\.NumSamples = 4;/.test(widget) && /FRenderTargetBinding\(Msaa, Resolved, ERenderTargetLoadAction::EClear\)/.test(widget) && (widget.match(/BF_One, BF_InverseSourceAlpha, BO_Add, BF_One, BF_InverseSourceAlpha/g) || []).length === 2
    && /CompositePS/.test(fs.readFileSync(path.join(ROOT, 'ue/Exp7UETest/Plugins/Exp7JRender/Shaders/Private/Exp7JRenderDL.usf'), 'utf8')));

  const ue = process.env.EXP7_UE_VIEW_UE, chrome = process.env.EXP7_UE_VIEW_CHROME;
  if (!ue || !chrome) {
    C.info('live: the view drawn in the UE6 editor against Chrome', 'not run here: set EXP7_UE_VIEW_UE and EXP7_UE_VIEW_CHROME to the two PNGs made on Matthew\'s Mac');
  } else {
    const r = compare(decodePng(fs.readFileSync(ue)), decodePng(fs.readFileSync(chrome)));
    let side = null; try { side = JSON.parse(fs.readFileSync(ue + '.json', 'utf8')); } catch (e) { side = null; }
    C.ok('the editor saved its size beside its picture, and the picture is that size', !!side && side.pixels[0] === r.size[0] && side.pixels[1] === r.size[1], JSON.stringify(side));
    C.ok('the two pictures are the same size', r.sameSize, JSON.stringify([r.size, r.sizeOther]));
    C.ok('no pixel off an edge differs', r.sameSize && r.offEdge === 0, JSON.stringify({ differ: r.differ, offEdge: r.offEdge, largest: r.largest, pixels: r.pixels }));
  }
  return C;
}
