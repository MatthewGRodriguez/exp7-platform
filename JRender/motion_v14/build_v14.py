from pathlib import Path
import re,json,hashlib
P=Path(__file__).parent
base=(P/'accepted-v13.html').read_text(); assert hashlib.sha256(base.encode()).hexdigest()=='429a745d77f78fbdf1bedddc372dde0effb49baac3fe15c62dae33851f175ec7'
ms=list(re.finditer(r'<script\b([^>]*)>([\s\S]*?)</script>',base,re.I)); bodies=[m[2] for m in ms];old=bodies[:]
T={'surface':'#ffffff','subtle':'#f4f6fa','text':'#1c2333','muted':'#49556a','accent':'#75510f','border':'#8a96aa','selection':'#2458a6','anchor':'#6841a6','critical':'#fff0e7','moderate':'#fff6dc','low':'#e8f5ef','criticalText':'#8c3600','moderateText':'#6b4300','lowText':'#00664b','clear':[0,0,0,0]}
(P/'THEME.json').write_text(json.dumps({'version':14,'tokens':T,'backdrop':'no root fill; GPU clear alpha0; premultiplied canvas','content':'opaque light content panels retained','motion':'v13 geometry, light direction/orientation, alpha coverage and timing unchanged; side material neutral mapped to light theme'},indent=2))
def replace(i,a,b):
 assert a in bodies[i],(i,a);bodies[i]=bodies[i].replace(a,b)
# Preserve renderer default opaque behavior for opaque clients; only alpha-cleared views choose premultiplication.
replace(9,'r.clear = o.clear || [0, 0, 0, 1];','r.clear = o.clear || [0, 0, 0, 1]; r.alphaMode = o.alphaMode || (r.clear[3] < 1 ? \'premultiplied\' : \'opaque\');')
replace(9,"alphaMode: 'opaque'","alphaMode: this.alphaMode")
replace(9,'placeholderColor: rgba(140, 140, 150)','placeholderColor: rgba(73, 85, 106)')
# Runtime generated tokens and every initial/new component use the same light palette.
hexmap={'#121212':T['surface'],'#e8e8e8':T['text'],'#e0af68':T['accent'],'#3a1a00':T['critical'],'#3a2e00':T['moderate'],'#0a2a1e':T['low'],'#1a2744':'#e7eefb','#243556':'#dce8fb','#7aa2f7':T['selection'],'#bb9af7':T['anchor']}
for i in [8,18]:
 for a,b in hexmap.items():
  if a in bodies[i]:bodies[i]=bodies[i].replace(a,b)
replace(18,"const RISK_COL=","const RISK_TEXT={C:'#8c3600',M:'#6b4300',L:'#00664b'};\nconst RISK_COL=")
replace(18,"'color:'+col[0]+';font-size:10px'","'color:'+RISK_TEXT[rk.c]+';font-size:10px'")
replace(18,"'color:'+RISK_COL[rk.c][0]+';font-weight:700'","'color:'+RISK_TEXT[rk.c]+';font-weight:700'")
replace(18,'sp.style.color=L.color','sp.style.color=RISK_TEXT[L.k]')
replace(18,'const fg=rgba(232,232,232), bg=rgba(30,30,36), bd=rgba(100,100,120), fb=rgba(122,162,247);','const fg=rgba(28,35,51), bg=rgba(255,255,255), bd=rgba(138,150,170), fb=rgba(36,88,166);')
replace(18,'focusBorder:fb,','focusBorder:fb,caretColor:fg,placeholderColor:rgba(73,85,106),selColor:rgba(36,88,166,55),')
# The original calendarTemplate creates explicit dark tokens; re-theme its seed components, not its algorithms.
replace(18,"comp('resources','Resources'","Object.values(w.components).forEach(c=>{if(c.view)c.view.theme=th;});\n  comp('resources','Resources'")
# Host layout palette only: no layout, text-fit, key, hit, model or algorithm change.
arraymap={'[10,10,10,255]':'[255,255,255,255]','[232,232,232,255]':'[28,35,51,255]','[224,175,104,255]':'[117,81,15,255]','[247,118,142,255]':'[140,54,0,255]','[30,30,36,255]':'[255,255,255,255]','[80,80,100,255]':'[138,150,170,255]','[58,58,58,255]':'[138,150,170,255]','[18,18,18,255]':'[255,255,255,255]','[42,42,42,255]':'[138,150,170,255]','[51,51,51,255]':'[138,150,170,255]','[122,162,247,255]':'[36,88,166,255]','[187,154,247,255]':'[104,65,166,255]','[125,207,255,220]':'[36,88,166,220]','[220,220,220,255]':'[28,35,51,255]','[200,200,200,255]':'[28,35,51,255]','[180,180,180,255]':'[73,85,106,255]','[160,160,160,255]':'[73,85,106,255]','[122,162,247,100]':'[150,180,230,55]','[122,162,247,70]':'[150,180,230,40]','[125,207,255,50]':'[150,180,230,35]','[255,255,255,20]':'[36,88,166,10]','[255,255,255,40]':'[36,88,166,18]','[255,255,255,26]':'[36,88,166,14]','[255,255,255,22]':'[36,88,166,14]','[255,255,255,16]':'[36,88,166,32]'}
for a,b in arraymap.items():bodies[15]=bodies[15].replace(a,b)
replace(15,'o.fg=dim(o.fg,c.bg,0.65)','o.fg=[73,85,106,255]')
replace(15,'o.fg=dim(o.fg,c.bg,0.75)','o.fg=[73,85,106,255]')
replace(15,'o.size=o.size||c.size||FS; return o;','if(n.hasAttribute(\'disabled\')){o.fg=[73,85,106,255];o.boxbg=[244,246,250,255];} o.size=o.size||c.size||FS; return o;')
replace(15,'R(bg,0,0,width,Math.max(40,H),0,ctx.bg);','/* transparent outer backdrop: retain root node/IDs, emit no fill */')
# Real scene and fresh-reference helpers must agree on transparent clear.
for i in [15,17]:
 replace(i,'clear:[10/255,10/255,10/255,1]','clear:[0,0,0,0]')
