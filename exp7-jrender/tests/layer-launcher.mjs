/* The launcher's screens (2026-12-29): launcher/exp7-launcher.html runs the layout launcher from the composer.
 * - what it is packed with is the layout's file and the lean's layout-apps block, both whole (tools/pack_launcher.py).
 * - the key: its field is the launcher's own, no box has one, nothing shared with the boxes is made from it, and the release is read
 *   without it.
 * - the boxes load nothing and reach nothing outside themselves, the page refuses frames from anywhere, and how they look is in them alone.
 * Signing in, every error, Create a key and Back, no connection and the kept version were run in Chrome (docs/distribution-launcher.md). */
import fs from 'node:fs';
import path from 'node:path';
import { Checks } from './lib/check.mjs';
import { reaches } from './lib/reaches.mjs';

export async function layerLauncher(load, file) {
  const C = Checks('launcher'), dir = path.resolve(path.dirname(file), '../launcher'), t = fs.readFileSync(path.join(dir, 'exp7-launcher.html'), 'utf8'), lean = fs.readFileSync(file, 'utf8');
  const layout = JSON.parse(fs.readFileSync(path.join(dir, 'screens/launcher.exp7-app.json'), 'utf8')), w = await load(), A = w.Exp7LayoutApps, app = A.read('launcher', layout);
  C.ok('the layout reads whole: four pages, nine boxes', app !== w.Exp7Fail.FAIL && app.left.length === 0 && app.pages.join() === 'page1,page2,page3,page4' && app.boxes.length === 9);
  const json = /<script type="application\/json" id="screens">([^<]*)<\/script>/.exec(t);
  C.ok('the launcher holds the composer\'s file, whole', !!json && JSON.stringify(JSON.parse(json[1])) === JSON.stringify(layout));
  const block = /<script data-exp7-shared="layout-apps">([\s\S]*?)<\/script>/.exec(lean)[1].trim(), at = t.indexOf('/*exp7:layout-apps*/\n'), end = t.indexOf('/*exp7:end*/');
  C.ok('and the platform\'s code that runs a layout, word for word (else run tools/pack_launcher.py)', at > 0 && t.slice(at + 21, end).trim() === block);
  const own = t.slice(end), js = own.slice(0, own.indexOf('</script>'));
  C.ok('it is one classic script that parses', (() => { try { new Function(t.slice(t.indexOf('(function(){"use strict";'), end) + js); return true; } catch (e) { return String(e); } })() === true);
  C.ok('the one key field is the launcher\'s', (t.match(/<input/g) || []).length === 1 && /<input type="password" id="tok"/.test(t) && app.boxes.every(b => !/<input|<textarea|contenteditable|keydown|keyup|keypress|'paste'|oninput/i.test(b.content)));
  /* the code of each put, without the words in it */
  const puts = (js.match(/put\(\{[^;]*?\}\)/g) || []).map(p => p.replace(/tok\.value!==""/, 'true').replace(/"[^"]*"/g, '""'));
  C.ok('nothing given to the boxes is made from what is typed, but whether there is any', puts.length > 6 && puts.every(p => !/\bheld\b|\bk\b|\bkey\b|authorization/.test(p) && !/tok\.value/.test(p)), puts.join(' '));
  const rel = js.slice(js.indexOf('async function fetchRelease('), js.indexOf('/* One\'s own Exp7')), own1 = js.slice(js.indexOf('async function fetchOwn('), js.indexOf('async function cached('));
  C.ok('the release is read without the key', rel.length > 500 && !/key/.test(rel.replace(/\/\/.*$/gm, '')));
  C.ok('one\'s own Exp7 is read from one\'s own data repo alone, and is not fetched or opened before they said so', own1.length > 500 && /const at="\/repos\/"\+encodeURIComponent\(login\)\+"\/"\+OWN\.repo\+"\/contents\/"/.test(own1) && (own1.match(/gh\(/g) || []).length === (own1.match(/gh\(at\+/g) || []).length && own1.indexOf('if(!mine.ok)return{ask:true}') < own1.indexOf('gh(at+m.file') && own1.indexOf('gh(at+m.file') < own1.indexOf('okBytes(fr.data,m.sha256)'));
  C.ok('the key is let go when the platform opens, and when signing in starts again', /function launch\(text,meta,key\)\{held=null;tok\.value="";if\(host\)\{host\.free\(\);host=null\}/.test(js) && /function signIn\(\)\{held=null/.test(js));
  C.ok('no frame here is a page from anywhere else', t.indexOf('content="frame-src \'none\'"') > 0 && t.indexOf('content="frame-src \'none\'"') < t.indexOf('<script'));
  C.ok('the boxes load nothing', app.boxes.every(b => !/https?:|\bimport\b|localStorage/.test(b.content)));
  C.ok('and reach nothing outside themselves: they are written in, not sealed, for the Shortcuts app', /\{own:true,changed,/.test(js) && app.boxes.every(b => reaches(b.content) === null), app.boxes.map(b => reaches(b.content)).join());
  const css = (t.slice(t.indexOf('<style>'), t.indexOf('</style>')) + js).toLowerCase();
  C.ok('how they look is in them alone: the launcher has no colour of its own', !/#[0-9a-f]{6}\b/.test(css));
  const used = new Set([...layout.boxes.map(b => b.content).join('\n').matchAll(/(?:get|set|watch)\('(launcher\.[a-z]+)'/g)].map(m => m[1])), told = ['ground', 'field', 'create', 'open', 'again', 'mine', 'swap', 'original'];
  C.ok('every value the boxes use is one the launcher sets or hears', [...used].every(k => js.includes('"' + k + '"') || told.includes(k.slice(9)) && js.includes('"' + k.slice(9) + '"')), [...used].join());
  C.ok('every box page the launcher names is the layout\'s', /SIGN="page1",OPENING="page2",PROBLEM="page3",ASK="page4"/.test(js) && app.boxes.find(b => b.id === 'ask').page === 'page4' && app.boxes.find(b => b.id === 'swap').page === 'page1' && app.boxes.find(b => b.id === 'back').page === 'page3' && app.boxes.find(b => b.id === 'key').page === 'page1' && app.boxes.find(b => b.id === 'opening').page === 'page2' && app.boxes.find(b => b.id === 'problem').page === 'page3');
  return C;
}
