import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
await p.evaluateOnNewDocument(() => { window.__mq = []; const o = window.matchMedia.bind(window); window.matchMedia = (q) => { const m = o(q); if (q.startsWith('(resolution')) { const a = m.addEventListener.bind(m); m.addEventListener = (t, f, x) => { window.__mq.push([q, f]); a(t, f, x); }; } return m; }; });
await p.goto('http://localhost:8770/repo/dist/jrender.html'); await p.waitForFunction(() => document.getElementById('c').width > 1);
const before = await p.evaluate(() => [document.getElementById('c').width, __mq.map(x => x[0])]);
const cdp = await p.target().createCDPSession(); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
await new Promise(r => setTimeout(r, 500));
const after = await p.evaluate(() => { __mq.at(-1)[1](); return [document.getElementById('c').width, devicePixelRatio, __mq.map(x => x[0])]; }); // deliver the change event headless emulation does not send
await new Promise(r => setTimeout(r, 25000)); await p.screenshot({ path: '/workspace/td/jrender/out/m3/m3_dprswitch_1to2.png' });
console.log(JSON.stringify({ before, after })); await b.close();
