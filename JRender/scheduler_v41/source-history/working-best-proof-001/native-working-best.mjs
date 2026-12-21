import{DispatchDomains,HardenedDispatchGroup}from'./native-dispatch-hardened.mjs';import{RootSupportDomains}from'./native-domains.mjs';import{BranchDomains}from'./native-branch.mjs';import{CalendarContext,NativeStop}from'./native-edit.mjs';
// Representation-only extraction of frozen rule4: no new candidate/search/acceptance policy.
export const AssessmentMethods=Object.freeze({overlay:Object.freeze({kind:'native-overlay',Probe(d,edits){d.running=true;return RootSupportDomains.prototype.assess.call(d,edits)}}),branch:Object.freeze({kind:'native-branch',Probe(d,edits){return BranchDomains.prototype.assess.call(d,edits)}})});
export class PolymorphicDomains extends DispatchDomains{
 assess(edits){if(this.dispatchRunning)throw Error('Dispatch reentry');this.dispatchRunning=true;const s=this.dispatch;s.started++;let route;try{this.ctx.check();s.featureReads++;route=edits.length<=this.overlayThreshold?'overlay':'branch';s[route+'Started']++;const r=AssessmentMethods[route].Probe(this,edits);s.completed++;s[route+'Completed']++;return r}catch(e){s[e instanceof NativeStop?'interrupted':'errors']++;throw e}finally{this.running=false;this.dispatchRunning=false}}
 Clone(ctx=this.ctx){return new PolymorphicDomains(ctx,{overlayThreshold:this.overlayThreshold,mode:this.mode,cacheLimit:this.cacheLimit})}
}
export class WorkingBestGroup extends HardenedDispatchGroup{
 constructor(ctx,opt={}){super(ctx,opt);if(this.overlayThreshold!==4)throw Error('Frozen workingbest rule4');Object.setPrototypeOf(this.domains,PolymorphicDomains.prototype)}
 static resume(m,s,opt={}){const g=HardenedDispatchGroup.resume(m,s,opt);Object.setPrototypeOf(g,WorkingBestGroup.prototype);Object.setPrototypeOf(g.domains,PolymorphicDomains.prototype);return g}
}
// A transaction-level fake-polymorphic protocol over REAL native JActions.
// It never generates or optimizes calendars. Actual native JGroup.Best selects/composes supplied edits.
export class NativeEditContract{
 constructor(ctx,edits,{improvingOnly=true}={}){this.ctx=ctx;this.edits=Object.freeze(structuredClone(edits).map(Object.freeze));this.improvingOnly=improvingOnly;this.base=ctx.state().id;this.epoch=ctx.epoch;this.closed=false}
 check(){if(this.closed||this.base!==this.ctx.state().id||this.epoch!==this.ctx.epoch)throw Error('Closed/stale nativeedit contract');this.ctx.check()}
 AsAction(){this.check();return this.ctx.action(this.edits,{improvingOnly:this.improvingOnly})}
 Probe(){const a=this.AsAction(),s=a.candidate();return Object.freeze({valid:!!s,objective:s?Object.freeze(this.ctx.objective(s)):null,baseVersion:this.base,scope:'Exact native edit delta, NOT optimizedcalendar'})}
 Clone(){this.check();return new NativeEditContract(CalendarContext.resume(this.ctx.model,this.ctx.snapshot()),this.edits,{improvingOnly:this.improvingOnly})}
 Compose(other){this.check();other.check();if(other.ctx!==this.ctx||other.base!==this.base||other.improvingOnly!==this.improvingOnly)throw Error('Foreign/composition mismatch');const patch=new Map(this.edits.map(z=>[z.id,z]));for(const z of other.edits)patch.set(z.id,z);return new NativeEditContract(this.ctx,[...patch.values()],{improvingOnly:this.improvingOnly})}
 Simulate(peers=[]){this.check();for(const p of peers){p.check();if(p.ctx!==this.ctx)throw Error('Foreign nativefactor')}const c=CalendarContext.resume(this.ctx.model,this.ctx.snapshot()),actions=[this,...peers].map(p=>c.action(p.edits,{improvingOnly:p.improvingOnly}));const result=c.run(actions);return{...result,scope:'Actual nativeBest on independent branch; live state unchanged',work:result.stats}}
 Commit(peers=[]){this.check();for(const p of peers){p.check();if(p.ctx!==this.ctx)throw Error('Foreign nativefactor')}const result=this.ctx.run([this,...peers].map(p=>p.AsAction()));this.closed=true;for(const p of peers)p.closed=true;return result}
 Rollback(){this.check();this.closed=true;return{discarded:true,liveVersion:this.ctx.state().id,scope:'Discard uncommitted handle; native simulated actions unwind internally. Published commits cannot be undone through this handle.'}}
}
