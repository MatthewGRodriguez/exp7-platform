// JRender draw-list (DL v1) shader. Vertices are scene CSS px; a group table gives each vertex a scroll offset and a clip rect
// (scene px, already intersected with the parent clips and snapped to device pixels, so the per-pixel test is exact).
struct Uni { s: vec4f, d: vec4f }                 // ndc = p * s.xy + s.zw
@group(0) @binding(0) var<uniform> u: Uni;
struct Gp { o: vec4f, c: vec4f }                  // o.xy offset; c = clip x0 y0 x1 y1
@group(0) @binding(1) var<storage, read> G: array<Gp>;
struct VO { @builtin(position) pos: vec4f, @location(0) sp: vec2f, @location(1) col: vec4f, @location(2) @interpolate(flat) g: u32 }
@vertex fn vs(@location(0) p: vec2f, @location(1) c: vec4f, @location(2) g: u32) -> VO {
  let q = p + G[g].o.xy; var o: VO; o.pos = vec4f(q * u.s.xy + u.s.zw, 0.0, 1.0); o.sp = q; o.col = c; o.g = g; return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let c = G[i.g].c;
  if (i.sp.x < c.x || i.sp.y < c.y || i.sp.x >= c.z || i.sp.y >= c.w) { discard; }
  return vec4f(i.col.rgb * i.col.a, i.col.a);
}
