from pathlib import Path
import subprocess,os,json
root=Path('runs/post-001');root.mkdir()
def node(script,sub):
 out=root/sub;out.mkdir();env=dict(os.environ,OUT=str(out))
 with (out/'stdout.txt').open('x') as log:subprocess.run(['node',script],env=env,stdout=log,stderr=subprocess.STDOUT,check=True)
node('strict-tests.mjs','strict')
node('metamorphic-tests.mjs','metamorphic')
node('fixed-parity-cost.mjs','fixed-cost')
node('jvm-output-parity.mjs','jvm')

rows=json.loads((root/'fixed-cost/FIXED_PARITY_COST.json').read_text())['rows']
ratios=[]
for r in rows:
 if r['mode']=='incremental' and 'scaled-1000' in r['id']:
  full=next(x for x in rows if x['mode']=='full' and x['id']==r['id'] and x['seed']==r['seed'])
  assert r['decisionProvenanceSHA256']==full['decisionProvenanceSHA256']
  ratios.append(full['fullCallerMs']/r['fullCallerMs'])
assert len(ratios)==3 and min(ratios)>2,ratios
(root/'GATE_PASSED.json').write_text(json.dumps({'ok':True,'ratios':ratios,'proof':'Corrected strictclient tests, metamorphic/actualJVM/FULL_ASSERT and exactfinalfixedcost completed BEFORE repetition; no source policy change.'},indent=2))
node('live-repeat.mjs','live-repeat')
