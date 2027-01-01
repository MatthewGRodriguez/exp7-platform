// JRender device test harness (test build only). Plain ASCII. Results: big on-screen block + copyable text.
window.__jrs = {}; // stage timestamps (performance.now, ms since page start)
const JRT = (() => {
  const c0 = () => document.getElementById('c');
  const L = [], t0 = performance.now(), ms = (a) => (performance.now() - a).toFixed(1);
  const add = (ok, name, info) => L.push((ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL') + ' ' + name + (info ? ': ' + info : ''));
  const to = (p, n) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(Error('timeout ' + n + 'ms')), n))]);
  const raf = [], cb = [], hid = { n: 0, raf: 0 }; let hiddenNow = false, ft = 0;
  const oraf = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => oraf((t) => { raf.push(t); if (hiddenNow) hid.raf++; const a = performance.now(); f(t); cb.push(performance.now() - a); if (cb.length === 1) ft = performance.now(); });
  document.addEventListener('visibilitychange', () => { hiddenNow = document.hidden; if (hiddenNow) hid.n++; });
  const stats = (v) => { const s = [...v].sort((a, b) => a - b), q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return s.length ? 'med ' + q(0.5).toFixed(1) + ' p95 ' + q(0.95).toFixed(1) + ' ms (n ' + s.length + ')' : 'none'; };
  async function pre(un, J) {
    add(null, 'ctx', 'origin ' + self.origin + ', secure ' + isSecureContext + ', dpr ' + devicePixelRatio + ', screen ' + screen.width + 'x' + screen.height + ', cores ' + (navigator.hardwareConcurrency || '?'));
    add(null, 'ua', navigator.userAgent);
    add(null, 'text decode (basE91, stage0 + payload)', J.d91.toFixed(1) + ' ms');
    const nm = ['rest', 'ops', 'locals', 'memargs', 'calls', 'consts', 'misc', 'scene']; let k = 0, sum = 0; const per = [];
    J.G.forEach((g, p) => { for (let c = 0; c < g; c++, k++) { sum += J.ms[k]; per.push(nm[p] + (g > 1 ? c + 1 : '') + ' ' + J.ms[k].toFixed(0)); } });
    const wb = J.out.slice(0, 7).reduce((a, b) => a + b, 0), sc = J.out[7];
    add(wb === 115626 && sc === 81412, 'JRP decode, ' + J.mode, 'wall ' + J.wall.toFixed(1) + ' ms (sum of chunks ' + sum.toFixed(0) + ' ms; wasm ' + wb + ' B, scene ' + sc + ' B)');
    add(null, 'per-chunk decode ms', per.join(', '));
    if (!navigator.gpu) { add(false, 'WebGPU', 'navigator.gpu missing (secure context ' + isSecureContext + ')'); return false; }
    return true;
  }
  async function post() { let a; const J = window.__jrd;
    try { const [t, ok] = await J.single(); add(ok, 'JRP decode, single thread (comparison)', t.toFixed(1) + ' ms, byte-identical ' + ok); } catch (e) { add(false, 'single-thread decode', String(e.message || e)); }
    add(typeof SharedArrayBuffer === 'function' && crossOriginIsolated, 'SharedArrayBuffer + crossOriginIsolated', 'SAB ' + (typeof SharedArrayBuffer) + ', isolated ' + !!self.crossOriginIsolated);
    try { a = performance.now(); const g = Uint8Array.from(atob('H4sIAAAAAAAC/8sqSs1LSS3KoowCAF1JUIdGAAAA'), (c) => c.charCodeAt(0));
      const o = new Uint8Array(await new Response(new Blob([g]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); add(o.length === 70, 'DecompressionStream gzip', ms(a) + ' ms'); } catch (e) { add(false, 'DecompressionStream', String(e)); }
    let w = null; try { a = performance.now(); const src = "onmessage=async(e)=>{let g='no gpu';try{if(self.navigator.gpu){const ad=await navigator.gpu.requestAdapter();const c=new OffscreenCanvas(4,4).getContext('webgpu');g=(ad?'adapter':'no adapter')+(c?' + offscreen ctx':' no ctx')}}catch(x){g=String(x)}postMessage([e.data*2,g])}";
      w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); const r = await to(new Promise((res, rej) => { w.onmessage = (e) => res(e.data); w.onerror = (e) => rej(Error('worker error ' + (e.message || ''))); w.postMessage(21); }), 4000);
      add(r[0] === 42, 'Worker from blob URL', ms(a) + ' ms'); add(/adapter \+ offscreen/.test(r[1]), 'WebGPU on OffscreenCanvas in Worker', r[1]); } catch (e) { add(false, 'Worker from blob URL', String(e.message || e)); } finally { w && w.terminate(); }
    if (!navigator.gpu) return;
    try { a = performance.now(); const ad = await navigator.gpu.requestAdapter(); if (!ad) throw Error('no adapter'); const dev = await ad.requestDevice();
      add(true, 'WebGPU adapter+device', ms(a) + ' ms; ' + ad.features.size + ' features (timestamp-query ' + ad.features.has('timestamp-query') + ', subgroups ' + ad.features.has('subgroups') + '); maxTex ' + ad.limits.maxTextureDimension2D);
      a = performance.now(); const m = dev.createShaderModule({ code: '@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{let p=array(vec2f(-1,-3),vec2f(3,1),vec2f(-1,1));return vec4f(p[i],0,1);}@fragment fn fs()->@location(0) vec4f{return vec4f(0,1,0,1);}@group(0) @binding(0) var<storage,read_write> d:array<u32>;@compute @workgroup_size(4) fn cs(@builtin(global_invocation_id) g:vec3u){d[g.x]=d[g.x]*2u;}' });
      const tex = dev.createTexture({ size: [4, 4], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }), rb = dev.createBuffer({ size: 1024, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const rp = dev.createRenderPipeline({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] } });
      let e = dev.createCommandEncoder(), p = e.beginRenderPass({ colorAttachments: [{ view: tex.createView(), loadOp: 'clear', clearValue: [1, 0, 0, 1], storeOp: 'store' }] }); p.setPipeline(rp); p.draw(3); p.end();
      e.copyTextureToBuffer({ texture: tex }, { buffer: rb, bytesPerRow: 256 }, [4, 4]); dev.queue.submit([e.finish()]); await rb.mapAsync(GPUMapMode.READ); const px = new Uint8Array(rb.getMappedRange()).slice(0, 4); rb.unmap();
      add(px[0] === 0 && px[1] === 255, 'WebGPU render pass', ms(a) + ' ms, pixel ' + px.join(','));
      a = performance.now(); const sb = dev.createBuffer({ size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC, mappedAtCreation: true }); new Uint32Array(sb.getMappedRange()).set([1, 2, 3, 4]); sb.unmap();
      const cp = dev.createComputePipeline({ layout: 'auto', compute: { module: m, entryPoint: 'cs' } }), bg = dev.createBindGroup({ layout: cp.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: sb } }] });
      const rb2 = dev.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }); e = dev.createCommandEncoder(); const c = e.beginComputePass(); c.setPipeline(cp); c.setBindGroup(0, bg); c.dispatchWorkgroups(1); c.end();
      e.copyBufferToBuffer(sb, 0, rb2, 0, 16); dev.queue.submit([e.finish()]); await rb2.mapAsync(GPUMapMode.READ); const v = [...new Uint32Array(rb2.getMappedRange())]; rb2.unmap();
      add(v.join() === '2,4,6,8', 'WebGPU compute pass', ms(a) + ' ms, ' + v.join(',')); dev.destroy(); } catch (e) { add(false, 'WebGPU', String(e.message || e)); return false; }
  }
  async function done(err) {
    { const S = window.__jrs || {}, J = window.__jrd, ks = ['text', 'spawn', 'decode', 'compile', 'instantiate', 'device', 'scene', 'shader', 'layout0', 'layout', 'upload', 'pipelines', 'submit', 'gpu_done', 'presented'];
      let prev = 0; const out = []; for (const k of ks.filter((k) => S[k] != null).sort((a, b) => S[a] - S[b])) { out.push(k + ' ' + S[k].toFixed(0) + ' (+' + (S[k] - prev).toFixed(0) + ')'); prev = S[k]; }
      add(null, 'stages, ms since page start (+delta)', out.join(', ') || 'none recorded'); }
    { const m = window.__jrm, J = window.__jrd, pm = performance.memory, MB = (b) => (b / 1048576).toFixed(1) + ' MB';
      if (J) add(null, 'decode peak memory (estimate)', MB(J.peak) + ' (' + J.mode + '; each decoder worker holds about 9.3 MB until terminated)');
      add(null, 'JS heap', pm ? MB(pm.usedJSHeapSize) + ' used / ' + MB(pm.totalJSHeapSize) + ' total / limit ' + MB(pm.jsHeapSizeLimit) : 'performance.memory not available (Safari)');
      if (m) add(null, 'renderer wasm memory', (m.wm.buffer.byteLength / 65536) + ' pages = ' + MB(m.wm.buffer.byteLength));
      if (m) add(null, 'GPU bytes we created', 'buffers ' + MB(m.buf) + ' + MSAA color+stencil ' + MB(m.tex) + ' (peak ' + MB(m.peak) + ')' + (m.cap ? ', pixel cap scale ' + m.cap.toFixed(3) : ', no pixel cap') + '; swapchain ~' + MB(c0().width * c0().height * 4)); }
    if (cb.length) add(null, 'time to first frame', ft.toFixed(0) + ' ms after page start (decode wall ' + (window.__jrd ? window.__jrd.wall.toFixed(0) : '?') + ' ms)');
    if (err) add(false, 'JRender scene', String(err.message || err));
    else {
      const iv = raf.slice(1).map((t, i) => t - raf[i]).slice(5); add(iv.length > 10, 'scene frame interval', stats(iv)); add(cb.length > 10, 'scene frame CPU (wasm+encode)', stats(cb.slice(5)));
      const med = iv.sort((a, b) => a - b)[iv.length >> 1]; if (med) add(null, 'refresh', (1000 / med).toFixed(0) + ' Hz' + (med > 25 ? ' (looks throttled: Low Power Mode or 30 Hz cap?)' : ''));
      const c = document.getElementById('c'), r = c.getBoundingClientRect(); add(Math.abs(c.width - Math.round(r.width * devicePixelRatio)) <= 1, 'canvas native px', c.width + 'x' + c.height + ' for css ' + r.width.toFixed(1) + ' @' + devicePixelRatio);
      add(null, 'reduced motion', matchMedia('(prefers-reduced-motion: reduce)').matches ? 'on: scene should go still, rAF stops' : 'off: wiggles forever by design (no idle stop)');
      add(hid.n ? hid.raf === 0 : null, 'hidden-tab pause', hid.n ? 'rAF while hidden ' + hid.raf : 'not exercised (switch apps during the run to test)');
    }
    add(null, 'heavy probes below run after the scene test, so they do not delay the first frame', '');
    await post();
    add(null, 'total', ms(t0) + ' ms');
    const txt = 'JRender device test v4\n' + L.join('\n'), d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;right:0;top:0;max-height:100%;overflow:auto;background:rgba(0,0,0,.82);color:#fff;font:16px/1.35 ui-monospace,Menlo,monospace;padding:12px;white-space:pre-wrap;z-index:9';
    d.textContent = txt.replace(/^(PASS|FAIL)/gm, (m) => m === 'PASS' ? '[ok]  ' : '[FAIL]');
    const ta = document.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'width:100%;height:7em;font:12px monospace;margin-top:8px';
    const bt = (n, f) => { const b = document.createElement('button'); b.textContent = n; b.style.cssText = 'font:18px sans-serif;margin:8px 8px 0 0;padding:6px 14px'; b.onclick = f; d.append(b); };
    d.append(document.createElement('br')); bt('Copy report', async () => { try { await navigator.clipboard.writeText(txt); } catch (e) { ta.select(); document.execCommand('copy'); } });
    if (navigator.share) bt('Share', () => navigator.share({ text: txt }).catch(() => {})); bt('Hide', () => { d.style.display = 'none'; }); d.append(ta); document.body.append(d); window.__jrt = txt;
  }
  return { pre, done };
})();
