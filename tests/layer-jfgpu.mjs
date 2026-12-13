/* Layer jfgpu (exp7-platform 1.8.182, follow-up step 2): JFEngine's WebGPU path runs on JRender's own device.
 * - with no JRender GPU context (JRViews.gc() null), or a lost one, webgpu is unavailable and scoreAsync goes on to
 *   wasm-simd (wasm where the engine has no SIMD), the reason in tried and JFEngine.gpuInfo();
 * - JFExp6GPU.scoreGpuAsync with no device rejects (it no longer answers with the CPU as if it were the GPU), and the
 *   jfactor block asks for no GPUDevice of its own at load;
 * - with JRViews.gc().dev present, JFExp6GPU builds its pipeline on that device (initWith), scoreAsync answers webgpu and
 *   a new device rebuilds the pipeline.
 * [MOCK]: Node has no WebGPU. The device here is a stand-in that records what is built on it, and the GPU scoring call is a
 * stand-in that answers with the CPU row function; this checks the routing and the device used, not GPU numbers or speed. */
import { Checks } from './lib/check.mjs';

export async function layerJfgpu(load) {
  const C = Checks('jfgpu'), W = await load(), JF = W.JFEngine, G = W.JFExp6GPU, SM = W.JFExp6SIMD;
  C.ok('the lean has JFEngine.gpuInfo and JFExp6GPU.initWith', !!JF && typeof JF.gpuInfo === 'function' && !!G && typeof G.initWith === 'function');
  const blk = k => (W.__blocks.find(b => b.key === k) || {}).code;
  C.ok('the jfactor block asks for no GPUDevice of its own at load', !/api\.init\(\)\.catch/.test(blk('jfactor')));
  let rej = null; try { await G.scoreGpuAsync([{ methodId: 2, x: 1, y: 1, xMax: 2, yMax: 2, scale: 0, skip: false }]); } catch (e) { rej = e.message; }
  C.ok('JFExp6GPU.scoreGpuAsync with no device rejects instead of answering with the CPU', /no device/.test(rej || ''), String(rej));
  JF.init();
  const rows = []; for (let i = 0; i < 100; i++) rows.push({ methodId: i % 3, x: (i % 9) + 1, y: (i % 5) + 1, xMax: 10, yMax: 6, scale: 0, skip: i === 7 });
  const cpu = JF.scoreSync(rows).scores;
  const hadJV = 'JRViews' in W, JV = hadJV ? W.JRViews : {}, oldGc = JV.gc;
  if (!hadJV) W.JRViews = JV;
  const cpuBe = SM.simd ? 'wasm-simd' : 'wasm';
  try {
    JV.gc = () => null;
    let r = await JF.scoreAsync(rows, { prefer: 'auto', workers: 'off' });
    C.ok('no JRender GPU context: webgpu is unavailable with the reason, and ' + cpuBe + ' scores the batch', r.backend === cpuBe && r.tried.some(t => /^webgpu:unavailable \(JRender has no GPU context/.test(t)) && r.scores.every((v, i) => v === cpu[i]), JSON.stringify([r.backend, r.tried]));
    C.ok('gpuInfo says no device and why', JF.gpuInfo().device === null && /no GPU context/.test(JF.gpuInfo().note));
    JV.gc = () => ({ dev: {}, lost: true });
    r = await JF.scoreAsync(rows, { prefer: 'auto', workers: 'off' });
    C.ok('a lost JRender device: unavailable, "lost" in tried, ' + cpuBe + ' answers', r.backend === cpuBe && r.tried.some(t => /device is lost/.test(t)), JSON.stringify(r.tried));
    /* [MOCK] a stand-in device and GPU scoring call */
    const built = [], mk = name => ({ name, createShaderModule() { built.push(name + ':module'); return {}; }, createComputePipeline() { built.push(name + ':pipeline'); return { getBindGroupLayout() { return {}; } }; } });
    const D1 = mk('D1'), D2 = mk('D2'), oldScore = G.scoreGpuAsync; let calls = 0;
    G.scoreGpuAsync = async rs => { calls++; return Float32Array.from(SM.scoreSyncJs(rs)); };
    try {
      JV.gc = () => ({ dev: D1 });
      r = await JF.scoreAsync(rows, { prefer: 'auto', workers: 'off' });
      C.ok('[MOCK] JRViews.gc().dev present: the pipeline is built on that device and scoreAsync answers webgpu', r.backend === 'webgpu' && built.join() === 'D1:module,D1:pipeline' && calls === 1 && JF.gpuInfo().device === 'JRViews.gc().dev', JSON.stringify([r.backend, built, r.tried]));
      C.ok('[MOCK] the webgpu answer keeps the skipped row skipped and the rest as the row function', r.scores[7] === -Number.MAX_VALUE && r.scores.every((v, i) => i === 7 || Math.abs(v - cpu[i]) <= 1e-5 * Math.max(1, Math.abs(cpu[i]))));
      r = await JF.scoreAsync(rows, { prefer: 'auto', workers: 'off' });
      C.ok('[MOCK] the same device is not built on again', built.length === 2 && r.backend === 'webgpu');
      r = await JF.scoreAsync(rows.slice(0, 10), { prefer: 'auto', workers: 'off' });
      C.ok('below gpuMinRows the batch goes to ' + cpuBe + ' as before', r.backend === cpuBe && r.tried.includes('webgpu:below gpuMinRows'));
      JV.gc = () => ({ dev: D2 });
      r = await JF.scoreAsync(rows, { prefer: 'auto', workers: 'off' });
      C.ok('[MOCK] a new JRender device: the pipeline is rebuilt on it', r.backend === 'webgpu' && built.slice(2).join() === 'D2:module,D2:pipeline', JSON.stringify(built));
      const D3 = { createShaderModule() { throw new Error('shader refused'); } };
      JV.gc = () => ({ dev: D3 });
      r = await JF.scoreAsync(rows, { prefer: 'auto', workers: 'off' });
      C.ok('[MOCK] a pipeline that does not build on the device: webgpu unavailable with that reason, ' + cpuBe + ' answers', r.backend === cpuBe && r.tried.some(t => /did not build on JRender's device: shader refused/.test(t)), JSON.stringify(r.tried));
    } finally { G.scoreGpuAsync = oldScore; }
  } finally { if (hadJV) JV.gc = oldGc; else delete W.JRViews; }
  return C;
}
