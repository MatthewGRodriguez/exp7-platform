from pathlib import Path
import json,hashlib,datetime
models=json.load(open('../scheduler_v23/bench-data.json'));M=60000;base=models[0]['horizon'][0]
# Deliberate dense selected-DAG fork/join stress family, NOT arbitrary graph claim.
n=320;width=16;hi=base+160*30*M;tasks=[]
for i in range(n):
 layer=i//width;needs=['item:d'+str(j)for j in range((layer-1)*width,layer*width)]if layer else []
 tasks.append(dict(id='d'+str(i),name='dense production '+str(i),options=[dict(ref='item:d'+str(i)+'_'+str(j),key='k'+str(j),rank=0,duration=30*(1+j),resources={'person':1,'machine'+str(i%4):1},needs=[])for j in range(2)],needs=needs,predecessor=None,orderDeps=[],windows=[[base,hi]],deadline=None,pin=None,userPick=None,pref='item:d'+str(i)+'_'+str(i%2),previous=None))
resources={'person':dict(capacity=16,availability=[[base,hi]])};resources.update({'machine'+str(k):dict(capacity=4,availability=[[base,hi]])for k in range(4)})
models.append(dict(id='new-dense-forkjoin-320',tasks=tasks,step=30,horizon=[base,hi],revision=0,diagnostics=[],resources=resources))
# Multi-resource routing, maintenance gaps, heterogeneous duration and disrupted
# historical starts; no precomputed feasible/optimal schedule in data or solver.
n=256;hi=base+200*30*M;tasks=[]
for i in range(n):
 old=base+(i%12)*30*M;opts=[]
 for j in range(2):opts.append(dict(ref='item:r'+str(i)+'_'+str(j),key='k'+str(j),rank=0,duration=30*(1+(i*19+i//5+j)%4),resources={'person':1,('cpu'if(i+j)%2 else'gpu'):1},needs=[]))
 tasks.append(dict(id='r'+str(i),name='routed batch '+str(i),options=opts,needs=['item:r'+str(i-1)]if i%9==3 else [],predecessor=None,orderDeps=[],windows=[[base+(i//32%3)*30*M,hi]],deadline=None,pin=None,userPick=None,pref=opts[i%2]['ref'],previous={'ref':opts[0]['ref'],'start':old}))
models.append(dict(id='new-maintenance-routing-256',tasks=tasks,step=30,horizon=[base,hi],revision=0,diagnostics=[],resources={'person':dict(capacity=8,availability=[[base,hi]]),'cpu':dict(capacity=4,availability=[[base,base+240*M],[base+360*M,hi]]),'gpu':dict(capacity=4,availability=[[base,base+420*M],[base+480*M,hi]])}))
Path('bench-data.json').write_text(json.dumps(models,separators=(',',':')))
files=['anytime.js','jfactor-calendar.js','server.mjs','bench-data.json','make-data.py','anytime-v23-frozen.js','jfactor-calendar-v23-frozen.js','src/bench/HighQuality.java','neutral.mjs']
Path('FREEZE.json').write_text(json.dumps(dict(timeChicago=datetime.datetime.now().astimezone().isoformat(),files={p:hashlib.sha256(Path(p).read_bytes()).hexdigest()for p in files},policy='Runtime/newmodels frozen before ANY outcomes. Old6families observed. No benchmark tuning afterfreeze. SAME constructor unchanged; actualDLA/jointTabu frozen. Newdenseforkjoin is deliberate compiler stress, not general graph claim; newrouting256 tests maintenance/resource alternatives/disruptedprevious. No witnesses. AuditIO charged.'),indent=2))
