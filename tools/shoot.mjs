// Headless Chrome (SwiftShader WebGPU) screenshots + idle/rAF checks for JRender web/.
import puppeteer from 'puppeteer-core';
const [,, url, out = 'shots'] = process.argv;
const b = await puppeteer.launch({ executablePath: '/opt/google/chrome/google-chrome', headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const logs = []; p.on('console', m => logs.push(m.text())); p.on('pageerror', e => logs.push('ERR ' + e.stack));
await p.evaluateOnNewDocument(() => { window.__raf = 0; const o = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => { window.__raf++; return o(f); }; });
const res = {};
const shot = async (n) => { await new Promise(r => setTimeout(r, 700)); await p.screenshot({ path: `${out}/${n}.png` }); };
const idle = async () => { await new Promise(r => setTimeout(r, 800)); const a = await p.evaluate(() => window.__raf); await new Promise(r => setTimeout(r, 1500)); return (await p.evaluate(() => window.__raf)) - a; };
for (const rm of ['no-preference', 'reduce']) {
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: rm }]);
  const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => window.__raf > 0, { timeout: 20000 }).catch(() => {});
  const tag = rm === 'reduce' ? 'rm_' : '';
  await shot(tag + 'idle'); res[tag + 'idle_raf_1.5s'] = await idle();
  const r = await p.evaluate(() => { const r = document.getElementById('c').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  const bx = r[0] + (143 + 32) / 350 * r[2], by = r[1] + (88 + 9.5) / 195 * r[3];
  await p.mouse.move(bx, by); const a0 = await p.evaluate(() => window.__raf); await shot(tag + 'hover');
  res[tag + 'hover_frames'] = (await p.evaluate(() => window.__raf)) - a0;
  res[tag + 'cursor'] = await p.evaluate(() => document.getElementById('c').style.cursor);
  await p.mouse.down(); await shot(tag + 'pressed'); await p.mouse.up(); await shot(tag + 'released');
  res[tag + 'settled_raf_1.5s'] = await idle();
  await p.mouse.move(5, 5); await shot(tag + 'left'); res[tag + 'after_leave_raf_1.5s'] = await idle();
  res[tag + 'clicks'] = await p.evaluate(() => 0);
}
res.logs = logs; console.log(JSON.stringify(res)); await b.close();
