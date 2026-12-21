from pathlib import Path
import json,hashlib,datetime
M=60000;H=60*M;base=1809954000000
families=[]
def build(id,n,hours,kind):
 hi=base+hours*H;rs={'person':{'capacity':2 if kind!='parallel' else 3,'availability':[[base,hi]]},'machine':{'capacity':2 if kind=='parallel'else 1,'availability':[[base,hi]]}};tasks=[]
 if kind=='fragmented':
  av=[[base+d*24*H+a*H,base+d*24*H+b*H]for d in range(3)for a,b in [(0,4),(5,9)]]
  for r in rs.values():r['availability']=av
 for i in range(n):
  idt='n'+str(i);opts=[];needs=[];pred=None;windows=[[base,hi]];pin=None;prev=None
  if kind=='parallel'and i>=4:pred='n'+str(i-4)
  if kind=='diamond':
   k=i%4;off=i-k
   needs=['item:n'+str(off)]if k in [1,2]else ['item:n'+str(off+1),'item:n'+str(off+2)]if k==3 else ['item:n'+str(i-1)]if i else []
  if kind=='fragmented':
   d=i//4;windows=[[base+d*24*H,base+(d*24+4)*H],[base+(d*24+5)*H,base+(d*24+9)*H]]
  if kind=='rolling':
   old=base+(i//2)*H;prev={'ref':'item:'+idt+'_1','start':old}
   if i>=4:pred='n'+str(i-4)
   if i%7==0:pin={'enabled':True,'start':old,'ref':prev['ref']}
   elif i%5==2:windows=[[old+30*M,hi]]
  for j in range(3):
   dur=[90,60,30][j]if kind=='parallel'else [60,30,90][j]if kind=='diamond'else [30,60,90][j]
   use={'person':1}
   if kind=='parallel':use['machine']=[2,1,1][j]
   elif kind=='diamond'and j==0:use['machine']=1
   elif kind=='fragmented'and j!=2:use['machine']=1
   elif kind=='rolling'and j==0 and i%3==0:use['machine']=1
   extra=[]
   if kind=='diamond'and i%4 in [1,2]:extra=['item:n'+str(i-i%4)+'#k'+str(j%2)]
   opts.append({'ref':'item:'+idt+'_'+str(j),'key':'k'+str(j),'rank':0 if kind=='rolling'and j<2 else j,'duration':dur,'needs':extra,'resources':use})
  deps=set(([pred]if pred else [])+[s.split('#')[0].replace('item:','')for s in needs]+[s.split('#')[0].replace('item:','')for o in opts for s in o['needs']])
  tasks.append({'id':idt,'name':kind+' stage '+str(i+1),'options':opts,'needs':needs,'predecessor':pred,'orderDeps':sorted(deps),'userPick':None,'pref':'item:'+idt+'_'+str(0 if kind=='rolling'else i%3),'previous':prev,'pin':pin,'windows':windows,'deadline':max(w[1]for w in windows)if kind=='fragmented'else None})
 return {'id':id,'tasks':tasks,'resources':rs,'horizon':[base,hi],'step':30,'revision':0,'diagnostics':[],'syntheticFamily':kind}
families=[build('unseen-parallel-capacity16',16,16,'parallel'),build('unseen-fragmented-deadlines12',12,57,'fragmented'),build('unseen-diamond-conditional20',20,24,'diamond'),build('unseen-pinned-rolling16',16,20,'rolling')]
old=json.loads(Path('datasets-existing-frozen.json').read_text());Path('datasets.json').write_text(json.dumps(old+families,separators=(',',':')));Path('FAMILY_FREEZE.json').write_text(json.dumps({'timeChicago':datetime.datetime.now().astimezone().isoformat(),'generatorSHA256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'oldDatasetsSHA256':hashlib.sha256(Path('datasets-existing-frozen.json').read_bytes()).hexdigest(),'combinedSHA256':hashlib.sha256(Path('datasets.json').read_bytes()).hexdigest(),'families':[{'id':m['id'],'kind':m['syntheticFamily'],'tasks':len(m['tasks'])}for m in families],'policy':'Frozen before any solver outcome; no tuning on these heldout families; no witness fields or solved schedules (rolling previous slots are explicit legitimate input for all solvers).'},indent=2))
