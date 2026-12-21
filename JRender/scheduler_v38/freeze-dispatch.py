# Gate deployment on independent observed new-RNG validation; no fresh outputs used.
import statistics,math
from pathlib import Path
import json
v=json.loads(Path('VALIDATION_COST.json').read_text())['rows'];models=sorted({r['model'] for r in v});ratios={m:statistics.median(r['ms'] for r in v if r['model']==m and r['mode']=='dispatch')/statistics.median(r['ms'] for r in v if r['model']==m and r['mode']=='reference') for m in models}
for m in models:
 rs=[r for r in v if r['model']==m];assert len({json.dumps(r['objective']) for r in rs})==1;assert len({json.dumps(r['logical'],sort_keys=True) for r in rs})==1
score=math.exp(statistics.mean(math.log(x) for x in ratios.values()));accepted=score<=.90 and max(ratios.values())<=1.10
Path('VALIDATION_GATE.json').write_text(json.dumps({'ratios':ratios,'geomean':score,'accepted':accepted,'ruleAlreadyFixed':4,'noFreshOutcomes':True,'criterion':'same10%geometric gain/no>10%familyregression; otherwise reject, no retuning'},indent=2))
assert accepted,'Semantic dispatch failed independent observed validation; stop before fresh outcomes, pivot coverage'
import json,hashlib,datetime
from pathlib import Path
files=['freeze-dispatch.py','VALIDATION_GATE.json','native-dispatch.mjs','native-dispatch-run.mjs','server-dispatch.mjs','bench-dispatch.mjs','FRESH_FREEZE.json','DISPATCH_TRAIN_SELECTION.json','DISPATCH_SELECTION_PROTOCOL.json','fresh-holdouts.json','native-branch.mjs','native-branch-run.mjs','server-branch.mjs','bench-branch.mjs','matched-client.mjs','neutral.mjs','bench-data.json','comparison-data.json','native-edit.mjs','native-domains.mjs','native-temporal.mjs','native-burst.mjs','native-conditional.mjs','native-choice-run.mjs','jfactor-lex.experimental.cjs']
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
out={'frozenAtCST':datetime.datetime.now().isoformat()+' CST','files':{p:sha(p) for p in files},'originalEngineSHA256':sha('/Users/user-rodri/Home/Dev/JEditor/engine/vendor/JFactor_exp6.js'),'actualTimefoldSource':{str(p):sha(p) for p in Path('../scheduler_v29/src').rglob('*') if p.is_file()},'actualTimefoldClasses':{str(p):sha(p) for p in Path('../scheduler_v29/target/classes').rglob('*') if p.is_file()},'actualTimefoldJars':{str(p):sha(p) for p in Path('../scheduler_v18/target/dependency').glob('*.jar')},'configuration':'PRIMARYv37-dispatch frozen actualeditcardinality<=4 originaloverlay ELSEv36branch. Exactv33topology; v33burst/v36branch controls; actualDLA primary, trainedcohortDLA2secondary. Four fresh structures frozenbeforeoutcomes, all prior modelsobserved. short11families1s2seeds5arms,medium6families5sseed0same5arms,longtight100030sseeds0..3v33/branch/dispatch/DLA. Native RNG0aliases1; 4liveconstructorcases not4independentnative RNGstreams. 512MiBheaps one searchthread; warmservices separate startup; all sharedprefix costscharged, no latequality credit.'}
Path('FREEZE.json').write_text(json.dumps(out,indent=2))
