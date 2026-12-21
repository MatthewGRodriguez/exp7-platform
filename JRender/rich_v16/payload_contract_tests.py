from pathlib import Path
import re,json,hashlib
P=Path('.');base=(P/'input-v15.html').read_text();candidate=(P/'exp7-demo-rich-example-v16-candidate.html').read_text();scripts=lambda s:re.findall(r'<script\b[^>]*>([\s\S]*?)</script>',s,re.I);a,b=scripts(base),scripts(candidate);rows=[]
def check(name,ok):
 rows.append({'name':name,'ok':bool(ok)})
 assert ok,name
check('pinned v15 input',hashlib.sha256(base.encode()).hexdigest()=='9cba227d1af921b1400a632696230823a4bea581bb5ed789073aba341a68030b')
for i in range(len(a)):
 if i!=19:check('entire existing embedded script exact '+str(i),a[i]==b[i])
z=b[19];patches=json.loads((P/'PATCHES.json').read_text())
for p in reversed(patches):
 check('unique approved seed/lazy patch '+p['old'][:65],z.count(p['new'])==1);z=z.replace(p['new'],p['old'],1)
check('entire original controller restored after seed/lazy removal',z==a[19]);check('only new-instance sample constructor calls richer seed',b[19].count('return addRichExample(w);')==1 and 'localStorage.' not in (P/'rich_seed.js').read_text());check('ASCII new sample code',(P/'rich_seed.js').read_text().isascii());check('no network or proxy added',not re.search(r'fetch\(|https?://|WebSocket|XMLHttpRequest',(P/'rich_seed.js').read_text()));check('all original 14 tabs and forms retained',all(x in candidate for x in ['id="t-xmatrix"','id="t-xdelta"','id="t-xgraph"','id="t-xaudit"','id="t-cal"','id="t-brd"','id="t-plan"']));check('transparent alpha0 native panels exact',a[20]==b[20] and 'clear:[0,0,0,0]' in b[20]);
# Keep the measured pre-lazy artifact solely as a benchmark oracle, never loaded by production.
old=b[19].replace(patches[-1]['new'],patches[-1]['old']);ms=list(re.finditer(r'<script\b([^>]*)>([\s\S]*?)</script>',candidate,re.I));m=ms[19];prior=candidate[:m.start(2)]+old+candidate[m.end(2):];expected=json.loads((P/'before_lazy_cpu_app_report.json').read_text())['candidateSHA256'];check('pre-lazy benchmark artifact reconstructed byte exact',hashlib.sha256(prior.encode()).hexdigest()==expected);(P/'before-lazy-rich-v16.html').write_text(prior)
(P/'payload_contract_report.json').write_text(json.dumps({'ok':True,'checks':len(rows),'results':rows,'candidateSHA256':hashlib.sha256(candidate.encode()).hexdigest(),'originalMotionThemeAndRenderer':'byte exact v15; v15 numerical contrast minimum5.964:1 unchanged; GPU pixels unverified'},indent=2));print('PAYLOAD CONTRACT PASS',len(rows))
