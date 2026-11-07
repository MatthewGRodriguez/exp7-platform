import json,collections,sys
from pathlib import Path
def analyze(root,phases):
 data=[json.loads((root/(p+'-results.json')).read_text()) for p in phases];rows=sum((d['rows'] for d in data),[]);measured=[r for r in rows if r['phase']=='measured'];groups=collections.defaultdict(dict)
 for r in measured:groups[(r['dataset'],r['budgetMs'],r['seed'])][r['variant']]=r
 compare={}
 for opponent in ['v31','v32-coverage','timefold-cohort-dla-2','timefold-dla','timefold-ruin-la']:
  c=collections.Counter();byfamily=collections.defaultdict(collections.Counter);common=0
  for key,g in groups.items():
   if 'v32' not in g or opponent not in g:continue
   a,b=g['v32'],g[opponent]
   if a['commonFailure'] or b['commonFailure']:common+=1;continue
   assert a['seedSHA256']==b['seedSHA256'] and a['commonPrefixCostMs']==b['commonPrefixCostMs']
   label='W' if a['objective']<b['objective'] else 'T' if a['objective']==b['objective'] else 'L';c[label]+=1;byfamily[key[0]][label]+=1
  compare[opponent]={'validSameSeedWLT':dict(c),'commonFeasibilityFailuresExcluded':common,'perFamily':{k:dict(v) for k,v in byfamily.items()}}
 native=[r for r in measured if r['variant']=='v32'];stats=lambda r:(r.get('server') or {}).get('stats',{});work={k:sum(stats(r).get(k,0) for r in native) for k in ['workspaceBestStarted','workspaceBestCompleted','workspaceBestInterrupted','workspaceProbes','generatedWorkspaceFactors','selectedWorkspaceFactors','rootSeeds','rootTasksVisited','calendarAttempts','outerStarted','outerCompleted','outerInterrupted','nativeImprovedGoals','fixedRootCandidatesPruned','provenUnsupportedRoots','truncatedTaskChoices']};domain={k:sum(stats(r).get('domains',{}).get(k,0) for r in native) for k in ['assessments','assessedValid','assessedInvalid','assessmentsInterrupted','binarySupportChecks','supportBuildStarted','supportBuildCompleted','supportBuildInterrupted','supportCacheHits','supportCandidatesPruned']};reason=collections.Counter()
 for r in native:reason.update(stats(r).get('domains',{}).get('reasonCounts',{}))
 improved=[r for r in native if r['complete'] and r['seedObjective'] and r['objective']<r['seedObjective']];component=collections.Counter()
 for r in improved:
  component[next(['rank','preference','changedAppointments','displacementMinutes'][i] for i in range(4) if r['objective'][i]!=r['seedObjective'][i])]+=1
 cells=[]
 for r in measured:
  ev=[e for e in r['audit']['events'] if e.get('native')];cells.append({k:r.get(k) for k in ['dataset','variant','seed','budgetMs','objective','seedObjective','seedSHA256','commonPrefixCostMs','commonFailure','certifiedAtMs','apiResponseOverrunMs','cleanupOverrunMs','error']}|{'firstNativeGainMs':ev[0]['certifiedAtMs'] if ev else None,'nativePublicImprovements':len(ev),'anytime':r['audit']['events'],'stats':stats(r),'discardedLate':r['audit']['rejectedLate']})
 return{'measuredRows':len(measured),'warmupRows':len(rows)-len(measured),'nativeCells':len(native),'comparisons':compare,'nativeWork':work,'domainWork':domain,'overlappingFullAssessmentReasons':dict(reason),'publicNativeImprovedCells':len(improved),'decidingComponentsVsSeed':dict(component),'measuredFailures':[x for x in cells if x['commonFailure'] or x['error']],'warmupFailures':[{'dataset':r['dataset'],'variant':r['variant'],'seed':r['seed'],'objective':r['objective'],'error':r.get('error')} for r in rows if r['phase']=='warmup' and (not r['complete'] or r.get('error'))],'maxApiOverrunMs':max(r['apiResponseOverrunMs'] for r in measured),'maxCleanupOverrunMs':max(r['cleanupOverrunMs'] for r in measured),'startupOutsidePipelineMs':{p:d['startupOutsidePipelineMs'] for p,d in zip(phases,data)},'sampledPeakRssKiB':{p:d['sampledPeakRssKiB'] for p,d in zip(phases,data)},'cells':cells}
final=analyze(Path('.'),['finalshort','finalmedium','finallong']);prototype=analyze(Path('pre-audit-fix'),['ablation','medium','long']);Path('SUMMARY.json').write_text(json.dumps({'finalSource':final,'prototypeSource_NOT_FINAL':prototype,'classification':'ALL families observed/training. Final-source results never merged with prototype. Four30s seeds on each revision; strong RR tested prototype only, DLA+selected frozen actual Timefold tested final. No universal or promotion claim.'},indent=2))
md='# ALL objective vectors, explicitly separated source revisions\n\n'
for name,d in [('FINAL SOURCE',final),('PROTOTYPE pre-audit-fix (NOT FINAL SOURCE)',prototype)]:
 md+='## '+name+'\n|family|ms|seed|arm|objective|live seed|first native gain ms|\n|---|---:|---:|---|---|---|---:|\n'
 for c in d['cells']:md+=f"|{c['dataset']}|{c['budgetMs']}|{c['seed']}|{c['variant']}|{c['objective']}|{c['seedObjective']}|{c['firstNativeGainMs']}|\n"
Path('ALL_COMPARISONS.md').write_text(md)
print(json.dumps({k:v for k,v in final.items() if k not in ['cells','warmupFailures','startupOutsidePipelineMs','sampledPeakRssKiB']},indent=2))
