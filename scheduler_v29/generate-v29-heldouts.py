from pathlib import Path
import json,hashlib,datetime
M=60000
models=[]
def opt(ref,key,rank,duration,resources,needs=[]):return dict(ref=ref,key=key,rank=rank,duration=duration,resources=resources,needs=needs)
# Different conditional structure: exclusive return branch competes with beneficiary branch.
tasks=[];av=[]
for j in range(18):
 b=j*450*M;av.extend([[b,b+90*M],[b+120*M,b+450*M]])
 for k in range(8):
  id=f'return-{j}-{k}';start=[0,30,60,120,180,240,300,360][k]
  if k==0:os=[opt(id+'p','plain',0,30,{'N':1}),opt(id+'c','compatible.fast',1,60,{'M':1})]
  elif k==1:os=[opt(id+'p','plain',0,30,{'N':1}),opt(id+'k','kit',1,30,{'W':1},[f'item:return-{j}-0#compatible'])]
  elif k<6:os=[opt(id+'o','old',1,60,{'N':1}),opt(id+'k','kit',0,30,{'M':1},[f'item:return-{j}-1#kit'])]
  elif k==6:os=[opt(id+'m','merge',0,60,{'N':1}),opt(id+'q','quick',1,30,{'W':1})]
  else:os=[opt(id+'p','plain',0,30,{'N':1},[f'item:return-{j}-1#plain']),opt(id+'k','kit',0,30,{'N':1},[f'item:return-{j}-1#kit'])]
  ns=[f'item:return-{j}-{q}'for q in range(2,6)]if k==6 else([f'item:return-{j}-6']if k==7 else([f'item:return-{j-1}-6']if k==0 and j%3 else[]))
  tasks.append(dict(id=id,options=os,needs=ns,windows=[[b,b+660*M]],pref=os[(j+k)%len(os)]['ref'],previous=dict(ref=os[0]['ref'],start=b+start*M),pin=dict(enabled=True,ref=os[0]['ref'],start=b)if k==0 and j%9==0 else None))
hi=18*450*M;av.append([hi,hi+240*M]);models.append(dict(id='v29-holdout-exclusive-return144',tasks=tasks,horizon=[0,hi+240*M],step=30,revision=2901,resources=dict(M=dict(capacity=2,availability=av),N=dict(capacity=2,availability=[[0,hi+240*M]]),W=dict(capacity=1,availability=[[0,hi+240*M]])),diagnostics=[]))
# Different choice-dependent predecessor topology and compensating tool/resource alternatives.
tasks=[];bv=[]
for j in range(20):
 b=j*300*M;bv.extend([[b,b+180*M],[b+210*M,b+300*M]])
 for k in range(6):
  id=f'transfer-{j}-{k}';start=[0,60,120,150,180,210][k]
  if k==0:os=[opt(id+'a','a',0,60,{'A':1}),opt(id+'b','b',1,30,{'B':1})]
  elif k==1:os=[opt(id+'b','b',0,60,{'B':1}),opt(id+'a','a',1,30,{'A':1})]
  elif k==2:os=[opt(id+'a','a',2,30,{'A':1},[f'item:transfer-{j}-1']),opt(id+'b','b',0,60,{'B':1},[f'item:transfer-{j}-0'])]
  elif k==3:os=[opt(id+'t','t',0,30,{'T':1})]
  elif k==4:os=[opt(id+'a','a',2,30,{'A':1}),opt(id+'b','b',0,60,{'B':1})]
  else:os=[opt(id+'t','t',0,30,{'T':1})]
  ns=[f'item:transfer-{j}-2']if k==4 else([f'item:transfer-{j}-3',f'item:transfer-{j}-4']if k==5 else([f'item:transfer-{j}-0',f'item:transfer-{j}-1']if k==3 else([f'item:transfer-{j-1}-5']if k==0 and j%4 else[])))
  tasks.append(dict(id=id,options=os,needs=ns,windows=[[b+(60 if k==1 else 0)*M,b+(120 if k==1 else 360)*M]],pref=os[(j+k)%len(os)]['ref'],previous=dict(ref=os[0]['ref'],start=b+start*M),pin=None))
hi=20*300*M;bv.append([hi,hi+60*M]);models.append(dict(id='v29-holdout-compensating-transfer120',tasks=tasks,horizon=[0,hi+60*M],step=30,revision=2902,resources=dict(A=dict(capacity=1,availability=[[0,hi+60*M]]),B=dict(capacity=1,availability=bv),T=dict(capacity=1,availability=[[0,hi+60*M]])),diagnostics=[]))
Path('new-heldouts.json').write_text(json.dumps(models,separators=(',',':')));old=json.load(open('comparison-data.json'))[:7];Path('comparison-data.json').write_text(json.dumps(old+models,separators=(',',':')));Path('HOLDOUT_FREEZE.json').write_text(json.dumps(dict(timeChicago=datetime.datetime.now().astimezone().isoformat(),dataSHA256=hashlib.sha256(Path('new-heldouts.json').read_bytes()).hexdigest(),generatorSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),note='TWOstructurallynew families frozen before outcomes; all priorv28observed fortraining only; explicit prior appointments common userintents ALLarms, no hidden witness. Fixed generator no outcome tuning.'),indent=2)+'\n')
