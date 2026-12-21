from pathlib import Path
import ast,re,json,hashlib
P=Path(__file__).parent
base=(P/'accepted-light-v14.html').read_text();candidate=(P/'exp7-demo-four-views-v15-candidate.html').read_text();scripts=lambda s:re.findall(r'<script\b[^>]*>([\s\S]*?)</script>',s,re.I)
a,b=scripts(base),scripts(candidate);rows=[]
def check(name,ok):
 rows.append({'name':name,'ok':bool(ok)})
 assert ok,name
check('pinned v14 input',hashlib.sha256(base.encode()).hexdigest()=='019f0dcdf84b28663aa4110387384fb9f9a7f0aac89ec5114e972da69fce9763')
for i in list(range(15))+[16,17]:check('original embedded script exact '+str(i),a[i]==b[i])
for i,j in [(15,15),(18,19)]:
 restored=b[j]
 patches=[]
 for n in ast.walk(ast.parse((P/'build_v15.py').read_text())):
  if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id=='rep' and ast.literal_eval(n.args[0])==i:patches.append((ast.literal_eval(n.args[1]),ast.literal_eval(n.args[2])))
 for old,new in reversed(patches):
  check('unique approved instrumentation '+str(i)+' '+old[:45],restored.count(new)==1)
  restored=restored.replace(new,old)
 check('entire original script restored after documented wrappers '+str(i),restored==a[i])
for name in ['audit.js','experiments.js','hosts.html']:
 source=(P/name).read_text();check('ASCII shipped addition '+name,source.isascii());check('no banned words '+name,not re.search('trainee|instructor',source,re.I))
source=(P/'experiments.js').read_text();palette=dict(re.findall(r"(\w+):'(#[0-9a-fA-F]{6})'",re.search(r'C=\{(.*?)\},color',source).group(1)))
def lum(c):
 x=[int(c[i:i+2],16)/255 for i in [1,3,5]];x=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in x];return sum(a*b for a,b in zip(x,[.2126,.7152,.0722]))
surfaces=['#ffffff','#f4f6fa','#e7eefb','#f2eefa','#fff0e7','#fff6dc','#e8f5ef'];contrast=[]
for key in ['text','muted','blue','error']:
 for bg in surfaces:
  x,y=sorted([lum(palette[key]),lum(bg)]);ratio=(y+.05)/(x+.05);contrast.append({'text':palette[key],'surface':bg,'ratio':ratio});check('text contrast '+key+' on '+bg,ratio>=4.5)
check('native transparent GPU clear contract','clear:[0,0,0,0]' in source)
check('no opaque root node',"this.add('root:bg',[]);" in source)
check('checker-valid isolated preview ID',bool(re.search("id:'p_[0-9a-z]+'",source)))
check('fork previews not globally instrumented',"P.check= " not in candidate and 'P.check = ' not in candidate)
check('real timeline not persistent invented data',"rows=[]" in (P/'audit.js').read_text())
report={'ok':True,'checks':len(rows),'candidateSHA256':hashlib.sha256(candidate.encode()).hexdigest(),'results':rows,'minimumTextContrast':min(z['ratio'] for z in contrast),'contrast':contrast,'GPU':'NOT TESTED: numerical color contracts, not rendered pixels'}
(P/'payload_contract_report.json').write_text(json.dumps(report,indent=2));print('PAYLOAD CONTRACT PASS',len(rows),'contrast min',report['minimumTextContrast'])
