from pathlib import Path
import re,hashlib,json
P=Path(__file__).parent
base=(P/'accepted-light-v14.html').read_text();assert hashlib.sha256(base.encode()).hexdigest()=='019f0dcdf84b28663aa4110387384fb9f9a7f0aac89ec5114e972da69fce9763'
ms=list(re.finditer(r'<script\b([^>]*)>([\s\S]*?)</script>',base,re.I));old=[m[2]for m in ms];b=old[:]
def rep(i,a,z):
 assert a in b[i],(i,a);b[i]=b[i].replace(a,z)
rep(15,"if(k==='rect') b.rect", "if(k==='path') b.path(it[1],it[2]); else if(k==='rect') b.rect")
rep(18,"['about','About']", "['xmatrix','Experimental: Matrix'],['xdelta','Experimental: What-if'],['xgraph','Experimental: Dependencies'],['xaudit','Experimental: Timeline'],['about','About']")
rep(18,"return {ok:true,errors:[],graph,fn:ref=>", "return {ok:true,errors:[],graph,fields:Object.values(F),context:ctx,row,fn:ref=>")
rep(18,"notePaths(p,r); renderAtlas(); renderLog(); refreshPaths(); renderViews(); return ent;", "window.Exp7Audit.capture(W,p,r,before,{scope:'live',source:src,liveSeq:pseq}); notePaths(p,r); renderAtlas(); renderLog(); refreshPaths(); renderViews(); window.Exp7ExperimentalHooks?.changed('proposal'); return ent;")
rep(18,"function resetSync(){ WR=","function resetSync(){ window.Exp7Audit.epoch++; WR=")
rep(18,"res.push({e,r:P.check(A,p)});", "const before=JSON.stringify(A),r=P.check(A,p); res.push({e,r}); window.Exp7Audit.capture(A,p,r,before,{scope:'replica:'+w,source:'actual segment replay observation',segmentTimestamp:sg.ts});")
rep(18,"window.exp7=Object.assign(window.exp7,{W:()=>W,submit,LOG});", "window.exp7=Object.assign(window.exp7,{W:()=>W,submit,LOG}); window.Exp7ExperimentalBridge={scorer,bestRank,rank,selectedAlt,startRuntime,planRisk,flagsOf,scoreSource:()=>L.print(AST),scoreStatement:()=>scoreStmt,engine:X6};")
out=base
for m,body in reversed(list(zip(ms,b))):out=out[:m.start(2)]+body+out[m.end(2):]
forms=(P/'hosts.html').read_text();out=out.replace('</main>',forms+'\n</main>')
# audit is available before original controller boot; experiments run after its exported bridge.
needle='<script>'+b[18];assert needle in out
out=out.replace(needle,'<script>'+(P/'audit.js').read_text()+'</script>\n'+needle,1)
out=out.replace('</body>', '<script>'+(P/'experiments.js').read_text().replace('</script','<\\/script')+'</script>\n</body>')
out=out.replace('Exp7 light v14 candidate','Exp7 v15 experimental views candidate').replace('nav{display:flex;','nav{display:flex;flex-wrap:wrap;')
(P/'exp7-demo-four-views-v15-candidate.html').write_text(out)
manifest={'version':15,'sha256':hashlib.sha256(out.encode()).hexdigest(),'bytes':len(out.encode()),'baselineV14':hashlib.sha256(base.encode()).hexdigest(),'unchangedOriginalScriptIndices':[i for i in range(len(b))if b[i]==old[i]],'changedOriginalScripts':[15,18],'originalEngineScripts0through7Exact':all(b[i]==old[i]for i in range(8)),'wasmFontExact':all(b[i]==old[i]for i in [11,12,13]),'WASI':False,'Boa':False}
(P/'manifest.json').write_text(json.dumps(manifest,indent=2));print(json.dumps(manifest))
