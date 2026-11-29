import json,subprocess
C=json.load(open('t2.json'))['commands']
steps=[{"tool":"execute","arguments":c} for c in C]
note=("Exp7 clothing iron (brief bmx12pebvyg), 1 mm = 1 px, tip toward +X, Z up. Soleplate: a pointed 4 mm plate (the teardrop outline, three rounded corners). "
      "Shell: the tapered body on top of it (extruded with a 7 degree inward taper). Handle: an arch over the rear half with a rounded top bar. "
      "SteamButton: a small domed cap on the handle. Dial: the temperature dial on the shell. Puff1..3: steam clouds, each two joined spheres, resting inside the shell and carried out by the press motions.")
json.dump({"note":note,"steps":steps},open('solidcraft.json','w'),indent=1)
spec={
 "format":"exp7-pipeline/1","briefId":"bmx12pebvyg","title":"Clothing iron that steams",
 "views":{"object":{"w":380,"h":300},"card":{"w":440,"h":300}},
 "light":{"type":"AREA","sizeM":0.25,"azimuthDeg":-50,"elevationDeg":60,"distanceM":0.5},
 "camera":{"focalMm":135,"elevationDeg":32,"azimuthDeg":-35,"framing":1.15},
 "render":{"samples":128,"scale":2},
 "object":{"kind":"parts","parts":[]},
 "motions":[],
 "interaction":{"interrupt":"ignore"},
 "palette":{"paper":"#FFFFFF","ink":"#24232B","mutedInk":"#4D4C57","rule":"#DCDCE3","lavender":"#ECEAF3","mint":"#BFE8D6","accent":"#7D74A8","tile":"#FDFDFE","desk":"#F3F3F5"},
 "card":{"title":"Clothing iron","button":"Press to steam","result":"Resting","resultBusy":"Heating up","buttonFill":"mint","resultEnd":"Steaming","resultBusyBack":"Cooling down"},
 "poses":{"hoverLiftMm":1.5,"pressScale":0.98,"framesPerMotion":5},
 "timing":{"pressMs":60},
 "authoring":{"solid":"authored/solidcraft.json","look":"authored/look.py","toneBands":4}}
e=json.loads(subprocess.check_output(['/Applications/SolidCraft.app/Contents/MacOS/solidcraft-cli','eval','t2.sc','--quiet','--json-out','e2.json']) or b'{}') if False else json.load(open('e2.json'))
B={b['name']:b['bbox'] for b in e['bodies']}
def r(v): return [round(x,3) for x in v]
mat={"Soleplate":("rule",0.28,0.8,None),"Shell":("accent",0.34,0.5,"Soleplate"),"Handle":("ink",0.42,0.35,"Shell"),
     "SteamButton":("mint",0.4,0.4,"Handle"),"Dial":("tile",0.45,0.4,"Shell"),
     "Puff1":("lavender",0.85,0.15,"Shell"),"Puff2":("lavender",0.85,0.15,"Shell"),"Puff3":("lavender",0.85,0.15,"Shell")}
for n,(c,ro,sp,par) in mat.items():
    p={"name":n,"boundsMm":{"min":r(B[n]['min']),"max":r(B[n]['max'])},"material":{"color":c,"roughness":ro,"specular":sp}}
    if par: p["parent"]=par
    spec["object"]["parts"].append(p)
def M(i,part,axis,to,dur,ease,rel,delay=0):
    m={"id":i,"trigger":"press","part":part,"kind":"translate","axis":axis,"from":0,"to":to,"durationMs":dur,"easing":ease,"release":{"durationMs":rel,"easing":"easeOut"}}
    if delay: m["delayMs"]=delay
    return m
spec["motions"]=[
 M("lift","Soleplate",[0,0,1],7,120,"easeOut",160),
 M("button","SteamButton",[0,0,-1],2.5,60,"easeOut",100),
 M("puffOne","Puff1",[1,0.1,0.9],46,320,"easeOut",200,30),
 M("puffTwo","Puff2",[0.7,-0.8,1],44,340,"easeOut",200,80),
 M("puffThree","Puff3",[0.5,0.9,1.2],40,360,"easeOut",200,130)]
json.dump(spec,open('spec.json','w'),indent=1)
