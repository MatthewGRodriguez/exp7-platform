/* Exp7 views on JRender v3 (Artist build jrender-exp7: classic + full_small.wasm + dejavu[+bold].jrf).
   Host-side only: a layout pass that turns the REAL atlas/runtime.js view HTML (parsed off-screen with DOMParser, never inserted)
   into JRender draw lists (rects, rounded rects, borders, text runs, wasm-wrapped text boxes / richText, hit regions, one scroll group per view),
   with keyed node ids so later renders become patches. All views share ONE wasm Core (one scene handle per view) and ONE
   JRender.GPUContext (one device, one shader module, one pipeline). No fallback drawing of any kind.
   v3: TextField (glue owns hidden textarea), DRAG+MOD events, richText/RS mixed-style wraps, autoSize, bold font. */
(function(){
'use strict';
// Raw platform DOM I/O only. No layout, text metrics, stable-ID or diff computation.
// Keep raw ancestor/sibling structure for original key semantics; omit unrelated subtrees.
function serializeDOM(root,{width,font,fontBold}){const nodes=[],refs=[],indices=new Map(),ancestors=new Set();let top=root;for(let n=root;n;n=n.parentNode){ancestors.add(n);top=n}function visit(n,inside=false){const i=nodes.length;indices.set(n,i);refs.push(n);const active=inside||n===root,out={type:n.nodeType,tag:n.nodeType===1?n.tagName:'',attrs:n.nodeType===1?Object.fromEntries([...n.attributes].map(a=>[a.name,a.value])):{},text:active&&n.nodeType===3?n.textContent:'',children:[]};nodes.push(out);if(active||ancestors.has(n))for(const child of n.childNodes||[])out.children.push(visit(child,active));return i}visit(top);return{request:{nodes,root:indices.get(root),width,font,fontBold},refs}}

const {DL,Patch,Core,Renderer,GPUContext,NF,GF,EV,MOD,RS,rgba,embedded,TextField}=window.JRender;
let CORE=null, FONT=0, FONTB=0, GC=null, BOOT=null, INITERR=null; const GID=7;
async function core(){ if(!CORE){ if(typeof WebAssembly!=='object') throw new Error('WebAssembly not available'); CORE=await Core.create(); FONT=await CORE.font(embedded('jr-font')); try{ FONTB=await CORE.font(embedded('jr-font-bold')); }catch(e){ FONTB=FONT; } } return CORE; }
/* one shared GPUContext; its errors are JRender's own plain Errors with .code (no-webgpu | no-adapter | no-device | no-canvas-context) */
function boot(){ if(BOOT) return BOOT; BOOT=(async()=>{ await core(); GC=await GPUContext.create();
  GC.dev.addEventListener('uncapturederror',e=>{ INITERR='WebGPU error: '+e.error.message; console.warn(INITERR); }); GC.dev.lost.then(i=>{ INITERR='WebGPU device lost: '+i.message; }); })(); return BOOT; }
/* text measure (wasm, cached) */
const MC=new Map(); function tw(t,sz,f){ const font=f==null?FONT:f; const k=font+'|'+sz+'|'+t; let v=MC.get(k); if(v===undefined){ v=CORE.measure(font,sz,t); if(!(v>=0)) v=t.length*sz*0.55; MC.set(k,v); } return v; }
/* colours: [r,g,b,a] arrays */
const U=c=>rgba(c[0],c[1],c[2],c[3]==null?255:c[3]);
function col(s,dflt){ if(!s) return dflt; s=s.trim(); let m=s.match(/^#([0-9a-f]{3,8})$/i); if(m){ let h=m[1]; if(h.length<=4) h=h.split('').map(c=>c+c).join(''); return [0,2,4,6].map(i=>i<h.length?parseInt(h.substr(i,2),16):255); }
  m=s.match(/rgba?\(([^)]+)\)/); if(m){ const p=m[1].split(',').map(parseFloat); return [p[0],p[1],p[2],p.length>3?Math.round(p[3]*255):255]; } return dflt; }
function over(fg,bg){ const a=fg[3]/255; return [0,1,2].map(i=>Math.round(fg[i]*a+bg[i]*(1-a))).concat(255); }
function dim(fg,bg,o){ return [0,1,2].map(i=>Math.round(fg[i]*o+bg[i]*(1-o))).concat(255); }
function styleOf(el){ const o={}; (el.getAttribute&&el.getAttribute('style')||'').split(';').forEach(d=>{ const i=d.indexOf(':'); if(i>0) o[d.slice(0,i).trim()]=d.slice(i+1).trim(); }); return o; }
const BLOCK=/^(div|section|header|h1|h2|h3|p|table|tbody|thead|tr|ul|ol|li|details|summary|footer|nav)$/i;
const ROW=['ja-top','ja-calnav','ja-bar','ja-calsel','ja-alts','ja-brow','ja-prow','ja-switch','ja-legend','ja-step'];
const BOXED={'ja-joy':1,'ja-alt':1,'ja-sw':1,'ja-lg':1,'ja-chip':1,'ja-tog':1};
const has=(el,c)=>el.classList&&el.classList.contains(c);
/* what the real runtime.js click handler acts on (document click listener, runtime.js line 287) + proposition rows (demo-local select) */
function actOf(el){ if(el.nodeType!==1) return null; if(el.hasAttribute('disabled')) return null;
  if(el.hasAttribute('data-jv-act')) return 'jv'; /* demo host Plan controls (alternatives toggle / what-if / clear) */
  if(el.hasAttribute('data-ja-act')) return 'act:'+el.getAttribute('data-ja-act'); if(el.hasAttribute('data-alt')) return 'alt';
  if(has(el,'ja-day')&&el.hasAttribute('data-day')) return 'day'; if(has(el,'ja-item')&&el.hasAttribute('data-item')) return 'item';
  if(el.tagName==='TR'&&el.hasAttribute('data-dep-item')) return 'reqrow'; return null; }
const KEYATTR=['data-item','data-day','data-dep-item','data-row','data-alt','data-plan-item','data-step-joy','data-comp','data-tf'];
function fnv(s){ let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return h; }
/* layout: returns {nodes:[{key,id,flags,items,hit,el,act}], H, items, rows, glyphs} */
async function layout(root,width){const raw=serializeDOM(root,{width,font:FONT,fontBold:FONTB}),wire=await CORE.call('layout',JSON.stringify(raw.request)),L=JSON.parse(wire);L._wire=wire;for(const n of L.nodes)n.el=n.dom==null?null:raw.refs[n.dom];return L;}
/* emit one node into a DL / Patch builder */
function items(b,n){ for(const it of n.items){ const k=it[0];
    if(k==='rect') b.rect(it[1],it[2],it[3],it[4],it[5]); else if(k==='rrect') b.rrect(it[1],it[2],it[3],it[4],it[5],it[6]);
    else if(k==='border') b.border(it[1],it[2],it[3],it[4],it[5],it[6],it[7]);
    else if(k==='text') b.text(it[1],it[2],it[3],it[4],FONT,it[5],it[6]?{maxw:it[6],ellipsis:true}:{});
    else if(k==='tbox') b.textBox(it[1],it[2],it[3],it[4],FONT,it[5],it[6],{lineHeight:it[7]});
    else if(k==='rich') b.richText(it[1],it[2],it[3],{maxw:it[4],lineHeight:it[5],font:FONT,boldFont:FONTB}); }
  if(n.hit&&(n.flags&NF.HIT)) b.hit(n.hit[0],n.hit[1],n.hit[2],n.hit[3]); }
const emit=(b,n)=>{ b.node(n.id,n.flags); items(b,n); };
const sig=n=>n.flags+'|'+JSON.stringify(n.items)+'|'+(n.hit||'');
function fullDL(L,W,VH){ const d=new DL(); d.group(GID,GF.SCROLL_Y,0,0,W,VH,W,L.H); L.nodes.forEach(n=>emit(d,n)); d.end(); return d; }
/* patch from old layout to new: keep nodes whose relative order is unchanged (LIS), replace changed ones, remove/insert the rest */
async function diff(A,B,W,VH){const r=JSON.parse(await CORE.call('layoutPatch',A._wire,B._wire));return{p:Uint8Array.from(r.bytes),ops:r.ops};}
/* one view = one canvas + one Renderer (shared Core/device) + one DL scene handle */
const MAXVH=620;
function modsOf(e){ const m=e&&e.mods||0; return {shift:!!(m&MOD.SHIFT),ctrl:!!(m&MOD.CTRL),alt:!!(m&MOD.ALT),meta:!!(m&MOD.META),raw:m}; }
function View(){ this.r=null; this.s=null; this.L=null; this.c=null; this.loads=0; this.patches=0; this.patchOps=null; this.hov=null; this.onact=null; this.ondrag=null; this.fields=[]; this._auto=null; }
View.prototype.clearFields=function(){ (this.fields||[]).slice().forEach(f=>{ try{ f.remove(); }catch(e){} }); this.fields=[]; };
View.prototype.show=async function(canvas,root,W,opt){ await boot(); if(INITERR) throw new Error(INITERR); opt=opt||{};
  this.clearFields();
  const t0=performance.now(), L=await layout(root,W), VH=Math.min(L.H,MAXVH); L.W=W; L.VH=VH;
  if(this.c!==canvas){ if(this.s) this.s.free(); this.r=null; this.s=null; this.L=null; this.c=canvas; if(this._auto){ try{ this._auto(); }catch(e){} this._auto=null; } }
  if(!this.r){ this.r=await Renderer.init({canvas,core:CORE,context:GC,clear:[10/255,10/255,10/255,1],readback:true}); }
  /* actual CSS size = layout size (no 560 clamp, no maxWidth shrink). Host ResizeObserver + V.w drives re-layout; backing = css×dpr via resize(). */
  canvas.style.width=W+'px'; canvas.style.height=VH+'px'; canvas.style.maxWidth=''; canvas.style.display='block';
  const dpr=Math.min(devicePixelRatio||1,3);
  let mode;
  if(!this.s||opt.rebuild){ if(this.s){ this.s.free(); } this.r.resize(W,VH,dpr); this.s=this.r.createScene(W,VH); this.s.dragThreshold(4); this.s.load(fullDL(L,W,VH)); this.r.layout([{scene:this.s,x:0,y:0,w:W,h:VH}]); this.r.attach(); /* idempotent; cursor and touch-action handled by JRender */ this.wire(); this.loads++; mode='load'; this.patchOps=null; }
  else { if(this.hov){ const hp=new Patch(); hp.colorItem(this.hov.id,0,this.hov.base); this.s.patch(hp); } /* restore the hovered fill so the diff starts from the drawn base state */ const keepScroll=this.s.scrollPos(GID); const {p,ops}=await diff(this.L,L,W,VH); if(this.L.VH!==VH||this.L.W!==W){ this.r.resize(W,VH,dpr); this.r.layout([{scene:this.s,x:0,y:0,w:W,h:VH}]); }
    if(ops.n) this.s.patch(p); this.s.scroll(GID,keepScroll[0],keepScroll[1]); this.patches++; this.patchOps=ops; mode='patch'; }
  const hid=this.hov&&this.hov.id; this.hov=null; this.L=L; this.byId=new Map(L.nodes.map(n=>[n.id,n])); const hn=hid&&this.byId.get(hid); if(hn&&hn.hov!=null) this.setHover(hn); /* pointer still over the same id: keep its hover */ await this.r.draw(); this.ms=performance.now()-t0;
  return {ms:this.ms,mode,px:[canvas.width,canvas.height],L,VH,ops:this.patchOps,handle:this.s.h}; };
View.prototype.wire=function(){ const s=this.s; if(!s) return; s.dragThreshold(4);
  s.onevent=e=>{ const n=e.id!=null&&this.byId&&this.byId.get(e.id); if(!n) return;
    if(e.kind===EV.ENTER&&n.hov!=null){ this.setHover(n); } else if(e.kind===EV.LEAVE&&this.hov===n){ this.setHover(null); }
    else if(e.kind===EV.CLICK&&n.act&&this.onact){ this.onact(n.el,n.act,n,modsOf(e),e); }
    else if((e.kind===EV.DRAGSTART||e.kind===EV.DRAG||e.kind===EV.DRAGEND)&&this.ondrag){ this.ondrag(e.kind===EV.DRAGSTART?'start':e.kind===EV.DRAGEND?'end':'move',n,modsOf(e),e); }
  }; };
View.prototype.setHover=function(n){ const p=new Patch(); if(this.hov&&this.byId.get(this.hov.id)===this.hov) p.colorItem(this.hov.id,0,this.hov.base); if(n) p.colorItem(n.id,0,n.hov); /* item 0 = the fill; border/text keep their colours */ this.hov=n; this.s.patch(p); this.r.draw(); };
View.prototype.textField=function(o){ if(!this.r||!this.s) return null; const f=this.r.textField(this.s,o); this.fields.push(f); return f; };
/* test helpers: pixels and hit ids of the live (patched) scene vs a fresh full load of the same layout */
View.prototype.verify=async function(){ const W=this.L.W, VH=this.L.VH, sp=this.s.scrollPos(GID), hv=this.hov; if(hv) this.setHover(null);
  const a=await this.r.read(); const cv=document.createElement('canvas'); cv.style.cssText='position:fixed;left:-9999px;top:0;width:'+W+'px;height:'+VH+'px'; document.body.appendChild(cv);
  const r2=await Renderer.init({canvas:cv,core:CORE,context:GC,clear:[10/255,10/255,10/255,1],readback:true}); r2.resize(W,VH,this.r.dpr); const s2=r2.createScene(W,VH); s2.load(fullDL(this.L,W,VH)); r2.layout([{scene:s2,x:0,y:0,w:W,h:VH}]); s2.scroll(GID,sp[0],sp[1]);
  const b=await r2.read(); let diffPx=0, ink=0; for(let i=0;i<a.length;i+=4){ if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]) diffPx++; if(a[i]>40||a[i+1]>40||a[i+2]>40) ink++; }
  let hitDiff=0, hits=0; this.hd=[]; for(let y=2;y<VH;y+=7) for(let x=2;x<W;x+=9){ const h1=await this.s.hit(x,y), h2=await s2.hit(x,y); if(h1!==h2){ hitDiff++; if(hitDiff<6) (this.hd=this.hd||[]).push([x,y,h1,h2]); } if(h1!=null) hits++; }
  if(window.JR_KEEP_VERIFY){ window.JR_VA=a; window.JR_VB=b; window.JR_VW=[cv.width,cv.height]; } s2.free(); r2.destroy(); cv.remove(); if(hv) this.setHover(hv); return {diffPx,ink,px:a.length/4,hitDiff,hits,scroll:sp,hitSamples:this.hd.map(([x,y,h1,h2])=>{ const f=h=>{ const n=h!=null&&this.byId.get(h); return h==null?null:(n?n.key:'id '+h+' (not in layout)'); }; return [x,y,f(h1),f(h2)]; })}; };
