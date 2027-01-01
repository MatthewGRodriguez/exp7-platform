// render the coin at exact loop times (frame i of 192 at 1/24 s) in the full scene at a size where the coin is 76 device px
import puppeteer from 'puppeteer-core';
const [,, url, outdir, n = 192] = process.argv;
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 782, height: 436, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('E', e.stack));
await p.goto(url); await new Promise(r => setTimeout(r, 3000));
await p.evaluate(() => jrstop());
const r = await p.evaluate(() => { const c = document.getElementById('c').getBoundingClientRect(); return [c.x, c.y, c.width, c.height]; });
const k = r[2] / 350, clip = { x: Math.round(r[0] + 300 * k), y: Math.round(r[1] + 2 * k), width: Math.round(48 * k), height: Math.round(48 * k) };
console.log(JSON.stringify({ r, clip }));
for (let i = 0; i < n; i++) {
  await p.evaluate((ms) => { jrsync(jrx.jr_seek(ms) | 255); }, i * 1000 / 24);
  await p.screenshot({ path: `${outdir}/m${String(i).padStart(3, '0')}.png`, clip });
}
await b.close();
