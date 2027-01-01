import puppeteer from 'puppeteer-core';
const O = '/workspace/td/jrender/out/';
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', protocolTimeout: 600000, args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const red of (process.env.ONLY ? [false] : [false, true])) {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 713, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('E', e.stack)); p.on('console', m => console.log('C', m.text()));
  if (red) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.evaluateOnNewDocument(() => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { window.__raf++; return o(f); }; });
  await p.goto('http://localhost:8765/../dist/jrender.html'.replace('8765/../', '8768/'));
  await new Promise(r => setTimeout(r, red ? 40000 : 8000));
  const a = await p.evaluate(() => window.__raf); await new Promise(r => setTimeout(r, 3000)); const c = await p.evaluate(() => window.__raf);
  console.log(red ? 'reduced' : 'normal', 'rAF calls in 3 s idle (no pointer):', c - a);
  await p.screenshot({ path: O + (red ? 'dist_reduced.png' : 'dist_normal.png') }); await p.close();
}
await b.close();
