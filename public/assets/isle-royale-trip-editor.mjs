import {metrics,settings} from './isle-royale-expedition-engine.mjs';
// Waypoints are exact accepted route endpoints, not waterbody centroids.
// A day boundary is independent of route extension. Pending results are tied to the exact trip revision.
const copy=x=>structuredClone(x);
export const newTrip=(prefs={},{rehearsal=false,planning=false,sketch=false}={})=>({version:1,revision:0,prefs:settings(prefs),days:[],finished:false,...(rehearsal?{rehearsal:true}:sketch?{sketch:true}:planning?{planning:true}:{})});
const current=s=>s.days.at(-1);
const last=s=>current(s)?.waypoints.at(-1);
function next(s){const v=copy(s);v.revision++;return v;}
function waypoint(p){if(!p||typeof p.id!=='string'||!p.id||!Array.isArray(p.point)||p.point.length!==2||!p.point.every(Number.isFinite)||Math.abs(p.point[0])>90||Math.abs(p.point[1])>180||typeof p.evidenceId!=='string'||!p.evidenceId)throw Error('Unaccepted waypoint');return copy(p);}
const same=(a,b)=>a?.id===b?.id&&a?.point?.[0]===b?.point?.[0]&&a?.point?.[1]===b?.point?.[1];
export function startTrip(s,p){if(s.days.length||s.finished)throw Error('Trip already started');if((!!(s.rehearsal||s.sketch)!==!!p.candidate||!!s.planning!==!!p.planningEstimate))throw Error('Waypoint evidence tier mismatch');const v=next(s);v.days.push({waypoints:[waypoint(p)],legs:[],ended:false,notes:''});return v;}
export function requestExtension(s,p){if(!current(s)||current(s).ended||s.finished)throw Error('Start or open a day first');const to=waypoint(p),from=last(s);if((!!(s.rehearsal||s.sketch)!==!!to.candidate||!!s.planning!==!!to.planningEstimate))throw Error('Waypoint evidence tier mismatch');if(same(from,to))throw Error('Choose a different waypoint');return {revision:s.revision,from:copy(from),to,prefs:copy(s.prefs)};}
export function appendExtension(s,request,result){
 if(s.finished||current(s)?.ended||request.revision!==s.revision||!same(last(s),request.from))return {status:'stale',trip:s};
 if(result?.status!=='ok'||!Array.isArray(result.legs)||!result.legs.length||result.legs.length>10000)return {status:'unroutable',trip:s};
 let at=request.from.id,point=request.from.point;
 for(const l of result.legs){
  if(l.mode==='hike'){
   if(!s.sketch||result.legs.length!==1||!(request.from.trailOnly||request.to.trailOnly)||
    request.from.kind!=='campground'||request.to.kind!=='campground'||l.from!==at||l.to!==request.to.id||
    !Array.isArray(l.geometry)||l.geometry.length||!Number.isFinite(l.miles)||l.miles<=0||
    !same(request.from,{id:l.from,point:l.fromPoint})||!same(request.to,{id:l.to,point:l.toPoint}))return {status:'invalid-route',trip:s};
   at=l.to;point=l.toPoint;continue;
  }
  const geometry=l.geometry,logical=l.mode==='portage'&&((!!(s.rehearsal||s.sketch)&&l.candidate===true)||(!!s.planning&&l.planningEstimate===true));
  if((l.candidate&&(!(s.rehearsal||s.sketch)||l.mode!=='portage'))||(l.planningEstimate&&(!s.planning||l.mode!=='portage'))||((s.rehearsal||s.sketch)&&l.mode==='portage'&&l.candidate!==true)||(s.planning&&l.mode==='portage'&&l.planningEstimate!==true))return {status:'invalid-route',trip:s};
  const first=logical?l.fromPoint:geometry?.[0],end=logical?l.toPoint:geometry?.at(-1);
  // Manual sketch carries have no trail vertices or measured approach gaps.
  const manual=logical&&s.sketch&&l.manualCarry===true&&Array.isArray(geometry)&&geometry.length===0&&l.accessGapsMeters===undefined&&[
   'chippewa-harbor-lake-richie','pickerel-cove','tobin-harbor-rock-harbor'
  ].includes(l.officialPortageId);
  if(logical&&(!Array.isArray(first)||!Array.isArray(end)||first.length!==2||end.length!==2||![...first,...end].every(Number.isFinite)||(!manual&&(!Array.isArray(l.accessGapsMeters)||l.accessGapsMeters.length!==2||l.accessGapsMeters.some(v=>!Number.isFinite(v)||v<0||v>60)))))return {status:'invalid-route',trip:s};
  if(l.from!==at||!['paddle','portage'].includes(l.mode)||!Number.isFinite(l.miles)||l.miles<=0||typeof l.evidenceId!=='string'||!l.evidenceId||!Array.isArray(geometry)||(!manual&&geometry.length<2)||!geometry.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180)||first[0]!==point[0]||first[1]!==point[1]||(l.mode==='portage'&&!l.officialPortageId))return {status:'invalid-route',trip:s};
  at=l.to;point=end;
 }
 if(at!==request.to.id||point[0]!==request.to.point[0]||point[1]!==request.to.point[1])return {status:'invalid-route',trip:s};
 const v=next(s),day=current(v);
 day.waypoints.push(waypoint(request.to));day.legs.push(...copy(result.legs));
 return {status:'ok',trip:v};
}
export function endDay(s,{overnightVerified=false,overnightCandidate=false,finish=false}={}){
 if(!current(s)||current(s).ended||s.finished)throw Error('No open day');
 if(overnightVerified&&(s.rehearsal||s.sketch))throw Error('Candidate approaches cannot verify overnight access');
 if(overnightVerified&&overnightCandidate)throw Error('Choose one overnight status');
 if(overnightVerified&&(last(s).kind!=='campground'||last(s).overnight!==true))throw Error('Only a designated campground can be marked as a verified overnight stop');
 if(overnightCandidate&&(last(s).kind!=='campground'||last(s).overnightCandidate!==true))throw Error('Only a candidate campground can be marked as a rehearsal overnight stop');
 const v=next(s),day=current(v);day.ended=true;day.overnightVerified=overnightVerified===true;day.overnightCandidate=overnightCandidate===true;v.finished=finish;return v;
}
export function nextDay(s){
 if(!current(s)?.ended||s.finished)throw Error('Cannot start another day');
 const v=next(s);v.days.push({waypoints:[copy(last(s))],legs:[],ended:false,notes:''});return v;
}
export function restDay(s){
 if(!current(s)||current(s).ended||s.finished||current(s).legs.length||current(s).waypoints.length!==1)throw Error('Open a new day at a campground before adding a rest day');
 const v=endDay(s,(s.rehearsal||s.sketch)?{overnightCandidate:true}:{overnightVerified:true});
 current(v).restDay=true;
 return v;
}
export function returnStart(s){
 if(!current(s)||current(s).ended||s.finished)throw Error('Open a travel day first');
 return requestExtension(s,s.days[0].waypoints[0]);
}
export function updatePace(s,prefs){const v=next(s);v.prefs=settings({...s.prefs,...prefs});return v;}
function travelMetrics(legs,prefs){
 const totals=metrics(legs,{...prefs,hike:prefs.walk});
 totals.walking+=totals.hike;
 return totals;
}
export function tripSummary(s){return s.days.map((d,i)=>({day:i+1,start:d.waypoints[0],end:d.waypoints.at(-1),ended:d.ended,restDay:d.restDay===true,endIsDesignatedCampground:d.waypoints.at(-1)?.kind==='campground'&&d.waypoints.at(-1)?.overnight===true,overnightVerified:d.overnightVerified===true,overnightCandidate:d.overnightCandidate===true,...travelMetrics(d.legs,s.prefs)}));}

