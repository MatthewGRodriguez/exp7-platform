import json,collections
from pathlib import Path
s=json.loads(Path('SUMMARY.json').read_text());g={}
for r in s['cells']:g.setdefault((r['dataset'],r['budgetMs'],r['seed']),{})[r['variant']]=r
pairs={}
for a in ['v35-retain','v35-reset','v33-burst','v34','v32-burst']:
 for b in ['v35-reset','v33-burst','v34','v32-burst','timefold-dla','timefold-cohort-dla-2']:
  if a==b:continue
  c=collections.Counter()
  for q in g.values():
   if a not in q or b not in q:continue
   x,y=q[a],q[b];label='COMMON_FEASIBILITY_FAILURE' if x['commonFailure'] or y['commonFailure'] else 'W' if x['objective']<y['objective'] else 'T' if x['objective']==y['objective'] else 'L';c[label]+=1
  pairs[a+' vs '+b]={'cases':sum(c.values()),'counts':dict(c)}
Path('PAIRWISE.json').write_text(json.dumps(pairs,indent=2));print(json.dumps(pairs,indent=2))
