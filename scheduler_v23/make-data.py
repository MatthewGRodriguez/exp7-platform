from pathlib import Path
import json,hashlib,datetime
models=json.load(open('heldout.json'));M=60000;base=models[0]['horizon'][0]
# New order-exchange family: heterogeneous nonpreemptive jobs with equal-rank
# options, shared lanes and conflicting historical starts after resource disruption.
# No hidden feasible witness or stored optimal ordering.
for name,n,cap,mixed in [('new-duration-exchange-192',192,4,False),('new-release-branches-240',240,8,True)]:
 hi=base+240*30*M;tasks=[]
 for i in range(n):
  dur=30*(1+((i*37+i//7)%5));old=base+(i%cap)*30*M
  tasks.append(dict(id='n'+str(i),name='synthetic operation '+str(i),options=[dict(ref='item:n'+str(i)+'_'+str(j),key='k'+str(j),rank=0,duration=dur if j==0 else dur+30,resources={'person':1},needs=[])for j in range(2)],needs=(['item:n'+str(i-1)]if mixed and i%6 in [2,3]else []),predecessor=None,orderDeps=[],windows=[[base+((i//6)%5)*30*M if mixed else base,hi]],deadline=None,pin=None,userPick=None,pref='item:n'+str(i)+'_0',previous={'ref':'item:n'+str(i)+'_0','start':old}))
 models.append(dict(id=name,tasks=tasks,step=30,horizon=[base,hi],revision=0,diagnostics=[],resources={'person':dict(capacity=cap,availability=[[base,hi]])}))
Path('bench-data.json').write_text(json.dumps(models,separators=(',',':')))
files=['anytime.js','jfactor-calendar.js','server.mjs','bench-data.json','make-data.py','anytime-v22-frozen.js','jfactor-calendar-v22-frozen.js','src/bench/HighQuality.java','neutral.mjs']
Path('FREEZE.json').write_text(json.dumps(dict(timeChicago=datetime.datetime.now().astimezone().isoformat(),files={p:hashlib.sha256(Path(p).read_bytes()).hexdigest()for p in files},policy='Frozen newfamilies/runtime before ANY outcomes. No post-holdout tuning. Prior v22 fourfamilies observed, not unseen. Same constructor per implementation; native final-candidate gains counted separately. TimefoldDLA/jointTabu remain unchanged. Equal heaps/sequential budgets; no witnesses.'),indent=2))