// Explicit edit transaction: split existing day into original user extensions using
// ordered waypoint identities and exact geometry endpoints. Only the two adjacent
// extensions change. Do not silently change an overnight boundary or a forced carry.
export function dayExtensions(day,{rehearsal=false,planning=false}={}){
 if(!day||!Array.isArray(day.waypoints)||!day.waypoints.length||!Array.isArray(day.legs))throw Error('Invalid day');
 const out=[];let offset=0;
 for(const to of day.waypoints.slice(1)){
  let end=offset;
  while(end<day.legs.length&&(day.legs[end].to!==to.id||!same({id:to.id,point:day.legs[end].mode==='hike'||day.legs[end].mode==='portage'&&((rehearsal&&day.legs[end].candidate===true)||(planning&&day.legs[end].planningEstimate===true))?day.legs[end].toPoint:day.legs[end].geometry.at(-1)},to)))end++;
  if(end===day.legs.length)throw Error('Missing waypoint extension');
  out.push(day.legs.slice(offset,end+1));offset=end+1;
 }
 if(offset!==day.legs.length)throw Error('Unassigned day legs');
 return out;
}
export function requestDayEdit(s,dayIndex,waypointIndex,replacement){
 if(s.rehearsal||s.sketch||s.planning)throw Error('Use via-point editing for approximate geography');
 const day=s.days[dayIndex];
 if(!day||!Number.isInteger(waypointIndex)||waypointIndex<1||waypointIndex>=day.waypoints.length-1)throw Error('Choose an intermediate waypoint; day boundaries are preserved');
 const to=waypoint(replacement);
 const original=day.waypoints[waypointIndex],before=day.waypoints[waypointIndex-1],after=day.waypoints[waypointIndex+1];
 if(same(to,before)||same(to,after))throw Error('Choose a distinct waypoint');
 const extensions=dayExtensions(day);
 // Retain explicit or automatic carry sequence unless the visitor deliberately starts
 // a separate route comparison. For now the editor handles paddle-only adjacent legs.
 if([extensions[waypointIndex-1],extensions[waypointIndex]].some(legs=>legs.some(l=>l.mode==='portage')))throw Error('This waypoint borders a carry; editing it requires a separate carry-aware revision');
 return {revision:s.revision,dayIndex,waypointIndex,original:copy(original),before:copy(before),after:copy(after),replacement:to,prefs:copy(s.prefs)};
}
export function applyDayEdit(s,request,incoming,outgoing){
 if(request.revision!==s.revision)return {status:'stale',trip:s};
 let q;
 try{q=requestDayEdit(s,request.dayIndex,request.waypointIndex,request.replacement);}catch{return {status:'invalid-edit',trip:s};}
 if(!same(q.original,request.original)||!same(q.before,request.before)||!same(q.after,request.after))return {status:'stale',trip:s};
 // Reuse the normal continuity validator rather than introducing a second route contract.
 let temp=startTrip(newTrip(q.prefs),q.before);
 for(const [to,r] of [[q.replacement,incoming],[q.after,outgoing]]){
  if(r?.legs?.some(l=>l.mode!=='paddle'))return {status:'carry-change-requires-review',trip:s};
  const a=appendExtension(temp,requestExtension(temp,to),r);
  if(a.status!=='ok')return {status:a.status,trip:s};temp=a.trip;
 }
 const v=next(s),day=v.days[q.dayIndex],extensions=dayExtensions(day);
 extensions.splice(q.waypointIndex-1,2,incoming.legs,outgoing.legs);
 day.waypoints[q.waypointIndex]=copy(q.replacement);day.legs=copy(extensions.flat());
 return {status:'ok',trip:v};
}

