// JRender draw-list (DL v1) shader. Vertices are group content px; a group table gives each vertex a 2x2 matrix and a
// translation (scroll, placement and the matrix's origin folded in on the CPU: scene = m * p + o.xy) and a clip rect (scene px,
// already intersected with the parent clips and snapped to device pixels, so the per-pixel test is exact). Identity groups
// have m = (1, 0, 0, 1), which gives exactly p + o.xy. o.z is the group's fade (1 - opacity, parents' included); 0 by default, so
// the colour is exactly the vertex colour.
struct Uni { s: vec4f, d: vec4f }                 // ndc = p * s.xy + s.zw
@group(0) @binding(0) var<uniform> u: Uni;
struct Gp { o: vec4f, c: vec4f, m: vec4f }       // o.xy translation, o.z fade (1 - opacity); c = clip x0 y0 x1 y1; m = a b c d (x' = a x + c y, y' = b x + d y)
@group(0) @binding(1) var<storage, read> G: array<Gp>;
struct VO { @builtin(position) pos: vec4f, @location(0) sp: vec2f, @location(1) col: vec4f, @location(2) @interpolate(flat) g: u32 }
@vertex fn vs(@location(0) p: vec2f, @location(1) c: vec4f, @location(2) g: u32) -> VO {
  let t = G[g]; let q = mat2x2f(t.m.xy, t.m.zw) * p + t.o.xy; var o: VO; o.pos = vec4f(q * u.s.xy + u.s.zw, 0.0, 1.0); o.sp = q; o.col = vec4f(c.rgb, c.a * (1.0 - t.o.z)); o.g = g; return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let c = G[i.g].c;
  if (i.sp.x < c.x || i.sp.y < c.y || i.sp.x >= c.z || i.sp.y >= c.w) { discard; }
  return vec4f(i.col.rgb * i.col.a, i.col.a);
}
