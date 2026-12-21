import json,copy,hashlib,random
from pathlib import Path
old=json.loads(Path('bench-data.json').read_text());h=old[0]['horizon'][0];MIN=60000
# Three predeclared structural families. No solutions or witnesses generated.
def make(kind,n,seed):
 r=random.Random(seed);end=h+1200*MIN
 resources={'person':{'capacity':10,'availability':[[h,end]]}}
 for j in range(5):resources['r'+str(j)]={'capacity':2,'availability':[[h,h+450*MIN],[h+510*MIN,end]] if kind=='maintenance-cross' else [[h,end]]}
 tasks=[]
 for i in range(n):
  depth=i//10;release=(depth*30 if kind!='cross-window' else (i%6)*60);deadline=min(1200,release+(390 if kind=='cross-window' else 540));dep='x'+str(i-10)if kind!='cross-window'and i>=10 else None
  opts=[]
  for k in range(3):
   q={'person':1}
   if k==0:q['r'+str(i%5)]=2;d=30
   elif k==1:q['r'+str((i+1)%5)]=1;d=60
   else:q['r'+str((i+2)%5)]=1;q['r'+str((i+3)%5)]=1;d=30 if kind=='cross-window'else 60
   opts.append({'ref':f'item:x{i}_{k}','key':f'k{k}','rank':k,'duration':d,'resources':q,'needs':[]})
  previous={'ref':opts[0]['ref'],'start':h+depth*30*MIN}if kind=='disrupted-cross'else None
  tasks.append({'id':f'x{i}','name':f'{kind} {i}','options':opts,'needs':[],'predecessor':dep,'orderDeps':[],'pref':opts[(i+seed)%3]['ref'],'userPick':None,'previous':previous,'pin':None,'windows':[[h+release*MIN,h+deadline*MIN]],'deadline':h+deadline*MIN})
 return {'id':'v25-unseen-'+kind+'-'+str(n),'revision':2501,'step':30,'horizon':[h,end],'resources':resources,'tasks':tasks,'diagnostics':[],'provenance':{'family':kind,'seed':seed,'holdout':'frozen before first quality outcome; no witness'}}
new=[make('maintenance-cross',128,419),make('cross-window',160,773),make('disrupted-cross',128,991)]
Path('holdout-data.json').write_text(json.dumps(new,indent=2));data=old[:4]+new;Path('bench-data.json').write_text(json.dumps(data,indent=2))
files=['make-holdouts.py','holdout-data.json','bench-data.json'];Path('HOLDOUT_FREEZE.json').write_text(json.dumps({'frozenChicago':'2026-11-07 09:52 CST','families':[m['id']for m in new],'note':'First four old named heldout-* are OBSERVED; only new three unobserved. No tuning on new outcomes.','hashes':{f:hashlib.sha256(Path(f).read_bytes()).hexdigest()for f in files}},indent=2))
