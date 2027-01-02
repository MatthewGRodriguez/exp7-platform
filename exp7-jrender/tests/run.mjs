/* Runs the Exp7 design-system test layers (docs/design-system.md section 9) against an exp7-platform lean file.
 *   node tests/run.mjs [static|bounds|screens|rollback|journeys|art|xform|frames|paints|idle|views|chrome|demo|app|states|lang|userapps|perf|lower|exec|resident|keep|jfgpu|host|codec|viewer|paused|layouts|launcher|sendwatch ...]
 *   (default: static bounds screens rollback journeys art xform frames paints idle views chrome demo app states lang userapps perf lower exec resident keep jfgpu host codec viewer paused layouts launcher)
 * EXP7_LEAN picks the lean file (default: ../exp7-platform/exp7-platform-lean.html, in this platform repo).
 * Exit code 1 when any check fails. */
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { print } from './lib/check.mjs';

const want = process.argv.slice(2).length ? process.argv.slice(2) : ['static', 'bounds', 'screens', 'rollback', 'journeys', 'art', 'xform', 'frames', 'paints', 'idle', 'views', 'chrome', 'demo', 'app', 'states', 'lang', 'userapps', 'perf', 'lower', 'exec', 'resident', 'keep', 'jfgpu', 'host', 'codec', 'viewer', 'paused', 'layouts', 'launcher'];
/* load(o): a fresh lean window; o.patch changes the lean text first (in memory only) */
const file = leanPath(), load = o => loadLean(file, { patch: s => exposeEntries(o && o.patch ? o.patch(s) : s) });
console.log('Lean under test: ' + file);
let failed = 0;
for (const layer of want) {
  if (layer === 'static') { const { layer1 } = await import('./layer1-static.mjs'); const c = await layer1(await load()); print(c); failed += c.failed().length; }
  else if (layer === 'bounds') { const { layer2 } = await import('./layer2-bounds.mjs'); const c = await layer2(load); print(c); failed += c.failed().length; }
  else if (layer === 'screens') { const { layer2screens } = await import('./layer2-screens.mjs'); const c = await layer2screens(load); print(c); failed += c.failed().length; }
  else if (layer === 'rollback') { const { layer3 } = await import('./layer3-rollback.mjs'); const c = await layer3(load); print(c); failed += c.failed().length; }
  else if (layer === 'journeys') { const { layer5 } = await import('./layer5-journeys.mjs'); const c = await layer5(load); print(c); failed += c.failed().length; }
  else if (layer === 'art') { const { layerArt } = await import('./layer-art.mjs'); const c = await layerArt(load); print(c); failed += c.failed().length; }
  else if (layer === 'xform') { const { xform } = await import('./xform.mjs'); const c = await xform(load); print(c); failed += c.failed().length; }
  else if (layer === 'frames') { const { frames } = await import('./frames.mjs'); const c = await frames(); print(c); failed += c.failed().length; }
  else if (layer === 'paints') { const { paints } = await import('./paints.mjs'); const c = await paints(); print(c); failed += c.failed().length; }
  else if (layer === 'idle') { const { idle } = await import('./idle.mjs'); const c = await idle(load); print(c); failed += c.failed().length; }
  else if (layer === 'views') { const { layer4 } = await import('./layer4-views.mjs'); const c = await layer4(load); print(c); failed += c.failed().length; }
  else if (layer === 'chrome') { const { layer4chrome } = await import('./layer4-chrome.mjs'); const c = await layer4chrome(load); print(c); failed += c.failed().length; }
  else if (layer === 'demo') { const { layer4demo } = await import('./layer4-demo.mjs'); const c = await layer4demo(load); print(c); failed += c.failed().length; }
  else if (layer === 'states') { const { layer5states } = await import('./layer5-states.mjs'); const c = await layer5states(load); print(c); failed += c.failed().length; }
  else if (layer === 'app') { const { layerApp } = await import('./layer5-app.mjs'); const c = await layerApp(load); print(c); failed += c.failed().length; }
  else if (layer === 'lang') { const { layerLang } = await import('./layer-lang.mjs'); const c = await layerLang(load); print(c); failed += c.failed().length; }
  else if (layer === 'userapps') { const { layerUserApps } = await import('./layer-userapps.mjs'); const c = await layerUserApps(load); print(c); failed += c.failed().length; }
  else if (layer === 'perf') { const { layerPerf } = await import('./layer-perf.mjs'); const c = await layerPerf(load); print(c); failed += c.failed().length; }
  else if (layer === 'lower') { const { layerLower } = await import('./layer-lower.mjs'); const c = await layerLower(load); print(c); failed += c.failed().length; }
  else if (layer === 'exec') { const { layerExec } = await import('./layer-exec.mjs'); const c = await layerExec(load); print(c); failed += c.failed().length; }
  else if (layer === 'resident') { const { layerResident } = await import('./layer-resident.mjs'); const c = await layerResident(load); print(c); failed += c.failed().length; }
  else if (layer === 'jfgpu') { const { layerJfgpu } = await import('./layer-jfgpu.mjs'); const c = await layerJfgpu(load); print(c); failed += c.failed().length; }
  else if (layer === 'host') { const { layerHost } = await import('./layer-host.mjs'); const c = await layerHost(load); print(c); failed += c.failed().length; }
  else if (layer === 'codec') { const { layerCodec } = await import('./layer-codec.mjs'); const c = await layerCodec(load); print(c); failed += c.failed().length; }
  else if (layer === 'keep') { const { layerKeep } = await import('./layer-keep.mjs'); const c = await layerKeep(load); print(c); failed += c.failed().length; }
  else if (layer === 'layouts') { const { layerLayouts } = await import('./layer-layouts.mjs'); const c = await layerLayouts(load, file); print(c); failed += c.failed().length; }
  else if (layer === 'launcher') { const { layerLauncher } = await import('./layer-launcher.mjs'); const c = await layerLauncher(load, file); print(c); failed += c.failed().length; }
  else if (layer === 'viewer') { const { layerViewer } = await import('./layer-viewer.mjs'); const c = await layerViewer(load); print(c); failed += c.failed().length; }
  else if (layer === 'paused') { const { layerPaused } = await import('./layer-paused.mjs'); const c = await layerPaused(load); print(c); failed += c.failed().length; }
  else if (layer === 'composeronline') { const { layerComposerOnline } = await import('./layer-composer-online.mjs'); const c = await layerComposerOnline(); print(c); failed += c.failed().length; }
  else if (layer === 'together') { const { layerTogether } = await import('./layer-together.mjs'); const c = await layerTogether(); print(c); failed += c.failed().length; }
  else if (layer === 'appsmcp') { const { layerAppsMcp } = await import('./layer-apps-mcp.mjs'); const c = await layerAppsMcp(); print(c); failed += c.failed().length; }
  else if (layer === 'composersealed') { const { layerComposerSealed } = await import('./layer-composer-sealed.mjs'); const c = await layerComposerSealed(); print(c); failed += c.failed().length; }
  else if (layer === 'composerapp') { const { layerComposerApp } = await import('./layer-composer-app.mjs'); const c = await layerComposerApp(); print(c); failed += c.failed().length; }
  else if (layer === 'composerlive') { const { layerComposerLive } = await import('./layer-composer-live.mjs'); const c = await layerComposerLive(); print(c); failed += c.failed().length; }
  else if (layer === 'sendwatch') { const { layerSendWatch } = await import('./layer-send-watch.mjs'); const c = await layerSendWatch(); print(c); failed += c.failed().length; }
  else if (layer === 'research') { const { layerResearch } = await import('./layer-research.mjs'); const c = await layerResearch(); print(c); failed += c.failed().length; }
  else if (layer === 'researchproof') { const { layerResearchProof } = await import('./layer-research-proof.mjs'); const c = await layerResearchProof(); print(c); failed += c.failed().length; }
  else if (layer === 'composermcp') { const { layerComposerMcp } = await import('./layer-composer-mcp.mjs'); const c = await layerComposerMcp(); print(c); failed += c.failed().length; }
  else { console.log('Unknown layer ' + layer); failed++; }
}
process.exit(failed ? 1 : 0);
