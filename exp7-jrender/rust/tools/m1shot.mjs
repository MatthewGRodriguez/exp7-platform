import puppeteer from 'puppeteer-core';
const [,, url, out, w = 1280, h = 713] = process.argv;
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h });
p.on('console', m => console.log('C', m.text())); p.on('pageerror', e => console.log('E', e.stack));
await p.goto(url); await new Promise(r => setTimeout(r, 5000)); await p.screenshot({ path: out }); await b.close();
