/* New-instance synthetic sample only. Not an import, migration, history generator or model algorithm. */
function addRichExample(w){
 const sample=__RICH_DATA__;
 w.title='Synthetic Seaside discovery trip: connected choices';
 w.items.trip.name='Seaside discovery trip: connected choices';
 w.items.trip.values.itinerary=sample.nestedItinerary;
 w.items.trip.values.example={version:16,kind:'synthetic example state; not proposal history',branch_notes:'jreq is one prerequisite; values.needs can join multiple currently selected groups'};
 for(const a of sample.transportExtras){const [id,name,cost,comfort,fun,hours,key]=a;w.items[id]={id,name,values:{cost,comfort,fun,hours,key},state:{},jreq:'item:packing'};w.items.getthere.alts.members.push('item:'+id);}
 for(const g of sample.groups){
  const members=g.alternatives.map(a=>'item:'+a.id);
  w.items[g.id]={id:g.id,name:g.name,values:{date:g.date,from:'item:'+g.predecessor,plan:{schedule:{date:g.date,window:{start_hour:10,end_hour:18}},resources:{time:{reserve_hours:4},budget:{reserve_usd:150}},branch:{follows:'item:'+g.predecessor,purpose:g.name}}},state:{userPick:null},factors:{},jreq:'item:'+g.predecessor,alts:{members,pref:null,unavail:[],method:'best'}};
  for(const a of g.alternatives)w.items[a.id]={id:a.id,name:a.name,values:{cost:a.cost,comfort:a.comfort,fun:a.fun,hours:a.hours,key:a.key,...(a.needs?{needs:a.needs}:{}),logistics:{resources:{time:{hours:a.hours},budget:{usd:a.cost}},access:{reservation_required:a.cost>50,meeting_point:g.name}}},state:{},factors:{},jreq:'item:'+g.predecessor};
 }
 // These are declared sample choices, not claims about prior users or proposals.
 w.items.stay.state.userPick='item:stay_bunk';
 w.items.mobility.state.userPick='item:mobility_tram';
 w.items.learning.state.userPick='item:learning_pottery';
 w.items.evening.state.userPick='item:evening_music';
 w.items.food.alts.pref='item:food_market';
 w.items.return_route.values.needs=['item:mobility','item:evening'];
 w.items.coast.alts.unavail=['item:coast_sail']; // sample: no sailing places for this date; the other routes remain feasible.
 w.items.coast.values.plan.branch.capacity_note='Sailing is unavailable for this example date; choose another genuine alternative.';
 const refs=sample.groups.map(g=>'item:'+g.id);
 w.components.trip_calendar.items.push(...refs);
 w.components.trip_calendar_board.items.push(...refs);
 w.components.reqs.items.push(...refs);
 w.components.plan.items.push(...refs);
 return w;
}
