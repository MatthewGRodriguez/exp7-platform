/* The bridge script on a stand-in port. The UE6 editor serves the composer's bridge on 127.0.0.1:47807 itself, so the tests
 * that run the real bridge script (uecomposer, uebridge) run it on STANDIN instead, the script's own text with its one
 * PORT line changed, and so never need the editor's bridge stopped. Every request to it has :47807 in its Host and Origin
 * headers turned into :STANDIN, and every answer has :STANDIN turned back, so the script sees and says what it would on
 * 47807. A script whose PORT line is not exactly `PORT = 47807` once is not run (strict fail). */
export const PORT = 47807, STANDIN = 47817;
export function scriptOnStandIn(src) {
  const re = /^PORT = 47807$/m;
  if ((src.match(/^PORT = \d+$/gm) || []).length !== 1 || !re.test(src)) return null;
  return src.replace(re, 'PORT = ' + STANDIN);
}
export const toStandIn = v => v === undefined ? v : String(v).split(':' + PORT).join(':' + STANDIN);
export const fromStandIn = v => v === undefined ? v : String(v).split(':' + STANDIN).join(':' + PORT);
export function bodyFromStandIn(buf) {
  const s = buf.toString('latin1');
  return s.includes(':' + STANDIN) ? Buffer.from(fromStandIn(s), 'latin1') : buf;
}