/* test hooks (drive.py) */
async function selfTest(){ await boot(); const out={};
  /* stale hit: the 6 cases of Ash's t2.mjs, patched scene vs fresh load */
  const mk=(f,h)=>{ const d=new DL(); d.node(5,f); d.rect(10,10,50,20,rgba(255,0,0)); if(h) d.hit(10,10,50,20); return d; }; out.stale=[];
  for(const [nm,f,fl] of [['flags0',p=>p.flags(5,0),0],['replaceNoHit+flags0',p=>{ p.replace(5,q=>q.rect(10,10,50,20,rgba(255,0,0))); p.flags(5,0); },0],['replaceNoHit',p=>p.replace(5,q=>q.rect(10,10,50,20,rgba(255,0,0))),NF.HIT],['replaceF0',p=>p.replace(5,q=>q.rect(10,10,50,20,rgba(255,0,0)),0),0]])
    for(const h of [true,false]){ const s1=CORE.createScene(100,40,1); s1.load(mk(NF.HIT,h)); const p=new Patch(); f(p); s1.patch(p); const s2=CORE.createScene(100,40,1); s2.load(mk(fl,false)); out.stale.push({case:nm,explicitHit:h,patched:await s1.hit(20,15),fresh:await s2.hit(20,15)}); s1.free(); s2.free(); }
  /* notdef: a character outside the font coverage draws a box (ink) and measures 0.6 em */
  const ch='\u7F8E', sz=20; out.notdef={ch,cp:ch.codePointAt(0),has:CORE.hasGlyph(FONT,ch.codePointAt(0)),coverage:CORE.coverage(FONT).length,adv:await CORE.measure(FONT,sz,ch),em06:0.6*sz};
  const cv=document.createElement('canvas'); cv.style.cssText='position:fixed;left:-9999px;top:0;width:60px;height:40px'; document.body.appendChild(cv);
  const r=await Renderer.init({canvas:cv,core:CORE,context:GC,clear:[0,0,0,1],readback:true}); r.resize(60,40,1); const s=r.createScene(60,40); r.layout([{scene:s,x:0,y:0,w:60,h:40}]);
  const ink=async t=>{ const d=new DL(); d.node(1,0); d.text(10,28,sz,rgba(255,255,255),FONT,t); s.load(d); r.draw(); const a=await r.read(); let n=0; for(let i=0;i<a.length;i+=4) if(a[i]>60) n++; return n; };
  out.notdef.inkMissing=await ink(ch); out.notdef.inkSpace=await ink(' '); s.free(); r.destroy(); cv.remove();
  /* wrapped text: a paragraph laid out narrow becomes one DL.textBox; its line count is core.wrap's, and the drawn ink has that many line bands */
  const d0=new DOMParser().parseFromString('<div id="app"><p>Getting there by night train and bus, then hotel check-in, museum visit and a seafood dinner before packing bags.</p></div>','text/html').getElementById('app');
  const L=await layout(d0,220), tb=L.tboxes[0], cw=await CORE.wrap(FONT,tb.size,tb.text,tb.maxw,{lineHeight:tb.lh});
  const cv2=document.createElement('canvas'); cv2.style.cssText='position:fixed;left:-9999px;top:0;width:220px;height:'+L.H+'px'; document.body.appendChild(cv2);
  const r2=await Renderer.init({canvas:cv2,core:CORE,context:GC,clear:[0,0,0,1],readback:true}); r2.resize(220,L.H,1); const s2=r2.createScene(220,L.H); s2.load(fullDL(L,220,L.H)); r2.layout([{scene:s2,x:0,y:0,w:220,h:L.H}]); r2.draw();
  const px=await r2.read(), Wd=cv2.width; let bands=0, inb=false; for(let y=0;y<cv2.height;y++){ let k=0; for(let x=0;x<Wd;x++){ if(px[(y*Wd+x)*4]>120) k++; } const on=k>0; if(on&&!inb) bands++; inb=on; }
  s2.free(); r2.destroy(); cv2.remove();
  out.wrap={boxes:L.tboxes.length,count:tb.count,coreWrap:cw.count,height:tb.height,coreHeight:cw.height,lines:cw.lines.map(l=>l.text),inkBands:bands,H:L.H};
  /* mixed-style richText paragraph */
  const d1=new DOMParser().parseFromString('<div id="app"><p>Plan risk: <b>CRITICAL</b> days and <i>MODERATE</i> slack use the same legend.</p></div>','text/html').getElementById('app');
  const Lr=await layout(d1,220); const rb=Lr.tboxes.find(t=>t.kind==='rich'); const rLay=rb?await CORE.richLayout([{text:'Plan risk: ',size:rb.size,color:0xffffffff},{text:'CRITICAL',size:rb.size,color:0xffffffff,bold:true},{text:' days and ',size:rb.size,color:0xffffffff},{text:'MODERATE',size:rb.size,color:0xffffffff,italic:true},{text:' slack use the same legend.',size:rb.size,color:0xffffffff}],{maxw:rb.maxw,lineHeight:rb.lh,font:FONT,boldFont:FONTB}):null;
  out.rich={boxes:Lr.tboxes.length,kinds:Lr.tboxes.map(t=>t.kind),hasRich:!!rb,height:rb&&rb.height,count:rb&&rb.count,lh:rb&&rb.lh,coreHeight:rLay&&rLay.height,sane:!!(rb&&rb.lh<=3&&rb.height<=rb.size*rb.lh*rb.count+2&&rb.height<80)};
  out.pipelines=GC.builds||0; out.users=GC.users; out.boldFont=FONTB; out.MOD=!!MOD; out.RS=!!RS; out.TextField=typeof TextField==='function'; return out; }
window.JRViews={asyncComponent:true,layout,View,boot,core,fullDL,diff,GID,selfTest,gc:()=>GC,font:()=>FONT,fontBold:()=>FONTB,metrics:()=>CORE?CORE.metrics(FONT):null,mem:()=>CORE?CORE.wasmBytes():0,MOD,RS,ViewStates:()=>window.JRender&&window.JRender.ViewStates,ID_BANDS:{textFieldHigh:[0x1,0x2,0x4,0x5],hostFields:0x50000000,tfXor:{group:0x40000000,content:0x20000000,caret:0x10000000}}};
})();
