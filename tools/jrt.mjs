import puppeteer from 'puppeteer-core'; import fs from 'fs';
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const O = '/workspace/td/jrender/out/m4', h = fs.readFileSync(O + '/jrtest_ios.html');
for (const [n, u] of [['http', 'http://localhost:8770/out/m4/jrtest_ios.html'], ['data_url', 'data:text/html;base64,' + h.toString('base64')], ['sandbox_srcdoc', 'http://localhost:8770/out/m4/host_test.html']]) {
  const p = await b.newPage(); await p.setViewport({ width: 1000, height: 800, deviceScaleFactor: 1 }); await p.goto(u);
  let t = null; for (let i = 0; i < 60 && !t; i++) { await new Promise(r => setTimeout(r, 1000)); for (const f of p.frames()) { try { t = t || await f.evaluate(() => window.__jrt || null); } catch (e) {} } }
  await p.screenshot({ path: `${O}/jrtest_${n}.png` }); console.log('=== ' + n + '\n' + t); await p.close(); }
await b.close();
