from pathlib import Path
import json,datetime
P=Path(__file__).parent
out={"atCST":datetime.datetime.now().astimezone().isoformat(),"rounds":{},"scope":"Observed-family exact resource-event-range validation representation only; audited native pipeline vs JVM candidate-nonaudited pipeline, not isolated algorithm speed. Warm LIVE sharedprefix actual charge identical, no repeated physicalcoldpipeline. All losses retained."}
keys=['dataset','phase','variant','seed','budgetMs','objective','seedObjective','seedSHA256','commonPrefixCostMs','complete','error','commonFailure','certifiedAtMs','checkpointPublishedAtMs','apiResponseMs','apiResponseOverrunMs','cleanupMs','cleanupOverrunMs']
for sub in ['live-001','live-repeat-001']:
 d=json.loads((P/'runs'/sub/'LIVE_BENCH.json').read_text()); ends={}
 for line in (P/'runs'/sub/'native-audit.jsonl').read_text().splitlines():
  e=json.loads(line)
  if e.get('type')=='end' or e.get('event')=='end':ends[(e.get('dataset'),e.get('variant'),e.get('seed'))]=e
 rows=[]
 for r in d['rows']:
  z={k:r.get(k) for k in keys}; a=r.get('audit') or {}; ev=a.get('events',[]); gains=[e for e in ev if e.get('native')]
  z.update(nativeAddedGains=len(gains),firstNativeGainAtMs=gains[0].get('certifiedAtMs') if gains else None,callerAudit=a.get('callerValidation'),serverStats=(r.get('server') or {}).get('stats'),heapUsed=(r.get('server') or {}).get('heapUsed'),producerEnd=ends.get((r['dataset'],r['variant'],r['seed'])))
  rows.append(z)
 grouped={}
 for r in rows:grouped.setdefault((r['phase'],r['dataset'],r['seed']),[]).append(r)
 for k,rr in grouped.items():assert len({r['seedSHA256'] for r in rr})==1 and len({r['commonPrefixCostMs'] for r in rr})==1,(sub,k)
 pairs=[]
 for k,rr in grouped.items():
  n=next(r for r in rr if r['variant']=='audit-range')
  for c in rr:
   if c is n:continue
   failed=bool(n['error'] or c['error'] or n['commonFailure'] or c['commonFailure'])
   result='failed' if failed else 'win' if n['objective']<c['objective'] else 'loss' if n['objective']>c['objective'] else 'tie'
   pairs.append(dict(phase=k[0],dataset=k[1],seed=k[2],control=c['variant'],range=n['objective'],other=c['objective'],result=result))
 out['rounds'][sub]={'rows':rows,'pairs':pairs,'startupMs':d.get('startupMs'),'closedPids':d.get('closedPids'),'prefixes':d['prefixes']}
counts={}
for name,d in out['rounds'].items():
 for p in d['pairs']:
  k=name+'|'+p['phase']+'|'+p['dataset']+'|'+p['control']; c=counts.setdefault(k,dict(win=0,loss=0,tie=0,failed=0));c[p['result']]+=1
out['pairCounts']=counts
out['rowCount']=sum(len(d['rows']) for d in out['rounds'].values())
out['errors']=[{k:r.get(k) for k in ['dataset','phase','variant','seed','error','commonFailure']}for d in out['rounds'].values()for r in d['rows']if r.get('error')or r.get('commonFailure')]
out['overruns']=[{k:r.get(k)for k in ['dataset','phase','variant','seed','apiResponseOverrunMs','cleanupOverrunMs']}for d in out['rounds'].values()for r in d['rows']if (r.get('apiResponseOverrunMs')or 0)>0 or(r.get('cleanupOverrunMs')or 0)>0]
(P/'ANALYSIS.json').write_text(json.dumps(out,indent=2))
print(json.dumps({'rowCount':out['rowCount'],'errors':out['errors'],'overruns':len(out['overruns']),'pairCounts':counts},indent=2))
