import json,collections,sys
from pathlib import Path
phase=sys.argv[1];data=json.loads(Path(phase+'-results.json').read_text());rows=data['rows'];measured=[r for r in rows if r['phase']=='measured'];key=lambda r:(r['dataset'],r['budgetMs'],r['seed']);groups=collections.defaultdict(dict)
for r in measured:groups[key(r)][r['variant']]=r
names=['rank','preference','changedAppointments','displacementMinutes']
def cmp(a,b):
 if a is None:return 0 if b is None else 1
 if b is None:return -1
 return (a>b)-(a<b)
summary={'phase':phase,'rows':len(rows),'measuredRows':len(measured),'warmupFailures':[{'dataset':r['dataset'],'variant':r['variant'],'error':r.get('error'),'objective':r['objective']} for r in rows if r['phase']=='warmup' and not r['complete']],'comparisons':{},'allCells':[],'sourceFreeze':json.loads(Path('FREEZE.json').read_text()),'initializationOutsidePipelineMs':data['startupOutsidePipelineMs'],'sampledPeakRssKiB':data['sampledPeakRssKiB']}
for opponent in ['constructor','v30','timefold-cohort-dla-2','timefold-dla','timefold-ruin-la']:
 z=collections.Counter();paired=collections.Counter();unmatched=[]
 for k,g in groups.items():
  if 'v31' not in g or opponent not in g:continue
  a,b=g['v31'],g[opponent];result=['W','T','L'][cmp(a['objective'],b['objective'])+1] if False else ('W' if cmp(a['objective'],b['objective'])<0 else 'L' if cmp(a['objective'],b['objective'])>0 else 'T');z[result]+=1
  if a.get('seedSHA256')==b.get('seedSHA256') and a.get('seedObjective') is not None and b.get('seedObjective') is not None:paired[result]+=1
  else:unmatched.append({'cell':k,'v31Seed':a.get('seedObjective'),'opponentSeed':b.get('seedObjective')})
 summary['comparisons'][opponent]={'pipelineWLT':dict(z),'matchedLiveSeedWLT':dict(paired),'unmatched':unmatched}
for r in measured:
 st=(r.get('server') or {}).get('stats',{});ev=r['audit']['events'];native=[e for e in ev if e.get('native') and e['source'].startswith('v31')];v=r['objective'];s=r.get('seedObjective');component=next((names[i] for i in range(4) if v and s and v[i]!=s[i]),None)
 summary['allCells'].append({'dataset':r['dataset'],'budgetMs':r['budgetMs'],'seed':r['seed'],'variant':r['variant'],'objective':v,'seedObjective':s,'decidingComponentVsSeed':component,'seedSHA256':r.get('seedSHA256'),'sameLiveSeed':r.get('sameLiveSeed'),'nativePublicImprovements':len(native),'timeToValidMs':ev[0]['certifiedAtMs'] if ev else None,'anytime':ev,'certifiedAtMs':r['certifiedAtMs'],'apiOverrunMs':r['apiResponseOverrunMs'],'cleanupOverrunMs':r['cleanupOverrunMs'],'discardedLate':r['audit']['rejectedLate'],'stats':st,'error':r.get('error')})
summary['nativeTotals']={k:sum((r.get('server') or {}).get('stats',{}).get(k,0) for r in measured if r['variant']=='v31') for k in ['workspaceBestStarted','workspaceBestCompleted','workspaceBestInterrupted','workspaceProbes','selectedWorkspaceFactors','generatedWorkspaceFactors','rootSeeds','calendarAttempts','outerStarted','outerCompleted','outerInterrupted','nestedStarted','nestedCompleted','nativeImprovedGoals','invalidDeltas']};summary['failures']=[x for x in summary['allCells'] if x['objective'] is None or x['error']];summary['nativeImprovedCells']=sum(c['decidingComponentVsSeed'] is not None and c['objective']<c['seedObjective'] for c in summary['allCells'] if c['variant']=='v31');summary['maxApiOverrunMs']=max(r['apiResponseOverrunMs'] for r in measured);summary['maxCleanupOverrunMs']=max(r['cleanupOverrunMs'] for r in measured)
Path(phase+'-SUMMARY.json').write_text(json.dumps(summary,indent=2));print(json.dumps({k:v for k,v in summary.items() if k not in ['sourceFreeze','allCells']},indent=2))
