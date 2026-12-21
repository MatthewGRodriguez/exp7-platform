import fs from'node:fs';import{spawn}from'node:child_process';import readline from'node:readline';import{validate,lex}from'./neutral.mjs';
export class Service{
 constructor(cmd,args,log){this.started=performance.now();this.child=spawn(cmd,args,{stdio:['pipe','pipe',fs.openSync(log,'w')]});this.pending=null;this.ready=new Promise((res,rej)=>{this.resolveReady=res;this.rejectReady=rej});readline.createInterface({input:this.child.stdout}).on('line',s=>{let r;try{r=JSON.parse(s)}catch(e){const p=this.pending;if(p){clearTimeout(p.timer);this.pending=null;p.resolve({error:'Invalid service JSON: '+e.message})}return}if(r.kind==='ready'){this.startupMs=performance.now()-this.started;this.resolveReady();return}const p=this.pending;if(!p)return;if(r.kind==='incumbent'){p.event(r);return}clearTimeout(p.timer);this.pending=null;p.resolve(r)});this.child.stdin.on('error',e=>{const p=this.pending;if(p){clearTimeout(p.timer);this.pending=null;p.resolve({error:'IPC '+e.code})}});this.child.on('exit',(code,signal)=>{this.rejectReady(Error('serviceexit '+code));if(this.pending){clearTimeout(this.pending.timer);this.pending.resolve({error:'serviceexit '+code+' '+signal});this.pending=null}})}
 request(q,event=()=>{}){if(this.pending)throw Error('overlapping service request');if(this.child.exitCode!==null||this.child.signalCode!==null)return Promise.resolve({error:'servicealreadyexited'});return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.child.kill();resolve({error:'watchdog timeout; service killed'});this.pending=null},Math.max(1000,q.deadlineEpochMs-Date.now()+10000));this.pending={resolve,reject,event,timer};this.child.stdin.write(JSON.stringify(q)+'\n')})}
 async close(){this.child.stdin.end();if(this.child.exitCode!==null||this.child.signalCode!==null)return;await new Promise(resolve=>{const t=setTimeout(()=>this.child.kill(),1500);this.child.once('exit',()=>{clearTimeout(t);resolve()})})}
}
export function startPipeline(m,variant,budgetMs,seed,node,java,opt={}){
 const start=performance.now(),epoch=Date.now(),deadline=start+budgetMs,deadlineEpochMs=epoch+budgetMs,guardMs=Math.max(8,m.tasks.length*.04+5),clock=()=>performance.now()-start;
 const published={checkpoint:null};let certified=null,encoded=null,frozen=false,deliveredAt=null,deliveryPromiseResolve;const delivery=new Promise(r=>deliveryPromiseResolve=r),audit={received:0,accepted:0,late:0,lateBetter:0,rejectedLate:[],invalid:0,validationMs:0,snapshotEncodingMs:0,events:[]};
 const deliver=()=>{if(frozen)return;frozen=true;deliveredAt=clock();deliveryPromiseResolve()};const timer=setTimeout(deliver,Math.max(0,deadline-performance.now()));
 function accept(r,source){audit.received++;const arrival=clock(),better=!certified||r.objective&&lex(r.objective,certified.objective)<0;if(frozen||performance.now()>=deadline){audit.late++;audit.lateBetter+=!!better;audit.rejectedLate.push({arrivalMs:arrival,objective:r.objective,claimedBetter:!!better,source});return}if(!r.assign||!r.objective||!better)return;
  const t=performance.now();opt.validationHook?.(source);const v=validate(m,r.assign);audit.validationMs+=performance.now()-t;if(!v.valid||lex(v.objective,r.objective)!==0){audit.invalid++;return}
  const e=performance.now(),packet=JSON.stringify({assign:r.assign,objective:v.objective});audit.snapshotEncodingMs+=performance.now()-e;
  if(performance.now()>=deadline){audit.late++;audit.lateBetter++;audit.rejectedLate.push({arrivalMs:arrival,validationEndedMs:clock(),objective:r.objective,claimedBetter:true,source});return}
  const oldPublished=published.checkpoint,newCertified={assign:r.assign,objective:v.objective,certifiedAtMs:clock(),source,native:!!r.native,candidateOrigin:r.candidateOrigin||null};published.checkpoint={encoded:packet,objective:v.objective,certifiedAtMs:newCertified.certifiedAtMs,publishedAtMs:clock(),source,native:!!r.native};if(performance.now()>=deadline){published.checkpoint=oldPublished;audit.late++;audit.lateBetter++;return}certified=newCertified;encoded=packet;audit.accepted++;audit.events.push({arrivalMs:arrival,certifiedAtMs:certified.certifiedAtMs,objective:v.objective,source,native:!!r.native,candidateOrigin:r.candidateOrigin||null});
 }
 const finished=(async()=>{let seedResult=null,result=null,seedEndMs=null,error=null;
 try{
  for(const r of Object.values(m.resources))if(!Number.isSafeInteger(r.capacity)||r.capacity<0||r.capacity>2147483647)throw Error('UNSUPPORTED resource capacity outside nonnegative int32');for(const t of m.tasks)for(const o of t.options)for(const q of Object.values(o.resources))if(!Number.isSafeInteger(q)||q<=0||q>2147483647)throw Error('UNSUPPORTED present nonpositive/noninteger resource quantities');
  // Request encoding, transport, server build, live construction, decoding and validation all occur AFTER start.
  const seedSlice=Math.min(800,budgetMs*.8),seedEpoch=Math.min(deadlineEpochMs-guardMs,epoch+seedSlice);
  seedResult=await node.request({model:m,dataset:m.id,variant:'constructor',seed,budgetMs:Math.max(0,seedEpoch-Date.now()),deadlineEpochMs:seedEpoch,returnSnapshot:true},r=>accept(r,'common live constructor stream'));
  if(seedResult.complete)accept(seedResult,'common live constructor final');seedEndMs=clock();
  if(seedResult.error)error=seedResult.error;
  if(variant!=='constructor'&&seedResult.snapshot&&certified&&!frozen&&Date.now()<deadlineEpochMs-guardMs){
   const q={model:m,dataset:m.id,seed,budgetMs:Math.max(1,Math.floor(deadlineEpochMs-guardMs-Date.now())),deadlineEpochMs:deadlineEpochMs-guardMs};
   if(variant.startsWith('timefold-')){q.profile=variant.slice(9);q.assignment=seedResult.assign;result=await java.request(q,r=>accept(r,variant+' stream'))}
   else{q.variant=variant;q.snapshot=seedResult.snapshot;result=await node.request(q,r=>accept(r,variant+' stream'))}
   if(result.complete)accept({...result,native:variant==='v31'||variant==='v30'||variant==='v29'||variant==='v28'||variant==='v27'||variant==='cache-only'},variant+' final');if(result.error)error=result.error;
  }
 }catch(e){error=e.stack}
 // Early finish is useful; otherwise timer already froze the last fully validated/encoded checkpoint.
 if(!frozen)deliver();clearTimeout(timer);await delivery;
 const doneMs=clock(),payload=encoded?JSON.parse(encoded):null;
 return{dataset:m.id,variant,budgetMs,seed,complete:!!payload,objective:payload?.objective||null,assign:payload?.assign||{},certifiedAtMs:certified?.certifiedAtMs??null,deliveryMs:deliveredAt,deliveryOverrunMs:Math.max(0,deliveredAt-budgetMs),cleanupMs:doneMs,cleanupOverrunMs:Math.max(0,doneMs-budgetMs),seedEndMs,seedObjective:seedResult?.objective||null,seedAssign:seedResult?.assign||null,seedSnapshotFingerprint:seedResult?.snapshot?.fingerprint,guardMs,audit,server:result?{...result,assign:undefined,snapshot:undefined}:null,seedServer:{...seedResult,assign:undefined,snapshot:undefined},error,contract:'Only independently valid, objective-recomputed, JSON-encoded checkpoints completed before strict pipeline cutoff are eligible; actual timer delivery/cleanup overruns explicit. Warm services initialized outside pipeline; request/modelencoding/build/IPC/seed/solve/neutral/snapshotencoding inside. No real-time OS guarantee.'};
})();
 const publication=delivery.then(()=>({checkpoint:published.checkpoint,apiResponseMs:clock(),deadlineMs:budgetMs,cancelled:!!audit.cancelled}));
 return{published,publication,finished,cancel(){if(frozen)return;audit.cancelled=true;audit.cancelledAtMs=clock();deliver();node.child?.kill('SIGTERM');java?.child?.kill('SIGTERM')}};
}
export async function pipeline(...args){const c=startPipeline(...args),p=await c.publication,r=await c.finished;return{...r,apiResponseMs:p.apiResponseMs,apiResponseOverrunMs:Math.max(0,p.apiResponseMs-r.budgetMs),checkpointPublishedAtMs:p.checkpoint?.publishedAtMs??null}}
