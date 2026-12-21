import json,statistics,math,hashlib,datetime
from pathlib import Path
from collections import defaultdict,Counter
raw=[json.loads(s)for s in Path('benchmark_raw.jsonl').read_text().splitlines()if s.strip()];rows=[r for r in raw if r['phase']=='measured'];groups=defaultdict(list)
for r in rows:groups[r['dataset'],r['budgetMs'],r['variant']].append(r)
def med(a):return statistics.median(a)if a else None
def p95(a):return sorted(a)[math.ceil(.95*len(a))-1]if a else None
def valid(r):return r['complete']and r['neutral']['valid']
out=[]
for (d,b,v),rs in sorted(groups.items()):
 good=[r for r in rs if valid(r)];scores=sorted(r['neutral']['objective']for r in good);times=[r['solveMs']for r in rs];first=[r['firstFeasibleMs']for r in rs if r.get('firstFeasibleMs')is not None]
 out.append(dict(dataset=d,budgetMs=b,variant=v,n=len(rs),feasible=len(good),invalidFull=sum(r['complete']and not r['neutral']['valid']for r in rs),incomplete=sum(not r['complete']for r in rs),medianObservedLexObjective=scores[len(scores)//2]if scores else None,bestObjective=min(scores)if scores else None,medianMs=med(times),p95Ms=p95(times),medianBuildMs=med([r.get('buildMs',0)for r in rs]),medianRpcMs=med([r['rpcMs']for r in rs]),p95RpcMs=p95([r['rpcMs']for r in rs]),maxOverrunMs=max(r['overrunMs']for r in rs),medianFirstRecordedMs=med(first),v20SeedInternalFirstMedianMs=med([r['receipt']['seedStats']['firstFeasibleMs']for r in rs if r.get('receipt',{}).get('seedStats',{}).get('firstFeasibleMs')is not None]),maxHeapBytes=max(r.get('heapUsed',0)for r in rs),optimalProven=sum(r.get('status')=='optimal-proven'for r in good)))
idx={(r['dataset'],r['budgetMs'],r['seed'],r['variant']):r for r in rows};heads={}
for scope in ['all','400ms']:
 for opponent in ['v18','v19','timefold-original-LA','timefold-tabu-joint']:
  c=Counter();losses=[]
  for r in rows:
   if r['variant']!='v20'or scope=='400ms'and r['budgetMs']!=400:continue
   o=idx[r['dataset'],r['budgetMs'],r['seed'],opponent]
   if valid(r)!=valid(o):k='wins'if valid(r)else'losses'
   elif not valid(r):k='ties-neither-feasible'
   elif r['neutral']['objective']<o['neutral']['objective']:k='wins'
   elif r['neutral']['objective']>o['neutral']['objective']:k='losses'
   else:k='ties'
   c[k]+=1
   if k=='losses':losses.append({'dataset':r['dataset'],'budgetMs':r['budgetMs'],'seed':r['seed'],'v20':r['neutral']['objective']if valid(r)else None,'opponent':o['neutral']['objective']if valid(o)else None})
  heads[scope+' vs '+opponent]={'counts':dict(c),'losses':losses}
v20=[r for r in rows if r['variant']=='v20'];contrib=[r for r in v20 if r.get('receipt',{}).get('jfactorContribution')];native=[r for r in v20 if r.get('stats',{}).get('outerBestCalls',0)>0]
summary={'ok':len(rows)==1300 and all(len(rs)==10 for rs in groups.values()),'measured':len(rows),'warmups':len(raw)-len(rows),'groups':out,'headToHead':heads,'v20Provenance':{'results':len(v20),'actualBestResults':len(native),'strictNativeImprovementOverOwnSeed':len(contrib),'retainedV18':sum(r.get('receipt',{}).get('baselineRetained',False)for r in v20),'zeroBestResults':len(v20)-len(native),'totalActionProbes':sum(r.get('stats',{}).get('actionValidateCalls',0)for r in v20),'totalOuterBest':sum(r.get('stats',{}).get('outerBestCalls',0)for r in v20),'totalNestedSimulations':sum(r.get('stats',{}).get('nestedSimulatedBestCalls',0)for r in v20),'improvements':[{'dataset':r['dataset'],'budgetMs':r['budgetMs'],'seed':r['seed'],'seedObjective':r['receipt']['seedObjective'],'objective':r['objective'],'stats':r['stats'],'generation':r['receipt'].get('generation')}for r in contrib]},'definitions':'Feasibility-first pairwise then unchanged lex objective. Ties are quality ties, not latency wins. Scores upper-central actually observed tuple; p95 nearest rank from10samples, hence maximum. First observable v20 incumbent may arrive only after frozen seed solve returns; internal seed first-feasible separately recorded in receipt.seedStats. Warm-process solve times include setup/search, exclude independent postvalidation/RPC and process startup. Data/engine/config hashes in FREEZE/PROVENANCE.'}
Path('SUMMARY.json').write_text(json.dumps(summary,indent=2));lines=['# v20 fresh matched results','',f"{len(rows)} measured outputs +{len(raw)-len(rows)} discarded warmups. Same AppleM3, actual Timefold2.8.0, five methods,10 repeats/profile. See README and FREEZE. All quality comparisons below are feasibility-first then exact unchanged lex vector, NOT timing wins.",'','| Scope / opponent | v20 wins | Quality ties | v20 losses |','|---|---:|---:|---:|']
for k,h in heads.items():c=h['counts'];lines.append(f"|{k}|{c.get('wins',0)}|{c.get('ties',0)+c.get('ties-neither-feasible',0)}|{c.get('losses',0)}|")
lines+=['','## Every profile (upper-central actual lex vector; p95 from10=max)','|Instance|Budget ms|Method|Feasible|Lex quality|Median ms|p95 ms|','|---|---:|---|---:|---|---:|---:|']
for r in out:lines.append(f"|{r['dataset']}|{r['budgetMs']}|{r['variant']}|{r['feasible']}/{r['n']}|{r['medianObservedLexObjective']}|{r['medianMs']:.3f}|{r['p95Ms']:.3f}|")
lines+=['','## All v20 pairwise losses (no omitted cases)']
for k,h in heads.items():
 if k.startswith('all'):
  lines.append('\n### '+k)
  lines.extend(f"- {x['dataset']} budget{x['budgetMs']} seed{x['seed']}: v20{x['v20']} vs{x['opponent']}"for x in h['losses'])
lines+=['','## Contribution accounting',json.dumps(summary['v20Provenance']|{'improvements':'Full per-result details in SUMMARY.json / raw JSON'},indent=2),'','This is a heuristic external scenario generator plus actual original non-atomic Best over a restricted pool; NOT unrestricted engine calendar search or proven general superiority. Some results are explicitly retained v18/0Best. No GPU or browser measurements. Cold startup not remeasured.']
Path('RESULTS.md').write_text('\n'.join(lines)+'\n');print(json.dumps({'ok':summary['ok'],'measured':len(rows),'headToHead':{k:v['counts']for k,v in heads.items()},'contributions':len(contrib)},indent=2))
