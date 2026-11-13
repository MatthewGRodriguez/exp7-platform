import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { PNG } from 'pngjs';
const b = await puppeteer.launch({ executablePath: process.env.CH, headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const O = '/workspace/td/jrender/out/m4', html = fs.readFileSync(O + '/jrender_ios.html', 'latin1');
const durl = 'data:text/html;base64,' + Buffer.from(html, 'latin1').toString('base64');
const durlCRLF = 'data:text/html;base64,' + Buffer.from(html.replace(/\n/g, '\r\n'), 'latin1').toString('base64');
const settle = async (p) => { for (let i = 0; i < 120; i++) { const n = await p.evaluate(() => { const r = window.__n | 0; window.__n = 0; return r; }); await new Promise(r => setTimeout(r, 1000)); if (i > 3 && n === 0) return i; } return -1; };
const diff = (a, f) => { const A = PNG.sync.read(fs.readFileSync(a)), B = PNG.sync.read(fs.readFileSync(f)); if (A.width != B.width || A.height != B.height) return 'size'; let n = 0; for (let i = 0; i < A.data.length; i += 4) if (A.data[i] != B.data[i] || A.data[i + 1] != B.data[i + 1] || A.data[i + 2] != B.data[i + 2]) n++; return n; };
const R = {};
for (const [name, url] of [['data_url_toplevel', durl], ['data_url_crlf', durlCRLF], ['sandbox_srcdoc_allow_scripts', 'http://localhost:8770/out/m4/host.html']]) {
  const p = await b.newPage(), err = []; p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 }); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.evaluateOnNewDocument(() => { window.__n = 0; const o = requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { window.__n = (window.__n | 0) + 1; return o(f); }; });
  await p.goto(url); await new Promise(r => setTimeout(r, 3000));
  const fr = () => p.frames().find((f) => f !== p.mainFrame()) || p.mainFrame();
  const probe = async () => fr().evaluate(async () => ({ origin: self.origin, secure: isSecureContext, gpu: !!navigator.gpu, adapter: !!(navigator.gpu && await navigator.gpu.requestAdapter()), wasm: typeof WebAssembly.instantiate,
    canvas: [document.getElementById('c')?.width, document.getElementById('c')?.height], text: document.body.innerText.slice(0, 200) }));
  const r = { probe: await probe() }; if (name.startsWith('sandbox')) r.host = await p.evaluate(() => window.__chk);
  const sf = async () => { for (let i = 0; i < 120; i++) { const n = await fr().evaluate(() => { const r = window.__n | 0; window.__n = 0; return r; }); await new Promise(r => setTimeout(r, 1000)); if (i > 3 && n === 0) return i; } return -1; };
  r.settle1 = await sf(); await p.screenshot({ path: `${O}/${name}_1280x800.png` }); r.px_vs_m3_1280x800 = diff(`${O}/${name}_1280x800.png`, '/workspace/td/jrender/out/m3/m3_1280x800@1.png');
  await p.setViewport({ width: 800, height: 600, deviceScaleFactor: 1 }); await new Promise(r => setTimeout(r, 1000)); r.settle2 = await sf(); r.canvas_after_resize = (await probe()).canvas;
  await p.screenshot({ path: `${O}/${name}_800x600.png` }); r.px_vs_m3_800x600 = diff(`${O}/${name}_800x600.png`, '/workspace/td/jrender/out/m3/m3_800x600@1.png');
  r.errors = err; R[name] = r; console.log(name, JSON.stringify(r)); await p.close(); }
fs.writeFileSync(O + '/ios_tests.json', JSON.stringify(R, null, 1)); await b.close();
