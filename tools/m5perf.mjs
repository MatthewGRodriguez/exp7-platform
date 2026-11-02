import puppeteer from 'puppeteer-core';
const [flags, thr] = [process.argv[2] || '', +(process.argv[3] || 1)];
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(flags ? ['--js-flags=' + flags] : [])] });
const p = await b.newPage(); await p.setViewport({ width: 1000, height: 800 });
const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: thr });
await p.goto('http://localhost:8770/out/m4/jrtest_ios.html');
let t = null; for (let i = 0; i < 180 && !t; i++) { await new Promise(r => setTimeout(r, 1000)); t = await p.evaluate(() => window.__jrt || null).catch(() => null); }
console.log('=== flags[' + flags + '] throttle ' + thr + 'x\n' + (t || 'TIMEOUT').split('\n').filter(l => /decode|first frame|frame|total|render pass|memory|heap|GPU bytes/.test(l)).join('\n')); await b.close();