# Same source side alpha/geometry/orientation; neutral side material instead of black on light panels.
for a,b in {'#000000da':'#64748bda','#000000ec':'#64748bec','#00000043':'#64748b43','#00000062':'#64748b62'}.items():replace(17,a,b)
# Existing GPU parity helper now compares alpha as well as RGB (not executed by CPU tests).
replace(17,"a[i+2]!==b[i+2])diffPx++","a[i+2]!==b[i+2]||a[i+3]!==b[i+3])diffPx++")
replace(17,"let diffPx=0,ink=0,hitDiff=0,hits=0;","let diffPx=0,ink=0,hitDiff=0,hits=0,transparentPixels=0;")
replace(17,"if(a[i]>40||a[i+1]>40||a[i+2]>40)ink++;","if(a[i+3]===0)transparentPixels++;else ink++;")
replace(17,"return{diffPx,ink,px:a.length/4","return{diffPx,ink,transparentPixels,alphaAtCanvasOrigin:a[3],px:a.length/4")
cfg=json.loads(bodies[17].split('\n',1)[0].split('=',1)[1].rstrip(';'))
(P/'slab-config.json').write_text(json.dumps(cfg,indent=2))
# Expose immutable presentation manifest before the unchanged app boot.
bodies[18]='window.EXP7_LIGHT_THEME=Object.freeze('+json.dumps(T,separators=(',',':'))+');\n'+bodies[18]
out=base
for m,b in reversed(list(zip(ms,bodies))):out=out[:m.start(2)]+b+out[m.end(2):]
out=out.replace('Exp7 motion v13 candidate','Exp7 light v14 candidate')
out=out.replace('background:#0a0a0a;overflow:hidden;min-height:60px','background:transparent;overflow:hidden;min-height:60px')
out=out.replace('.jrv canvas{display:block;width:100%}', '.jrv canvas{display:block;width:100%;background:transparent}.jrv{color-scheme:light}.jrerr{color:#8c3600}input,select,textarea{color-scheme:light}input::placeholder,textarea::placeholder{color:#49556a;opacity:1}')
(P/'exp7-demo-light-v14-candidate.html').write_text(out)
(P/'slabs.js').write_text(bodies[17][bodies[17].index('/* Original PX2/'):])
# Preserve all untouched engine/controller blocks byte-for-byte; presentation changes explicitly enumerated.
manifest={'version':14,'sha256':hashlib.sha256(out.encode()).hexdigest(),'bytes':len(out.encode()),'baselineSHA256':hashlib.sha256(base.encode()).hexdigest(),'unchangedScriptIndices':[i for i,(a,b) in enumerate(zip(old,bodies)) if a==b],'presentationChangedScriptIndices':[i for i,(a,b) in enumerate(zip(old,bodies)) if a!=b],'embeddedWasmFontPayloadsByteExact':all(old[i]==bodies[i] for i in [11,12,13]),'coreAlgorithmsByteExact':all(old[i]==bodies[i] for i in range(8)),'WASI':False,'Boa':False}
(P/'manifest.json').write_text(json.dumps(manifest,indent=2)); print(json.dumps(manifest))
