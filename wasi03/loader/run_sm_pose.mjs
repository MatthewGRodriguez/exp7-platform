/** Run: node --experimental-wasm-jspi run_sm_pose.mjs */
import * as mod from './js_out/sm_pose/sm_pose_wasip3.js';
const mixer = mod.mixer;
if (!mixer) { console.error('no mixer', Object.keys(mod)); process.exit(1); }
await mixer.go(3, 0);
let end;
for (const t of [0, 60, 120]) {
  const dirty = await mixer.tick(t);
  const pose = await mixer.getPose();
  const cur = await mixer.cur();
  end = { t, dirty, cur, pose };
  console.log(JSON.stringify(end));
}
const ok = end && Math.abs(end.pose.scale - 1.0374) < 1e-4 && end.pose.ring === 3;
console.log(ok ? 'PASS jco+preview3-shim WASI0.3 multi-tick' : 'FAIL');
process.exit(ok ? 0 : 1);
