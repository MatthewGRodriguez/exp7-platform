// JRender v1. Vertices are local (layer) units; a per-layer 3x3 (projective) matrix places them in scene units, with an
// optional analytic spine bend (fish) and output-space stroke widths. Paints are evaluated per pixel in local units.
@group(0) @binding(0) var<uniform> U: vec4f;              // ndc = p * U.xy + U.zw
@group(0) @binding(1) var<storage, read> P: array<vec4f>;  // 20 vec4 per paint
struct Lyr { r0: vec4f, r1: vec4f, r2: vec4f, b: vec4f, c: vec4f } // r0/r1/r2 = matrix rows (+ alpha, stroke scale, bend flag); b = 2 bend terms; c = bend shape
@group(0) @binding(2) var<storage, read> Ly: array<Lyr>;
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
@vertex fn vs(@location(0) p: vec2f, @location(1) id: u32, @location(2) a: f32, @location(3) e: vec2f, @location(4) hw: f32) -> VO {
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
