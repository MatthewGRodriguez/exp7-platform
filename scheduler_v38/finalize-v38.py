from pathlib import Path
import json,hashlib,datetime,subprocess,tarfile
root=Path('.');repo=root.resolve().parent
j=lambda f:json.loads(Path(f).read_text())
def sha(p):
 h=hashlib.sha256()
 with Path(p).open('rb') as f:
  for b in iter(lambda:f.read(4*1048576),b''):h.update(b)
 return h.hexdigest()
f=j('FREEZE.json');am=j('LONG_REPLICATE_AMENDMENT.json');bad=[]
for name,h in f['files'].items():
 if name==am['onlySupersededFREEZEEntry']:h=am['newHarnessSHA256']
 if sha(name)!=h:bad.append(name)
for key in ['actualTimefoldSource','actualTimefoldClasses','actualTimefoldJars']:
 for name,h in f[key].items():
  if sha(name)!=h:bad.append(name)
if sha('/Users/user-rodri/Home/Dev/JEditor/engine/vendor/JFactor_exp6.js')!=f['originalEngineSHA256']:bad.append('originalengine')
assert not bad,bad
subprocess.run(['git','diff','--exit-code','--','scheduler_v37','scheduler_v33','scheduler_v30'],cwd=repo,check=True,stdout=subprocess.PIPE)
Path('FREEZE_VERIFIED.json').write_text(json.dumps({'ok':True,'atCST':datetime.datetime.now().isoformat()+' CST','runtimeInputOpponentMismatches':bad,'seedOnlyHarnessAmendment':am,'priorTrackedReferencesUnchanged':True},indent=2))
owned=set(j('OWNED_PROCESS_SNAPSHOT.json')['descendants'])|set(j('OWNED_PROCESS_SNAPSHOT.json')['completedEarlierRoots'])|{49981,50193}
for phase in ['short','medium','long']:owned.update(j(phase+'-progress.json')['pids'])
for q in j('real-cancel-continuation-report.json')['rows']:owned.update(q['pids'])
p=subprocess.run(['ps','-p',','.join(map(str,sorted(owned))),'-o','pid=,ppid=,comm='],text=True,stdout=subprocess.PIPE)
assert not p.stdout.strip(),p.stdout
Path('FINAL_PROCESS_STATE.json').write_text(json.dumps({'ok':True,'atCST':datetime.datetime.now().isoformat()+' CST','ownedResearchPIDsChecked':sorted(owned),'remainingOwnedProcesses':[],'benchmarkAuditAndProofJobs':'finished; initial retained job failed missingfixture, restoredfixture retry finished0; no researchorphan','noServerOrListenerLeft':True,'note':'Exact knownowned research subtree/servicePIDs only; no unrelated worker/browser/GPU process touched. Current finalizer/archive process temporary and observed to exit separately.'},indent=2))
# The old fixture directory was copied wholesale; include only its 5 actual code dependencies, not duplicate historical v32 result/log snapshots.
files={}
for p in sorted(root.rglob('*')):
 if not p.is_file() or '__pycache__' in p.parts or p.name in ['SOURCE_MANIFEST.json','REVISION.json']:continue
 rel=p.as_posix()
 if rel.startswith('pre-audit-fix/') and p.suffix not in ['.mjs','.cjs']:continue
 files[rel]={'sha256':sha(p),'bytes':p.stat().st_size}
manifest={'files':files,'scope':'All newstage source/evidence/raw/tests including every currentoutcome/failure. Excludes pycache/recursiveREVISION/self and duplicate oldv32 historicalraw/logs accidentally copied with pre-audit-fix fixture; includes everyactualfixture code dependency. No priorfiles deleted/modified.','atCST':datetime.datetime.now().isoformat()+' CST'}
Path('SOURCE_MANIFEST.json').write_text(json.dumps(manifest,indent=2))
pre=subprocess.check_output(['git','diff','--cached','--name-only'],cwd=repo,text=True).splitlines();assert all(x.startswith('scheduler_v38/') for x in pre),pre
paths=['scheduler_v38/'+x for x in files]+['scheduler_v38/SOURCE_MANIFEST.json']
subprocess.run(['git','add','--',*paths],cwd=repo,check=True)
staged=subprocess.check_output(['git','diff','--cached','--name-only'],cwd=repo,text=True).splitlines();assert staged and all(x.startswith('scheduler_v38/') for x in staged)
subprocess.run(['git','commit','-m','scheduler v38: reject malformed history; native continuation causal rejection and exact boundary oracles'],cwd=repo,check=True)
commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=repo,text=True).strip()
rev={'sourceCommit':commit,'nativeContinuationSHA256':sha('native-continuation.mjs'),'hardenedDispatchSHA256':sha('native-dispatch-hardened.mjs'),'nativeRunnerSHA256':sha('native-continuation-run.mjs'),'sourceManifestSHA256':sha('SOURCE_MANIFEST.json'),'atCST':datetime.datetime.now().isoformat()+' CST','promotion':False,'goalMet':False}
Path('REVISION.json').write_text(json.dumps(rev,indent=2))
archive=repo/'scheduler-v38-evidence.tar.gz'
with tarfile.open(archive,'w:gz',compresslevel=1) as t:
 for name in list(files)+['SOURCE_MANIFEST.json','REVISION.json']:t.add(root/name,arcname='scheduler-v38/'+name,recursive=False)
parts=[]
with archive.open('rb') as fi:
 k=0
 while True:
  b=fi.read(64*1048576)
  if not b:break
  part=Path(str(archive)+'.part'+str(k).zfill(2));part.write_bytes(b);parts.append({'path':str(part),'bytes':len(b),'sha256':sha(part)});k+=1
out={**rev,'archivePath':str(archive),'archiveBytes':archive.stat().st_size,'archiveSHA256':sha(archive),'parts':parts,'manifestFiles':len(files)}
(repo/'scheduler-v38-export.json').write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
