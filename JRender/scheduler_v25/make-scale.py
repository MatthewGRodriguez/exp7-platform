from pathlib import Path
import json,copy,hashlib,datetime
base=json.loads(Path('bench-data.json').read_text())[0];m=copy.deepcopy(base);m['id']='v25-observed-tight-family-scaled-1000';m['revision']=2502;h=m['horizon'][0];end=m['horizon'][1];m['resources']={'person':{'capacity':64,'availability':[[h,end]]}};m['resources'].update({'machine'+str(i):{'capacity':2,'availability':[[h,end]]}for i in range(32)});m['tasks']=[]
for i in range(1000):
 t=copy.deepcopy(base['tasks'][0]);t['id']='z'+str(i);t['name']='scaled tight '+str(i);t['predecessor']='z'+str(i-64)if i>=64 else None;t['windows']=[[h+(i//64)*30*60000,h+((i//64)*30+360)*60000]];t['deadline']=t['windows'][0][1]
 for k,o in enumerate(t['options']):
  o['ref']=f'item:z{i}_{k}';o['resources']={'person':1};
  if k<2:o['resources']['machine'+str(i%32)]=2 if k==0 else 1
 t['pref']=t['options'][i%3]['ref'];m['tasks'].append(t)
m['provenance']={'note':'Observed tight family scaled to1000tasks/64chains/32machines. NOT genuinely new structural holdout. No witness/solution generated.'};Path('scale-data.json').write_text(json.dumps([m],indent=2))
Path('SCALE_PLAN_FREEZE.json').write_text(json.dumps({'timeChicago':datetime.datetime.now().astimezone().isoformat(),'files':{f:hashlib.sha256(Path(f).read_bytes()).hexdigest()for f in ['make-scale.py','scale-data.json']},'plan':'Fresh tight1000 constructor/v24/v25/DLA seed0/1,30s with1+4+10+15native resume checkpoints. No tuning/newobjective; memory/OOM/timeouts retained. After all other batches.'},indent=2))
