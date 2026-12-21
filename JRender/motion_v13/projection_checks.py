import ast,json,math,hashlib
from pathlib import Path
c=json.loads(Path("slab-config.json").read_text());tree=ast.parse(Path("original-draw.py").read_text());rows=[]
parts=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=="P" for t in n.targets))
parts={p[0]:{"height":p[5]+p[3],"thick":p[3]} for p in parts}
D=c["camera"]["distancePx"];E=c["camera"]["exaggeration"];S=c["camera"]["cameraShiftPx"];hp=c["camera"]["pivotHeight"]
def front(h,d=D):return -S*E*(h-hp)/(d-E*(h-hp))
for kind,part in [("outer","panel"),("inner","card1")]:
 p=parts[part];f=front(p["height"]);r=front(p["height"]-p["thick"])-f
 for name,actual,expected in [("front",c["front"][kind],f),("ring",c["ring"][kind],r)]:
  rows.append({"name":kind+" "+name+" independently derived source pinhole coefficient","ok":abs(actual-expected)<.0002,"compiled":actual,"independent":expected})
 for x,y in [(-1,-1),(-1,1),(0,0),(1,-1),(1,1)]:
  rows.append({"name":kind+" pinhole view "+str((x,y)),"ok":max(abs(x*f-x*c["front"][kind]),abs(y*f-y*c["front"][kind]))<.001})
 rows.append({"name":kind+" wrong camera distance rejected","ok":abs(front(p["height"],D*.7)-c["front"][kind])>.01})
assert all(r["ok"] for r in rows),rows
Path("projection_check_report.json").write_text(json.dumps({"ok":True,"checks":len(rows),"results":rows,"sourceParts":parts,"candidateSHA256":hashlib.sha256(Path("exp7-demo-motion-v13-candidate.html").read_bytes()).hexdigest(),"limits":"Independent CPU pinhole coefficient and negative-distance test; NOT a candidate GPU perspective/VP/art-gate pass"},indent=2));print("INDEPENDENT SOURCE PINHOLE PASS",len(rows))
