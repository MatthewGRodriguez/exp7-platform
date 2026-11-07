import json,random
from pathlib import Path
models=[]
for seed in [340071,340083]:
 rng=random.Random(seed);M=60000;H=600*M;n=72
 model={'id':'v34-frozen-three-key72-'+str(seed),'step':30,'horizon':[0,H],'resources':{'person':{'capacity':12,'availability':[[0,240*M],[270*M,H]]},**{'lane'+str(i):{'capacity':3,'availability':[[0,H]]} for i in range(6)}},'diagnostics':[],'tasks':[]}
 for i in range(n):
  others=[j for j in range(n) if j!=i];p,q,r=rng.sample(others,3);id='k'+str(i);res={'person':1,'lane'+str(i%6):1}
  model['tasks'].append({'id':id,'needs':[],'windows':[[0,H]],'options':[{'ref':id+'A','key':'A','rank':0,'duration':30,'needs':['item:k'+str(p)+'#B','item:k'+str(q)+'#B'],'resources':{**res,'lane'+str(i%6):2}},{'ref':id+'B','key':'B','rank':1,'duration':45,'needs':['item:k'+str(r)+'#C'],'resources':res},{'ref':id+'C','key':'C','rank':2,'duration':60,'needs':[],'resources':{'person':1}}]})
 models.append(model)
Path('fresh-regenerated.json').write_text(json.dumps(models,separators=(',',':')))
assert Path('fresh-regenerated.json').read_bytes()==Path('fresh-holdouts.json').read_bytes()
print('FRESH BYTE-EXACT REGENERATION PASS')
