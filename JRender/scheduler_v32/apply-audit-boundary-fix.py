from pathlib import Path
import shutil,json,hashlib,datetime
old=Path('pre-audit-fix')
if old.exists():raise RuntimeError('one-shot source/evidence preservation already applied')
old.mkdir()
for n in ['native-edit.mjs','jfactor-lex.experimental.cjs','score-algebra.cjs','neutral.mjs']:
 shutil.copy2(n,old/n)
for n in ['native-domains.mjs','FREEZE.json','postcommit-cancel-report.json','postcommit-cancel-initial-stdout.txt']:
 if Path(n).exists():shutil.copy2(n,old/n)
for p in list(Path('.').iterdir()):
 if p.is_file() and any(p.name.startswith(n+'-') for n in ['ablation','medium','long']):shutil.move(str(p),str(old/p.name))
p=Path('native-domains.mjs');s=p.read_text().replace(' resetBase(){',' resetBase(index=true){').replace('this.baseVersion=b.id;this.domains.ensure()','this.baseVersion=b.id;if(index)this.domains.ensure();else this.baseVersion=null').replace('this.stats.nativeImprovedGoals++;this.resetBase();return','this.stats.nativeImprovedGoals++;this.resetBase(false);return');p.write_text(s)
s=Path('bench-matched.mjs').read_text();s=s.replace("phase=process.argv[2]||'ablation'", "phase=process.argv[2]||'finalshort'")
s=s.replace("if(phase==='long')", "if(phase==='finallong')").replace("seeds=[0,1,2,3];arms=['v31','v32','timefold-cohort-dla-2','timefold-dla','timefold-ruin-la']", "seeds=[0,1,2,3];arms=['v31','v32','timefold-cohort-dla-2','timefold-dla']")
s=s.replace("if(phase==='medium')", "if(phase==='finalmedium')").replace("ids=[all[0].id,all[1].id,all[5].id];budgets=[5000];seeds=[0,1]", "ids=[all[0].id,all[3].id,all[5].id];budgets=[5000];seeds=[0]")
s=s.replace("seeds=[0,1],arms=","seeds=[0],arms=")
Path('bench-final.mjs').write_text(s)
files=['native-domains.mjs','native-edit.mjs','jfactor-lex.experimental.cjs','matched-client.mjs','bench-final.mjs','server.mjs','comparison-data.json']
Path('FREEZE.json').write_text(json.dumps({'timeCST':datetime.datetime.now().isoformat(),'sourceSHA256':{f:hashlib.sha256(Path(f).read_bytes()).hexdigest() for f in files},'boundaryFix':'Post-commit occupancy rebuild could cancel before audit/publication of completed live commit. Defer cache reindex to next Best; discard stale frontier immediately. Original/reference/v30 core unchanged. Pre-fix four30s seeds +all prior ablation preserved separately, NOT final-source numbers.','plan':'Final9family1sseed0fourarms baseline31/coverage/full/selected;5stight128/1000/connected160seed0fourarms31/full/selected/DLA;30stight1000seeds0..3fourarms31/full/selected/DLA. Sharedprefixphysicallyoncechargedall. PriorstrongRR/fourlongseeds preserved as prototype only; no misleading merged final-source claim.'},indent=2))
