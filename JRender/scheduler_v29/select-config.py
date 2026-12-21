# Training-only deployment selection; run BEFORE any new-heldout outcomes.
from pathlib import Path
import json,collections,datetime,hashlib
from itertools import combinations
profiles=json.load(open('TRAINING_FREEZE.json'))['profiles'];points=collections.Counter();cost=collections.Counter();cells={};rows=[]
for ph in ['train','train-long']:
 d=json.load(open(ph+'-results.json'))
 for r in d['rows']:
  if r['phase']!='measured':continue
  rows.append(r)
  if r['variant'].startswith('timefold-'):cells.setdefault((ph,r['dataset'],r['budgetMs'],r['seed']),{})[r['variant'][9:]]=r;cost[r['variant'][9:]]+=(r.get('server')or{}).get('coordinatedMoveWork',{}).get('generationMs',0)
for key,cell in cells.items():
 assert len(cell)==len(profiles),(key,len(cell));assert len({r['seedSHA256']for r in cell.values()})==1
 for p,q in combinations(profiles,2):
  a,b=cell[p],cell[q];v=(0 if a['complete']and b['complete']and a['objective']==b['objective']or not a['complete']and not b['complete']else 1 if a['complete']and(not b['complete']or a['objective']<b['objective'])else -1)
  if v==0:points[p]+=.5;points[q]+=.5
  else:points[p if v>0 else q]+=1
order=sorted(profiles,key=lambda p:(-points[p],cost[p],p));cohort=next(p for p in order if p.startswith('cohort-'));out={'timeChicago':datetime.datetime.now().astimezone().isoformat(),'trainingCells':len(cells),'tournamentPoints':dict(points),'generationMsTiebreak':dict(cost),'rankedProfiles':order,'deploymentProfile':order[0],'selectedCoordinatedProfile':cohort,'deploymentArms':['v28','v29','timefold-dla','timefold-ruin-la','timefold-'+cohort],'policy':'ONE global deployment profile chosen BEFORE new heldout outcomes. Retain baselineDLA/RR and train-selected coordinated arm separately; no percase hindsight portfolio. Each arm pays full equal pipeline budget.','nativeTrainingSource':json.load(open('TRAINING_SOURCE.json'))['files']['anytime.js']};Path('SELECTION.json').write_text(json.dumps(out,indent=2)+'\n');print('SELECTION',json.dumps(out));groups={}
for r in rows:groups.setdefault((r['dataset'],r['budgetMs'],r['seed']),{})[r['variant']]=r
n=collections.Counter()
for g in groups.values():
 a,b=g['v29'],g['v28'];n['win'if a['objective']<b['objective']else'loss'if a['objective']>b['objective']else'tie']+=1
print('NATIVEtrainingvsV28',dict(n));print('DEDUPE',json.load(open('dedupe-freedom-report.json'))['checks'])

