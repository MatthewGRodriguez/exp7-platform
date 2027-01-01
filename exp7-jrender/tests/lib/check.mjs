/* A tiny result list: every check is named, passes or fails, and says why. */
export function Checks(layer) {
  const list = [];
  return {
    layer, list,
    ok(name, cond, detail) { list.push({ layer, name, ok: !!cond, detail: cond ? '' : (detail === undefined ? '' : String(detail)) }); return !!cond; },
    info(name, detail) { list.push({ layer, name, ok: true, info: true, detail: String(detail) }); },
    failed() { return list.filter(c => !c.ok); }
  };
}
export function print(checks) {
  const bad = checks.failed(), infos = checks.list.filter(c => c.info);
  console.log('Layer ' + checks.layer + ': ' + (checks.list.length - infos.length - bad.length) + ' passed, ' + bad.length + ' failed');
  bad.slice(0, 60).forEach(c => console.log('  FAIL ' + c.name + (c.detail ? ': ' + c.detail : '')));
  if (bad.length > 60) console.log('  ... and ' + (bad.length - 60) + ' more');
  infos.forEach(c => console.log('  info ' + c.name + ': ' + c.detail));
}
/* run a failable step inside a test context; returns { value, records } */
export function attempt(W, name, fn) {
  const F = W.Exp7Fail; F.clear(); let value = null;
  const r = F.context(name, () => { const v = fn(); if (v === F.FAIL) return F.FAIL; value = v; return true; }, () => {});
  return { failed: r === F.FAIL, value, records: F.records() };
}
