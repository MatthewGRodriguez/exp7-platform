import json,statistics,collections,hashlib,datetime
from pathlib import Path
med=lambda xs:round(statistics.median(xs),2) if xs else None
rows=json.load(open('heldout-results.json'))['rows']; rows=[r for r in rows if r.get('phase')=='measured']
def valid(r):return r.get('neutral',{}).get('valid',False)
def compare(a,b):
 if valid(a)!=valid(b):return 'win' if valid(a) else 'loss'
 if not valid(a):return 'both-no-valid'
 aa,bb=a['neutral']['objective'],b['neutral']['objective']
 return 'win' if aa<bb else 'loss' if aa>bb else 'tie'
groups=collections.defaultdict(list)
for r in rows:groups[r['dataset'],r['budgetMs'],r['variant']].append(r)
summary=[]
for (d,b,v),rs in groups.items():
 summary.append(dict(dataset=d,budgetMs=b,variant=v,n=len(rs),valid=sum(map(valid,rs)),objectives=[r['neutral']['objective'] if valid(r) else None for r in rs],medianSolveMs=med([r['solveMs'] for r in rs]),minSolveMs=min(r['solveMs'] for r in rs),maxSolveMs=max(r['solveMs'] for r in rs),medianBuildMs=med([r['buildMs'] for r in rs]),medianRpcMs=med([r['rpcMs'] for r in rs]),maxOverrunMs=max(r.get('overrunMs',0) for r in rs),firstFeasibleMs=[r.get('firstFeasibleMs') for r in rs]))
pairs={};ix={(r['dataset'],r['budgetMs'],r['seed'],r['variant']):r for r in rows}
for v in sorted({r['variant'] for r in rows}-{'v22-selected'}):
 c=collections.Counter()
 for r in rows:
  if r['variant']=='v22-selected':c[compare(r,ix[r['dataset'],r['budgetMs'],r['seed'],v])]+=1
 pairs[v]=dict(c)
v22=[r for r in rows if r['variant']=='v22-selected'];stats={k:[r.get('stats',{}).get(k,0) for r in v22] for k in ['generated','constructionAttempts','outerBestCalls','nestedSimulatedBestCalls','actionValidateCalls','globalObjectiveCalls','nativeImprovements','seedImprovements']}
output={'measured':len(rows),'summary':summary,'v22Comparisons':pairs,'v22Valid':sum(map(valid,v22)),'v22NativeCertified':sum(bool(r.get('receipt',{}).get('nativeCertified')) for r in v22),'v22NativeImprovedRuns':sum(r.get('stats',{}).get('nativeImprovements',0)>0 for r in v22),'stats':stats,'errors':[r for r in rows if r.get('error')],'timefoldScoreMismatch':sum(r.get('scoreRecomputeEqual') is False for r in rows)}
long=[]
if Path('long-results.json').exists():
 data=json.load(open('long-results.json')); print('longkeys',data.keys()); lr=data['rows']; final=[r for r in lr if r.get('cumulativeBudget')==30000 or r.get('kind')=='timefold-continuous']
 # Timefold rows use budget30000; avoid assumptions about kind names.
 final=[r for r in lr if r.get('cumulativeBudget')==30000 or (r.get('budgetMs')==30000 and r['variant'].startswith('timefold'))]
 for r in final:
  long.append({k:r.get(k) for k in ['dataset','variant','seed','budgetMs','cumulativeBudget','solveMs','totalSolve','rpcMs','totalRpc','firstFeasibleMs','neutral','stats','receipt']})
 output['long']=long;output['longMetadata']={k:v for k,v in data.items() if k!='rows'}
Path('SUMMARY.json').write_text(json.dumps(output,indent=2)+'\n')
s=['# v22 first-stage actual results','', '## Bottom line', 'The architecture now continues generating native whole-scenario microbatches and resumes beyond the former total pool ceiling. That is NOT a demonstrated native JFactor quality breakthrough: initial heldouts had ZERO native incumbent improvements; favorable objectives came from the explicit external constructor. Selected Timefold and v22 both failed the tight128 family at1s/5s. Both reached feasible1000-task wide-window schedules and equal objectives; v22 improved disruption displacement over frozenv20/Timefold in this limited corpus. No universal win/completeness/optimality claim and no UI candidate promotion.', '', 'Synthetic M3/512MiB, actual original native Best + real Timefold2.8 Community. Selected DLA was chosen on separate observed training, not heldout outcomes. No Enterprise/highest-possible-quality claim. 120 measured initial runs, 20 discarded warmups; 3seeds/cell, medians/ranges only, not crediblep95. Hard-invalid complete outputs and incomplete outputs are not feasible solutions. Both-no-valid is unranked, NOT a quality tie.','', '## Paired v22 result across24 initial case/budget/seeds',json.dumps(pairs,sort_keys=True),'',f'v22 feasible {output["v22Valid"]}/24; native-certified {output["v22NativeCertified"]}/24; runs with actual native improvement {output["v22NativeImprovedRuns"]}/24. Score recomputation mismatches: {output["timefoldScoreMismatch"]}.','', '| family | budget | method | feasible | valid objective vectors (seed0/1/2) | median solve ms | median RPC ms | max solve overrun ms |','|---|---:|---|---:|---|---:|---:|---:|']
for r in summary:s.append(f'|{r["dataset"]}|{r["budgetMs"]}|{r["variant"]}|{r["valid"]}/{r["n"]}|{r["objectives"]}|{r["medianSolveMs"]}|{r["medianRpcMs"]}|{r["maxOverrunMs"]:.2f}|')
s+=['','## Native work (24 initial v22 runs)',json.dumps({k:{'min':min(v),'median':med(v),'max':max(v),'sum':sum(v)} for k,v in stats.items()},indent=2),'','Stats are cumulative actual native work, not one-call marketing; generator checks/objective ordinal prepasses are separate and not included in native probe counters. Native certification can merely certify/retain an external constructive incumbent, not improve it. Finite domain, bounded resident batch8, no total candidate ceiling; trajectory is still heuristic, not complete.']
if long:
 s+=['','## Supplemental continuous30s vs resumed1+4+10+15s (2seeds)', '| family | seed | method | valid | objective | total solve ms | total RPC ms | first feasible ms |','|---|---:|---|---|---|---:|---:|---:|']
 for r in long:s.append(f'|{r["dataset"]}|{r["seed"]}|{r["variant"]}|{r["neutral"]["valid"]}|{r["neutral"]["objective"]}|{r["totalSolve"] or r["solveMs"]:.2f}|{r["totalRpc"] or r["rpcMs"]:.2f}|{r["firstFeasibleMs"]}|')
 s+=['','Long raw snapshots/curves are actual improvement events, not interpolations. Prior segments charged cumulatively; approximate1Hz process RSS in long-results is NOT per-case true peak. Training/preliminary developmental failures retained; no heldout tuning.']
Path('FINDINGS.md').write_text('\n'.join(s)+'\n')
print(json.dumps({'rows':len(rows),'pairs':pairs,'v22valid':output['v22Valid'],'nativeCertified':output['v22NativeCertified'],'nativeImproved':output['v22NativeImprovedRuns'],'longFinalRows':len(long)},indent=2))
