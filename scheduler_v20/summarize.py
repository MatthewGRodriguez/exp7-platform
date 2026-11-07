import json,statistics,math,hashlib,platform,datetime
from pathlib import Path
from collections import defaultdict
raw=[json.loads(s)for s in Path('benchmark_raw.jsonl').read_text().splitlines()if s.strip()];rows=[r for r in raw if r['phase']=='measured'];groups=defaultdict(list)
for r in rows:groups[(r['dataset'],r['budgetMs'],r['variant'])].append(r)
def median(a):return statistics.median(a)if a else None
def p95(a):return sorted(a)[math.ceil(.95*len(a))-1]if a else None
out=[]
for (dataset,budget,variant),rs in sorted(groups.items()):
 good=[r for r in rs if r['complete']and r['neutral']['valid']];scores=sorted(r['neutral']['objective']for r in good);times=[r['solveMs']for r in rs];first=[r['firstFeasibleMs']for r in good if r.get('firstFeasibleMs')is not None];out.append(dict(dataset=dataset,budgetMs=budget,variant=variant,n=len(rs),feasible=len(good),incomplete=sum(not r['complete']for r in rs),infeasibleFull=sum(r['complete']and not r['neutral']['valid']for r in rs),medianObservedLexObjective=scores[len(scores)//2]if scores else None,bestObjective=min(scores)if scores else None,medianMs=median(times),p95Ms=p95(times),maxOverrunMs=max(r['overrunMs']for r in rs),firstFeasibleMedianMs=median(first),firstFeasibleP95Ms=p95(first),maxSliceMs=max((r.get('stats')or{}).get('maxSliceMs',0)for r in rs),optimalProven=sum(r.get('status')=='optimal-proven'for r in good)))
summary={'measured':len(rows),'warmups':len(raw)-len(rows),'groups':out,'completeMatrix':len(rows)==1040,'scoreStatistic':'upper central actually observed lex vector, not componentwise medians; latency median and nearest-rank p95 from10samples; first-feasible conditional on final feasible results'};Path('SUMMARY.json').write_text(json.dumps(summary,indent=2));lines=['# Actual matched benchmark results','',f'Measured {len(rows)}; discarded warmups {len(raw)-len(rows)}. Same M3, actual Timefold2.8.0, four unchanged-objective variants. Full details/raw JSON retained.','', 'Quality is the upper-central observed lex tuple; only complete neutral-valid outputs count. p95 is nearest-rank from10samples, therefore the maximum at this sample size.','', '| Instance | Budget | Solver | Feasible | Lex score | Median solve ms | p95 ms | Median first feasible ms |','|---|---:|---|---:|---|---:|---:|---:|']
for r in out:
 f=lambda v:'—'if v is None else f'{v:.2f}'
 lines.append(f"|{r['dataset']}|{r['budgetMs']}|{r['variant']}|{r['feasible']}/{r['n']}|{r['medianObservedLexObjective']}|{f(r['medianMs'])}|{f(r['p95Ms'])}|{f(r['firstFeasibleMedianMs'])}|")
lines+=['','No universal/framework superiority follows. Timefold can win; inspect quality vectors before latency. Original whole-scenario JFactor integration remains a separate pending blueprint, not silently replaced by this scheduler. GPU/browser visuals not measured.'];Path('RESULTS.md').write_text('\n'.join(lines)+'\n');print('SUMMARY',len(rows),'groups',len(out));
for r in out:
 if r['budgetMs']==400:print(r['dataset'],r['variant'],r['feasible'],r['medianObservedLexObjective'],round(r['medianMs'],2),round(r['firstFeasibleMedianMs']or 0,2))
