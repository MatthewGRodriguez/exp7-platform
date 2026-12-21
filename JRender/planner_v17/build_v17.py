from pathlib import Path
import re,json,hashlib
P=Path('.');base=(P/'input-v16.html').read_text();assert hashlib.sha256(base.encode()).hexdigest()=='7cc80dd66ab12d3ca7edb98b898f97b589c1737b174e0d193d4a6607e3f437f8'
ms=list(re.finditer(r'<script\b([^>]*)>([\s\S]*?)</script>',base,re.I));b=[m[2]for m in ms];patches=[]
def patch(a,z):
 assert b[19].count(a)==1,a[:100]
 b[19]=b[19].replace(a,z,1);patches.append({'old':a,'new':z})
patch('function mkAtlas(){',(P/'planner_seed.js').read_text()+'\nfunction mkAtlas(){')
patch('return addRichExample(w);','return addPlannerExample(addRichExample(w));')
patch("['about','About']","['planner','Planner (experimental)'],['about','About']")
patch("const has=['jcomfort','jfun','jthrift']","const slot=it.values&&it.values.planner&&it.values.planner.scheduled; if(slot&&slot.start!=null)sel+=' | execution '+slot.alternative+' '+window.Exp7Scheduler.wall(slot.start)+' -> '+window.Exp7Scheduler.wall(slot.end)+' America/Chicago'; const has=['jcomfort','jfun','jthrift']")
out=base
for m,body in reversed(list(zip(ms,b))):out=out[:m.start(2)]+body+out[m.end(2):]
# Solver and CRDT modules have no computation side effects at load; original app initializes its real codec next.
needle='<script>'+b[19];out=out.replace(needle,'<script>'+(P/'scheduler.js').read_text()+'</script>\n<script>'+(P/'collaboration.js').read_text()+'</script>\n'+needle,1)
out=out.replace('</main>',(P/'hosts.html').read_text()+'\n</main>',1)
out=out.replace('<section id="t-sync">','<section id="t-sync">'+(P/'collab_hosts.html').read_text(),1)
out=out.replace('</body>','<script>'+(P/'planner_ui.js').read_text()+'</script>\n</body>',1).replace('Exp7 v16 rich synthetic example candidate','Exp7 v17 planner/concurrency vertical-slice candidate')
(P/'exp7-demo-planner-v17-candidate.html').write_text(out);(P/'PATCHES.json').write_text(json.dumps(patches,indent=2));M={'version':17,'sha256':hashlib.sha256(out.encode()).hexdigest(),'bytes':len(out.encode()),'inputV16':hashlib.sha256(base.encode()).hexdigest(),'originalEngineRendererAndExperimentalModulesExact':True,'changedOriginalScript':19,'newModules':['scheduler.js','collaboration.js','planner_ui.js'],'scope':'bounded planner + localized two-writer concurrency vertical slice, not production complete'};(P/'manifest.json').write_text(json.dumps(M,indent=2));print(json.dumps(M))
