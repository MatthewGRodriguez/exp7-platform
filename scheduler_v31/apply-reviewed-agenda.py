from pathlib import Path
import json,hashlib,datetime,shutil
old=Path('pre-agenda')
if old.exists():raise RuntimeError('ONE-SHOT PROVENANCE SCRIPT: pre-agenda already preserved; do not rerun')
old.mkdir()
for p in list(Path('.').iterdir()):
 if p.is_file() and (p.name.startswith('v31short-') or p.name in ['native-domains.mjs','FREEZE.json','domain-test-report.json']):shutil.copy2(p,old/p.name)
for p in Path('.').glob('v31short-*'):p.unlink()
p=Path('native-domains.mjs');s=p.read_text()
a=s.index(' ensure(){');b=s.index(' unary(',a)
s=s[:a]+" ensure(){const b=this.ctx.state();if(this.base?.id===b.id)return b;const occupancy=new Map();for(let i=0;i<this.ctx.model.tasks.length;i++){this.ctx.check();this.ctx.eachSlot(b.placements.get(i),(slot,q)=>{if(!occupancy.has(slot))occupancy.set(slot,[]);occupancy.get(slot).push(i)})}for(const a of occupancy.values())Object.freeze(a);if(this.base)this.stats.staleInvalidations++;this.base=b;this.occupancy=occupancy;this.stats.occupancyBuilds++;return b}\n"+s[b:]
s=s.replace('capacityIncidences:0}', 'capacityIncidences:0,assessedValid:0,assessedInvalid:0,reasonCounts:{}}')
s=s.replace('this.stats.certificates+=certs.length;', "this.stats.certificates+=certs.length;this.stats[certs.length?'assessedInvalid':'assessedValid']++;for(const kind of new Set(certs.map(c=>c.kind)))this.stats.reasonCounts[kind]=(this.stats.reasonCounts[kind]||0)+1;")
s=s.replace('this.frontier=[];this.seen=', 'this.frontier=[];this.rootQueue=[];this.seen=')
s=s.replace('this.frontier=[];this.seen.clear()', 'this.frontier=[];this.rootQueue=[];this.seen.clear()')
s=s.replace('out=head.slice(0,this.valuesPerTask)', 'out=head.slice(0,Math.max(1,Math.floor(this.valuesPerTask/2)))')
s=s.replace('selectedWorkspaceFactors:0,', 'selectedWorkspaceFactors:0,agendaTurns:0,rootInjections:0,')
s=s.replace('const v=eligible[this.random(eligible.length)],n=this.make([v],t.id);if(n){this.stats.rootSeeds++;this.merge([n]);return true}', "const offset=this.random(eligible.length),nodes=eligible.map((_,k)=>this.make([eligible[(offset+k)%eligible.length]],t.id)).filter(Boolean);if(nodes.length){this.stats.rootSeeds++;this.merge(nodes);return true}")
s=s.replace("if(!this.frontier.length){const saved=", "if(!this.frontier.length||this.stats.workspaceBestCompleted%4===0){const saved=")
s=s.replace('try{if(!this.seedRoot())return{progress:false}}', 'try{const seeded=this.seedRoot();if(seeded)this.stats.rootInjections++;if(!seeded&&!this.frontier.length)return{progress:false}}')
s=s.replace('for(const n of this.frontier)this.Consider(new WorkspaceAction(this,n,gate));', "const roots=new Set(this.frontier.map(n=>n.root));this.rootQueue=this.rootQueue.filter(r=>roots.has(r));for(const r of roots)if(!this.rootQueue.includes(r))this.rootQueue.push(r);const root=this.rootQueue.shift();this.rootQueue.push(root);this.stats.agendaTurns++;for(const n of this.frontier)if(n.root===root)this.Consider(new WorkspaceAction(this,n,gate));")
s=s.replace('calendar:this.ctx.snapshot(),cursor:', 'calendar:this.ctx.snapshot(),rootQueue:this.rootQueue.slice(),cursor:')
s=s.replace('g.seen=new Set(snapshot.seen||g.seen);', 'g.rootQueue=(snapshot.rootQueue||[]).slice();g.seen=new Set(snapshot.seen||g.seen);')
s=s.replace('id:r.selected.id,baseVersion:', 'id:r.selected.id,root:r.selected.root,certificateKinds:r.selected.certs.map(c=>c.kind),baseVersion:')
p.write_text(s)
files=['native-domains.mjs','native-edit.mjs','jfactor-lex.experimental.cjs','server.mjs','strict-client.mjs','bench-run.mjs','comparison-data.json']
Path('FREEZE.json').write_text(json.dumps({'timeCST':datetime.datetime.now().isoformat(),'sourceSHA256':{f:hashlib.sha256(Path(f).read_bytes()).hexdigest() for f in files},'trainingDisclosure':'Pre-agenda 120 observed short cells used to identify root starvation. Reviewed general fixes: transactional occupancy rebuild, bounded round-robin native root agenda, all offered eligible root factor choices and non-current-start domain airtime. NO heldout claim. Timefold deployment unchanged v29 cohort-DLA2. Final short plan same six arms/5families/1,5seconds/seeds0,1. Long v30/v31/cohortDLA2 tight128/1000 30seconds seeds0,1 as practical.'},indent=2))
