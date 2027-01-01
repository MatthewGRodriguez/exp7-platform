/* build-screen: dist/composer.html, the composer's screen as one self-contained file (the ui:// resource the server serves).
 * It holds, inline: the composer's own functions (screen/geometry.js, also copied to dist/composer-geometry.js for the server), the MCP Apps SDK's
 * App class (@modelcontextprotocol/ext-apps, its bundle with its dependencies, its exports set on globalThis.Exp7McpApps),
 * screen/model.js, screen/link.js, screen/apps.js, screen/pieces.js, screen/bar.js with the toolbar's boxes, and screen/screen.js. It loads nothing from the network and keeps nothing in the browser.
 *   node build/build-screen.mjs
 * And dist/planner/: the platform's circuit language, out of its lean file, as it is there (language.js: its blocks exp7-perf, design-fail and circuit-lang;
 * circuit.wasm, decoded), with screen/planner.js, for the server to answer exp7.ask as the platform does (src/planner.ts).
 * Strict fail: a missing piece, a placeholder not found once, or an SDK bundle whose exports can't be read stops the build. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..');
const require = createRequire(import.meta.url);

/* appsScript(bundle) -> the SDK bundle as a plain script: inside one strict function (as a module would run it), its closing
 * export { a as App, ... } turned into globalThis.Exp7McpApps = { App: a, ... } */
export function appsScript(bundle) {
  const m = /export\s*\{([^{}]*)\};?\s*(\/\/# sourceMappingURL=\S*\s*)?$/.exec(bundle);
  if (!m) throw new Error('the ext-apps bundle does not end in one export { ... }');
  const pairs = m[1].split(',').map(s => s.trim()).filter(Boolean).map(s => { const p = /^([\w$]+)(?:\s+as\s+([\w$]+))?$/.exec(s); if (!p) throw new Error('an export the build can\'t read: ' + s); return (p[2] || p[1]) + ': ' + p[1]; });
  if (!pairs.some(p => /^App: /.test(p))) throw new Error('the ext-apps bundle exports no App');
  if (/\bimport\s*\(|^\s*import\s/m.test(bundle.slice(0, m.index))) throw new Error('the ext-apps bundle still imports something');
  return '(function () {\n"use strict";\n' + bundle.slice(0, m.index) + '\nglobalThis.Exp7McpApps = Object.freeze({ ' + pairs.join(', ') + ' });\n})();\n';
}
/* toolbar() -> the boxes the composer's own screen is made of so far, its toolbar, the line at its bottom, the box list, the panel and the marks on the artboard, out of its finished file, as a script that sets globalThis.Exp7ComposerToolbar */
export function toolbar() {
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'screen/composer.exp7-app.json'), 'utf8')), root = {}; new Function('globalThis', fs.readFileSync(path.join(ROOT, 'screen/bar.js'), 'utf8'))(root);
  const p = root.Exp7ComposerBar.parts(app); for (const k of Object.keys(root.Exp7ComposerBar.TOLD)) if (!p[k]) throw new Error('screen/composer.exp7-app.json has no boxes for the part ' + k);
  return fs.readFileSync(path.join(ROOT, 'screen/bar.js'), 'utf8') + 'globalThis.Exp7ComposerToolbar = ' + JSON.stringify({ pages: app.pages, boxes: Object.values(p).flatMap(x => x.boxes) }).replace(/</g, '\\u003c') + ';\n';
}
const inline = s => s.replace(/<\/script/gi, '<\\/script');

export function build() {
  const template = fs.readFileSync(path.join(ROOT, 'screen/composer.html'), 'utf8');
  const geometry = fs.readFileSync(path.join(ROOT, 'screen/geometry.js'), 'utf8');
  const bundleFile = path.join(path.dirname(require.resolve('@modelcontextprotocol/ext-apps')), 'app-with-deps.js');
  const apps = appsScript(fs.readFileSync(bundleFile, 'utf8'));
  const model = fs.readFileSync(path.join(ROOT, 'screen/model.js'), 'utf8');
  const link = fs.readFileSync(path.join(ROOT, 'screen/link.js'), 'utf8');
  const others = fs.readFileSync(path.join(ROOT, 'screen/apps.js'), 'utf8');
  const pieces = fs.readFileSync(path.join(ROOT, 'screen/pieces.js'), 'utf8');
  const screen = fs.readFileSync(path.join(ROOT, 'screen/screen.js'), 'utf8');
  let out = template;
  for (const [mark, code] of [['/*@GEOMETRY@*/', geometry], ['/*@APPS@*/', apps], ['/*@MODEL@*/', model], ['/*@LINK@*/', link], ['/*@APPS2@*/', others], ['/*@PIECES@*/', pieces], ['/*@BAR@*/', toolbar()], ['/*@SCREEN@*/', screen]]) {
    if (out.split(mark).length !== 2) throw new Error('screen/composer.html must hold ' + mark + ' once');
    out = out.replace(mark, () => inline(code));
  }
  if (/<(script|link|img|iframe)[^>]+\b(src|href)\s*=/i.test(out)) throw new Error('the screen would load something from outside itself');
  return out;
}

/* language() -> { js, wasm }: out of the platform's lean file; its binary is read by the lean's own reader */
export function language() {
  const lean = fs.readFileSync(path.join(ROOT, '../exp7-platform/exp7-platform-lean.html'), 'utf8');
  const one = re => { const m = re.exec(lean); if (!m) throw new Error('the lean has no ' + re.source.slice(0, 80)); return m[1]; };
  const js = ['exp7-perf', 'design-fail', 'circuit-lang'].map(n => one(new RegExp('<script data-exp7-shared="' + n + '">([\\s\\S]*?)</script>'))).join('\n;\n');
  const reader = one(/^(const B91 = '[^']+';\nconst b91ToBytes = [\s\S]*?return o\.slice\(0, n\); \};)$/m);
  return { js, wasm: Buffer.from(new Function(reader + ';return b91ToBytes')()(one(/<script type="text\/plain" id="circuit-wasm"[^>]*>([\s\S]*?)<\/script>/))) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = build(), file = path.join(ROOT, 'dist/composer.html');
  fs.writeFileSync(file, out);
  fs.copyFileSync(path.join(ROOT, 'screen/geometry.js'), path.join(ROOT, 'dist/composer-geometry.js'));
  /* the platform's own screens, to open as a layout (src/platform.ts) */
  fs.copyFileSync(path.join(ROOT, '../exp7-platform/screens/platform.exp7-app.json'), path.join(ROOT, 'dist/platform-screens.json'));
  fs.copyFileSync(path.join(ROOT, 'screen/composer.exp7-app.json'), path.join(ROOT, 'dist/composer-screens.json'));
  fs.copyFileSync(path.join(ROOT, 'screen/model.js'), path.join(ROOT, 'dist/composer-model.js'));
  fs.copyFileSync(path.join(ROOT, 'screen/pieces.js'), path.join(ROOT, 'dist/composer-pieces.js'));
  fs.copyFileSync(path.join(ROOT, 'screen/apps.js'), path.join(ROOT, 'dist/composer-apps.js'));
  const lang = language(); fs.mkdirSync(path.join(ROOT, 'dist/planner'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'dist/planner/language.js'), lang.js); fs.writeFileSync(path.join(ROOT, 'dist/planner/circuit.wasm'), lang.wasm);
  fs.copyFileSync(path.join(ROOT, 'screen/planner.js'), path.join(ROOT, 'dist/planner/planner.js'));
  console.log('wrote dist/composer.html (' + out.length + ' bytes)');
}
