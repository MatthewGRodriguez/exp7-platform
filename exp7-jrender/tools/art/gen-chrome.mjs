/* Phase 4, part 2: the art of the platform's chrome (the top bar and the Apps picker), as 1.8.80 drew it through the HTML
 * layout and the state-table pass (jrviews-ux-states), written out as SVG sources for the art compiler
 * (docs/design-system.md sections 7 and 10).
 *   node tools/art/gen-chrome.mjs <exp7-budget-studies/art>
 * Writes exp7-chrome/ (pack exp7-chrome, app platform). Colours are literal: the chrome has one look. The bevel rows, the
 * selected card's deeper rows and its ground shadow are the ones the state-table pass added in 1.8.80 (light from above,
 * elevation 50); the hover and pressed fills are its washes worked out over each face. After this, the SVGs are the art:
 * edit them, not this file (running it again overwrites them). Every variant of a slot shares the slot's box. */
import { writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { svgItem } from './gen-views.mjs';

const REF = ['Exp7 1.8.80 top bar and Apps picker as drawn by the HTML layout and the state-table pass (PlatformChromeJR, jrviews-ux-states)'];
const MAXS = 65536;
const hex2 = (v) => (v < 16 ? '0' : '') + v.toString(16);
/* the state-table washes (jrviews-ux-states WASH and RING), put over a face the way it put them */
const over = (fg, bg) => { const a = fg[3] / 255, c = [1, 3, 5].map((i) => parseInt(bg.substr(i, 2), 16));
  return '#' + c.map((b, i) => hex2(Math.round(fg[i] * a + b * (1 - a)))).join(''); };
const PRESSED = [36, 88, 166, 56], RING = '#2458a6c8';
const LIT = '#ffffff', SHADE = '#141e32', LINE = '#8a96aa';
const rect = (x, y, w, h, c) => ['rect', x, y, w, h, c];
const rrect = (x, y, w, h, r, c) => ['rrect', x, y, w, h, r, c];
const border = (x, y, w, h, r, c) => ['border', x, y, w, h, r, 1, c];
/* a face with its bevel: lit rows down from the top, shade rows up from the bottom, 3 in from each side, then its edge */
function bevelled(W, H, r, fill, edge, top, bottom) {
  return [rrect(0, 0, W, H, r, fill)].concat(top.map((a, d) => rect(3, 1 + d, W - 6, 1, LIT + hex2(a))), bottom.map((a, d) => rect(3, H - 1 - d, W - 6, 1, SHADE + hex2(a))), [border(0, 0, W, H, r, edge)]);
}
const recolour = (items, i, c) => items.map((it, k) => k === i ? it.slice(0, -1).concat([c]) : it);
/* hover recolours the face; pressed recolours it with the pressed wash over base and rings the edge */
function states(idle, hover, pressedBase) {
  const o = { idle, hover: recolour(idle, 0, hover) };
  if (pressedBase) o.pressed = recolour(recolour(idle, 0, over(PRESSED, pressedBase)), idle.length - 1, RING);
  return o;
}

export function chromeSlots() {
  const out = [], slot = (component, name, fit, box, insets, variants) => out.push({ component, slot: name, fit, box, insets, variants });
  slot('TopBar', 'bar.face', 'stretch', [40, 44], null, { plain: { idle: [rect(0, 0, 40, 44, '#ffffff')] } });
  /* the back button: 36 x 34, radius 5, the idle bevel (lit 96, 17; shade 109, 19) */
  const back = bevelled(36, 34, 5, '#f6f8fc', LINE, [0x60, 0x11], [0x6d, 0x13]);
  slot('ChromeButton', 'button.face', 'nine', [36, 34], [3, 3, 3, 3], { back: states(back, '#d8e1f0', '#f6f8fc') });
  /* the avatar disc: no bevel (a photo is clipped to it); initials on the soft disc, photo and pending on the plain one */
  const disc = (fill) => [rrect(0, 0, 36, 34, 17, fill), border(0, 0, 36, 34, 17, LINE)];
  slot('Avatar', 'avatar.disc', 'stretch', [36, 34], null, { initials: states(disc('#eef1f6'), '#e0e6f0'), photo: states(disc('#f6f8fc'), '#e7edf6'), pending: states(disc('#f6f8fc'), '#e7edf6') });
  slot('AppsPanel', 'panel.face', 'stretch', [40, 40], null, { plain: { idle: [rrect(0, 0, 40, 40, 6, '#f6f7f9')] } });
  /* an app card's face, 70 high: idle, and selected (gold, the deeper bevel of a raised card: lit 96, 58, 18; shade 123, 75, 23).
   * 1.8.80 pressed the selected card from its unwashed gold (#e8c56a), so its pressed fill is worked out from that. */
  const idle = bevelled(40, 70, 5, '#eef1f6', LINE, [0x60, 0x11], [0x6d, 0x13]);
  const selected = bevelled(40, 70, 5, '#d8b55d', '#75510f', [0x60, 0x3a, 0x12], [0x7b, 0x4b, 0x17]);
  slot('AppCard', 'card.face', 'nine', [40, 70], [3, 3, 3, 3], { idle: states(idle, '#d1dbeb', '#eef1f6'), selected: states(selected, '#bfa867', '#e8c56a') });
  /* a raised card's ground shadow, under its resting place, 4 in from each side: as many rows as there is room for (1 to 3) */
  const rows = [0x7b, 0x4b, 0x17].map((a, d) => rect(4, d, 32, 1, SHADE + hex2(a)));
  slot('AppCard', 'card.ground', 'nine', [40, 3], [0, 4, 0, 4], { room1: { idle: rows.slice(0, 1) }, room2: { idle: rows.slice(0, 2) }, room3: { idle: rows.slice(0, 3) } });
  return out;
}

/* one slot -> its SVG file and manifest entry; a state with no drawing of its own is an alias of idle */
const STATES = { TopBar: ['idle', 'hover'], ChromeButton: ['idle', 'hover', 'pressed'], Avatar: ['idle', 'hover'], AppsPanel: ['idle', 'hover'], AppCard: ['idle', 'hover', 'pressed'] };
export function emit(dir, s) {
  const [W, H] = s.box, file = s.component + '/' + s.slot + '.svg', variants = {};
  const lines = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`];
  for (const [v, d] of Object.entries(s.variants)) { variants[v] = {};
    for (const st of STATES[s.component]) {
      if (!d[st]) { variants[v][st] = '=idle'; continue; }
      lines.push(`  <g id="${v}-${st}">`); d[st].forEach((it) => lines.push('    ' + svgItem(it))); lines.push('  </g>'); variants[v][st] = '#' + v + '-' + st; } }
  lines.push('</svg>', '');
  mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), lines.join('\n'));
  const e = { component: s.component, slot: s.slot, file, fit: s.fit };
  if (s.fit === 'nine') e.insets = s.insets;
  e.supports = s.fit === 'nine' ? { w: [s.insets[1] + s.insets[3], MAXS], h: [Math.max(1, s.insets[0] + s.insets[2]), MAXS] } : { w: [1, MAXS], h: [1, MAXS] };
  return Object.assign(e, { variants, motion: { loop: null, transitions: 'state-table' }, references: REF });
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const art = process.argv[2];
  if (!art) { console.log('usage: node tools/art/gen-chrome.mjs <exp7-budget-studies/art>'); process.exit(1); }
  const dir = join(art, 'exp7-chrome'); if (existsSync(dir)) rmSync(dir, { recursive: true });
  const pieces = chromeSlots().map((s) => emit(dir, s));
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ format: 'exp7-art-manifest/1', pack: 'exp7-chrome', version: 1, app: 'platform',
    note: 'The platform chrome: the top bar (back button, avatar disc) and the Apps picker (panel, app cards and a raised card\'s ground shadow), 1.8.80 as drawn in code, as SVG (phase 4, part 2). Edit a piece\'s SVG, then compile with exp7-jrender tools/art/compile.mjs.', pieces }, null, 1) + '\n');
  console.log('exp7-chrome: ' + pieces.length + ' pieces');
}
