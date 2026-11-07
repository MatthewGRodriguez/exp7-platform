import json,statistics,collections,hashlib
from pathlib import Path
median=lambda xs:round(statistics.median(xs),3) if xs else None
rows=[r for r in json.load(open('bench-results.json'))['rows']if r.get('phase')=='measured'];valid=lambda r:r.get('neutral',{}).get('valid',False)
def compare(a,b):
 if valid(a)!=valid(b):return 'win'if valid(a)else'loss'
 if not valid(a):return 'both-no-valid'
 aa,bb=a['neutral']['objective'],b['neutral']['objective'];return 'win'if aa<bb else'loss'if aa>bb else'tie'
ix={(r['dataset'],r['budgetMs'],r['seed'],r['variant']):r for r in rows};pairs={}
for v in ['constructor','v23','timefold-dla','timefold-joint-tabu']:
 c=collections.Counter(compare(r,ix[r['dataset'],r['budgetMs'],r['seed'],v])for r in rows if r['variant']=='v24');pairs[v]=dict(c)
groups=collections.defaultdict(list)
for r in rows:groups[r['dataset'],r['budgetMs'],r['variant']].append(r)
summary=[]
for(d,b,v),rs in groups.items():summary.append(dict(dataset=d,budgetMs=b,variant=v,valid=sum(map(valid,rs)),n=len(rs),objectives=[r['neutral']['objective']if valid(r)else None for r in rs],medianSolveMs=median([r['solveMs']for r in rs]),maxSolveMs=max(r['solveMs']for r in rs),medianRpcMs=median([r['rpcMs']for r in rs]),maxOverrunMs=max(r.get('overrunMs',0)for r in rs),nativeGains=[r.get('stats',{}).get('nativeImprovements',0)for r in rs],completedNativeGainLowerBound=[(r.get('stats',{}).get('completedBestImprovements',0)if v=='v24'else max(0,r.get('stats',{}).get('completedBestImprovements',0)-1))for r in rs],generated=[r.get('stats',{}).get('generated',0)for r in rs],probes=[r.get('stats',{}).get('actionValidateCalls',0)for r in rs]))
long=[];longPairs={};longMetadata={}
if Path('long-results.json').exists():
 lr=json.load(open('long-results.json'));longMetadata={k:v for k,v in lr.items()if k!='rows'}
 for r in lr['rows']:
  if r.get('cumulativeBudget')!=30000 and r.get('budgetMs')!=30000:continue
  first=[x for x in lr['rows']if x['dataset']==r['dataset']and x['seed']==r['seed']and x['variant']==r['variant']and x.get('cumulativeBudget')==1000]
  long.append(dict(dataset=r['dataset'],variant=r['variant'],seed=r['seed'],valid=valid(r),objective=r['neutral']['objective']if valid(r)else None,solveMs=r.get('totalSolve',r['solveMs']),rpcMs=r.get('totalRpc',r['rpcMs']),firstFeasibleMs=first[0].get('firstFeasibleMs')if first else r.get('firstFeasibleMs'),stats=r.get('stats',{}),curve=r.get('curve',[]),completedNativeGainLowerBound=(r.get('stats',{}).get('completedBestImprovements',0)if r['variant']=='v24'else max(0,r.get('stats',{}).get('completedBestImprovements',0)-4))))
 li={(r['dataset'],r['seed'],r['variant']):r for r in long}
 for v in ['constructor','v23','timefold-dla']:
  c=collections.Counter()
  for r in long:
   if r['variant']!='v24':continue
   b=li[r['dataset'],r['seed'],v]
   c['win'if r['valid']and(not b['valid']or r['objective']<b['objective'])else'loss'if b['valid']and(not r['valid']or r['objective']>b['objective'])else'tie'if r['valid']else'both-no-valid']+=1
  longPairs[v]=dict(c)
