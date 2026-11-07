from pathlib import Path
import re,json,hashlib
P=Path('.');digest=lambda b:hashlib.sha256(b).hexdigest();base=(P/'input-v16.html').read_bytes();cand=(P/'exp7-demo-planner-v17-candidate.html').read_bytes();extract=lambda b:re.findall(r'<script\b[^>]*>([\s\S]*?)</script>',b.decode(),re.I)
a,b=extract(base),extract(cand);checks=[]
def check(name,ok):
 assert ok,name
 checks.append({'name':name,'ok':True})
check('pinned v16 bytes',digest(base)=='7cc80dd66ab12d3ca7edb98b898f97b589c1737b174e0d193d4a6607e3f437f8')
check('exact added module count',len(b)==len(a)+3)
for i in range(19):check('original script '+str(i)+' exact',a[i]==b[i])
check('original experimental views exact',a[20]==b[22])
restored=b[21]
for patch in reversed(json.loads((P/'PATCHES.json').read_text())):
 check('reversible unique app patch '+str(len(checks)),restored.count(patch['new'])==1)
 restored=restored.replace(patch['new'],patch['old'],1)
check('only declared original app edits',restored==a[19])
for index,name in [(19,'scheduler.js'),(20,'collaboration.js'),(23,'planner_ui.js')]:check('embedded module exact '+name,b[index]==(P/name).read_text())
for n in ['planner_concurrency_report.json','experimental_test_report.json','motion_test_report.json','slab_test_report.json','original_cpu_regression_report.json','cpu_app_motion_allowed_report.json','cpu_app_no_matchmedia_report.json']:
 r=json.loads((P/n).read_text());check('final candidate evidence '+n,r['ok']and r['candidateSHA256']==digest(cand))
r={'ok':True,'checks':len(checks),'candidateSHA256':digest(cand),'sourceV16SHA256':digest(base),'results':checks,'originalScripts':len(a),'candidateScripts':len(b),'GPU':'Not tested: byte identity and exact CPU regressions are not pixel proof'}
(P/'payload_contract_report.json').write_text(json.dumps(r,indent=2));print(json.dumps({k:v for k,v in r.items()if k!='results'}))
