import puppeteer from 'puppeteer-core'; import fs from 'fs';
const OUT = '/workspace/td/jrender/out/fish_gif/'; fs.mkdirSync(OUT, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', protocolTimeout: 600000, args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
await p.goto('http://localhost:8765/rust/web/index.html?dbg&manual'); await new Promise(r => setTimeout(r, 3000));
await p.evaluate(() => { jrstop(); window.T = 1000; window.st = (n) => { for (let i = 0; i < n; i++) { T += 1000 / 60; jrsync(jrx.jr_frame(T) | 0); } }; st(1); });
// pointer path: circle-ish chase, then jump behind (turn), then hover the button
const path = []; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 1.5; path.push([480 + 330 * Math.cos(a), 300 + 170 * Math.sin(a)]); }
let k = 0; const N = 180;
for (let f = 0; f < N; f++) {
  let pt = null; if (f < 90) pt = path[f]; else if (f == 100) pt = [860, 420]; else if (f == 140) pt = [480, 270];
  await p.evaluate((pt) => { if (pt) jrx.jr_pointer(0, pt[0], pt[1]); st(2); }, pt);
  await p.screenshot({ path: OUT + String(f).padStart(3, '0') + '.png' });
}
await b.close();
