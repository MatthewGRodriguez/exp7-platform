// M2: startup to first GPU submit (median of N loads), decode time, idle rAF per 3 s, normal + reduced screenshots, for each dist URL.
import puppeteer from 'puppeteer-core';
const O = '/workspace/td/jrender/out/m3/', N = +(process.env.N || 7);
const U = { m2: 'http://localhost:8770/m2.html', m3: 'http://localhost:8770/repo/dist/jrender.html' };
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', protocolTimeout: 600000, args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const res = {};
for (const [tag, url] of Object.entries(U)) {
  const st = [], dec = [];
  for (let i = 0; i < N; i++) {
    const p = await b.newPage(); await p.setViewport({ width: 1280, height: 713, deviceScaleFactor: 1 }); await p.setCacheEnabled(false);
    p.on('pageerror', e => console.log('E', tag, e.message));
    await p.evaluateOnNewDocument(() => { window.__t = { inst: [] }; const s = GPUQueue.prototype.submit; GPUQueue.prototype.submit = function (...a) { window.__t.sub ??= performance.now(); return s.apply(this, a); };
      const wi = WebAssembly.instantiate; WebAssembly.instantiate = function (...a) { window.__t.inst.push(performance.now()); return wi.apply(this, a); }; const wc = WebAssembly.compile; WebAssembly.compile = function (...a) { window.__t.comp = performance.now(); return wc.apply(this, a); }; });
    await p.goto(url); await p.waitForFunction(() => window.__t.sub, { timeout: 60000 });
    const t = await p.evaluate(() => window.__t); st.push(t.sub); if (t.comp) dec.push(t.comp - t.inst[0]); await p.close();
  }
  const med = (a) => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null;
  res[tag] = { first_submit_ms_median: +med(st).toFixed(1), all: st.map(v => +v.toFixed(1)), unpack_ms_median: dec.length ? +med(dec).toFixed(1) : null };
  for (const red of [false, true]) {
    const p = await b.newPage(); await p.setViewport({ width: 1280, height: 713, deviceScaleFactor: 1 });
    if (red) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.evaluateOnNewDocument(() => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { window.__raf++; return o(f); }; });
    await p.goto(url); await new Promise(r => setTimeout(r, red ? 6000 : 8000));
    const a = await p.evaluate(() => window.__raf); await new Promise(r => setTimeout(r, 3000)); const c = await p.evaluate(() => window.__raf);
    res[tag][red ? 'reduced_raf_3s' : 'normal_raf_3s'] = c - a;
    const m = await p.metrics(); res[tag][red ? 'reduced_heapMB' : 'normal_heapMB'] = +(m.JSHeapUsedSize / 1e6).toFixed(1);
    await p.screenshot({ path: O + `${tag}_${red ? 'reduced' : 'normal'}.png` }); await p.close();
  }
}
console.log(JSON.stringify(res, null, 1)); await b.close();
