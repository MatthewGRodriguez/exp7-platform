import {loadComponent} from './browser_entry.mjs';
import {DL,Patch,NF,rgba} from './artist_encoder.mjs';
import font64 from './browser_font.json';
const log=document.querySelector('pre'),canvas=document.querySelector('canvas');
const counters={};const count=n=>counters[n]=(counters[n]||0)+1;
try{
const c=await loadComponent(),dl=c.drawlist;
const call=async(n,...a)=>{count(n);return await dl[n](...a);};
const f=await call('font',Uint8Array.from(atob(font64),c=>c.charCodeAt(0)));
const h=await call('create',640,300,1);
const packet=new DL().node(1,NF.HIT).rrect(20,20,600,100,12,rgba(30,100,200)).hit(20,20,600,100).node(2,0).text(40,80,28,rgba(255,255,255),f,'Actual WASI 0.3 component');
if(await call('load',h,packet.bytes())!==0)throw Error('DL_LOAD_REJECTED');
if(!navigator.gpu)throw Error('HOST_WEBGPU_MISSING: no fallback');
const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error('HOST_WEBGPU_ADAPTER_MISSING');
const device=await adapter.requestDevice(),format=navigator.gpu.getPreferredCanvasFormat();
const ctx=canvas.getContext('webgpu');if(!ctx)throw Error('HOST_CANVAS_WEBGPU_MISSING');
ctx.configure({device,format,alphaMode:'opaque'});
const module=device.createShaderModule({code:new TextDecoder().decode(await call('buf',0,6))});
const V=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT;
const bgl=device.createBindGroupLayout({entries:[{binding:0,visibility:V,buffer:{}},{binding:1,visibility:V,buffer:{type:'read-only-storage'}}]});
const blend={srcFactor:'one',dstFactor:'one-minus-src-alpha',operation:'add'};
const pipeline=await device.createRenderPipelineAsync({layout:device.createPipelineLayout({bindGroupLayouts:[bgl]}),primitive:{cullMode:'none'},vertex:{module,entryPoint:'vs',buffers:[{arrayStride:16,attributes:[{shaderLocation:0,offset:0,format:'float32x2'},{shaderLocation:1,offset:8,format:'unorm8x4'},{shaderLocation:2,offset:12,format:'uint32'}]}]},fragment:{module,entryPoint:'fs',targets:[{format,blend:{color:blend,alpha:blend}}]}});
async function render(){
const buffers=[];for(const [k,usage] of [[0,GPUBufferUsage.VERTEX],[1,GPUBufferUsage.STORAGE],[2,GPUBufferUsage.UNIFORM]]){const bytes=await call('buf',h,k);const b=device.createBuffer({size:Math.max(32,(bytes.length+3)&~3),usage:usage|GPUBufferUsage.COPY_DST});if(bytes.length)device.queue.writeBuffer(b,0,bytes);buffers.push(b);}
const group=device.createBindGroup({layout:bgl,entries:[{binding:0,resource:{buffer:buffers[2]}},{binding:1,resource:{buffer:buffers[1]}}]});
const ranges=new Uint32Array((await call('buf',h,3)).slice().buffer);
const encoder=device.createCommandEncoder(),pass=encoder.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[1,1,1,1]}]});
pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.setVertexBuffer(0,buffers[0]);for(let i=0;i<ranges.length;i+=2)pass.draw(ranges[i+1],1,ranges[i],0);pass.end();device.queue.submit([encoder.finish()]);await device.queue.onSubmittedWorkDone();for(const b of buffers)b.destroy();await call('clean',h);
window.componentEvidence={wasi:'0.3',host:'actual preview3-shim browser / JSPI',counters:{...counters},drawCalls:ranges.length/2};log.textContent=JSON.stringify(window.componentEvidence,null,2);
}
await render();let busy=false;canvas.addEventListener('pointerdown',async e=>{if(busy)return;busy=true;try{const r=canvas.getBoundingClientRect(),id=await call('hit',h,(e.clientX-r.left)*640/r.width,(e.clientY-r.top)*300/r.height);if(id===1){await call('patch',h,new Patch().color(1,rgba(200,60,30)).bytes());await render();}}catch(err){log.textContent='COMPONENT_ERROR: '+err.stack;}finally{busy=false;}});
}catch(err){log.textContent='COMPONENT_ERROR: '+err.stack;window.componentError=String(err);}
