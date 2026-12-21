from pathlib import Path
import json,statistics,math,collections
allrows=[json.loads(l)for l in Path('raw.jsonl').read_text().splitlines()];allrows += [json.loads(l)for l in Path('shipping400.jsonl').read_text().splitlines()]if Path('shipping400.jsonl').exists()else[]
allrows += [json.loads(l)for l in Path('incremental.jsonl').read_text().splitlines()]if Path('incremental.jsonl').exists()else[]
groups=collections.defaultdict(list)
for r in allrows:
 if r['phase']=='measured':groups[(r['dataset'],r['budgetMs'],r['variant'])].append(r)
quant=lambda xs,q:sorted(xs)[max(0,math.ceil(q*len(xs))-1)]
rows=[]
for (dataset,budget,variant),rr in sorted(groups.items()):
 feasible=[x for x in rr if x['neutral']['valid']and x['neutral']['complete']];quality=sorted(x['neutral']['objective']for x in feasible);ms=[x['solveMs']for x in rr];rows.append(dict(dataset=dataset,budgetMs=budget,variant=variant,n=len(rr),feasible=len(feasible),invalidComplete=sum(x['neutral']['complete']and not x['neutral']['valid']for x in rr),incomplete=sum(not x['neutral']['complete']for x in rr),medianSolveMs=statistics.median(ms),p95SolveMs=quant(ms,.95),maxOverrunMs=max(x['overrunMs']for x in rr),medianBuildMs=statistics.median(x['buildMs']for x in rr),medianValidationMs=statistics.median(x.get('validationMs',0)for x in rr),bestObjective=quality[0]if quality else None,medianLexObjective=quality[(len(quality)-1)//2]if quality else None,worstObjective=quality[-1]if quality else None,maxHeapUsed=max(x['heapUsed']for x in rr)))
Path('SUMMARY.json').write_text(json.dumps({'measuredRuns':sum(x['n']for x in rows),'groups':rows,'p95':'nearest-rank empirical p95, n=10/group (thus maximum); not a population confidence bound','quality':'lexicographic objective reported only for independently feasible complete outputs; lower is better'},indent=2))
lines=['# Real Timefold vs frozen Exp7 v17 benchmark','', 'Generated from raw.jsonl and shipping400.jsonl. Every group n=10. Objective lower lexicographically is better. p95 is empirical nearest-rank with10samples, therefore group maximum, not a confidence bound. See METHODOLOGY.md for qualification.','', '| Dataset | Budget ms | Variant | Valid full | Invalid full / incomplete | Median / p95 solve ms | Median feasible objective |','|---|---:|---|---:|---:|---:|---|']
for x in rows:
 lines.append(f"| {x['dataset']} | {x['budgetMs']} | {x['variant']} | {x['feasible']}/{x['n']} | {x['invalidComplete']} / {x['incomplete']} | {x['medianSolveMs']:.1f} / {x['p95SolveMs']:.1f} | {x['medianLexObjective']} |")
Path('RESULTS.md').write_text('\n'.join(lines)+'\n');print('MEASURED',sum(x['n']for x in rows));print('\n'.join(lines[-24:]))
