from pathlib import Path
import subprocess,os
for script,sub in [('live-bench.mjs','live-001'),('live-repeat.mjs','live-repeat-001')]:
 p=Path('runs')/sub;p.mkdir();env=dict(os.environ,OUT=str(p))
 with (p/'stdout.txt').open('x')as out:subprocess.run(['node',script],env=env,stdout=out,stderr=subprocess.STDOUT,check=True)
