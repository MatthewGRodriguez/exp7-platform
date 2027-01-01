/* build-app: the composer for the Exp7 app, as two files the platform is packed with (exp7-jrender/tools/pack_composer.py).
 *   dist/composer-kept.js     a plain script: screen/geometry.js, model.js and pieces.js as they are, and src/app.ts with what it uses, which is the server's own code for layouts, their sealing
 *                             and GitHub. Each file is a function of its own, asked for by name; node:crypto and Buffer are src/bytes.ts. It sets globalThis.Exp7ComposerKept and touches nothing else
 *   dist/composer-app.html    the screen as the platform writes it in a frame: screen/composer.html with screen/host.js where the MCP Apps SDK is in the other one
 * Strict fail: a file that uses something of Node that is not here, or a placeholder not found once, stops the build. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { toolbar } from './build-screen.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ts = createRequire(import.meta.url)('typescript'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const inline = s => s.replace(/<\/script/gi, '<\\/script');

/* kept() -> the script. The files it has are found from app.ts on, by what each one asks for when it runs (a type alone is not asked for) */
export function kept() {
  const done = new Map();
  (function take(name) {
    if (done.has(name)) return; done.set(name, ''); const r = ts.transpileModule(read('src/' + name + '.ts'), { fileName: name + '.ts', reportDiagnostics: true, compilerOptions: { target: 'ES2020', module: 'CommonJS', strict: true, esModuleInterop: false, newLine: 'lf' } });
    if (r.diagnostics.length) throw new Error(name + '.ts: ' + ts.flattenDiagnosticMessageText(r.diagnostics[0].messageText, '\n')); if (/\bprocess\.|import\.meta|\b__dirname\b/.test(r.outputText)) throw new Error(name + '.ts uses something only Node has');
    done.set(name, r.outputText.replace(/^"use strict";\n/, '').replace(/^Object\.defineProperty\(exports, "__esModule".*\n/m, '')); for (const m of r.outputText.matchAll(/\brequire\("([^"]+)"\)/g)) { if (m[1] === 'node:crypto') take('bytes'); else if (/^\.\/[a-z]+\.js$/.test(m[1])) take(m[1].slice(2, -3)); else throw new Error(name + '.ts asks for ' + m[1]); }
  })('app');
  const files = [...done].sort(([a], [b]) => a < b ? -1 : 1).map(([n, code]) => '  ' + JSON.stringify(n) + ': function (exports, require, Buffer) {\n' + code + '  }').join(',\n');
  return [read('screen/geometry.js'), read('screen/model.js'), read('screen/pieces.js'), `/* Exp7ComposerKept: what the composer's screen asks in this app, answered by the composer's own code (exp7-composer-mcp/src), each file as the build leaves it */
(function (root) {
'use strict';
var had = {}, files = {
${files}
};
function need(n) { n = n === 'node:crypto' ? 'bytes' : n.replace(/^\\.\\/|\\.js$/g, ''); if (!had[n]) { had[n] = {}; files[n](had[n], need, n === 'bytes' ? undefined : need('bytes').Buffer); } return had[n]; }
root.Exp7ComposerKept = Object.freeze({ open: need('app').open });
})(globalThis);
`].map(s => s.trimEnd() + '\n').join('');
}
/* page() -> the screen. Its policy lets it load nothing and go nowhere: what it shows it has from the platform, and what runs in a box runs apart (Exp7Apart), in frames in this one, which have
 * this policy too */
export function page() {
  let out = read('screen/composer.html'); const put = (mark, code) => { if (out.split(mark).length !== 2) throw new Error('screen/composer.html must hold ' + mark + ' once'); out = out.replace(mark, () => code); };
  put('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' blob:; worker-src blob:; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; form-action \'none\'; base-uri \'none\'">');
  put('<script>/*@GEOMETRY@*/</script>\n', ''); put('/*@APPS@*/', inline(read('screen/host.js'))); put('<script>/*@MODEL@*/</script>\n', ''); put('<script>/*@LINK@*/\n/*@APPS2@*/</script>\n', ''); put('<script>/*@PIECES@*/</script>\n', ''); put('/*@BAR@*/', inline(toolbar())); put('/*@SCREEN@*/', inline(read('screen/screen.js')));
  if (/<(script|link|img|iframe)[^>]+\b(src|href)\s*=/i.test(out)) throw new Error('the screen would load something from outside itself'); return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) for (const [f, text] of [['composer-kept.js', kept()], ['composer-app.html', page()]]) { fs.writeFileSync(path.join(ROOT, 'dist', f), text); console.log('wrote dist/' + f + ' (' + text.length + ' bytes)'); }
