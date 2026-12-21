from pathlib import Path
import json,collections,statistics,hashlib,datetime
out={'generatedChicago':datetime.datetime.now().astimezone().isoformat()};datasets={m['id']:m for m in json.loads(Path('bench-data.json').read_text())}
def comparison(pairs):
 c=collections.Counter();details=[]
 for a,b in pairs:
  va=(a.get('neutral')or{}).get('valid',False);vb=(b.get('neutral')or{}).get('valid',False);oa=(a.get('neutral')or{}).get('objective');ob=(b.get('neutral')or{}).get('objective')
  result='both-no-valid'if not va and not vb else'win'if va and(not vb or oa<ob)else'loss'if vb and(not va or ob<oa)else'tie';c[result]+=1
  details.append({'dataset':a['dataset'],'seed':a['seed'],'budgetMs':a.get('cumulativeBudget',a['budgetMs']),'result':result,'v25valid':va,'otherValid':vb,'v25objective':oa if va else None,'otherObjective':ob if vb else None})
 return {'counts':dict(c),'details':details}
for phase in ['bench','strong','replication']:
 f=Path(phase+'-results.json')
 if not f.exists():continue
 rows=json.loads(f.read_text())['rows'];measured=[r for r in rows if r['phase']=='measured'];lookup={(r['dataset'],r['seed'],r['budgetMs'],r['variant']):r for r in measured};v25=[r for r in measured if r['variant']=='v25'];variants=sorted(set(r['variant']for r in measured));summary={}
 for v in variants:
  rr=[r for r in measured if r['variant']==v];times=[r['solveMs']for r in rr if r.get('solveMs')is not None];ttf=[r['firstFeasibleMs']for r in rr if (r.get('neutral')or{}).get('valid',False)and r.get('firstFeasibleMs')is not None]
  summary[v]={'n':len(rr),'valid':sum((r.get('neutral')or{}).get('valid',False)for r in rr),'invalidAssigned':sum(not (r.get('neutral')or{}).get('valid',False)and (r.get('neutral')or{}).get('complete',False)for r in rr),'unscheduled':sum(not (r.get('neutral')or{}).get('complete',False)for r in rr),'errors':[{'dataset':r['dataset'],'seed':r['seed'],'error':r['error'],'rpcMs':r.get('rpcMs')}for r in rr if r.get('error')],'solveMedianMs':statistics.median(times)if times else None,'solveMaxMs':max(times)if times else None,'maxOverrunMs':max([max(0,r['solveMs']-r['budgetMs'])for r in rr if r.get('solveMs')is not None]or[0]),'firstFeasibleMedianMs':statistics.median(ttf)if ttf else None,'firstFeasibleMaxMs':max(ttf)if ttf else None}
 out[phase]={'measured':len(measured),'discardedWarmups':len(rows)-len(measured),'variants':summary,'comparisons':{v:comparison([(r,lookup[r['dataset'],r['seed'],r['budgetMs'],v])for r in v25])for v in variants if v!='v25'}}
if 'replication'in out:
 rows=[r for r in json.loads(Path('replication-results.json').read_text())['rows']if r['phase']=='measured'];dist=[]
 for id in sorted(set(r['dataset']for r in rows)):
  for variant in sorted(set(r['variant']for r in rows)):
   rr=[r for r in rows if r['dataset']==id and r['variant']==variant];times=sorted(r['solveMs']for r in rr if r.get('solveMs')is not None);ttf=sorted(r['firstFeasibleMs']for r in rr if(r.get('neutral')or{}).get('valid')and r.get('firstFeasibleMs')is not None)
   def quant(x):
    import math
    return {'n':len(x),'p50':statistics.median(x),'p95NearestRank':x[math.ceil(.95*len(x))-1],'samples':x}if x else None
   dist.append({'dataset':id,'variant':variant,'valid':sum((r.get('neutral')or{}).get('valid',False)for r in rr),'n':len(rr),'solveMs':quant(times),'validRunFirstFeasibleMs':quant(ttf),'qualityVectors':[r.get('objective')if(r.get('neutral')or{}).get('valid')else None for r in rr]})
 out['replication']['distributions']=dist
