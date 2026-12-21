import json,random
from pathlib import Path
models=[]
for seed in [730021,730033]:
 rng=random.Random(seed);n=96;edges={i:set() for i in range(n)}
 for k in range(2):
  order=list(range(n));rng.shuffle(order)
  for a,b in zip(order,order[1:]+order[:1]):edges[a].add(b);edges[b].add(a)
 M=60000;h=390*M
 model={'id':'v33-preregistered-conditional-expander96-'+str(seed),'step':30,'horizon':[0,h],'resources':{'person':{'capacity':12,'availability':[[0,150*M],[180*M,h]]},**{'lane'+str(i):{'capacity':3,'availability':[[0,h]]} for i in range(4)}},'diagnostics':[],'tasks':[]}
 for i in range(n):
  tid='g'+str(i);res={'person':1,'lane'+str(i%4):1}
  model['tasks'].append({'id':tid,'needs':[],'windows':[[0,h]],'options':[{'ref':'item:'+tid+'_old','key':'old','rank':1,'duration':30,'needs':[],'resources':res},{'ref':'item:'+tid+'_new','key':'new','rank':0,'duration':30,'needs':['item:g'+str(j)+'#old' for j in sorted(edges[i])],'resources':{**res,'lane'+str(i%4):2}}]})
 models.append(model)
# Do not overwrite frozen evidence: output a separate regeneration for byte comparison.
Path('new-holdouts-regenerated.json').write_text(json.dumps(models,separators=(',',':')))
assert Path('new-holdouts-regenerated.json').read_bytes()==Path('new-holdouts.json').read_bytes()
print('EXACT HOLDOUT REGENERATION PASS')
