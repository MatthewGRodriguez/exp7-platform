import json,base64,importlib.util,sys
sp=importlib.util.spec_from_file_location('bc','/tmp/exp7-bridge-call.py'); bc=importlib.util.module_from_spec(sp); sp.loader.exec_module(bc)
b=bc.call('brief.get',{})['result']['brief']; assert b['id']=='bmx1ljk0kxo',b
for r in json.load(open('refs.json')):
    a={k:r[k] for k in ('name','url','source','license','author','note','stage','borrow','avoid')}
    a['base64']=base64.b64encode(open(r['name'],'rb').read()).decode()
    o=bc.call('refs.put',a,timeout=60); print('refs.put',r['name'],json.dumps(o)[:160],flush=True)
spec=json.load(open('spec-v1.json'))
o=bc.call('pipeline.set_spec',{'spec':spec},timeout=60); print('set_spec',json.dumps(o)[:1500],flush=True)
