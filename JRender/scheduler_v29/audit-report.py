# Independent post-run reconstruction from full fsynced event stream, no solver import.
from pathlib import Path
import json,collections
out={}
for name in ['train-native-audit.jsonl','train-long-native-audit.jsonl','heldout-native-audit.jsonl','long-native-audit.jsonl','replication-native-audit.jsonl']:
 if not Path(name).exists():continue
 totals=collections.Counter();origins=collections.Counter();components=collections.Counter();requests=[];prior={};ctx=None;byvariant={}
 for line in open(name):
  e=json.loads(line);typ=e['type']
  if typ=='request-start':
   key=(e['dataset'],e['variant'],e['seed']);resumed=False;base=prior.get(key,{})if resumed else {};ctx={'request':e['request'],'dataset':e['dataset'],'variant':e['variant'],'seed':e['seed'],'budgetMs':e['budgetMs'],'calls':0,'outer':0,'completed':0,'interrupted':0,'preBestInterrupted':0,'completedGains':0,'nativeEvents':0,'interruptedGains':0,'work':collections.Counter(),'originalBatchScenarios':0,'duplicatesEliminated':0,'beforeStats':base.get('stats',{}),'previous':base.get('objective'),'origins':collections.Counter(),'components':collections.Counter()}
  elif typ=='incumbent':
   if e.get('native'):
    ctx['nativeEvents']+=1;origin=e.get('candidateOrigin')or'unknown';ctx['origins'][origin]+=1
    if ctx['previous']is None:ctx['firstNativeUnknown']=e['objective']
    if ctx['previous']is not None:
     component=next((i for i,(a,b)in enumerate(zip(e['objective'],ctx['previous']))if a!=b),None)
     if component is not None:ctx['components'][['rank','preference','changedAppointments','displacement'][component]]+=1
   ctx['previous']=e['objective']
  elif typ=='native-call':
   if 'firstNativeUnknown'in ctx and e.get('before')is not None:
    first=ctx.pop('firstNativeUnknown');component=next((i for i,(a,b)in enumerate(zip(first,e['before']))if a!=b),None)
    if component is not None:ctx['components'][['rank','preference','changedAppointments','displacement'][component]]+=1
   ctx['originalBatchScenarios']+=e.get('originalBatchScenarios',e['stats'].get('offeredScenarios',0));ctx['duplicatesEliminated']+=e.get('exactDuplicateScenariosEliminated',0);ctx['work']['wallMs']+=e.get('wallMs',0);ctx['calls']+=1;ctx['outer']+=e['stats']['outerBestCalls'];done=e['receipt']['outerBestCompleted'];ctx['completed']+=done;ctx['interrupted']+=not done and bool(e['stats']['outerBestCalls']);ctx['preBestInterrupted']+=not done and not e['stats']['outerBestCalls'];ctx['completedGains']+=bool(done and e.get('before')is not None and e.get('after')is not None and e['after']<e['before'])
   ctx['interruptedGains']+=bool(not done and e.get('before')is not None and e.get('after')is not None and e['after']<e['before'])
   for k in ['offeredScenarios','nestedSimulatedBestCalls','actionValidateCalls','groupValidateCalls','globalObjectiveCalls','feasibleScenarioEvaluations','indexedReadinessCalls','readinessIndexBuilds','readinessIndexAppends']:ctx['work'][k]+=e['stats'].get(k,0)
  elif typ=='request-end':
   stats=e['stats'];base=ctx['beforeStats'];assert ctx['nativeEvents']==stats.get('nativeImprovements',0)-base.get('nativeImprovements',0),(name,ctx,'nativeeventmismatch')
   if ctx['variant']in('cache-only','v27','v28','v29'):
    for field,key in [('outerBestCalls','outer'),('completedBestCalls','completed'),('interruptedBestCalls','interrupted'),('interruptedBeforeBest','preBestInterrupted'),('completedBestImprovements','completedGains'),('interruptedBestImprovements','interruptedGains')]:assert stats.get(field,0)-base.get(field,0)==ctx[key],(name,field,ctx)
   if ctx['variant']=='v29':
    assert stats.get('originalBatchScenarios',0)-base.get('originalBatchScenarios',0)==ctx['originalBatchScenarios'];assert stats.get('duplicateScenariosEliminated',0)-base.get('duplicateScenariosEliminated',0)==ctx['duplicatesEliminated']
   ctx['work']=dict(ctx['work']);ctx['origins']=dict(ctx['origins']);ctx['components']=dict(ctx['components']);ctx.pop('beforeStats');ctx.pop('previous');requests.append(ctx);prior[(e['dataset'],e['variant'],e['seed'])]={'stats':stats,'objective':e.get('objective')}
   if ctx['seed']!=98:
    item=byvariant.setdefault(ctx['variant'],{'counts':collections.Counter(),'work':collections.Counter(),'origins':collections.Counter(),'components':collections.Counter()})
    for k in ['nativeEvents','completedGains','interruptedGains','calls','outer','completed','interrupted','preBestInterrupted']:item['counts'][k]+=ctx[k]
    item['work'].update(ctx['work']);item['origins'].update(ctx['origins']);item['components'].update(ctx['components'])
   if ctx['variant']=='v29'and ctx['seed']!=98:
    for k in ['nativeEvents','completedGains','calls','outer','completed','interrupted','preBestInterrupted']:totals[k]+=ctx[k]
    origins.update(ctx['origins']);components.update(ctx['components'])
   ctx=None
  elif typ=='error':raise AssertionError(e)
 assert ctx is None,'Incomplete final auditrequest'
 out[name]={'ok':True,'requests':len(requests),'measuredV29':dict(totals),'nativeOrigins':dict(origins),'decidingComponents':dict(components),'byVariant':byvariant,'requestChecks':requests}
Path('AUDIT_REPORT.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps({k:{x:v[x]for x in ['ok','requests','measuredV29','nativeOrigins','decidingComponents']}for k,v in out.items()},indent=2))
