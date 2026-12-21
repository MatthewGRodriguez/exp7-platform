// JRender draw-list (DL v1) shader. Vertices are group content px; a group table gives each vertex its group's map to scene px:
// a 2x2 matrix and a translation (scroll, placement and the matrix's origin folded in on the CPU: scene = m * p + o.xy) and a
// projective row p.xyz (w = p.x x + p.y y + p.z; (0, 0, 1) for every affine group, which gives exactly m * p + o.xy), and a clip
// rect (scene px, already intersected with the parent clips and snapped to device pixels, so the per-pixel test is exact when
// no parent is rotated, sheared or projective). Under such a parent the rect is only the clip's bounds, and the exact test maps
// the pixel through the inverse of the parent's map (k0 k1 k2) and checks it against the group rect r in parent content px;
// p.w is the first such exact clip on the group's chain (index + 1, 0 = none) and k0.w the next one up. Identity groups have
// m = (1, 0, 0, 1). o.z is the group's fade (1 - opacity, parents' included); 0 by default, so the colour is exactly the vertex
// colour.
struct Uni { s: vec4f, d: vec4f }                 // ndc = p * s.xy + s.zw
@group(0) @binding(0) var<uniform> u: Uni;
struct Gp { o: vec4f, c: vec4f, m: vec4f, p: vec4f, k0: vec4f, k1: vec4f, k2: vec4f, r: vec4f }
@group(0) @binding(1) var<storage, read> G: array<Gp>;
struct VO { @builtin(position) pos: vec4f, @location(0) @interpolate(linear) sp: vec2f, @location(1) col: vec4f, @location(2) @interpolate(flat) g: u32 }
@vertex fn vs(@location(0) p: vec2f, @location(1) c: vec4f, @location(2) g: u32) -> VO {
  let t = G[g]; let q = mat2x2f(t.m.xy, t.m.zw) * p + t.o.xy; let w = t.p.x * p.x + t.p.y * p.y + t.p.z;
  var o: VO; o.pos = vec4f(q * u.s.xy + u.s.zw * w, 0.0, w); o.sp = q / w; o.col = vec4f(c.rgb, c.a * (1.0 - t.o.z)); o.g = g; return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let c = G[i.g].c;
  if (i.sp.x < c.x || i.sp.y < c.y || i.sp.x >= c.z || i.sp.y >= c.w) { discard; }
  var j = u32(G[i.g].p.w); var n = 0u; let h = vec3f(i.sp, 1.0);
  loop { if (j == 0u || n >= 64u) { break; } let e = G[j - 1u]; let v = vec3f(dot(e.k0.xyz, h), dot(e.k1.xyz, h), dot(e.k2.xyz, h));
    if (!(v.z > 0.0)) { discard; } let x = v.xy / v.z;
    if (x.x < e.r.x || x.y < e.r.y || x.x >= e.r.z || x.y >= e.r.w) { discard; } j = u32(e.k0.w); n = n + 1u; }
  return vec4f(i.col.rgb * i.col.a, i.col.a);
}