// Via editing is an atomic local transaction. Day endpoints and carry-containing
// extensions are immutable here. A rehearsal stays candidate-only, including edits.
export function requestViaEdit(s,dayIndex,index,kind,replacement=null){
 const d=s.days[dayIndex],insert=kind==='insert',remove=kind==='remove';
 if(!d||!['insert','move','remove'].includes(kind)||!Number.isInteger(index)||index<1||index>=d.waypoints.length-(insert?0:1))throw Error('Choose an intermediate waypoint or route segment');
 const extensions=dayExtensions(d,{rehearsal:!!(s.rehearsal||s.sketch),planning:!!s.planning}),before=d.waypoints[index-1],after=d.waypoints[index+(insert?0:1)],original=insert?null:d.waypoints[index];
 const old=extensions.slice(index-1,index+(insert?0:1));
 if(old.some(legs=>!legs.length||legs.some(l=>l.mode!=='paddle')))throw Error('This edit would change a carry; keep the carry endpoints intact');
 const to=remove?null:waypoint(replacement);
 const preferences=old.map(legs=>legs.some(l=>l.preference==='shoreline')?'shoreline':'distance');
 if(remove&&preferences[0]!==preferences[1])throw Error('These legs use different preferences. Undo or edit the waypoint to keep both choices.');
 if(!remove&&(!!to.candidate!==!!(s.rehearsal||s.sketch)||same(to,before)||same(to,after)||to.waterId!==before.waterId||to.waterId!==after.waterId))throw Error('Choose a distinct waypoint in the same waterbody');
 if(remove&&(before.waterId!==after.waterId||same(before,after)))throw Error('Removing this stop would disconnect or collapse the route');
 return {revision:s.revision,dayIndex,index,kind,preferences:insert?[preferences[0],preferences[0]]:preferences,before:copy(before),after:copy(after),original:copy(original),replacement:copy(to),prefs:copy(s.prefs)};
}
export function applyViaEdit(s,request,results){
 if(s.revision!==request.revision)return {status:'stale',trip:s};
 let q;try{q=requestViaEdit(s,request.dayIndex,request.index,request.kind,request.replacement);}catch{return {status:'invalid-edit',trip:s};}
 if(!same(q.before,request.before)||!same(q.after,request.after)||(q.original!==null&&!same(q.original,request.original)))return {status:'stale',trip:s};
 const destinations=q.kind==='remove'?[q.after]:[q.replacement,q.after];
 if(!Array.isArray(results)||results.length!==destinations.length)return {status:'invalid-edit',trip:s};
 let temp=startTrip(newTrip(q.prefs,{rehearsal:!!s.rehearsal,sketch:!!s.sketch,planning:!!s.planning}),q.before);
 for(const [i,to] of destinations.entries()){
  const r=results[i];if(r?.legs?.some(l=>l.mode!=='paddle'))return {status:'carry-change-requires-review',trip:s};
  const a=appendExtension(temp,requestExtension(temp,to),r);
  if(a.status!=='ok')return {status:a.status,trip:s};
  temp=a.trip;
 }
 const v=next(s),d=v.days[q.dayIndex],extensions=dayExtensions(d,{rehearsal:!!(s.rehearsal||s.sketch),planning:!!s.planning});
 const count=q.kind==='insert'?1:2;
 extensions.splice(q.index-1,count,...results.map(r=>r.legs));
 d.waypoints.splice(q.index,q.kind==='insert'?0:1,...(q.kind==='remove'?[]:[copy(q.replacement)]));
 d.legs=copy(extensions.flat());
 return {status:'ok',trip:v};
}

