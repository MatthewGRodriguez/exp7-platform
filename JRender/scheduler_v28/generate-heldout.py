# Frozen deterministic heldout generator; consumes first SIX observed datasets only. Do not rerun during experiments.
from pathlib import Path
import json,hashlib,datetime
M=60000;old=json.load(open('comparison-data.json'))[:6];tasks=[];av=[]
for block in range(12):
 b=block*330*M;av += [[b,b+120*M],[b+150*M,b+330*M]]
 for j in range(8):
  id=f'v28-{block}-{j}';opts=[]
  if j<2:
   opts=[{'ref':id+'closed','key':'closed','rank':0,'duration':30,'resources':{'B':1},'needs':[]},{'ref':id+'open','key':'open','rank':2,'duration':60,'resources':{'A':1},'needs':[f'item:v28-{block}-0#open']if j==1 else[]}]
  elif j<7:
   ns=[f'item:v28-{block}-1#open']+([f'item:v28-{block}-0#open']if j%2==0 else[])
   opts=[{'ref':id+'old','key':'old','rank':1,'duration':30,'resources':{'B':1},'needs':[]},{'ref':id+'joint','key':'joint','rank':0,'duration':30,'resources':{'A':1},'needs':ns}]
  else:opts=[{'ref':id+'join','key':'join','rank':0,'duration':30,'resources':{'B':1},'needs':[]}]
  needs=[f'item:v28-{block}-{d}'for d in range(2,7)]if j==7 else([f'item:v28-{block-1}-7']if j==0 and block%4 else[])
  tasks.append({'id':id,'name':id,'options':opts,'needs':needs,'predecessor':None,'windows':[[b,b+330*M]],'pref':opts[(block+j)%len(opts)]['ref'],'pin':{'enabled':True,'ref':opts[0]['ref'],'start':b}if j==0 and block%11==0 else None,'userPick':None,'previous':{'ref':opts[0]['ref'],'start':b+j*30*M},'orderDeps':[]})
m={'id':'v28-dualgate-cohort-chain96','tasks':tasks,'horizon':[0,12*330*M],'step':30,'resources':{'A':{'capacity':3,'availability':av},'B':{'capacity':2,'availability':[[0,12*330*M]]}},'revision':2801,'diagnostics':[]};Path('new-heldout.json').write_text(json.dumps([m],separators=(',',':')));Path('comparison-data.json').write_text(json.dumps(old+[m],separators=(',',':')));Path('HOLDOUT_FREEZE.json').write_text(json.dumps({'timeChicago':datetime.datetime.now().astimezone().isoformat(),'SHA256':hashlib.sha256(Path('new-heldout.json').read_bytes()).hexdigest(),'generator':'12dualgate/5beneficiary/joinblocks, nestedconditionalparentchoices, clustersof4blocksconnected, intermittentAavailability, pins. ExplicitolduserintentsharedALLarms, no hiddenwitness. Existing6setsobserved.','seed':2801},indent=2)+'\n')
