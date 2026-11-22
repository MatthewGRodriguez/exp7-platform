/* Runs the GPU pages in headless Chrome with SwiftShader WebGPU and prints each page's list.
 *   python3 -m http.server 8000 &            (from the repo root)
 *   node tests/gpu/run.mjs [xform.html paints.html ...]
 * Needs playwright-core (PLAYWRIGHT_CORE = its directory if it is not resolvable from here) and Chrome (CHROME, default
 * /usr/bin/google-chrome). The page's result is polled on a timer, not with requestAnimationFrame, so the pages' frame counts
 * see only their own frames. Exit 1 if any page fails. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['xform.html', 'paints.html'], base = process.env.GPU_BASE || 'http://localhost:8000/tests/gpu/';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0;
for (const pg of pages) { const p = await b.newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto(base + pg); await p.waitForFunction(() => document.body.dataset.result, null, { timeout: 60000, polling: 250 }).catch(() => {});
  const t = await p.title(); if (!/PASS$/.test(t)) bad++; console.log('== ' + pg + ': ' + t); console.log(await p.$eval('#out', e => e.innerText)); }
await b.close(); process.exit(bad ? 1 : 0);