// Moving a day boundary is a bookkeeping edit. Retain every validated leg,
// including explicit carries and their two omitted approaches, byte for byte.
export function splitSketchDay(trip,dayIndex,stopIndex){
 const day=trip.days[dayIndex];
 if(!trip.sketch||!day||day.restDay||!Number.isInteger(stopIndex)||stopIndex<1||stopIndex>=day.waypoints.length-1)throw Error('Choose a stop between the start and end of a travel day.');
 const nextTrip=next(trip),first=nextTrip.days[dayIndex];
 const legs=dayExtensions(first,{rehearsal:true});
 const second={...first,waypoints:first.waypoints.slice(stopIndex),legs:legs.slice(stopIndex).flat(),notes:''};
 first.waypoints=first.waypoints.slice(0,stopIndex+1);
 first.legs=legs.slice(0,stopIndex).flat();
 const stop=first.waypoints.at(-1);
 first.ended=true;
 first.overnightCandidate=stop.kind==='campground'&&stop.overnightCandidate===true;
 first.overnightVerified=false;
 nextTrip.days.splice(dayIndex+1,0,second);
 return nextTrip;
}

export function joinSketchDays(trip,dayIndex){
 const a=trip.days[dayIndex],b=trip.days[dayIndex+1];
 if(!trip.sketch||!a?.ended||a.restDay||!b?.legs.length||b.restDay||!same(a.waypoints.at(-1),b.waypoints[0])||a.waypoints.at(-1).waterId!==b.waypoints[0].waterId)throw Error('Only adjacent travel days with a shared endpoint can be combined.');
 const notes=[a.notes,b.notes].filter(Boolean).join('\n\n');
 if(notes.length>5000)throw Error('Shorten the combined field notes to 5,000 characters before joining days.');
 const nextTrip=next(trip),[first,second]=nextTrip.days.slice(dayIndex,dayIndex+2);
 second.notes=notes;
 second.waypoints=[...first.waypoints,...second.waypoints.slice(1)];
 second.legs=[...first.legs,...second.legs];
 nextTrip.days.splice(dayIndex,2,second);
 return nextTrip;
}
