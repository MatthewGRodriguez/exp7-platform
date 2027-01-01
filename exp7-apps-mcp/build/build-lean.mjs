/* build-lean: dist/lean/, what this server runs of the platform's own code, taken out of its lean file as it is there, so an app reads and does here what it does there.
 *   platform.js   its blocks design-fail, exp7-perf, circuit-lang, exp7-codec, layout-apps, together, layout-planner and layout-apart, and the composer's geometry.js
 *   circuit.wasm  the circuit language's binary
 *   page.js       the page an app's code has when it runs apart (layout-apart's page())
 *   node build/build-lean.mjs
 * Strict fail: a block that is not there once stops the build. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../dist/lean');
const lean = fs.readFileSync(path.join(HERE, '../../exp7-platform/exp7-platform-lean.html'), 'utf8');
const one = re => { const all = [...lean.matchAll(new RegExp(re.source, re.flags + 'g'))]; if (all.length !== 1) throw new Error('the lean has ' + all.length + ' of ' + re.source.slice(0, 80)); return all[0][1]; };
const block = n => one(new RegExp('<script data-exp7-shared="' + n + '">([\\s\\S]*?)</script>'));

/* what the platform's composer block says of boxes and artboards stands on its views; the composer's geometry.js has those functions alone, and its tests hold the two to the same answers */
const geometry = fs.readFileSync(path.join(HERE, '../../exp7-composer-mcp/screen/geometry.js'), 'utf8') + '\n;globalThis.Exp7Composer = globalThis.Exp7ComposerGeometry;';
const js = [...['exp7-perf', 'design-fail', 'circuit-lang', 'exp7-codec'].map(block), geometry, ...['layout-apps', 'together', 'layout-planner', 'layout-apart'].map(block)].join('\n;\n');
const reader = one(/^(const B91 = '[^']+';\nconst b91ToBytes = [\s\S]*?return o\.slice\(0, n\); \};)$/m);
const wasm = Buffer.from(new Function(reader + ';return b91ToBytes')()(one(/<script type="text\/plain" id="circuit-wasm"[^>]*>([\s\S]*?)<\/script>/)));
const page = one(/^( {2}function page\(\) \{\n[\s\S]*?\n {2}\})\n\n {2}\/\* ---- here, outside ---- \*\/$/m);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'platform.js'), js); fs.writeFileSync(path.join(OUT, 'circuit.wasm'), wasm); fs.writeFileSync(path.join(OUT, 'page.js'), page.trim());
console.log('wrote dist/lean (' + js.length + ' characters, ' + wasm.length + ' bytes)');
