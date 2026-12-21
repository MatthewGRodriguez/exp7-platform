function addPlannerExample(w){
 const days=Array.from({length:10},(_,i)=>'2027-04-'+String(i+8).padStart(2,'0'));
 w.components.reqs.planner={timezone:'America/Chicago',stepMin:30,horizon:['2027-04-08T00:00','2027-04-18T00:00'],resources:{person:{capacity:1,availability:days.map(d=>[d+'T08:00',d+'T22:00'])},workshop:{capacity:1,availability:days.map(d=>[d+'T10:00',d+'T18:00'])}}};
 w.components.reqs.collab={allowed:['alice','bob'],lockedBy:null,order:w.components.reqs.items.map(r=>r.slice(5))};
 for(const ref of w.components.reqs.items){const id=ref.slice(5),it=w.items[id],d=it.values.date;it.values.planner={durationMin:it.alts?null:{packing:60,hotel:60,museum:120}[id],durationOverride:null,windows:[[d+'T08:00',d+'T22:00']],deadline:d+'T22:00',resources:{},pin:{enabled:id==='packing',start:id==='packing'?d+'T08:00':null,ref:null},scheduled:{start:null,end:null,alternative:null,sourceRev:0}};if(it.alts)for(const member of it.alts.members)w.items[member.slice(5)].values.plannerResources=(id==='learning'&&/pottery|bread|weaving/.test(member)||id==='keepsakes'&&/ceramic|print/.test(member))?{workshop:1}:{};it.values.collab={allowed:['alice','bob'],lockedBy:null,notes:'',label:''};}
 return w;
}
