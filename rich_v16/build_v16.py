from pathlib import Path
import re,json,hashlib
P=Path(__file__).parent
base=(P/'input-v15.html').read_text();assert hashlib.sha256(base.encode()).hexdigest()=='9cba227d1af921b1400a632696230823a4bea581bb5ed789073aba341a68030b'
ms=list(re.finditer(r'<script\b([^>]*)>([\s\S]*?)</script>',base,re.I));old=[m[2]for m in ms];b=old[:]
seed=(P/'rich_seed.js').read_text().replace('__RICH_DATA__',json.dumps(json.loads((P/'example-data.json').read_text()),separators=(',',':')))
patches=[]
def patch(old,new):
 assert b[19].count(old)==1,old[:80]
 b[19]=b[19].replace(old,new,1);patches.append({'old':old,'new':new})
patch('function mkAtlas(){',seed+'\nfunction mkAtlas(){')
needle="w.components.reqs.blueprints=['bp:plan_joy'];\n  return w; }";assert needle in b[19];patch(needle,needle.replace('return w;','return addRichExample(w);'))
patch("function refreshPaths(){ if(!$('pBody')) return; renderPaths(); ['insAtlas','insConsole','insSync'].forEach(renderInspector); }","const PATH_REFRESH_CACHE=new Map();\nfunction refreshPaths(){ if(!$('pBody')) return; const run=(id,filters,render)=>{const el=$(id);if(!el?.closest('section')?.classList.contains('on'))return;const stamp=JSON.stringify([W.rev,LASTP&&LASTP.id,...filters]);if(PATH_REFRESH_CACHE.get(id)===stamp)return;render();PATH_REFRESH_CACHE.set(id,stamp);};run('pBody',[PMODE,$('pPre').value,$('pQ').value],renderPaths);['insAtlas','insConsole','insSync'].forEach(id=>run(id,[$(id+'F').value],()=>renderInspector(id))); }")
(P/'PATCHES.json').write_text(json.dumps(patches,indent=2))
out=base
for m,body in reversed(list(zip(ms,b))):out=out[:m.start(2)]+body+out[m.end(2):]
out=out.replace('Exp7 v15 experimental views candidate','Exp7 v16 rich synthetic example candidate')
out=out.replace('<section id="t-atlas">','<section id="t-atlas"><p class="muted" id="rich-example-note">Rich synthetic example: 10 choice groups, 50 named alternatives, and branching prerequisite chains. Explore Experimental Matrix, What-if, Dependencies and Paths. Initial picks are example state, not proposal history. One jreq link per item; needs gates can join selected branches.</p>',1)
(P/'exp7-demo-rich-example-v16-candidate.html').write_text(out)
manifest={'version':16,'sha256':hashlib.sha256(out.encode()).hexdigest(),'bytes':len(out.encode()),'inputV15':hashlib.sha256(base.encode()).hexdigest(),'changedScriptIndices':[i for i in range(len(b))if b[i]!=old[i]],'originalEngineAndRendererExact':all(b[i]==old[i]for i in range(len(b))if i!=19),'newAuditRecordsAtSeed':0,'scope':'fresh synthetic sample construction plus revision-cached visible path inspectors (no algorithm changes)'}
(P/'manifest.json').write_text(json.dumps(manifest,indent=2));print(json.dumps(manifest))
