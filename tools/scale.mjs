import puppeteer from 'puppeteer-core'; import fs from 'fs';
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const SZ = [[800, 600, 1], [1280, 800, 1], [1920, 1080, 1], [1280, 800, 2], [600, 1000, 1], [390, 844, 3]];
const B = { m2: 'http://localhost:8770/m2.html', m3: 'http://localhost:8770/repo/dist/jrender.html' };
const out = '/workspace/td/jrender/out/m3'; fs.mkdirSync(out, { recursive: true }); const R = [];
const settle = async (p) => { for (let i = 0; i < 120; i++) { const n = await p.evaluate(() => { const r = window.__n; window.__n = 0; return r; }); await new Promise(r => setTimeout(r, 1000)); if (i > 3 && n === 0) return i; } return -1; };
const open = async (u, w, h, d, extra) => { const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: d });
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.evaluateOnNewDocument(() => { window.__n = 0; const o = requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { window.__n++; return o(f); }; });
  await p.goto(u); await p.waitForFunction(() => document.getElementById('c').width > 1); return p; };
const grid = async (p) => { const r = await p.evaluate(() => { const q = document.getElementById('c').getBoundingClientRect(); return [q.x, q.y, q.width, q.height]; }); const hit = [];
  for (let j = 0; j < 12; j++) for (let i = 0; i < 20; i++) { await p.mouse.move(r[0] + r[2] * (i + .5) / 20, r[1] + r[3] * (j + .5) / 12); await new Promise(z => setTimeout(z, 15));
    if (await p.evaluate(() => document.getElementById('c').style.cursor) === 'pointer') hit.push(i + ',' + j); } return hit; };
for (const [w, h, d] of SZ) { const row = { w, h, d };
  for (const [k, u] of Object.entries(B)) { const p = await open(u, w, h, d); row[k + '_settle_s'] = await settle(p);
    row[k + '_canvas'] = await p.evaluate(() => { const c = document.getElementById('c'), q = c.getBoundingClientRect(); return [c.width, c.height, +q.width.toFixed(2), +q.height.toFixed(2)]; });
    await p.screenshot({ path: `${out}/${k}_${w}x${h}@${d}.png` }); row[k + '_hits'] = await grid(p); await p.close(); }
  row.hits_equal = JSON.stringify(row.m2_hits) === JSON.stringify(row.m3_hits); row.nhits = row.m3_hits.length; delete row.m2_hits; delete row.m3_hits;
  row.crisp = row.m3_canvas[0] === Math.round(row.m3_canvas[2] * d); R.push(row); console.log(JSON.stringify(row)); }
// live DPR change at a fixed CSS size: M3 must re-make the backing store; compare against a fresh load at that DPR
for (const k of ['m2', 'm3']) { const p = await open(B[k], 1280, 800, 1); await settle(p);
  const cdp = await p.target().createCDPSession(); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
  await new Promise(r => setTimeout(r, 1500)); await settle(p);
  const cv = await p.evaluate(() => [document.getElementById('c').width, devicePixelRatio]); await p.screenshot({ path: `${out}/${k}_dprswitch_1to2.png` });
  console.log(JSON.stringify({ dpr_switch: k, canvas_w_after: cv[0], dpr: cv[1] })); await p.close(); }
fs.writeFileSync(`${out}/scale.json`, JSON.stringify(R, null, 1)); await b.close();