prof=json.load(open('twin-test-report.json'))['profiles'];profile={v:{'medianMs':median([r['ms']for r in prof if r['tag']==v and r['repeat']>=2]),'probes':next(r['stats']['actionValidateCalls']for r in prof if r['tag']==v)}for v in ['old','new']}
out=dict(rows=len(rows),pairs=pairs,summary=summary,long=long,longPairs=longPairs,longMetadata=longMetadata,profile=profile,sourceFreeze=json.load(open('FREEZE.json')),errors=[r for r in rows if r.get('error')])
Path('SUMMARY.json').write_text(json.dumps(out,indent=2)+'\n')
s=['# v24 actual findings','', 'Original engine unchanged; adapter compiles strict selected-DAG structural twins with actual quotient native jreq/ready edges; no arbitrary graph collapse. DESIGN.md states proof/boundaries. Dynamic generator proposes UNSCREENED moves; actual original Best/SimulatedBest chooses globally under native identity/interval-Joy transactions. Pool-restricted per batch, dynamically resumed with no total cap, NOT unrestricted/complete search.','',f'Initial measured {len(rows)} runs; two seeds/cell, not crediblep95. Paired v24 comparisons: {json.dumps(pairs)}','', '| family | budget ms | method | valid | objectives (seeds0/1) | median solve ms | median RPC ms | max overrun ms | native improvements | fully-completed gain lower bound |','|---|---:|---|---:|---|---:|---:|---:|---|---|']
for r in summary:s.append(f'|{r["dataset"]}|{r["budgetMs"]}|{r["variant"]}|{r["valid"]}/{r["n"]}|{r["objectives"]}|{r["medianSolveMs"]}|{r["medianRpcMs"]}|{r["maxOverrunMs"]:.2f}|{r["nativeGains"]}|{r["completedNativeGainLowerBound"]}|')
s+=['','## Same-input36task dense selected-DAG twin native compilation ablation',json.dumps(profile),'Four identical calendar candidates per mode, sixalternatingrepeats; medians exclude2warmups (4samples). Exact objective/tie/transaction parity. CPU whole adapter call, not GPU. Probe counts actual Validate calls, not estimated. General connected-task graphs retain original actions and need not see this speedup.','', '## Provenance/counter caveat','Native improvements are better valid incumbents found through original simulation, NOT constructor updates. v24completedBestImprovements is EXACT original outerBestCompleted receipts; legacyv23 columns remain conservative count-1/count-4 lowerbounds. Full stream audit independently checks counters and all native origins, not ring256. These runs do not cancel and all calls share segment deadline; only finalcall/segment can interrupt. Curve is last256events; cumulative first-feasible comes from ORIGINAL1s segment, not clipped last curve. Generation counts attempts/repeats/failed rebuilds; evaluatedScenarios counts repeated native feasible evaluations, not distinct coverage. resident8 does not mean only8task objects allocated.','']
if long:
 s+=['##30s actual cumulative-resume comparisons',json.dumps(longPairs),'','| family | seed | method | valid | objective | solve ms | RPC ms | native gains | completed gain lower bound |','|---|---:|---|---|---|---:|---:|---:|---:|']
 for r in long:s.append(f'|{r["dataset"]}|{r["seed"]}|{r["variant"]}|{r["valid"]}|{r["objective"]}|{r["solveMs"]:.2f}|{r["rpcMs"]:.2f}|{r["stats"].get("nativeImprovements",0)}|{r["completedNativeGainLowerBound"]}|')
 s+=['','Both Exp7 versions resume1+4+10+15seconds; prior work charged. Timefold runs continuous30s. Constructor may return early; it does not spend budget pretending to search. All actual overrun, curve and failure data retained. Approx1Hz RSS in longresults is process-wide across cases, not true percasepeak.']
Path('FINDINGS.md').write_text('\n'.join(s)+'\n');print(json.dumps({'pairs':pairs,'longPairs':longPairs,'profile':profile},indent=2))
