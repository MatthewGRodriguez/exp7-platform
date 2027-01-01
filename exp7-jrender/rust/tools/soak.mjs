import puppeteer from 'puppeteer-core'; import { execSync } from 'child_process';
const DUR = +(process.argv[2] || 300) * 1000, url = process.argv[3] || 'http://localhost:8770/out/m4/jrender_ios_dbg.html', extra = process.argv[4] ? [process.argv[4]] : [];
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', ...extra] });
const pid = b.process().pid, rss = () => { const L = execSync('ps -eo pid=,ppid=,rss=,args=').toString().trim().split('\n').map((l) => { const m = l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/); return { p: +m[1], pp: +m[2], k: +m[3] * 1024, a: m[4] }; });
  const set = new Set([pid]); let ch = 1; while (ch) { ch = 0; for (const x of L) if (!set.has(x.p) && set.has(x.pp)) { set.add(x.p); ch = 1; } }
  let r = 0, g = 0, a = 0; for (const x of L) if (set.has(x.p)) { a += x.k; if (/type=renderer/.test(x.a)) r = Math.max(r, x.k); if (/type=gpu/.test(x.a)) g = x.k; } return { r, g, a }; };
const p = await b.newPage(), p2 = await b.newPage(); await p.bringToFront(); await p.setViewport({ width: 1280, height: 800 });
const cdp = await p.createCDPSession(); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
let maxR = 0; const iv = setInterval(() => { try { maxR = Math.max(maxR, rss().r); } catch (e) {} }, 100);
const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => window.__jrm && window.jrx, { timeout: 60000 });
const S = [], MB = (v) => +(v / 1048576).toFixed(2);
const sample = async (tag) => { await cdp.send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const j = await p.evaluate(() => ({ wasm: jrx.memory.buffer.byteLength, buf: __jrm.buf, tex: __jrm.tex, peak: __jrm.peak, cap: __jrm.cap, jrd: window.__jrd ? __jrd.peak : 0 })); const r = rss();
  const s = { t: (Date.now() - t0) / 1000, tag, heap: MB(m.JSHeapUsedSize), heapTot: MB(m.JSHeapTotalSize), nodes: m.Nodes, listeners: m.JSEventListeners, wasm: MB(j.wasm), gpuBuf: MB(j.buf), gpuTex: MB(j.tex), gpuPeak: MB(j.peak), rssRenderer: MB(r.r), rssGpu: MB(r.g), rssAll: MB(r.a) }; S.push(s); return s; };
console.log(JSON.stringify({ afterLoad: await sample('load'), loadPeakRendererRSS: MB(maxR), decodePeakEst: MB(await p.evaluate(() => window.__jrd ? __jrd.peak : 0)) }));
let n = 0, hid = 0, lastS = Date.now();
while (Date.now() - t0 < DUR) { n++; const r = Math.random();
  if (r < 0.15) await p.setViewport({ width: 320 + (Math.random() * 1600 | 0), height: 240 + (Math.random() * 1000 | 0), deviceScaleFactor: [1, 1.5, 2, 3][Math.random() * 4 | 0] });
  else if (r < 0.9) await p.mouse.move(Math.random() * 1200, Math.random() * 800, { steps: 3 });
  else if (r < 0.97) await p.mouse.click(Math.random() * 1200, Math.random() * 800);
  else { await p2.bringToFront(); await new Promise((q) => setTimeout(q, 300)); await p.bringToFront(); hid++; }
  if (Date.now() - lastS > 15000) { lastS = Date.now(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 }); await p.waitForFunction(() => document.getElementById('c').width === 1280, { timeout: 10000 }).catch(() => 0); await new Promise((q) => setTimeout(q, 500)); await sample('soak'); } }
await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 }); await new Promise((q) => setTimeout(q, 1000)); const end = await sample('end'); clearInterval(iv);
const fitS = (k) => { const P = S.filter((s) => s.t > 30); const mx = P.reduce((a, s) => a + s.t, 0) / P.length, my = P.reduce((a, s) => a + s[k], 0) / P.length; return +(P.reduce((a, s) => a + (s.t - mx) * (s[k] - my), 0) / P.reduce((a, s) => a + (s.t - mx) ** 2, 0) * 60).toFixed(4); };
const wasmMax = await p.evaluate(() => jrx.memory.buffer.byteLength / 65536);
console.log(JSON.stringify({ actions: n, hides: hid, samples: S.length, end, slopes_MB_per_min: { heap: fitS('heap'), wasm: fitS('wasm'), gpuBuf: fitS('gpuBuf'), gpuTex: fitS('gpuTex'), rssRenderer: fitS('rssRenderer'), rssGpu: fitS('rssGpu') }, wasmPagesEnd: wasmMax, peakRendererRSS: MB(maxR), maxGpuTracked: Math.max(...S.map((s) => s.gpuPeak)) }));
console.log(JSON.stringify(S.map((s) => [s.t | 0, s.heap, s.wasm, s.gpuBuf, s.gpuTex, s.rssRenderer, s.rssGpu])));
await b.close();
