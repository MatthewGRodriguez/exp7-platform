from pathlib import Path
import json,collections,hashlib,datetime
rows=[r for r in json.loads(Path('training-results.json').read_text())['rows']if r['phase']=='measured'];variants=sorted(set(r['variant']for r in rows));idx={(r['dataset'],r['seed'],r['variant']):r for r in rows};scores={};errors={}
def good(r):return not r.get('error')and r.get('complete')and r.get('neutral',{}).get('valid')
for group in [[v for v in variants if v.startswith('timefold-')],[v for v in variants if v.startswith('v22-')]]:
 for v in group:
  points=0;vs=[r for r in rows if r['variant']==v];errors[v]=sum(bool(r.get('error'))for r in vs)
  for r in vs:
   for other in group:
    if other==v:continue
    o=idx[r['dataset'],r['seed'],other]
    if good(r)and not good(o):points+=1
    elif good(r)and good(o):points+=1 if r['objective']<o['objective']else .5 if r['objective']==o['objective']else 0
  scores[v]={'points':points,'valid':sum(good(r)for r in vs),'errors':errors[v],'meanRpcMs':sum(r['rpcMs']for r in vs)/len(vs)}
rank=lambda v:(-scores[v]['points'],scores[v]['errors'],scores[v]['meanRpcMs'],v)
tf=sorted([v for v in variants if v.startswith('timefold-')],key=rank)[0];ex=sorted([v for v in variants if v.startswith('v22-')],key=rank)[0];out={'timeChicago':datetime.datetime.now().astimezone().isoformat(),'profile':tf.removeprefix('timefold-'),'batchSize':next(r['batchSize']for r in rows if r['variant']==ex),'resetEvery':next(r['resetEvery']for r in rows if r['variant']==ex),'rule':'One global config per implementation; training case-wise Borda feasibility/lex points against same implementation alternatives; errors then mean RPC then name tie break. NOT hindsight heldout best-of portfolio.7TF/7Exp7 configs,6 measured training runs/config, equal1000ms each.','scores':scores,'trainingSHA256':hashlib.sha256(Path('training.json').read_bytes()).hexdigest(),'trainingRawSHA256':hashlib.sha256(Path('training-raw.jsonl').read_bytes()).hexdigest()};Path('SELECTION.json').write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
