# Independent post-run proof, never solver input and no hidden feasible witness.
import json,math
from pathlib import Path
m=next(m for m in json.load(open('bench-data.json'))if m['id']=='heldout-tight-128');parts=[];seen=set();rankBound=0
for key,res in m['resources'].items():
 if key=='person':continue
 jobs=[t for t in m['tasks']if any(o['resources'].get(key,0)>0 for o in t['options'])];ids={t['id']for t in jobs};assert not(seen&ids);seen|=ids
 workloads={o['resources'][key]*o['duration']for t in jobs for o in t['options']if o['resources'].get(key,0)>0};assert len(workloads)==1;volume=next(iter(workloads));end=max(t['deadline']for t in jobs);begin=m['horizon'][0]
 available=sum(max(0,min(b,end)-max(a,begin))/60000 for a,b in res['availability'])*res['capacity'];mandatory=len(jobs)*volume;avoid=max(0,math.ceil((mandatory-available)/volume));penalties={min(o['rank']for o in t['options']if not o['resources'].get(key,0))-min(o['rank']for o in t['options']if o['resources'].get(key,0))for t in jobs};assert len(penalties)==1;cost=next(iter(penalties));rankBound+=avoid*cost;parts.append(dict(resource=key,jobs=len(jobs),workPerMachineUsingAlternative=volume,totalMachineWorkUnitMinutes=mandatory,capacityUnitMinutesBeforeLatestDeadline=available,mustAvoidMachineAtLeast=avoid,minRankPerAvoid=cost))
rows=[]
if Path('bench-results.json').exists():
 for r in json.load(open('bench-results.json'))['rows']:
  if r.get('phase')=='measured'and r['dataset']==m['id']:rows.append({k:r.get(k)for k in ['variant','budgetMs','seed','objective','hard','neutral','stats','status']})
Path('TIGHT_DIAGNOSIS.json').write_text(json.dumps(dict(rankLowerBound=rankBound,atLeastMachineAvoidingChoices=sum(p['mustAvoidMachineAtLeast']for p in parts),parts=parts,proof='Each disjoint machine job set needs60unit-min/job using option0/1; capacity2×810minutes=1620 vs1920 required; at least5 of32 jobs/resource must choose machine-free90minute option2(rank2). Sets disjoint, sum20choices/rank40. Necessary bound ONLY, not feasibility or optimum proof. Task chains/windows can require further changes.',diagnosis='Exp7 bootstrap has no complete incumbent and therefore zeroBestcalls; greedy construction/fewforcedrandomchoices cannot reliably coordinate20avoidchoices and chain timing. ActualTimefold rank40withhardprecedenceviolations reaches volume bound but not a valid calendar. All timeouts remain UNKNOWN, not infeasible-proven.',rows=rows),indent=2)+'\n')
