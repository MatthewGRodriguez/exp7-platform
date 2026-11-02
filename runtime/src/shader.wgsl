// JRender v0: one pipeline. Vertices are in user (viewBox) units; paints are evaluated per pixel.
@group(0) @binding(0) var<uniform> U: vec4f;          // ndc = p * U.xy + U.zw
@group(0) @binding(1) var<storage, read> P: array<vec4f>; // 20 vec4 per paint
struct VO { @builtin(position) pos: vec4f, @location(0) w: vec2f, @location(1) @interpolate(flat) id: u32, @location(2) a: f32 }
@vertex fn vs(@location(0) p: vec2f, @location(1) id: u32, @location(2) a: f32) -> VO {
  var o: VO; o.pos = vec4f(p * U.xy + U.zw, 0.0, 1.0); o.w = p; o.id = id; o.a = a; return o;
}
fn off(b: u32, k: u32) -> f32 { return P[b + 16u + k / 4u][k % 4u]; }
fn erf7(x: f32) -> f32 { let s = sign(x); let a = abs(x); let t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108))); return s * (1.0 - 1.0 / (t * t * t * t)); }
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
  let a = c.a * i.a; return vec4f(c.rgb * a, a);
}
