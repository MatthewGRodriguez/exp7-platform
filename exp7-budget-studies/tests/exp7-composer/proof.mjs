// Composer proofs in headless Chrome (SwiftShader WebGPU); the checks themselves are in proof-run.mjs (also run by composer.html?proof=1 in Safari).
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = require('/workspace/exp7-spec-work/node_modules/playwright-core');
const URL0 = process.env.URL0 || 'http://localhost:8012/exp7-budget-studies/tests/exp7-composer/composer.html?dpr=1&pstore=proof-' + Date.now().toString(36);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1600, height: 1040 }, deviceScaleFactor: 1 }); const logs = []; p.on('pageerror', e => logs.push('pageerror: ' + e.message));
await p.goto(URL0); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
const res = await p.evaluate(async () => (await import(new URL('proof-run.mjs', location.href).href)).runProof());
for (const x of res) console.log((x.pass ? 'PASS ' : 'FAIL ') + x.name + (x.pass ? '' : ' ' + JSON.stringify(x.d).slice(0, 400)));
console.log(logs.join('\n')); await p.screenshot({ path: '/workspace/scratch/composer/after-proof.png' }); await b.close();
process.exit(res.every(x => x.pass) ? 0 : 1);
