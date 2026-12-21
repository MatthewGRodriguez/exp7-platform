// Actual WASI0.3 renderer only. Application JavaScript never enters this component.
const evidence = root.JRenderWASI03 = {identity:'actual wasm32-wasip3 / jco / preview3-shim / JSPI',application:'original browser JavaScript; no Boa',calls:{},ms:{},errors:[],gpu:'UNVERIFIED until desktop QA'};
class Core {
 static async create(){const c=new Core(); c.component=await root.WasiJRenderLoader.loadComponent();c.d=c.component.drawlist;c.serial=Promise.resolve();c.fonts=new Map();c.pages=0;return c;}
 async invoke(n,...args){const t=performance.now();evidence.calls[n]=(evidence.calls[n]||0)+1;try{const r=await this.d[n](...args);if((n==='load'||n==='patch')&&r<0)throw Error('COMPONENT_'+n+':'+r);if(n==='memPages')this.pages=r;return r}finally{evidence.ms[n]=(evidence.ms[n]||0)+performance.now()-t}}
 task(f){const p=this.serial.then(f);this.serial=p.catch(e=>{this.lastError=e;evidence.errors.push(String(e));console.error(e)});return p;}
 call(n,...args){return this.task(()=>this.invoke(n,...args));}
 async flush(){await this.serial;if(this.lastError)throw this.lastError;}
 async font(bytes){const id=await this.call('font',bytes);if(id<0)throw Error('bad JRF font');const a=[];for(let k=0;k<4;k++)a.push(await this.call('fontMetrics',id,k));const coverage=[];for(let i=0;i<a[3];i++){const cp=await this.call('glyphCp',id,i);if(cp===0xffffffff)break;coverage.push(cp)}this.fonts.set(id,{metrics:{upm:a[0],asc:a[1],desc:a[2],glyphs:a[3]},coverage,set:new Set(coverage)});this.pages=await this.call('memPages');return id;}
 metrics(f){return this.fonts.get(f).metrics;} hasGlyph(f,cp){return this.fonts.get(f).set.has(typeof cp==='string'?cp.codePointAt(0):cp);} coverage(f){return this.fonts.get(f).coverage.slice();}
 cps(s){return new Uint8Array(new Uint32Array([...String(s)].map(c=>c.codePointAt(0))).buffer);}
 measure(f,z,s){return this.call('measure',f,z,this.cps(s));}
 fit(f,z,s,w,ell=true){return this.call('fit',f,z,w,ell,this.cps(s));}
 async advances(f,z,s){const b=await this.call('advances',f,z,this.cps(s));return new Float32Array(b.slice().buffer);}
 async wrap(f,z,s,w,o={}){const b=await this.call('wrap',f,z,w,o.maxLines||0,!!o.ellipsis,this.cps(s)),u=new Uint32Array(b.slice().buffer),v=new Float32Array(u.buffer),cp=[...String(s)],lines=[];for(let i=0;i<u.length;i+=4)lines.push({start:u[i],end:u[i+1],ellipsis:!!u[i+2],width:v[i+3],text:cp.slice(u[i],u[i+1]).join('')});const lh=o.lineHeight||z*1.25;return{count:lines.length,height:lines.length*lh,lineHeight:lh,lines};}
 async richLayout(runs,o={},x=0,y=0){const p=richWords(x,y,runs,o),u=new Uint32Array(p.length),f=new Float32Array(u.buffer);p.forEach((v,i)=>v[0]?f[i]=v[1]:u[i]=v[1]);const[L,N,b]=await this.call('rich',new Uint8Array(u.buffer)),U=new Uint32Array(b.slice().buffer),Fv=new Float32Array(U.buffer),lines=[],frags=[],runRects=runs.map(()=>[]);for(let i=0;i<L;i++)lines.push({top:Fv[i*4],baseline:Fv[i*4+1],height:Fv[i*4+2],width:Fv[i*4+3]});for(let i=0;i<N;i++){const k=L*4+i*10,run=U[k],fr={run,start:U[k+1],end:U[k+2],line:U[k+3],x:Fv[k+4],y:Fv[k+5],w:Fv[k+6],h:Fv[k+7],textX:Fv[k+8],ellipsis:!!U[k+9]};fr.text=fr.ellipsis?'':[...String(runs[run].text??'')].slice(fr.start,fr.end).join('');frags.push(fr);if(!fr.ellipsis)runRects[run].push({x:fr.x,y:fr.y,w:fr.w,h:fr.h})}return{count:L,height:lines.reduce((s,l)=>s+l.height,0),width:lines.reduce((m,l)=>Math.max(m,l.width),0),lines,frags,runRects};}
 createScene(w,h,dpr=1){return new DLScene(this,w,h,dpr);}
 wasmBytes(){return this.pages*65536;}
}
class DLScene {
 constructor(core,w,h,dpr){this.core=core;this.h=0x80000000+(DLScene.seq=(DLScene.seq||0)+1);this.w=w;this.hh=h;this.gpu=null;this.L=[];this.onevent=null;this.positions=new Map();this.ready=core.task(async()=>{this.h=await core.invoke('create',w,h,dpr);return this.h});}
 op(n,...a){return this.core.task(()=>this.core.invoke(n,this.h,...a));}
 load(dl){const b=dl instanceof Uint8Array?dl:dl.bytes();const p=this.op('load',b);p.then(r=>{if(r<0)throw Error('DL load '+r)}).catch(e=>evidence.errors.push(String(e)));this.kick();return p;}
 patch(p){const b=p instanceof Uint8Array?p:p.bytes();const r=this.op('patch',b);r.then(r=>{if(r<0)throw Error('DL patch '+r)}).catch(e=>evidence.errors.push(String(e)));this.kick();return r;}
 resize(w,h,dpr){this.w=w;this.hh=h;const p=this.op('resize',w,h,dpr);this.kick();return p;}
 dragThreshold(px){return this.op('dragThreshold',px);} nodeFlags(id){return this.op('nodeFlags',id);}
 on(fn){this.L.push(fn);return()=>this.L=this.L.filter(f=>f!==fn);}
 scroll(gid,x,y){const p=this.core.task(async()=>{await this.core.invoke('scroll',this.h,gid,x,y);this.positions.set(gid,[await this.core.invoke('scrollX',this.h,gid),await this.core.invoke('scrollY',this.h,gid)])});this.kick();return p;}
 scrollPos(gid){return (this.positions.get(gid)||[0,0]).slice();}
 scrollAt(x,y){return this.op('scrollAt',x,y).then(v=>v===0xffffffff?null:v);}
 hit(x,y){if(this.eventHit&&x===this.eventHit.x&&y===this.eventHit.y)return this.eventHit.id;return this.op('hit',x,y).then(v=>v===0xffffffff?null:v);}
 pointer(k,x,y,b=0,pid=1,mods=0){return this.input('pointer2',[k,x,y,b,pid,mods]);}
 wheel(x,y,dx,dy){this.input('wheel',[x,y,dx,dy]);return[];}
 key(down,code){return this.input('key',[!!down,code]);}
 input(n,args){return this.core.task(async()=>{if(!this.h)return[];await this.core.invoke(n,this.h,...args);const bytes=await this.core.invoke('buf',this.h,5),u=new Uint32Array(bytes.slice().buffer),f=new Float32Array(u.buffer),out=[],o=this.vo||[0,0];await this.core.invoke('eventsClear',this.h);for(let i=0;i<u.length;i+=12){const m=u[i+11],e={kind:u[i],type:EVNAME[u[i]]||'?',id:u[i+1]===0xffffffff?null:u[i+1],x:f[i+2],y:f[i+3],buttons:u[i+4],a:f[i+5],b:f[i+6],code:u[i+7],sx:f[i+8],sy:f[i+9],vx:f[i+8]+o[0],vy:f[i+9]+o[1],pointerId:u[i+10],mods:m,shift:!!(m&1),ctrl:!!(m&2),alt:!!(m&4),meta:!!(m&8)};const id=await this.core.invoke('hit',this.h,e.sx,e.sy);this.eventHit={x:e.sx,y:e.sy,id:id===0xffffffff?null:id};if(e.kind===EV.SCROLL)this.positions.set(e.id,[e.a,e.b]);if(this.onevent)this.onevent(e);for(const fn of this.L.slice())fn(e);out.push(e);this.eventHit=null;}this.kick();return out;});}
 compact(){const p=this.op('compact');this.kick();return p;}flags(){return this.op('sceneFlags');}buf(k){return this.op('buf',k);}
 kick(){if(this.gpu)this.gpu.r.request();}
 free(){if(this.disposed)return;this.disposed=true;if(this.gpu)this.gpu.free();this.L=[];this.onevent=null;return this.core.task(async()=>{await this.core.invoke('free',this.h);this.h=0});}
}
