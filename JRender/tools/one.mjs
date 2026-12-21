import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
p.on('console', m => console.log('C', m.text())); p.on('pageerror', e => console.log('E', e.stack));
await p.goto(process.argv[2]); await new Promise(r => setTimeout(r, 4000)); console.log(await p.evaluate(() => { const c = document.getElementById('c'); const r = c.getBoundingClientRect(); return JSON.stringify([c.width, c.height, r.width, r.height, c.style.aspectRatio]); })); await p.screenshot({ path: process.argv[3] || '/tmp/one.png' }); await b.close();
