import {newTrip,startTrip,requestExtension,appendExtension,endDay,nextDay,restDay} from './isle-royale-trip-editor.mjs';
import {distanceMiles} from './isle-royale-water-source.mjs';
const coord=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const same=(a,b)=>coord(a)&&coord(b)&&a[0]===b[0]&&a[1]===b[1];
const validId=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const ll=p=>[p[1],p[0]];
const limit=150000;
export function snapshotTrip(trip,networkRevision){
 if(trip.rehearsal||trip.sketch)throw Error('Rehearsal or sketch cannot be saved as an accepted expedition');
 if(!validId(networkRevision))throw Error('Missing network revision');
 if(!Array.isArray(trip.days)||trip.days.some(d=>d.notes!==undefined&&(typeof d.notes!=='string'||d.notes.length>5000)))throw Error('Invalid expedition field notes');
 return {format:'isle-royale-expedition',version:1,networkRevision,trip:structuredClone(trip)};
}
// Import is untrusted. Reconstruct the trip from its ordered waypoints, extensions and reviewed
// geometry, never silently recalculate it, and never accept saved claims of campsite access.
export function restoreTrip(network,doc){
 if(network.rehearsal||network.sketch||doc?.trip?.rehearsal||doc?.trip?.sketch)throw Error('Rehearsal cannot be restored as an accepted expedition');
 if(doc?.format!=='isle-royale-expedition'||doc.version!==1||!doc.trip||doc.trip.version!==1)throw Error('Unsupported expedition file');
 if(doc.networkRevision!==network.revision)return {status:'network-changed',savedRevision:doc.networkRevision,currentRevision:network.revision};
 const raw=doc.trip;
 if(!!raw.planning!==!!network.planning)throw Error('Saved expedition geography tier mismatch');
 if(!Array.isArray(raw.days)||typeof raw.finished!=='boolean')throw Error('Invalid expedition days');
 let result=newTrip(raw.prefs,{planning:!!network.planning}),vertices=0,checks=0;
 const findPoint=p=>{
  if(!p||!validId(p.id)||!coord(p.point))throw Error('Invalid waypoint');
  const place=network.places.get(p.id);
  if(place){if(!same(place.point,p.point)||place.waterId!==p.waterId)throw Error('Saved place changed');return place;}
  for(const port of network.ports.values())for(const q of [port.entry,port.exit])if(q.id===p.id){if(!same(q.point,p.point)||q.waterId!==p.waterId)throw Error('Saved landing changed');return q;}
  return network.point(p);
 };
 const validateLeg=l=>{
  if(!l||!validId(l.from)||!validId(l.to)||!Array.isArray(l.geometry)||l.geometry.length<2||l.geometry.length>10000||!l.geometry.every(coord))throw Error('Invalid route geometry');
  vertices+=l.geometry.length;if(vertices>limit)throw Error('Expedition geometry limit exceeded');
  if(l.mode==='portage'){
   const p=network.ports.get(l.officialPortageId);
   if(!p||p.evidenceId!==l.evidenceId||p.miles!==l.miles||p.geometry.length!==l.geometry.length||![p.geometry,[...p.geometry].reverse()].some(g=>g.every((v,i)=>same(v,l.geometry[i]))))throw Error('Saved portage differs from accepted geometry');
   const safe={mode:'portage',from:l.from,to:l.to,geometry:structuredClone(l.geometry),officialPortageId:l.officialPortageId,evidenceId:p.evidenceId,miles:p.miles};
   if(network.planning){
    const forward=p.geometry.every((v,i)=>same(v,l.geometry[i])),a=forward?p.entry:p.exit,b=forward?p.exit:p.entry;
    Object.assign(safe,{planningEstimate:true,fromPoint:[...a.point],toPoint:[...b.point],accessGapsMeters:forward?[...p.accessGapsMeters]:[...p.accessGapsMeters].reverse()});
   }
   return safe;
  }
  if(l.mode!=='paddle')throw Error('Unsupported leg');
  let accepted=false;
  for(const w of network.waters.values()){
   if(w.evidenceId!==l.evidenceId)continue;
   const points=l.geometry.map(p=>w.projection.forward(ll(p)));
   if(!w.compiled.inside(points[0])||!w.compiled.inside(points.at(-1)))continue;
   checks+=points.length*w.rings.reduce((n,r)=>n+r.length,0);if(checks>100000000)throw Error('Restore verification budget exceeded');
   if(points.every((p,i)=>!i||w.compiled.clear(points[i-1],p))){accepted=true;break;}
  }
  if(!accepted)throw Error('Saved paddle geometry is not within reviewed water');
  const miles=l.geometry.reduce((n,p,i)=>n+(i?distanceMiles(ll(l.geometry[i-1]),ll(p)):0),0);
  if(!Number.isFinite(l.miles)||Math.abs(l.miles-miles)>1e-6||miles<=0)throw Error('Saved distance does not match geometry');
  return {mode:'paddle',from:l.from,to:l.to,geometry:structuredClone(l.geometry),evidenceId:l.evidenceId,miles};
 };
 for(const [i,d] of raw.days.entries()){
  if(!Array.isArray(d.waypoints)||!d.waypoints.length||d.waypoints.length>1000||!Array.isArray(d.legs)||d.legs.length>1000||typeof d.ended!=='boolean'||(d.overnightVerified!==undefined&&typeof d.overnightVerified!=='boolean')||(d.notes!==undefined&&(typeof d.notes!=='string'||d.notes.length>5000))||d.overnightCandidate===true)throw Error('Invalid saved day');
  const points=d.waypoints.map(findPoint),legs=d.legs.map(validateLeg);
  if(i===0)result=startTrip(result,points[0]);else{result=nextDay(result);const start=result.days.at(-1).waypoints[0];if(start.id!==points[0].id||!same(start.point,points[0].point))throw Error('Disconnected saved days');}
  let offset=0;
  for(const to of points.slice(1)){
   let end=offset;
   while(end<legs.length&&(legs[end].to!==to.id||!same(legs[end].planningEstimate?legs[end].toPoint:legs[end].geometry.at(-1),to.point)))end++;
   if(end===legs.length)throw Error('Missing saved extension');
   const q=requestExtension(result,to),a=appendExtension(result,q,{status:'ok',legs:legs.slice(offset,end+1)});
   if(a.status!=='ok')throw Error('Disconnected saved extension');result=a.trip;offset=end+1;
  }
  if(offset!==legs.length)throw Error('Unassigned saved legs');
  if(d.restDay===true){
   if(!d.ended||d.legs.length||d.waypoints.length!==1||(raw.finished&&i===raw.days.length-1))throw Error('Invalid saved rest day');
   result=restDay(result);
  }else if(d.ended){const legacyVerified=d.overnightVerified===undefined&&!(raw.finished&&i===raw.days.length-1)&&points.at(-1).kind==='campground'&&points.at(-1).overnight===true;result=endDay(result,{overnightVerified:d.overnightVerified===true||legacyVerified,finish:raw.finished&&i===raw.days.length-1});}
  else if(i!==raw.days.length-1||raw.finished)throw Error('Invalid saved day boundary');
  result.days.at(-1).notes=d.notes??'';
 }
 if(result.finished!==raw.finished)throw Error('Invalid finish state');
 return {status:'ok',trip:result,revision:network.revision};
}
export function tripGeoJSON(trip,revision){
 if(trip.rehearsal||trip.planning||trip.sketch)throw Error('Navigation geometry export disabled for approximate planning geography');
 return {type:'FeatureCollection',properties:{networkRevision:revision,notice:'Planning estimate; not a navigation route.'},features:trip.days.flatMap((d,i)=>d.legs.map(l=>({type:'Feature',properties:{day:i+1,mode:l.mode,miles:l.miles,officialPortageId:l.officialPortageId??null,evidenceId:l.evidenceId},geometry:{type:'LineString',coordinates:l.geometry.map(ll)}})))};
}
const xml=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[x]));
export function tripGPX(trip,revision){
 if(trip.rehearsal||trip.planning||trip.sketch)throw Error('Navigation geometry export disabled for approximate planning geography');
 const tracks=trip.days.map((d,i)=>d.legs.map((l,j)=>'<trk><name>Day '+(i+1)+' · '+xml(l.mode)+' '+(j+1)+'</name><trkseg>'+l.geometry.map(p=>'<trkpt lat="'+p[0]+'" lon="'+p[1]+'"></trkpt>').join('')+'</trkseg></trk>').join('')).join('');
 return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Isle Royale Expedition Planner" xmlns="http://www.topografix.com/GPX/1/1"><metadata><desc>'+xml('Planning estimate, not a navigation route. Network '+revision)+'</desc></metadata>'+tracks+'</gpx>';
}
