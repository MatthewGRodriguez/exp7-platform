struct U { vp: vec4f, scene: vec4f };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var tex: texture_2d<f32>;
struct VOut { @builtin(position) p: vec4f, @location(0) uv: vec2f, @location(1) a: f32 };
@vertex fn vs(@location(0) pos: vec2f, @location(1) uv: vec2f, @location(2) a: f32) -> VOut {
  var o: VOut;
  let sx = pos.x * u.scene.z + u.scene.x;
  let sy = pos.y * u.scene.w + u.scene.y;
  let ndc = vec2f((sx / u.vp.x) * 2.0 - 1.0, 1.0 - (sy / u.vp.y) * 2.0);
  o.p = vec4f(ndc, 0.0, 1.0); o.uv = uv; o.a = a; return o;
}
@fragment fn fs(i: VOut) -> @location(0) vec4f {
  let d = length(i.uv - vec2f(0.5, 0.5));
  if (d > 0.5) { discard; }
  let edge = smoothstep(0.5, 0.47, d);
  let c = textureSample(tex, samp, i.uv);
  return vec4f(c.rgb, c.a * i.a * edge);
}