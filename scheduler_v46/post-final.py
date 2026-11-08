from pathlib import Path
import subprocess,os,shutil
p=Path('.');root=p/'runs/post-final-001';root.mkdir()
for script,sub in [('boundary-cost.mjs','boundaries'),('jvm-final-parity.mjs','jvm')]:
 out=root/sub;out.mkdir()
 with (out/'stdout.txt').open('x')as log:subprocess.run(['node',script],env=dict(os.environ,OUT=str(out)),stdout=log,stderr=subprocess.STDOUT,check=True)
d=p/'retained';d.mkdir();src=Path('../scheduler_v45/retained')
for name in ['native-tests.mjs','large-parity.mjs','jvm-parity.mjs','jvm-v39-observed-fullassert.mjs','oracle-fixtures.json','bench-data.json','comparison-data.json','fresh-holdouts.json']:shutil.copy2(src/name,d/name)
shutil.copytree(src/'provenance',d/'provenance')
for name in ['native-tests.mjs','large-parity.mjs','jvm-parity.mjs','jvm-v39-observed-fullassert.mjs']:
 with (d/(name+'.stdout.txt')).open('x')as log:subprocess.run(['node',name],cwd=d,stdout=log,stderr=subprocess.STDOUT,check=True)
out=p/'runs/retained-v43-001';out.mkdir()
for name in ['history-tests.mjs','calendar-tests.mjs','full-tests.mjs','extra-native-tests.mjs','search-edge-tests.mjs']:
 with (out/(name+'.stdout.txt')).open('x')as log:subprocess.run(['node',name],cwd='../scheduler_v43',env=dict(os.environ,OUT='../scheduler_v46/'+str(out)),stdout=log,stderr=subprocess.STDOUT,check=True)
