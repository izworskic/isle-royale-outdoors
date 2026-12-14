import {newTrip,startTrip,requestExtension,appendExtension,endDay,nextDay,restDay,dayExtensions} from './isle-royale-trip-editor.mjs';
import {paddleBetween,crossPortage} from './isle-royale-paddle-network.mjs';
export const NOTICE='Planning estimate, not a navigation route';
const same=(a,b)=>a?.id===b?.id&&a?.waterId===b?.waterId&&a?.point?.[0]===b?.point?.[0]&&a?.point?.[1]===b?.point?.[1];
const rawPoint=p=>({id:p.id,waterId:p.waterId,point:[...p.point]});
const copy=x=>structuredClone(x);
// Apply one work bound to saved plans and imports, including rest-day starts.
const MAX_STOPS=2000;
// Area references for manual carries only, never supplied as landing points.
// P6 uses the ends of the broader Indian Portage corridor, P12 the NPS
// campground reference, P16 the vicinity of the Tobin Harbor Cutoff.
export const carryAreas={
 6:{center:[48.031,-88.669],zoom:13,radius:2400,note:'The mapped Indian Portage hiking trail differs from the NPS carry distance. Choose your own water points.'},
 12:{center:[48.124083,-88.652312],zoom:15,radius:1200,note:'This is the Pickerel Cove campground area. The carry trail is unresolved.'},
 16:{center:[48.13319,-88.51521],zoom:15,radius:600,note:'A charted foul area intersects the approach near the cutoff. No automatic landing or water approach is provided.'}
};
export function checkCarryPoint(fact,point,other=null){
 const {center,radius}=carryAreas[fact.number];
 const metres=(p,q)=>Math.hypot((p[0]-q[0])*111200,(p[1]-q[1])*74400);
 if(metres(point.point,center)>radius)throw Error('Choose water near P'+fact.number+'.');
 const water=point.waterBodyId;
 if(water!=='lake-superior'&&!(fact.number===6&&water==='lake-richie'))throw Error('Choose water at '+fact.from+' or '+fact.to+'.');
 if(other){
  if(fact.number===6&&water===other.waterBodyId)throw Error('Choose the opposite side of P6.');
  const span=metres(point.point,other.point);
  if(span<10||span>({6:3500,12:450,16:650})[fact.number])throw Error('Choose a distinct water point across this carry.');
 }
}
export function manualCrossing(network,from,to,id){
 const fact=network.manualCarries?.get(id);
 if(!network.sketch||!fact||network.ports.has(id))throw Error('Not a manual sketch carry');
 const a=network.point(from),b=network.point(to);
 checkCarryPoint(fact,a);checkCarryPoint(fact,b,a);
 return {status:'ok',revision:network.revision,destination:b,legs:[{
  mode:'portage',candidate:true,manualCarry:true,officialPortageId:id,miles:fact.miles,
  from:a.id,to:b.id,fromPoint:a.point,toPoint:b.point,geometry:[],
  evidenceId:'NPS Greenstone P'+fact.number+' · user-selected ends, trail and approaches omitted'
 }]};
}
export function trailDistance(network,from,to){
 if(!network?.sketch||!from||!to||(!from.trailOnly&&!to.trailOnly))return null;
 return network.trails?.distance(from.trailName,to.trailName)??null;
}
export function campHike(network,from,to){
 const miles=trailDistance(network,from,to);
 if(!miles)throw Error('Choose two camps linked in the park trail table.');
 return {status:'ok',legs:[{mode:'hike',from:from.id,to:to.id,miles,geometry:[],
  fromPoint:from.point,toPoint:to.point,evidenceId:'NPS Greenstone · published trail distance only'}]};
}
export function candidateIntent(trip,revision){
 if(!trip.sketch&&!trip.rehearsal)throw Error('Not a candidate planning trip');
 if(trip.days.reduce((n,d)=>n+d.waypoints.length,0)>MAX_STOPS)throw Error('Plan exceeds the restore work limit.');
 return {format:'isle-royale-candidate-plan',version:1,notice:NOTICE,networkRevision:revision,mode:trip.rehearsal?'rehearsal':'live-sketch',prefs:copy(trip.prefs),start:trip.days.length?rawPoint(trip.days[0].waypoints[0]):null,days:trip.days.map(d=>{
  const extensions=dayExtensions(d,{rehearsal:true});
  return {ended:d.ended,restDay:d.restDay===true,notes:d.notes??'',steps:d.waypoints.slice(1).map((to,i)=>{
   const carries=extensions[i].filter(l=>l.mode==='portage');
   if(carries.length>1)throw Error('Explicit carry sequence required');
   return {to:rawPoint(to),...(extensions[i][0]?.mode==='hike'?{hike:true}:{}),...(extensions[i].some(l=>l.preference==='shoreline')?{preference:'shoreline'}:{}),...(carries.length?{portageId:carries[0].officialPortageId,...(carries[0].manualCarry?{manualCarry:true}:{})}:{})};
  })};
 }),finished:trip.finished};
}
export function editCandidateIntent(doc,dayIndex,index,action){
 const v=copy(doc),finalEnded=doc.days.at(-1)?.ended===true,d=v.days[dayIndex];if(!d)throw Error('Day not found');
 if(action==='day-up'||action==='day-down'){const i=dayIndex+(action==='day-up'?-1:1);if(i<0||i>=v.days.length)throw Error('Day cannot move further');[v.days[dayIndex],v.days[i]]=[v.days[i],v.days[dayIndex]];}
 else if(action==='day-remove'){v.days.splice(dayIndex,1);}
 else if(action==='remove'){if(!d.steps[index])throw Error('Waypoint not found');d.steps.splice(index,1);}
 else if(action==='up'||action==='down'){const j=index+(action==='up'?-1:1);if(!d.steps[index]||!d.steps[j])throw Error('Waypoint cannot move further');[d.steps[index],d.steps[j]]=[d.steps[j],d.steps[index]];}
 else throw Error('Unknown edit');
 if(!v.days.length){v.finished=false;v.days.push({ended:false,restDay:false,steps:[]});return v;}
 for(let i=0;i<v.days.length;i++){const day=v.days[i];day.ended=i<v.days.length-1||v.finished||finalEnded||day.restDay;if(!day.steps.length&&!day.restDay&&day.ended)throw Error('An empty travel day cannot be closed; remove the day instead.');}
 return v;
}
export function rebuildCandidateTrip(network,doc,options={}){
 if(!(network.sketch||network.rehearsal)||doc?.format!=='isle-royale-candidate-plan'||doc.version!==1||doc.notice!==NOTICE||doc.networkRevision!==network.revision||doc.mode!==(network.rehearsal?'rehearsal':'live-sketch')||!Array.isArray(doc.days)||doc.days.length>MAX_STOPS||typeof doc.finished!=='boolean')throw Error('Candidate plan or evidence revision mismatch');
 let trip=newTrip(doc.prefs,{sketch:network.sketch,rehearsal:network.rehearsal});
 if(!doc.start){if(doc.days.length||doc.finished)throw Error('Missing trip start');return trip;}
 if(!doc.days.length)throw Error('Missing travel day');
 const known=new Map([...network.places,...(network.trailStops??[])]);for(const p of network.ports.values())for(const q of [p.entry,p.exit])known.set(q.id,q);
 const resolve=p=>{const q=known.get(p?.id);if(q){if(!same(q,p))throw Error('Source anchor changed');return q;}return network.point(p);};
 trip=startTrip(trip,resolve(doc.start));let count=doc.days.length;
 for(const [i,d] of doc.days.entries()){
  if(i)trip=nextDay(trip);
  if(!Array.isArray(d.steps)||typeof d.ended!=='boolean'||typeof d.restDay!=='boolean'||(d.notes!==undefined&&(typeof d.notes!=='string'||d.notes.length>5000))||(count+=d.steps.length)>MAX_STOPS)throw Error('Invalid or excessive day steps');
  for(const step of d.steps){
   const to=resolve(step.to),from=trip.days.at(-1).waypoints.at(-1);
   let r;
   if(step.preference!==undefined&&(step.preference!=='shoreline'||step.portageId))throw Error('Invalid route preference');
   if(step.hike===true){
    if(step.manualCarry||step.portageId||step.preference)throw Error('Conflicting trail step');
    r=campHike(network,from,to);
   }else if(step.manualCarry===true){
    r=manualCrossing(network,from,to,step.portageId);
   }else if(step.portageId){
    const port=network.ports.get(step.portageId);
    if(!port)throw Error('Excluded or unavailable official portage');
    const entry=same(to,port.exit)?port.entry:same(to,port.entry)?port.exit:null;
    if(!entry)throw Error('Carry exit differs from source anchor');
    r=crossPortage(network,from,step.portageId,{...options,entryId:entry.id});
   }else if(step.preference==='shoreline'){
    const water=network.waters.get(from.waterId);
    if(!network.sketch||from.waterId!==to.waterId||water.waterBodyId==='lake-superior'||water.artificialClip||water.clipBounds)throw Error('Shoreline comparison is limited to inland lakes.');
    r=paddleBetween(network,from,to,{...options,shoreWeight:1.5});
    for(const l of r.legs)l.preference='shoreline';
   }else r=paddleBetween(network,from,to,options);
   if(r.status!=='ok')throw Error('Cannot connect requested waypoint: '+r.status);
   const a=appendExtension(trip,requestExtension(trip,to),r);if(a.status!=='ok')throw Error('Invalid route continuity: '+a.status);trip=a.trip;
  }
  if(d.restDay){if(!d.ended||d.steps.length||i===doc.days.length-1&&doc.finished)throw Error('Invalid rest day');trip=restDay(trip);}
  else if(d.ended){if(!d.steps.length)throw Error('Empty travel day');const p=trip.days.at(-1).waypoints.at(-1),finish=doc.finished&&i===doc.days.length-1;trip=endDay(trip,{overnightCandidate:!finish&&p.kind==='campground'&&p.overnightCandidate===true,finish});}
  else if(i!==doc.days.length-1||doc.finished)throw Error('Invalid day boundary');
  trip.days.at(-1).notes=d.notes??'';
 }
 return trip;
}
function requireSketch(trip){if(trip.rehearsal||!trip.sketch||!trip.days.some(d=>d.legs.length))throw Error('Only non-rehearsal live planning sketches can export');}
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function sketchGeoJSON(trip,revision){
 requireSketch(trip);
 return {type:'FeatureCollection',properties:{notice:NOTICE,networkRevision:revision,geography:'candidate-only',navigationGrade:false},features:trip.days.flatMap((d,i)=>d.legs.map(l=>({type:'Feature',properties:{notice:NOTICE,day:i+1,mode:l.mode,miles:l.miles,distanceBasis:l.mode==='hike'?'Published NPS trail mileage only':l.manualCarry?'NPS mileage only, user-selected ends and no trail geometry':l.mode==='portage'?'official published carry distance; alignment and approaches candidate-only':'modeled water distance',evidenceId:l.evidenceId,officialPortageId:l.officialPortageId??null,accessGapsMeters:l.accessGapsMeters??null,geography:'candidate-only',navigationGrade:false},geometry:l.manualCarry||l.mode==='hike'?null:{type:'LineString',coordinates:l.geometry.map(p=>[p[1],p[0]])}})))};
}
export function sketchGPX(trip,revision){
 requireSketch(trip);
 const omitted=trip.days.flatMap(d=>d.legs.filter(l=>l.manualCarry).map(l=>l.officialPortageId));
 const tracks=trip.days.flatMap((d,i)=>d.legs.filter(l=>!l.manualCarry&&l.mode!=='hike').map((l,j)=>'<trk><name>Planning estimate · day '+(i+1)+' '+xml(l.mode)+' '+(j+1)+'</name><desc>'+xml(NOTICE+'; candidate-only geometry. '+(l.mode==='portage'?'Official carry '+l.officialPortageId+'; approach gaps omitted: '+l.accessGapsMeters?.join(', ')+' m.':'Modeled water leg.'))+'</desc><trkseg>'+l.geometry.map(p=>'<trkpt lat="'+p[0]+'" lon="'+p[1]+'"></trkpt>').join('')+'</trkseg></trk>')).join('');
 return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Isle Royale planning sketch" xmlns="http://www.topografix.com/GPX/1/1"><metadata><desc>'+xml(NOTICE+'; candidate-only source geometry; '+revision+(trip.days.some(d=>d.legs.some(l=>l.mode==='hike'))?' Hiking connections omitted.':'')+(omitted.length?' Manual carries omitted: '+omitted.join(', '):''))+'</desc></metadata>'+tracks+'</gpx>';
}
