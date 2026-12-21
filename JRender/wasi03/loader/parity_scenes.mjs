import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {loadComponent} from './browser_bundle.mjs';
const {runtime:rt}=await loadComponent();
const x=(await WebAssembly.instantiate(readFileSync(new URL('../artifacts/jrender_core_twin.wasm',import.meta.url)),{})).instance.exports;
const sha=b=>createHash('sha256').update(b).digest('hex');
const checks=[];const check=(name,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);checks.push({name,ok,component:a,core:b});if(!ok)throw Error(name);};
const scenes=['ui_slab','fish','coin'].map(name=>({name,input:readFileSync(new URL('../../web/'+name+'.jrb',import.meta.url))}));
scenes.push({name:'scene-jrbx',input:readFileSync(new URL('../../web/scene.jrbx',import.meta.url))});
const parts=[Buffer.from('JRBX')];for(const [role,name] of [[0,'ui_slab'],[1,'coin'],[2,'fish']]){const b=readFileSync(new URL('../../web/'+name+'.jrb',import.meta.url));const head=Buffer.alloc(5);head[0]=role;head.writeUInt32LE(b.length,1);parts.push(head,b);}
scenes.push({name:'button-coin-fish-jrbx',input:Buffer.concat(parts)});
for(const {name,input} of scenes){
 const p=x.jr_alloc(input.length);new Uint8Array(x.memory.buffer,p,input.length).set(input);
 check(name+' load',await rt.load(input,400,300,1,false),x.jr_init(400,300,1,0));
 check(name+' resize',await rt.resize(400,300,2),x.jr_resize(400,300,2)>>>0);
 for(const t of [0,16,100,1000]){
 check(name+' frame '+t,await rt.frame(t),x.jr_frame(t)>>>0);
 for(const k of [0,1,2,3,5,6]){const b=await rt.buf(k),r=new Uint8Array(x.memory.buffer,x.jr_ptr(k),x.jr_len(k)).slice();check(name+' t='+t+' buffer '+k,{len:b.length,sha:sha(b)},{len:r.length,sha:sha(r)});}
 }
}
const jrbx=readFileSync(new URL('../../web/scene.jrbx',import.meta.url));
const containerLoad=await rt.load(jrbx,400,300,1,false);
const report={ok:checks.every(r=>r.ok),checks:checks.length,format:'3 raw JRB scenes + original scene.jrbx + proper button/coin/fish JRBX roles 0/1/2',jrbxContainer:{file:'web/scene.jrbx',rc:containerLoad,accepted:containerLoad===0},results:checks};
writeFileSync(new URL('../artifacts/scene_parity.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,checks:report.checks,jrbxContainer:report.jrbxContainer}));
