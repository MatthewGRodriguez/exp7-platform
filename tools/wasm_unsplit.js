const uw = (R, P, S) => { const c = [0, 0, 0, 0, 0, 0], out = new Uint8Array(R.length + S.reduce((a, s) => a + s.length, 0)); let n = P; out.set(R.subarray(0, P));
  const cp = (k, m) => { while (m--) out[n++] = S[k][c[k]++]; }, rl = (k) => { let r = 0, s = 0, b; do { b = out[n++] = S[k][c[k]++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r; };
  for (let f = rl(5); f--;) { const e = rl(5) + n; for (let l = rl(5); l--;) { rl(5); cp(5, 1); }
    while (n < e) { const o = out[n++] = S[0][c[0]++], d = o > 31 && o < 37 ? 1 : o > 39 && o < 63 ? 2 : o == 16 || o == 17 ? 3 : o > 64 && o < 69 ? 4 : 5;
      if (o == 14) for (let m = rl(d) + 1; m--;) rl(d); else if (o == 28) cp(d, rl(d)); else if (o == 67) cp(d, 4); else if (o == 68) cp(d, 8);
      else for (let m = o == 252 ? [0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 2, 1, 2, 1, 2, 1, 1, 1][rl(0)] : o > 39 && o < 63 || o == 17 ? 2 : o > 1 && o < 5 || o == 12 || o == 13 || o == 16 || o > 31 && o < 39 || o == 63 || o == 64 || o == 65 || o == 66 || o == 208 || o == 210 ? 1 : 0; m--;) rl(d); } }
  out.set(R.subarray(P), n); return out; };
