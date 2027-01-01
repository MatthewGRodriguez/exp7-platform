import puppeteer from 'puppeteer-core';
const OUT = '/workspace/td/jrender/out/fish_cmp/'; import fs from 'fs'; fs.mkdirSync(OUT, { recursive: true });
const L = () => puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], protocolTimeout: 600000 });
const b = await L(), b2 = await L();
const W = 1280, H = 713, sleep = (ms) => new Promise(r => setTimeout(r, ms));
const page = async (url, bb = b) => { const p = await bb.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 }); p.on('pageerror', e => console.log('E', e.stack)); await p.goto(url); return p; };
// 1. background: room only
const bg = await page('http://localhost:8765/rust/web/index.html?jrb=room_only.jrbx'); await sleep(3000); await bg.screenshot({ path: '/workspace/td/jrender/cmp/bg.png' }); await bg.close();
const mine = await page('http://localhost:8765/rust/web/index.html?dbg&manual'); await sleep(3000);
await mine.evaluate(() => { jrstop(); window.T = 1000; window.st = (n, px, py) => { for (let i = 0; i < n; i++) { if (px != null && i == 0) jrx.jr_pointer(0, px - 0.15, py); T += 1000 / 60; jrsync(jrx.jr_frame(T) | 0); } }; jrsync(jrx.jr_frame(T) | 0); });
const cw = await mine.evaluate(() => document.getElementById('c').getBoundingClientRect().width);
const size = 0.13 * Math.min(cw, 1.8 * H);
const orig = await page('http://localhost:8767/cmp/fish_orig.html?size=' + size, b2); await orig.waitForFunction('window.ready', { timeout: 20000 }); await sleep(300);
// script: [label, steps, pointer]
const script = [['idle', 60], ['chase_a', 20, [1050, 260]], ['chase_b', 20], ['arrive', 60], ['turn_0', 4, [180, 480]], ['turn_1', 4], ['turn_2', 4], ['turn_3', 4], ['turn_4', 4], ['turn_5', 6], ['chase_c', 20], ['arrive_b', 90], ['idle_b', 120]];
const log = [];
for (const [lab, n, pt] of script) {
  await mine.evaluate((n, pt) => st(n, pt && pt[0], pt && pt[1]), n, pt);
  await orig.evaluate((n, pt) => { if (pt) ptr(pt[0], pt[1]); for (let i = 0; i < n; i++) step(1 / 60); }, n, pt);
  const inf = await orig.evaluate(() => info());
  await mine.screenshot({ path: OUT + 'mine_' + lab + '.png' }); await orig.screenshot({ path: OUT + 'orig_' + lab + '.png' });
  log.push({ lab, ...inf }); console.log(lab, JSON.stringify(inf));
}
fs.writeFileSync(OUT + 'log.json', JSON.stringify({ size, log }, null, 1));
await b.close(); await b2.close();
