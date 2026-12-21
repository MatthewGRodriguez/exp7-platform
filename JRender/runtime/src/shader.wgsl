// JRender v1. Vertices are local (layer) units; a per-layer 3x3 (projective) matrix places them in scene units, with an
// optional analytic spine bend (fish) and output-space stroke widths. Paints are evaluated per pixel in local units.
@group(0) @binding(0) var<uniform> U: vec4f;              // ndc = p * U.xy + U.zw
@group(0) @binding(1) var<storage, read> P: array<vec4f>;  // 20 vec4 per paint
struct Lyr { r0: vec4f, r1: vec4f, r2: vec4f, b: vec4f, c: vec4f } // r0/r1/r2 = matrix rows (+ alpha, stroke scale, bend flag); b = 2 bend terms; c = bend shape
@group(0) @binding(2) var<storage, read> Ly: array<Lyr>;
// static records (words): [0..34) disc rim dirs, then room fill records [x y anchor id], then rig fill points [x y anchor] and stroke
// segment [ax ay tx ty] / disc centre [x y] records. D: dynamic vertices [x y id a]. C: draw list, one Cmd per draw.
@group(0) @binding(3) var<storage, read> G: array<u32>;
@group(0) @binding(4) var<storage, read> D: array<u32>;
struct Cmd { k: u32, first: u32, n: u32, id: u32, hw: f32, split: u32, df: u32, pad: u32 }
@group(0) @binding(5) var<storage, read> C: array<Cmd>;
fn g2(o: u32) -> vec2f { return vec2f(bitcast<f32>(G[o]), bitcast<f32>(G[o + 1u])); }
struct VO { @builtin(position) pos: vec4f, @location(0) w: vec2f, @location(1) @interpolate(flat) id: u32, @location(2) a: f32 }
fn bendy(L: Lyr, x: f32) -> f32 {
  let s = L.c.x - x; let env = pow(max(0.0, s / (L.c.x - L.c.y)), L.c.w); let ph = s / L.c.z;
  return env * (L.b.x * sin(6.2831853 * (L.b.y - ph)) + L.b.z * sin(6.2831853 * (L.b.w - ph)));
}
fn place(L: Lyr, p: vec2f) -> vec2f {
  var q = p; if (L.r2.w > 0.5) { q.y += bendy(L, p.x); }
  let h = vec3f(q, 1.0); let z = dot(L.r2.xyz, h);
  return vec2f(dot(L.r0.xyz, h), dot(L.r1.xyz, h)) / z;
}
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ci: u32) -> VO {
  // the draw's instance index selects its Cmd; every vertex is generated here from compact records
  let c = C[ci]; var p: vec2f; var id = c.id; var a = 1.0; var e = vec2f(0.0); var hw = 0.0;
  if (c.k == 0u) { // room: records [x y anchor id], same fan rule (degenerate where i+1 starts another contour)
    let o = c.first + (vi / 3u) * 4u; let cn = vi % 3u; let an = G[o + 2u]; var s = o;
    if (cn == 0u) { s = an; } else if (cn == 2u) { s = o + 4u; if (G[s + 2u] != an) { s = o; } }
    p = g2(s); id = G[o + 3u]; }
  else if (c.k == 4u) { let o = vi * 4u; p = vec2f(bitcast<f32>(D[o]), bitcast<f32>(D[o + 1u])); id = D[o + 2u]; a = bitcast<f32>(D[o + 3u]); }
  else if (c.k <= 2u) { // fan: record i -> triangle (anchor, i, i+1); degenerate where i+1 starts another contour
    let o = c.first + (vi / 3u) * 3u; let cn = vi % 3u; let an = G[o + 2u]; var s = o;
    if (cn == 0u) { s = an; } else if (cn == 2u) { s = o + 3u; if (G[s + 2u] != an) { s = o; } }
    p = g2(s);
  } else { hw = c.hw;
    if (vi < c.split) { // segment quad: (a,+t) (a,-t) (b,+t) (b,+t) (a,-t) (b,-t); t = 0: no segment (all corners at a)
      let o = c.first + (vi / 6u) * 4u; let cn = vi % 6u; let t = g2(o + 2u);
      if (t.x == 0.0 && t.y == 0.0) { p = g2(o); }
      else { p = select(g2(o), g2(o + 4u), cn == 2u || cn == 3u || cn == 5u); e = select(t, -t, cn == 1u || cn == 4u || cn == 5u); }
    } else { // round join / cap disc: 16 triangles (centre, rim k, rim k+1)
      let j = vi - c.split; let k = (j % 48u) / 3u; let cn = j % 3u; p = g2(c.df + (j / 48u) * 2u);
      if (cn == 1u) { e = g2(k * 2u); } else if (cn == 2u) { e = g2(k * 2u + 2u); }
    }
  }
  let L = Ly[id >> 20u]; var o = place(L, p);
  if (hw > 0.0) {
    let r = hw * L.r1.w; let m = dot(e, e);
    if (m > 2.0) { o += e * 0.5 * r; }
    else if (m > 0.25) { let d = place(L, p + e * 0.01) - o; o += normalize(vec2f(-d.y, d.x)) * r; }
  }
  var v: VO; v.pos = vec4f(o * U.xy + U.zw, 0.0, 1.0); v.w = p; v.id = id & 0xFFFFFu; v.a = a * L.r0.w; return v;
}
fn off(b: u32, k: u32) -> f32 { return P[b + 16u + k / 4u][k % 4u]; }
fn erf7(x: f32) -> f32 { let s = sign(x); let a = abs(x); let t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108))); return s * (1.0 - 1.0 / (t * t * t * t)); }
// interleaved gradient noise: +-0.5/255 dither on gradients removes 8-bit banding on the long wall ramps
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715)))); }
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let b = i.id * 20u; let h = P[b]; let ty = u32(h.x); var c = P[b + 4u];
  if (ty == 1u || ty == 2u) {
    let r0 = P[b + 1u]; let r1 = P[b + 2u]; let q = P[b + 3u];
    let g = vec2f(dot(r0.xy, i.w) + r0.z, dot(r1.xy, i.w) + r1.z);
    var t: f32;
    if (ty == 1u) { let d = q.zw - q.xy; t = dot(g - q.xy, d) / dot(d, d); } else { t = length(g - q.xy) / q.z; }
    t = clamp(t, 0.0, 1.0); let n = u32(h.y);
    for (var k = 1u; k < n; k++) {
      let o0 = off(b, k - 1u); let o1 = off(b, k);
      if (t >= o0) { var f = 1.0; if (o1 > o0) { f = clamp((t - o0) / (o1 - o0), 0.0, 1.0); } c = mix(P[b + 4u + k - 1u], P[b + 4u + k], f); }
    }
  } else if (ty == 3u) { // analytic soft shadow of a rounded rect (gaussian approx via erf of the SDF)
    let q = P[b + 3u]; let rs = P[b + 16u];
    let d2 = abs(i.w - q.xy) - q.zw + vec2f(rs.x);
    let d = length(max(d2, vec2f(0.0))) + min(max(d2.x, d2.y), 0.0) - rs.x;
    c = vec4f(c.rgb, c.a * 0.5 * (1.0 - erf7(d / (rs.y * 1.41421356))));
  }
  let a = c.a * i.a;
  // dither after premultiply so translucent ramps (top light, soft shadows) get a full +-0.5 LSB, faded out where alpha -> 0
  var dz = 0.0; if (ty >= 1u && ty <= 3u) { dz = (ign(i.pos.xy) - 0.5) / 255.0 * min(1.0, a * 16.0); }
  return vec4f(c.rgb * a + dz, a);
}
