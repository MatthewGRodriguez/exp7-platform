from pathlib import Path
import json,collections,statistics,math,datetime
out={'timeChicago':datetime.datetime.now().astimezone().isoformat()}
def compare(pairs):
 c=collections.Counter();details=[]
 for a,b in pairs:
  va=(a.get('neutral')or{}).get('valid',False);vb=(b.get('neutral')or{}).get('valid',False);oa=a.get('objective');ob=b.get('objective');result='both-no-valid'if not va and not vb else'win'if va and(not vb or oa<ob)else'loss'if vb and(not va or ob<oa)else'tie';c[result]+=1;details.append({'dataset':a['dataset'],'seed':a['seed'],'budgetMs':a['budgetMs'],'result':result,'v26objective':oa if va else None,'otherObjective':ob if vb else None,'v26valid':va,'otherValid':vb})
 return {'counts':dict(c),'details':details}
for phase in ['matched','long','replication']:
 p=Path(phase+'-results.json')
 if not p.exists():continue
 d=json.loads(p.read_text());rows=[r for r in d['rows']if r['phase']=='measured'];variants=sorted({r['variant']for r in rows});lookup={(r['dataset'],r['budgetMs'],r['seed'],r['variant']):r for r in rows};new=[r for r in rows if r['variant']=='v26'];stats={}
 for v in variants:
  rr=[r for r in rows if r['variant']==v];stats[v]={'n':len(rr),'valid':sum((r.get('neutral')or{}).get('valid',False)for r in rr),'errors':[r.get('error')for r in rr if r.get('error')],'maxOverrunMs':max(r['overrunMs']for r in rr),'maxRpcWallOverrunMs':max(max(0,r['rpcMs']-r['budgetMs'])for r in rr),'rpcMedianMs':statistics.median(r['rpcMs']for r in rr),'maxBuildMs':max(r.get('buildMs',0)for r in rr),'maxScoreRecheckMs':max(r.get('scoreCheckMs',0)for r in rr),'pipelineTimeToValidDefinition':'constructorMs is upperbound for sharedpipeline validseed certificate; Java firstFeasibleMs is optimizer-local, not crosssolver time-to-valid','seedMsMedian':statistics.median(r['constructorMs']for r in rr),'nativeImprovementEvents':sum((r.get('stats')or{}).get('nativeImprovements',0)for r in rr)}
 out[phase]={'measured':len(rows),'warmup':len(d['rows'])-len(rows),'stats':stats,'sampledPeakRssKiB':d['sampledPeakRssKiB'],'comparisons':{v:compare([(r,lookup[r['dataset'],r['budgetMs'],r['seed'],v])for r in new])for v in variants if v!='v26'},'rows':[{k:r.get(k)for k in ['dataset','budgetMs','seed','variant','objective','seedObjective','constructorMs','totalSolveMs','overrunMs','stats','status']}for r in rows]}
 if 'cache-only'in variants:
  cc=[r for r in rows if r['variant']=='cache-only'];out[phase]['cacheOnlyComparisons']={v:compare([(r,lookup[r['dataset'],r['budgetMs'],r['seed'],v])for r in cc])for v in ['v25','timefold-dla','timefold-ruin-la']}
 if phase=='replication':
  dist=[]
  for v in variants:
   rr=[r for r in rows if r['variant']==v];times=sorted(r['totalSolveMs']for r in rr);ttf=sorted(r['constructorMs']for r in rr if(r.get('neutral')or{}).get('valid'));dist.append({'variant':v,'n':len(rr),'totalSolveP50Ms':statistics.median(times),'totalSolveP95NearestRankMs':times[math.ceil(.95*len(times))-1],'validSeedUpperBoundP50Ms':statistics.median(ttf)if ttf else None,'qualityVectors':[r['objective']for r in rr],'samplesMs':times})
  out[phase]['empiricalDistributions']=dist
p=Path('native-profile-results.json')
if p.exists():
 d=json.loads(p.read_text());out['nativeProfile']={}
 for id in {r['dataset']for r in d['rows']}:
  out['nativeProfile'][id]={}
  for flag in[False,True]:
   rr=[r for r in d['rows']if r['dataset']==id and r['phase']=='measured'and r['indexedReadiness']==flag];out['nativeProfile'][id][str(flag)]={'n':len(rr),'complete':sum(r['complete']for r in rr),'medianMs':statistics.median(r['ms']for r in rr),'actionValidateCalls':[r['stats']['actionValidateCalls']for r in rr],'nestedCalls':[r['stats']['nestedSimulatedBestCalls']for r in rr],'objectives':[r['objective']for r in rr]}
Path('SUMMARY.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps({phase:{'comparisons':{k:v['counts']for k,v in d.get('comparisons',{}).items()},'stats':d.get('stats')}for phase,d in out.items()if isinstance(d,dict)},indent=2))
