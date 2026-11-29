import json,sys,importlib.util
sp=importlib.util.spec_from_file_location('bc','/tmp/exp7-bridge-call.py'); bc=importlib.util.module_from_spec(sp); sp.loader.exec_module(bc)
spec=json.load(open('spec-v3.json'))
r=bc.call('pipeline.set_spec',{'spec':spec},timeout=60); print('set_spec',json.dumps(r)[:900],flush=True)
if not r.get('ok'): sys.exit(1)
for f in ('solidcraft.json','look.py'):
    w=bc.call('sandbox.write',{'path':'pipeline/bmx12pebvyg/authored/'+f,'contents':open(f).read()}); print(f,json.dumps(w)[:200],flush=True)
for n in (0,1,2):
    s=bc.call('pipeline.run_stage',{'stage':n,'waitMs':120000},timeout=150); print('stage',n,json.dumps(s)[:2500],flush=True); print(flush=True)
    if not json.dumps(s).count('PASS'): print('STOP: stage',n,'did not report PASS'); sys.exit(2)
