from pathlib import Path
import json,copy,datetime,hashlib
old=json.loads(Path('bench-data.json').read_text());h=old[0]['horizon'][0];MIN=60000;n=160;end=h+(n+12)*30*MIN
m={'id':'v26-unseen-braided-160','revision':2601,'step':30,'horizon':[h,end],'resources':{'person':{'capacity':8,'availability':[[h,end]]}},'diagnostics':[],'tasks':[],'provenance':{'note':'New braided conditional-choice/maintenance replan family. Explicit synthetic OLD rank2 schedule is user-intent input, disclosed and shared by all arms, not hidden solver witness.'}}
for k in range(6):m['resources']['r'+str(k)]={'capacity':2,'availability':[[h,h+720*MIN],[h+780*MIN,end]]if k%2==0 else [[h,end]]}
for i in range(n):
 opts=[]
 for k in range(3):
  q={'person':1}
  if k<2:q['r'+str((i+k)%6)]=2 if k==0 else 1
  needs=[f'item:b{i-7}#ok0']if k==0 and i>=8 else[]
  opts.append({'ref':f'item:b{i}_{k}','key':'ok'+str(k),'rank':k,'duration':60 if k==1 else 30,'resources':q,'needs':needs})
 prev={'ref':opts[2]['ref'],'start':h+i*30*MIN};m['tasks'].append({'id':'b'+str(i),'name':'braid '+str(i),'options':opts,'needs':[f'item:b{i-4}#ok']if i>=4 and i%3==0 else[],'predecessor':'b'+str(i-8)if i>=8 else None,'orderDeps':[],'pref':opts[i%3]['ref'],'userPick':None,'previous':prev,'pin':{'enabled':True,**prev}if i in[0,80]else None,'windows':[[max(h,prev['start']-180*MIN),min(end,prev['start']+360*MIN)]],'deadline':min(end,prev['start']+360*MIN)})
Path('new-heldout.json').write_text(json.dumps([m],indent=2));primary=[old[0],old[1],old[-1],json.loads(Path('scale-data.json').read_text())[0],m];Path('comparison-data.json').write_text(json.dumps(primary,indent=2));Path('HOLDOUT_FREEZE.json').write_text(json.dumps({'timeChicago':datetime.datetime.now().astimezone().isoformat(),'files':{f:hashlib.sha256(Path(f).read_bytes()).hexdigest()for f in ['make-holdout.py','new-heldout.json','comparison-data.json']},'classification':'Only v26braided160 newly structurallyheldout; other4observed. No tuning after outcomes.'},indent=2))
