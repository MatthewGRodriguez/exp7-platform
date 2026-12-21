import json,collections
from pathlib import Path
phases=['burst5','burstlong','burstablation'];rows=[dict(r,phaseFile=p) for p in phases for r in json.loads(Path(p+'-results.json').read_text())['rows']];rs=[r for r in rows if r['phase']=='measured'];groups={}
for r in rs:groups.setdefault((r['phaseFile'],r['dataset'],r['budgetMs'],r['seed']),{})[r['variant']]=r
comp={}
for opponent in ['v32-burst','v33','timefold-dla','timefold-cohort-dla-2']:
 c=collections.Counter();by=collections.defaultdict(collections.Counter)
 for key,g in groups.items():
  if 'v33-burst' not in g or opponent not in g:continue
  a,b=g['v33-burst'],g[opponent];assert a['seedSHA256']==b['seedSHA256'] and a['commonPrefixCostMs']==b['commonPrefixCostMs'];label='COMMON_FAILURE' if a['commonFailure'] or b['commonFailure'] else 'W' if a['objective']<b['objective'] else 'T' if a['objective']==b['objective'] else 'L';c[label]+=1;by[key[0]][label]+=1
 comp[opponent]={'total':dict(c),'perPhase':{k:dict(v) for k,v in by.items()}}
cells=[]
for r in rs:
 cells.append({k:r.get(k) for k in ['dataset','phaseFile','variant','budgetMs','seed','objective','seedObjective','commonPrefixCostMs','seedSHA256','error','commonFailure','apiResponseOverrunMs','cleanupOverrunMs']}|{'firstRankGainMs':next((e['certifiedAtMs'] for e in r['audit']['events'] if r['seedObjective'] is not None and e['objective'][0]<r['seedObjective'][0]),None),'firstSolverGainMs':next((e['certifiedAtMs'] for e in r['audit']['events'] if r['seedObjective'] is not None and e['objective']<r['seedObjective']),None),'anytime':r['audit']['events'],'actualFinalObjective':(r.get('server')or{}).get('objective'),'stats':(r.get('server')or{}).get('stats',{}),'latePackets':r['audit']['rejectedLate']})
out={'scope':'SEPARATE exploratory bounded scheduler quantum, NOT merged/replacement of original170measuredcells/90warmups. Same4msquantum onBOTH full32 andtemporal33 nativecontrols, strongestactualDLA/cohort unchanged. Paired33nonburstvs33burst5s ablation same prefix. Fixedcall traces equal onlyunderpure deterministic callbacks/cancel; wallclockinterleaving different andexplicit. NO universal/production superiority. Allthese families OBSERVED before bursts, notheldout.','measuredCells':len(rs),'warmupCells':len(rows)-len(rs),'comparisons':comp,'cells':cells,'failures':[c for c in cells if c['commonFailure'] or c['error']],'warmupFailures':[{k:r.get(k) for k in ['dataset','phaseFile','variant','error','commonFailure']} for r in rows if r['phase']=='warmup' and (r['error'] or r['commonFailure'])],'maxApiOverrunMs':max(r['apiResponseOverrunMs'] for r in rs),'maxCleanupOverrunMs':max(r['cleanupOverrunMs'] for r in rs)};Path('SUMMARY_BURST.json').write_text(json.dumps(out,indent=2));m='# Separate exploratory bounded native scheduling quantum\nNot merged with primary170cells. Same actualsharedprefixcost chargedallarms, fullperarmIPC/build/solve/validation/encoding;latequalitydiscarded. No coldstartup/intrinsicalgorithm-speed claim.\n\n|phase|family|budget|seed|arm|objective|seedobjective|first rank ms|\n|---|---|---:|---:|---|---|---|---:|\n'
for c in cells:m+='|'+'|'.join(str(c.get(k)) for k in ['phaseFile','dataset','budgetMs','seed','variant','objective','seedObjective','firstRankGainMs'])+'|\n'
Path('BURST_COMPARISONS.md').write_text(m);print(json.dumps({k:v for k,v in out.items() if k not in ['cells','scope']},indent=2))
