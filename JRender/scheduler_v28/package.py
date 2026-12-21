# Run from a neutral cwd, passing this absolute script path, to avoid select.py shadows.
import os,json,hashlib,tarfile,datetime,subprocess
from pathlib import Path
root=Path(__file__).resolve().parent;os.chdir(root)
commit=subprocess.check_output(['git','-C','..','rev-parse','HEAD'],text=True).strip()
r=dict(sourceCommit=commit,baseCommit='d342e02d67562fd0ad581fcba65e990ec1b7f708',timeChicago=datetime.datetime.now().astimezone().isoformat(),artifactKind='Research CLI/module and exact raw evidence, NOT HTML/UI promotion',moduleSHA256=hashlib.sha256(Path('anytime.js').read_bytes()).hexdigest(),adapterSHA256=hashlib.sha256(Path('jfactor-calendar.js').read_bytes()).hexdigest(),originalEngineSHA256=hashlib.sha256(Path('provenance/JFactor_exp6.js').read_bytes()).hexdigest(),counterCaveat='v28/v27/index-only exact completed originalBest receipts independently reconstructed from full fsynced perrequest audit. Engine work includes late/cleanup; ONLY public pre-cutoff validated/encoded checkpoints receive quality credit. Ring256 only display; caller owns snapshot persistence.',status='See FINDINGS/SUMMARY/CHECKPOINT for full measured losses and remaining work',acceptedMain='v20 f26730740137cc020ff545f8401375bb7aa86a97f89f597ab0bb1fa081235014 unchanged',metadataPolicy='revision/manifest/archive added after local sourcecommit, no remote/publication')
Path('REVISION.json').write_text(json.dumps(r,indent=2)+'\n')
files=sorted(p for p in root.rglob('*')if p.is_file()and'__pycache__'not in p.parts and p.name not in['SOURCE_SHA256.json','scheduler-v28-source-and-evidence.tar.gz']);assert not any(p.is_symlink()for p in files)
Path('SOURCE_SHA256.json').write_text(json.dumps({str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest()for p in files},indent=2)+'\n');out=root/'scheduler-v28-source-and-evidence.tar.gz'
with tarfile.open(out,'w:gz')as t:
 for p in files+[root/'SOURCE_SHA256.json']:t.add(p,arcname='scheduler_v28/'+str(p.relative_to(root)),recursive=False)
print(json.dumps(dict(sourceCommit=commit,moduleSHA=r['moduleSHA256'],adapterSHA=r['adapterSHA256'],archiveSHA256=hashlib.sha256(out.read_bytes()).hexdigest(),archiveBytes=out.stat().st_size,files=len(files)+1,archive=str(out)),indent=2))
