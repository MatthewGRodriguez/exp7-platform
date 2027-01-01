// per-payload decode time with the shipped stage0, in node's V8 (same engine as Chrome)
import fs from 'fs';
const h = fs.readFileSync(process.argv[2], 'utf8'), g = (id) => h.match(new RegExp(`<script type="text/plain" id="${id}">([^]*?)</script>`))[1];
const n = (re) => +h.match(re)[1];
const b7 = (s, n) => { const o = new Uint8Array(n); let a = 0, k = 0, j = 0; const put = (v) => { a = (a << 7 | v) & 32767; if ((k += 7) >= 8 && j < n) o[j++] = a >> (k -= 8); };
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 255) { put([0, 13, 60][c - 256 >> 7]); put(c & 127); } else put(c); } return o; };
const t0 = performance.now(), S = b7(g('s'), n(/b7\('s', (\d+)\)/)), pk = b7(g('p'), n(/b7\('p', (\d+)\)/)), t1 = performance.now();
const z = (await WebAssembly.instantiate(S)).instance.exports, t2 = performance.now(), v = new DataView(pk.buffer), N = pk[0], O = [1 + 4 * N];
for (let i = 0; i < N; i++) O.push(O[i] + v.getUint32(1 + 4 * i, true));
const names = ['glue', 'wasm_rest', 'ops', 'locals', 'memargs', 'calls', 'consts', 'misc', 'scene'], r = { b7_ms: +(t1 - t0).toFixed(1), stage0_inst_ms: +(t2 - t1).toFixed(1) };
for (let i = 0; i < N; i++) { const a = performance.now(), m = O[i + 1] - O[i]; z.reset(); const p = z.buf(m); new Uint8Array(z.memory.buffer, p, m).set(pk.subarray(O[i], O[i + 1])); z.unpack(p, m); r[names[i]] = +(performance.now() - a).toFixed(1); }
r.total_decode_ms = +Object.values(r).reduce((a, b) => a + b, 0).toFixed(1); console.log(JSON.stringify(r));
