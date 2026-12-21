from pathlib import Path
import shutil,subprocess,os
p=Path('.');d=p/'retained';d.mkdir();src=Path('../scheduler_v48/retained')
for n in ['native-tests.mjs','large-parity.mjs','jvm-parity.mjs','jvm-v39-observed-fullassert.mjs','oracle-fixtures.json','bench-data.json','comparison-data.json','fresh-holdouts.json']:shutil.copy2(src/n,d/n)
shutil.copytree(src/'provenance',d/'provenance')
for n in ['native-tests.mjs','large-parity.mjs','jvm-parity.mjs','jvm-v39-observed-fullassert.mjs']:
 with (d/(n+'.stdout.txt')).open('x')as f:subprocess.run(['node',n],cwd=d,stdout=f,stderr=subprocess.STDOUT,check=True)
out=p/'runs/retained-v43-001';out.mkdir()
for n in ['history-tests.mjs','calendar-tests.mjs','full-tests.mjs','extra-native-tests.mjs','search-edge-tests.mjs']:
 with (out/(n+'.stdout.txt')).open('x')as f:subprocess.run(['node',n],cwd='../scheduler_v43',env=dict(os.environ,OUT='../scheduler_v49/'+str(out)),stdout=f,stderr=subprocess.STDOUT,check=True)
