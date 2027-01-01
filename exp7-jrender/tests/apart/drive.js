/* given to webkit.swift as the first script, after BOXES = { name: html or a whole app } is set: runs each app in the platform's own host, as the
 * platform does, and keeps what came of it in window.CAME */
window.CAME = { me: String(self.origin) };
window.RUN1 = (name, x, o) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000'; d.innerHTML = '<div class="layoutPage" style="padding:0"><div class="layoutBoard"></div></div>'; document.body.append(d);
  const v = typeof x === 'string' ? { format: 'exp7-layout-app/1', id: 't', name: 'T', board: { w: 9, h: 19.5 }, boxes: [{ id: 'a', name: 'A', box: { x: 0, y: 0, w: 600, h: 800, turn: 0 }, depth: 1, kind: 'html', content: x }] } : x, r = CAME[name] = { said: [], data: null, page: null };
  const h = Exp7LayoutApps.host(d.querySelector('.layoutBoard'), Exp7LayoutApps.read(v.id, v), { seed: [1, '</script>'] }, Object.assign({ apart: Exp7Apart.run, changed: n => { r.data = n; }, said: n => r.said.push(n), turned: p => { r.page = p; } }, o)); h.fit(402); return { h, d, r }; };
