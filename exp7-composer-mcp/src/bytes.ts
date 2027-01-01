/* What the shared code uses of Node, for where there is no Node: the Exp7 app (app.ts), in a browser or the Shortcuts app's web view. build/build-app.mjs puts it in the place of node:crypto
 * and Buffer. Only what is used is here, and it gives what Node gives (the test compares them). The browser's own hashing is asked for and answered later, and some windows have none; this is not. */
const utf8 = new TextEncoder(), words = new TextDecoder('utf-8', { ignoreBOM: true });
type Kind = 'utf8' | 'base64' | 'hex' | 'latin1';
class Bytes extends Uint8Array {
  override toString(kind: Kind = 'utf8', from = 0, to = this.length): string {
    const b = this.subarray(from, to); if (kind === 'utf8') return words.decode(b); if (kind === 'hex') return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768) as unknown as number[]); return kind === 'base64' ? btoa(s) : s;
  }
  equals(b: Uint8Array): boolean { return b.length === this.length && this.every((x, i) => x === b[i]); }
}
function from(x: string | ArrayBuffer | ArrayLike<number>, kind: Kind = 'utf8'): Bytes {
  if (typeof x !== 'string') return new Bytes(x instanceof ArrayBuffer ? x.slice(0) : x as ArrayLike<number>); if (kind === 'utf8') return new Bytes(utf8.encode(x));
  /* as Node reads it: what is no base64 is passed over */
  const s = atob(x.replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '').replace(/^((?:.{4})*).$/, '$1')), b = new Bytes(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b;
}
export const Buffer = { from, byteLength: (s: string) => utf8.encode(s).length };

/* blocks(m, big) -> m as SHA pads it, in words of 32 bits */
function blocks(m: Uint8Array): Uint32Array {
  const w = new Uint32Array((((m.length + 8) >> 6) + 1) * 16); for (let i = 0; i < m.length; i++) w[i >> 2] |= m[i] << (24 - (i & 3) * 8);
  w[m.length >> 2] |= 128 << (24 - (m.length & 3) * 8); w[w.length - 2] = Math.floor(m.length / 536870912); w[w.length - 1] = m.length << 3; return w;
}
const out = (h: Uint32Array) => { const b = new Bytes(h.length * 4); h.forEach((x, i) => { b[i * 4] = x >>> 24; b[i * 4 + 1] = x >>> 16; b[i * 4 + 2] = x >>> 8; b[i * 4 + 3] = x; }); return b; };
/* the constants of SHA-256 are the first bits of the roots of the first primes */
const PRIMES = (() => { const p: number[] = []; for (let n = 2; p.length < 64; n++) if (p.every(q => n % q)) p.push(n); return p; })(), part = (x: number) => ((x - Math.floor(x)) * 4294967296) >>> 0;
const K = new Uint32Array(PRIMES.map(p => part(Math.cbrt(p)))), H256 = PRIMES.slice(0, 8).map(p => part(Math.sqrt(p))), H1 = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
function sha256(m: Uint8Array): Bytes {
  const M = blocks(m), h = new Uint32Array(H256), w = new Uint32Array(64);
  for (let at = 0; at < M.length; at += 16) {
    for (let i = 0; i < 64; i++) { if (i < 16) { w[i] = M[at + i]; continue; } const x = w[i - 15], y = w[i - 2]; w[i] = (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + w[i - 7] + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) + w[i - 16]; }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const t = (k + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, u = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
  }
  return out(h);
}
function sha1(m: Uint8Array): Bytes {
  const M = blocks(m), h = new Uint32Array(H1), w = new Uint32Array(80);
  for (let at = 0; at < M.length; at += 16) {
    for (let i = 0; i < 80; i++) { if (i < 16) { w[i] = M[at + i]; continue; } const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i++) { const f = i < 20 ? ((b & c) | (~b & d)) + 0x5a827999 : i < 40 ? (b ^ c ^ d) + 0x6ed9eba1 : i < 60 ? ((b & c) | (b & d) | (c & d)) + 0x8f1bbcdc : (b ^ c ^ d) + 0xca62c1d6, t = (((a << 5) | (a >>> 27)) + f + e + w[i]) | 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t; }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e;
  }
  return out(h);
}
const joined = (all: Uint8Array[]) => { const b = new Bytes(all.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of all) { b.set(x, at); at += x.length; } return b; };
export function createHash(name: 'sha256' | 'sha1') {
  const all: Uint8Array[] = [], me = { update(x: string | Uint8Array) { all.push(typeof x === 'string' ? utf8.encode(x) : x); return me; }, digest: (kind: Kind) => (name === 'sha1' ? sha1 : sha256)(joined(all)).toString(kind) }; return me;
}
function hmac(key: Uint8Array, m: Uint8Array): Bytes { const k = new Uint8Array(64); k.set(key.length > 64 ? sha256(key) : key); return sha256(joined([k.map(x => x ^ 0x5c), sha256(joined([k.map(x => x ^ 0x36), m]))])); }
/* of SHA-256 alone, and 32 bytes at the most: one round */
export function hkdfSync(_name: 'sha256', key: Uint8Array, salt: string, info: string, length: number): Uint8Array { return hmac(hmac(utf8.encode(salt), key), joined([utf8.encode(info), new Uint8Array([1])])).slice(0, length); }
