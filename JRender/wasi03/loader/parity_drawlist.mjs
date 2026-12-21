import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {loadComponent} from './browser_bundle.mjs';
import {DL,Patch,NF,rgba} from './artist_encoder.mjs';
const c=await loadComponent(),d=c.drawlist;
const x=(await WebAssembly.instantiate(readFileSync(new URL('../artifacts/jrender_core_twin.wasm',import.meta.url)),{})).instance.exports;
const sha=b=>createHash('sha256').update(b).digest('hex');
const put=b=>{const p=x.jrd_alloc(b.length);new Uint8Array(x.memory.buffer,p,b.length).set(b);};
const coreBuf=(h,k)=>new Uint8Array(x.memory.buffer,x.jrd_ptr(h,k),x.jrd_len(h,k)).slice();
const results=[];function check(name,a,b){const ok=JSON.stringify(a)===JSON.stringify(b);results.push({name,ok,component:a,core:b});if(!ok)throw Error(name);}
const font=readFileSync(new URL('./dejavu.jrf',import.meta.url));put(font);const fi=x.jrd_font(),fc=await d.font(font);check('font',fc,fi);
const h=await d.create(400,300,2),hc=x.jrd_create(400,300,2);
const dl=new DL().node(1,NF.HIT).rect(10,10,120,40,rgba(30,100,200)).hit(10,10,120,40).node(2,0).text(10,100,24,rgba(0,0,0),fc,'Hello o8aBQ');
let bytes=dl.bytes();put(bytes);check('load',await d.load(h,bytes),x.jrd_load(hc));
async function buffers(phase){for(const k of [0,1,2,3,4,5,6]){const b=await d.buf(h,k),r=coreBuf(hc,k);check(phase+' buffer '+k,{len:b.length,sha:sha(b)},{len:r.length,sha:sha(r)});}}
await buffers('load');check('hit inside',await d.hit(h,30,20),(x.jrd_hit(hc,30,20)>>>0));check('hit outside',await d.hit(h,350,250),(x.jrd_hit(hc,350,250)>>>0));
bytes=new Patch().replace(1,q=>q.rect(40,40,100,50,rgba(200,50,20)).hit(40,40,100,50)).bytes();put(bytes);check('patch',await d.patch(h,bytes),x.jrd_patch(hc));await buffers('patch');check('hit patched',await d.hit(h,60,60),(x.jrd_hit(hc,60,60)>>>0));
const cps=new Uint32Array(Array.from('Hello o8aBQ',c=>c.codePointAt(0))),cp=new Uint8Array(cps.buffer);put(cp);check('measure',await d.measure(fc,24,cp),x.jrd_measure(fi,24));
put(cp);const lines=x.jrd_wrap(fi,24,70,3,1);const wb=new Uint8Array(x.memory.buffer,x.jrd_wrap_ptr(),lines*16).slice();check('wrap',Array.from(await d.wrap(fc,24,70,3,true,cp)),Array.from(wb));
const report={host:'jco async inline core + actual preview3 browser shim / JSPI',checks:results.length,ok:results.every(r=>r.ok),results};writeFileSync(new URL('../artifacts/drawlist_parity.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,checks:report.checks}));
