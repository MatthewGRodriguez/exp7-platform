/* Budget's calendar saves as Exp7 1.8.155 made them, before they moved into Budget's circuit (1.8.156, phase B16): an
 * item, a step or a new item put on the selected days (Add on selected days, or Span across selection), and Remove on
 * the selected days, as oldCalOps155(V, action): the ops the calendar saved (null when it saved none). Kept here only to
 * compare the circuit's changes with them, put through syncCalPlanOps as submitViews saved them; layer-lang puts it
 * into the views host's scope of the lean it loads. Made-up data only. */
function oldCalOps155(V, a) { const W = hostRd(activeAtlas(V));
  if (a === 'form:ok' || a === 'form:span') { const F = V.form; if (!F) return null; if (a === 'form:span') F.kind = 'span';
    if(F.kind==='caladd'||F.kind==='span'){ const CS=calSelOf(V); let days=sortedDays(CS.selected); if(!days.length){ V.note='select days first'; return null; }
      if(CS.repeatAllYears){ const exp=expandYears(CS.selected); days=sortedDays(exp); }
      const start=days[0], end=days[days.length-1], dur=daysBetween(start,end).length, span=F.kind==='span'&&dur>1;
      const hm=t=>{ const q=/^\s*(\d{1,2})(?::(\d{2}))?\s*$/.exec(hostStr(t)); if(!q) return ''; const h=Math.min(23,+q[1]), mi=q[2]?Math.min(59,+q[2]):0; /* '9' is 9:00 */ return String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0'); };
      const allDay=!!F.allDay||!hm(F.time), time=allDay?'':hm(F.time), endTime=allDay?'':hm(F.endTime);
      const ops=[], _cid=calCompId(V); let id, name;
      const RV=(!span&&window.BudgetFlows&&W.meta&&W.meta.budget)?window.BudgetFlows.repeatValues(F,start):{ok:true,patch:null};
      if(!RV.ok){ V.note=RV.error; F.error=RV.error; return null; }
      if(F.src==='new'){ name=hostStr(F.name).trim(); if(!name){ V.note='name the new item'; return null; }
        const t=F.newType; if(!t){ V.note='choose what kind of item it is'; return null; }
        id=uniqItemId(name,V); const vals={type:t,date:start,repeat:'once',allDay:allDay};
        if(time) vals.time=time; if(endTime) vals.endTime=endTime; if(hostStr(F.category).trim()) vals.category=String(F.category).trim();
        /* 1.8.103: an amount that is not given is left out (no made-up $0) */
        if(t!=='routine'){ const n=hostNum(F.amount); vals.flow=t==='income'?'in':'out'; vals.consume=t==='expense'; if(n!==null) vals.amount=t==='income'?Math.abs(n):-Math.abs(n); }
        if(span) vals.days=dur; else if(RV.patch) Object.assign(vals,RV.patch); else if(days.length>1){ vals.repeat='dates'; vals.on=days.slice(); }
        if(t!=='routine'&&W.meta&&W.meta.budget&&!span) vals.charge='per';
        ops.push({path:'items/'+id,op:'add',value:mkItemRecord(id,name,{values:vals})});
        if(t==='routine'){ if(!W.components.routines) ops.push({path:'components/routines',op:'add',value:{id:'routines',name:'Routine',view:{layout:'board',title:'Routine',item:{show:['date','repeat']},states:{}},items:['item:'+id],blueprints:[],state:{},sub:[]}});
          else ops.push({path:'components/routines/items',op:'add',value:'item:'+id}); }
        else { const bid=W.meta&&W.meta.boardIds&&W.meta.boardIds[t]; if(bid&&W.components[bid]) ops.push({path:'components/'+bid+'/items',op:'add',value:'item:'+id}); } }
      else { id=F.itemId; const it=id&&W.items[id]; if(!it){ V.note='choose a step or an item first'; return null; } name=hostStr(it.name);
        const tid=dateTargetId(W,id), tv=hostRd((W.items[tid]?W.items[tid]:it).values);
        const setv=(k,val)=>ops.push({path:'items/'+tid+'/values/'+k,op:tv[k]!=null?'set':'add',value:val});
        setv('date',start); setv('allDay',allDay); setv('time',time); setv('endTime',endTime);
        if(span){ setv('days',dur); setv('repeat','once'); }
        else if(RV.patch){ Object.keys(RV.patch).forEach(k=>setv(k,RV.patch[k])); if(RV.patch.repeat==='every'&&tv.on!=null) ops.push({path:'items/'+tid+'/values/on',op:'drop'}); if(!RV.patch.until&&tv.until!=null) ops.push({path:'items/'+tid+'/values/until',op:'drop'}); }
        else { if(tv.days!=null&&+tv.days!==1) setv('days',1); if(days.length>1){ setv('repeat','dates'); setv('on',days.slice()); } else if(tv.repeat==='dates') setv('on',[start]); } }
      const cal=hostLs(hostRd(W.components[_cid]).items), ref='item:'+id; if(cal.indexOf(ref)<0) ops.push({path:'components/'+_cid+'/items',op:'add',value:ref});
            V.note=(span?'spanned ':'added ')+name+' '+(span?start+'…'+end:days.length+' day(s)')+(time?' at '+time+(endTime?'–'+endTime:''):' all day');
      return ops; }
    return null; }
  const CS = calSelOf(V);
  if(a==='cal:remove'){ const days=new Set(sortedDays(CS.selected)); if(!days.size){ V.note='select days first, then Remove'; return null; }
    const ops=[]; const seen={}; const _cid=calCompId(V), _pid=planCompId(V); const cal=hostLs(hostRd(hostRd(W.components)[_cid]).items);
    cal.forEach(r=>{ const id=r.slice(5), it=effItem(W,id); if(!it||seen[r]) return; const v=hostRd(it.values), start=v.date; if(!start) return;
      const dur=Number(v.days); const cover=dur>1?daysBetween(start, (()=>{ const ds=daysBetween(start,'2099-12-31'); return ds[Math.min(dur,ds.length)-1]; })()).slice(0,dur):[start]; /* 1.8.103: an item that is not a span covers its own day */
      if(!cover.some(k=>days.has(k))) return; seen[r]=1;
      ops.push({path:'components/'+_cid+'/items',op:'remove',value:r});
      ops.push({path:'components/'+_pid+'/items',op:'remove',value:r});
      /* keep Board membership — Remove only unschedules from calendar+plan */
    });
    if(!ops.length){ V.note='no steps on the '+days.size+' selected day(s)'; return null; }
    const n=Object.keys(seen).length; V.note='removed '+n+' step(s) from calendar+plan'; return ops; }
  return null; }
