from pathlib import Path
import json,collections,statistics,math,datetime
out={'timeChicago':datetime.datetime.now().astimezone().isoformat(),'warning':'Strict PRE-CUTOFF independent certificate/public checkpoint eligibility, not hard-real-time response guarantee. Public API response and cleanup separated; all overruns retained.'}
for phase in ['train','train-long','heldout','long','replication']:
 p=Path(phase+'-results.json')
 if not p.exists():continue
 d=json.loads(p.read_text());rows=[r for r in d['rows']if r['phase']=='measured'];warm=[r for r in d['rows']if r['phase']=='warmup'];lookup={(r['dataset'],r['budgetMs'],r['seed'],r['variant']):r for r in rows};stats={};variants=sorted({r['variant']for r in rows})
 for variant in variants:
  rr=[r for r in rows if r['variant']==variant];ev=[(r,e)for r in rr for e in r['audit']['events']if e['native']];orig=collections.Counter(e['candidateOrigin']or'final-origin-unavailable'for r,e in ev);components=collections.Counter()
  for r in rr:
   prev=None
   for e in r['audit']['events']:
    if e['native']and prev is not None:
     i=next((i for i,(x,y)in enumerate(zip(e['objective'],prev))if x!=y),None)
     if i is not None:components[['rank','preference','movements','displacement'][i]]+=1
    prev=e['objective']
  stats[variant]={'n':len(rr),'validByCutoff':sum(r['complete']for r in rr),'errors':[{'dataset':r['dataset'],'budgetMs':r['budgetMs'],'seed':r['seed'],'error':r['error']}for r in rr if r['error']],'sameLiveSeedFalse':sum(r.get('sameLiveSeed')is False for r in rr),'maxApiResponseOverrunMs':max(r['apiResponseOverrunMs']for r in rr),'apiResponseOverrunCount':sum(r['apiResponseOverrunMs']>0 for r in rr),'maxCleanupOverrunMs':max(r['cleanupOverrunMs']for r in rr),'latePackets':sum(r['audit']['late']for r in rr),'lateClaimedBetterPackets':sum(r['audit']['lateBetter']for r in rr),'invalidBetterRejected':sum(r['audit']['invalid']for r in rr),'acceptedNativeGains':len(ev),'acceptedNativeOrigins':dict(orig),'acceptedNativeDecidingComponents':dict(components),'serverNativeEventsIncludingLate':sum((r.get('server')or{}).get('stats',{}).get('nativeImprovements',0)for r in rr),'seedEndMedianMs':statistics.median(r['seedEndMs']for r in rr if r['seedEndMs']is not None),'broadReconstructionAttempts':sum((r.get('server')or{}).get('stats',{}).get('broadReconstructionAttempts',0)for r in rr)if variant in ['v27','v28','v29']else None,'broadReconstructionMs':sum((r.get('server')or{}).get('stats',{}).get('broadReconstructionMs',0)for r in rr)if variant in ['v27','v28','v29']else None,'repackAttempts':sum((r.get('server')or{}).get('stats',{}).get('repackAttempts',0)for r in rr),'repackComplete':sum((r.get('server')or{}).get('stats',{}).get('repackComplete',0)for r in rr),'repackGeneratorMs':sum((r.get('server')or{}).get('stats',{}).get('repackGeneratorMs',0)for r in rr)}
  for field in ['generated','evaluatedScenarios','maxResidentCandidates','outerBestCalls','nestedSimulatedBestCalls','actionValidateCalls','globalObjectiveCalls','indexedReadinessCalls','upstreamAttempts','upstreamChoiceRounds','upstreamParentSwitches','upstreamSiblingSwitches','upstreamBeneficiarySwitches','upstreamOscillations','upstreamComplete','upstreamChangedOptions','freeCompetitorOptionSwitches','duplicateScenariosEliminated','originalBatchScenarios','maxOfferedCandidates']:
   values=[(r.get('server')or{}).get('stats',{}).get(field,0)for r in rr];stats[variant][field]=max(values,default=0)if field in ['maxResidentCandidates','maxOfferedCandidates']else sum(x or 0 for x in values)
  stats[variant]['seedRetained']=sum(r['complete']and r['objective']==r.get('seedObjective')for r in rr)
  stats[variant]['improvedCommonSeed']=sum(r['complete']and r.get('seedObjective')is not None and r['objective']<r['seedObjective']for r in rr)
  for field in ['apiResponseMs','apiResponseOverrunMs','checkpointPublishedAtMs','seedEndMs']:
   vals=sorted(r[field]for r in rr if r.get(field)is not None);stats[variant][field+'Distribution']={'n':len(vals),'median':statistics.median(vals)if vals else None,'p95':vals[max(0,math.ceil(len(vals)*.95)-1)]if len(vals)>=10 else None,'samples':vals}
  stats[variant]['coordinatedMoveWork']={field:sum((r.get('server')or{}).get('coordinatedMoveWork',{}).get(field,0)for r in rr)for field in ['attempted','complete','executeInvocations','choiceRounds','changedEntitiesGenerated','failed','generationMs']}
 comparisons={}
 for v in variants:
  if v=='v29':continue
  counts=collections.Counter();details=[]
  for a in [r for r in rows if r['variant']=='v29']:
   b=lookup[a['dataset'],a['budgetMs'],a['seed'],v];matched=a.get('seedSHA256')==b.get('seedSHA256');result='both-no-valid'if not a['complete']and not b['complete']else'win'if a['complete']and(not b['complete']or a['objective']<b['objective'])else'loss'if b['complete']and(not a['complete']or b['objective']<a['objective'])else'tie';counts[result]+=1;details.append({'dataset':a['dataset'],'budgetMs':a['budgetMs'],'seed':a['seed'],'result':result,'sameSeed':matched,'v29':a['objective'],'other':b['objective'],'v29PublishedMs':a['checkpointPublishedAtMs'],'otherPublishedMs':b['checkpointPublishedAtMs']})
  comparisons[v]={'pipelineCounts':dict(counts),'sameSeedMatchedCounts':dict(collections.Counter(x['result']for x in details if x['sameSeed'])),'unmatched':sum(not x['sameSeed']for x in details),'details':details}
 out[phase]={'rows':len(rows),'warmup':len(warm),'warmupValid':sum(r['complete']for r in warm),'warmupFailures':[{'dataset':r['dataset'],'variant':r['variant'],'objective':r['objective'],'error':r['error']}for r in warm if not r['complete']or r['error']],'comparisons':comparisons,'stats':stats,'startupOutsidePipelineMs':d['startupOutsidePipelineMs'],'sampledPeakRssKiB':d['sampledPeakRssKiB'],'allRows':[{k:r.get(k)for k in ['dataset','budgetMs','seed','variant','objective','seedObjective','complete','certifiedAtMs','checkpointPublishedAtMs','apiResponseMs','apiResponseOverrunMs','cleanupMs','cleanupOverrunMs','sameLiveSeed','seedSHA256','guardMs','audit','error']}for r in rows]}
Path('SUMMARY.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps({p:{'comparisons':{v:d['pipelineCounts']for v,d in x.get('comparisons',{}).items()},'stats':x.get('stats')}for p,x in out.items()if isinstance(x,dict)},indent=2))