f=Path('long-results.json')
if f.exists():
 d=json.loads(f.read_text());rows=d['rows'];final=[r for r in rows if r.get('cumulativeBudget')==30000 or r.get('kind')in['constructor-only','timefold-continuous30s']];lookup={(r['dataset'],r['seed'],r['variant']):r for r in final};rr=[r for r in final if r['variant']=='v25'];out['long']={'finalOutputs':len(final),'finalValid':sum((r.get('neutral')or{}).get('valid',False)for r in final),'sampledPeakRssKiB':d['sampledPeakRssKiB'],'comparisons':{v:comparison([(r,lookup[r['dataset'],r['seed'],v])for r in rr])for v in ['constructor','v24','timefold-dla']},'finalRows':[{k:r.get(k)for k in ['dataset','seed','variant','objective','hard','firstFeasibleMs','solveMs','totalSolve','totalRpc','stats','neutral']}for r in final]}
sf=Path('scale-results.json')
if sf.exists():
 d=json.loads(sf.read_text());final=[r for r in d['rows']if r.get('cumulativeBudget')==30000 or r.get('kind')in['constructor-only','timefold-continuous30s']];lookup={(r['dataset'],r['seed'],r['variant']):r for r in final};rr=[r for r in final if r['variant']=='v25'];out['scale']={'finalOutputs':len(final),'finalValid':sum((r.get('neutral')or{}).get('valid',False)for r in final),'sampledPeakRssKiB':d['sampledPeakRssKiB'],'comparisons':{v:comparison([(r,lookup[r['dataset'],r['seed'],v])for r in rr])for v in ['constructor','v24','timefold-dla']},'finalRows':[{k:r.get(k)for k in ['dataset','seed','variant','objective','hard','firstFeasibleMs','solveMs','totalSolve','totalRpc','stats','neutral']}for r in final]}
sh=Path('shared-results.json')
if sh.exists():
 d=json.loads(sh.read_text());rr=[r for r in d['rows']if r['phase']=='measured'];lookup={(r['dataset'],r['seed'],r['variant']):r for r in rr};native=[r for r in rr if r['variant']=='v25'];out['shared']={'measured':len(rr),'warmups':len(d['rows'])-len(rr),'valid':sum(r['neutral']['valid']for r in rr),'comparisons':{v:comparison([(r,lookup[r['dataset'],r['seed'],v])for r in native])for v in ['timefold-dla','timefold-ruin-la']},'rows':[{k:r.get(k)for k in ['dataset','seed','variant','objective','seedObjective','constructorMs','totalSolveMs','stats']}for r in rr]}
 for id in set(r['dataset']for r in rr):
  for seed in [0,1]:
   group=[r for r in rr if r['dataset']==id and r['seed']==seed];assert all(r['seedAssign']==group[0]['seedAssign']for r in group),'shared seed mismatch'
 out['shared']['exactSeedEqualityVerified']=True
# Independent input-only aggregate-resource necessary-bound diagnostics.
proofs=[]
for id,m in datasets.items():
 group=[k for k in m['resources']if k!='person'];start=min(w[0]for t in m['tasks']for w in t['windows']);end=max(min((t.get('deadline')or m['horizon'][1]),max(w[1]for w in t['windows']))for t in m['tasks']);work=sum(min(sum(o['resources'].get(k,0)*o['duration']for k in group)for o in t['options'])for t in m['tasks']);cap=sum(r['capacity']*sum(max(0,min(b,end)-max(a,start))/60000 for a,b in r['availability'])for k,r in m['resources'].items()if k in group)
 if work>cap:proofs.append({'dataset':id,'resources':group,'requiredMinResourceMinutes':work,'availableResourceMinutes':cap,'conclusion':'infeasible-proven BY INDEPENDENT aggregate work necessity only; not solver timeout proof; case retained in matrix'})
out['independentInfeasibleProofs']=proofs;out['qualityPolicy']='Feasibility first; compare exact lex ONLY if valid. Both-no-valid not tie; timeouts not infeasibility. Constructor ablation stops at first valid, not full-budget optimizer. No p95 from two seeds. Original engine unchanged.'
Path('SUMMARY.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps({k:v for k,v in out.items()if k!='long'},indent=2))
