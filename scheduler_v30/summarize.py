from pathlib import Path
import json,collections,statistics,math
x=json.load(open('prototype-results.json'));rows=[r for r in x['rows']if r['phase']=='measured'];warm=[r for r in x['rows']if r['phase']=='warmup'];variants=sorted({r['variant']for r in rows});lookup={(r['dataset'],r['budgetMs'],r['seed'],r['variant']):r for r in rows};counts={};details=[]
for v in variants:
 if v=='v30':continue
 c=collections.Counter()
 for r in [r for r in rows if r['variant']=='v30']:
  q=lookup[r['dataset'],r['budgetMs'],r['seed'],v];matched=r.get('seedSHA256')==q.get('seedSHA256');result='both-no-valid'if not r['complete']and not q['complete']else'win'if r['complete']and(not q['complete']or r['objective']<q['objective'])else'loss'if q['complete']and(not r['complete']or q['objective']<r['objective'])else'tie';c[result]+=1;details.append({'family':r['dataset'],'ms':r['budgetMs'],'seed':r['seed'],'other':v,'result':result,'sameSeed':matched,'v30':r['objective'],'otherObjective':q['objective']})
 counts[v]=dict(c)
stats={}
for v in variants:
 rr=[r for r in rows if r['variant']==v];native=v=='v30';vals=lambda f:[r[f]for r in rr if r.get(f)is not None];stats[v]={'n':len(rr),'valid':sum(r['complete']for r in rr),'errors':[r['error']for r in rr if r['error']],'seedRetained':sum(r['objective']==r.get('seedObjective')for r in rr),'improvedSeed':sum(r['objective']is not None and r.get('seedObjective')is not None and r['objective']<r['seedObjective']for r in rr),'maxApiOverrunMs':max(vals('apiResponseOverrunMs')),'maxCleanupOverrunMs':max(vals('cleanupOverrunMs')),'nativeEligibleEvents':sum(sum(e['native']for e in r['audit']['events'])for r in rr),'latePackets':sum(r['audit']['late']for r in rr),'lateBetter':sum(r['audit']['lateBetter']for r in rr),'invalidBetter':sum(r['audit']['invalid']for r in rr),'nativeCompileMs':sum((r.get('server')or{}).get('nativeCompileMs',0)for r in rr)}
 fields=['validateCalls','deltaEvaluations','invalidDeltas','unaryChecks','dependencyChecks','slotUpdates','chunksCopied','objectiveDeltaTasks','outerStarted','outerCompleted','outerInterrupted','nestedStarted','nestedCompleted','committedTransactions','versionsCreated','generatedEdits','batches','generationInterrupted','actionValidateCalls','nestedSimulatedBestCalls','outerBestCalls']
 stats[v]['work']={f:sum((r.get('server')or{}).get('stats',{}).get(f,0)for r in rr)for f in fields};stats[v]['maxResidentVersions']=max((r.get('server')or{}).get('stats',{}).get('maxResidentVersions',0)for r in rr)
 for f in ['seedEndMs','apiResponseMs','checkpointPublishedAtMs']:
  q=sorted(vals(f));stats[v][f]={'n':len(q),'p50':statistics.median(q)if q else None,'p95':q[math.ceil(.95*len(q))-1]if len(q)>=10 else None}
cost=json.load(open('COST_ABLATION.json'));cg={}
for r in cost['rows']:
 if r['warmup']:continue
 cg.setdefault(r['model'],[]).append(r)
costSummary={k:{'n':len(rr),'nativeInitMedianMs':statistics.median(r['nativeInitMs']for r in rr),'nativeBestMedianMs':statistics.median(r['nativeBestMs']for r in rr),'nativeTotalMedianMs':statistics.median(r['nativeTotalMs']for r in rr),'referenceMedianMs':statistics.median(r['referenceMs']for r in rr),'allReferenceCompleted':all(r['referenceCompleted']for r in rr)}for k,rr in cg.items()}
out={'kind':'Prototype observed/TRAINING comparison, NOT fresh heldout conclusion','measured':len(rows),'valid':sum(r['complete']for r in rows),'warmups':len(warm),'warmupUnknownOrErrors':[{'model':r['dataset'],'variant':r['variant'],'error':r['error']}for r in warm if not r['complete']or r['error']],'comparisons':counts,'details':details,'stats':stats,'cost':costSummary,'startupOutsidePipelineMs':x['startupOutsidePipelineMs'],'sampledPeakRssKiB':x['sampledPeakRssKiB']};Path('SUMMARY.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps(out,indent=2))
