from pathlib import Path
import json,hashlib,datetime
M=60000;base=1811512800000;models=[]
def make(id,n,cap,slots,kind):
 hi=base+slots*30*M;resources={'person':{'capacity':cap,'availability':[[base,hi]]}}
 for r in range(4):resources['machine'+str(r)]={'capacity':max(2,cap//4),'availability':[[base,hi]]}
 tasks=[]
 for i in range(n):
  name='s'+str(i);needs=[];pred=None;opts=[];previous=None;pin=None;windows=[[base,hi]]
  if kind=='layered'and i%8:needs=['item:s'+str(i-i%8)]
  if kind=='layered'and i%8==7:needs+=['item:s'+str(i-1),'item:s'+str(i-2)]
  if kind=='tight'and i>=cap:pred='s'+str(i-cap)
  for j in range(3):
   use={'person':1}
   if j<2:use['machine'+str(i%4)]=2 if j==0 else 1
   extra=['item:s'+str(i-i%8)+'#k'+str(j%2)]if kind=='layered'and i%8 in [1,2,3]else []
   opts.append({'ref':'item:'+name+'_'+str(j),'key':'k'+str(j),'rank':0 if kind=='replan'and j<2 else j,'duration':[30,60,90][j],'resources':use,'needs':extra})
  if kind=='tight':windows=[[base+(i//cap)*30*M,min(hi,base+((i//cap)+12)*30*M)]]
  if kind=='replan':
   old=base+(i//cap)*60*M;previous={'ref':'item:'+name+'_1','start':old}
   if i%41==0:pin={'enabled':True,'ref':previous['ref'],'start':old}
   elif i%17==0:windows=[[old+30*M,hi]]
  deps=set(([pred]if pred else [])+[s.split('#')[0].replace('item:','')for s in needs]+[s.split('#')[0].replace('item:','')for o in opts for s in o['needs']])
  tasks.append({'id':name,'name':kind+' '+str(i),'options':opts,'needs':needs,'predecessor':pred,'orderDeps':sorted(deps),'pref':'item:'+name+'_'+str(i%3 if kind!='replan'else 0),'userPick':None,'previous':previous,'pin':pin,'windows':windows,'deadline':windows[-1][1]if kind=='tight'else None})
 return {'id':id,'syntheticFamily':kind,'tasks':tasks,'resources':resources,'horizon':[base,hi],'step':30,'revision':0,'diagnostics':[]}
models=[make('heldout-tight-128',128,8,80,'tight'),make('heldout-branch-384',384,16,160,'layered'),make('heldout-capacity-1000',1000,32,160,'capacity'),make('heldout-disruption-384',384,16,160,'replan')];Path('heldout.json').write_text(json.dumps(models,separators=(',',':')));Path('HELDOUT_FREEZE.json').write_text(json.dumps({'timeChicago':datetime.datetime.now().astimezone().isoformat(),'generatorSHA256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'datasetSHA256':hashlib.sha256(Path('heldout.json').read_bytes()).hexdigest(),'selectionSHA256':hashlib.sha256(Path('SELECTION.json').read_bytes()).hexdigest(),'models':[{'id':m['id'],'tasks':len(m['tasks']),'kind':m['syntheticFamily']}for m in models],'ranks':'Declared synthetic ordinal fixture inputs, same for all implementations; not live-atlas criteria output. No hidden witness. Previous inputs supplied identically.','policy':'Frozen after observed-only training selection, BEFORE any heldout outcome. No heldout tuning.'},indent=2))
