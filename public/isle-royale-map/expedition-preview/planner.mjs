import {symbols} from './access-symbols.mjs';
import {drawPlanningPlaces,renderDayRoutes} from './planning-symbols.mjs';
import {installLandmarks} from './atlas-landmarks.mjs';
import {candidateCampApproach,campgroundDetails} from './campground-details.mjs';
import {createAtlas} from './cartography.mjs';
import {compilePaddleNetwork,clickWaypoint} from '../../assets/isle-royale-paddle-network.mjs';
import {newTrip,startTrip,requestExtension,appendExtension,endDay,nextDay,updatePace,tripSummary,requestDayEdit,dayExtensions,restDay,returnStart,requestViaEdit,splitSketchDay,joinSketchDays} from '../../assets/isle-royale-trip-editor.mjs';
import {snapshotTrip,tripGeoJSON,tripGPX} from '../../assets/isle-royale-trip-persistence.mjs';
import {transportPlan,fieldNotebook} from '../../assets/isle-royale-field-notebook.mjs';
import {dayEffort,overnightStatusLabel,renderDayEffort} from '../../assets/isle-royale-expedition-brief.mjs';
import {pickupCheck} from '../../assets/isle-royale-pickup-check.mjs';
import {NOTICE,trailDistance,campHike,carryAreas,checkCarryPoint,manualCrossing,candidateIntent,editCandidateIntent,sketchGeoJSON,sketchGPX} from '../../assets/isle-royale-sketch-edit.mjs';
let transport=null,weatherRequest=0,selectedPortage=null;
const publicMode=location.pathname.includes('/expedition/')&&!location.pathname.includes('/expedition-preview/');
const publicSketch=document.body.hasAttribute('data-paddle-planner');
const params=publicSketch?new URLSearchParams('sketch=1'):new URLSearchParams(location.search);
const layoutQuery=new URLSearchParams(location.search);
const storageKey=publicMode?'isle-royale-planning-v1':params.get('sketch')==='1'?'isle-royale-live-sketch-v1':'isle-royale-expedition-v1';
let activePlan='A';
const slotKey=slot=>storageKey+(slot==='B'?'-plan-b':'');
let future=[],preserveDraft=true,editing=null,comparing=false,comparisonLayer=null;
let mapFirstRouteError=null;
const $=id=>document.getElementById(id),say=s=>{
 if(/^(?:Route not added:|Route rejected:|To cross to another lake|No connected estimate)/.test(s))mapFirstRouteError={message:s,revision:trip.revision};
 else mapFirstRouteError=null;
 $('status').textContent=s;
 if(document.body.dataset.layout==='map-first'&&$('tap-route-note'))$('tap-route-note').textContent=s;
 if($('full-map').open)$('full-status').textContent=s;
};
const concept=params.get('concept'),rehearsalMode=!publicMode&&params.get('rehearsal')==='1';
const sketchMode=!publicMode&&!rehearsalMode&&params.get('sketch')==='1';
let queuedSuggestion=null,previewData=null,loadNetwork=null;
const candidateMode=()=>!!(network?.rehearsal||network?.sketch);
const carrySources=Object.freeze({
 'lake-richie-lake-lesage':'portage-from-lake-lesage-to-lake-richie',
 'lake-lesage-lake-livermore':'portage-from-lake-livermore-to-lake-lesage',
 'lake-livermore-chickenbone-lake':'portage-from-chickenbone-lake-to-lake-livermore',
 'chickenbone-lake-mccargoe-cove':'portage-from-mccargoe-cove-to-chickenbone-lake'
});
function carrySourceLink(id){const link=document.createElement('a');link.href=carrySources[id]?'https://www.nps.gov/thingstodo/'+carrySources[id]+'.htm':'https://www.nps.gov/isro/greenstone-newspaper.htm';link.textContent='NPS published carry';link.target='_blank';link.rel='noopener noreferrer';return link;}
function renderBooking(){const el=$('booking-check');if(!el)return;const selected=id=>$(id).selectedOptions?.[0]?.textContent?.trim()??'Not selected';const dateLabel=value=>{if(!value)return'not set';const [y,m,d]=value.split('-').map(Number);return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'}).format(new Date(y,m-1,d,12));};const dateTime=(date,time)=>date?dateLabel(date)+(time?' '+time:''):'not set';const pickup=[selected('pickup-service'),selected('pickup-dock')].filter(v=>v!=='Not selected').join(' · ')||'not selected';$('transport-summary-main').textContent='Boat: '+selected('trip-boat')+' · Pickup: '+pickup+' · '+selected('pickup-reservation');$('transport-summary-time').textContent='Arrival '+dateTime($('arrive-date').value,$('arrive-time').value)+' · pickup '+dateTime($('depart-date').value,$('depart-time').value)+' · final day '+($('depart-start').value||'not set')+' · '+($('check-in').value||'0')+' min buffer';const untouched=!$('pickup-service').value&&!$('pickup-dock').value&&!$('trip-boat').value&&!$('depart-date').value&&$('pickup-reservation').value==='unknown';
 el.textContent=untouched?'Pickup is not confirmed. Choose your boat and pickup dock to check the schedule.':pickupCheck({service:$('pickup-service').value,dock:$('pickup-dock').value,date:$('depart-date').value,boat:$('trip-boat').value,reservation:$('pickup-reservation').value,endpointId:last()?.id??null}).join(' ');}

if(['atlas','daybook','gateway'].includes(concept))document.body.dataset.concept=concept;
// Start in trip details so boat, pickup, itinerary and planning controls are visible.
// A deliberate ?controls=map link may open the large map directly for inspection.
document.body.dataset.layout=layoutQuery.get('controls')==='map'?'map-first':'full';
if(concept==='gateway')$('transport-panel').open=true;
let landmarks=null,planningSymbols=null,dayFocus=null,routeMode=true,editMap=false;
let map,base,lines,network,bundle,official,worker,pending=null,loaded=false,seq=0,trip=newTrip(),past=[];
const colors=['#1c6f96','#2b7d52','#8055a1','#ae6629','#256d75'];
const current=()=>trip.days.at(-1),last=()=>current()?.waypoints.at(-1);
const duration=hours=>{const m=Math.round(hours*60),h=Math.floor(m/60);return h?h+'h '+String(m%60).padStart(2,'0')+'m':m+' min';};
const routeOptions=()=>({step:20,shoreWeight:candidateMode()?0:1.5,maxChecks:100000000,maxExpanded:20000});
const prefs=()=>Object.fromEntries(['paddle','walk','carries','handling'].map(k=>[k,Number($(k).value)]));
function clearComparison(){comparing=false;$('comparison').replaceChildren();comparisonLayer?.clearLayers();}
function clearTransport(){transport=null;$('transport-result').replaceChildren();renderBooking();}
function clearCamps(){$('camp-results').replaceChildren();clearComparison();clearTransport();}
function readSaved(slot=activePlan){try{return localStorage.getItem(slotKey(slot));}catch{return null;}}
function saveDraft(){
 if(!network||preserveDraft||network.rehearsal)return false;
 try{const doc=JSON.stringify(network.sketch?candidateIntent(trip,network.revision):snapshotTrip(trip,network.revision));if(doc.length>2500000)throw Error('Large draft');localStorage.setItem(slotKey(activePlan),doc);$('save-state').textContent='Draft saved on this device.';return true;}
 catch{$('save-state').textContent='Local save unavailable. Export a trip file to keep your work.';return false;}
}
function apply(next,{focus=null}={}){dayFocus=focus;editing=null;selectedPortage=null;clearCamps();past.push(trip);if(past.length>100)past.shift();future=[];trip=next;if(trip.days.length||!preserveDraft){preserveDraft=false;saveDraft();}render();}
function syncPace(){for(const [k,v] of Object.entries(trip.prefs))if($(k))$(k).value=v;}
function requestRestore(doc){
 if(!loaded||pending||network.rehearsal)return;
 if(trip.days.length&&!window.confirm('Replace this draft with the selected trip?'))return;
 if(network.sketch){requestCandidateRebuild(doc,'Saved planning sketch restored.');return;}
 const id=String(++seq);pending={id,kind:'restore'};
 worker.postMessage({id,type:'restore-trip',revision:network.revision,document:doc});say('Checking saved trip against reviewed geography…');render();
}
function downloadFile(name,type,data){
 const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function requestCandidateRebuild(doc,message='Itinerary updated; estimates recalculated.',slot=null){
 if(!loaded||pending||!candidateMode())return;
 const id=String(++seq);pending={id,kind:'candidate-rebuild',revision:trip.revision,message,slot};
 worker.postMessage({id,type:'rebuild-candidate-trip',revision:network.revision,tripRevision:trip.revision,document:doc,options:routeOptions()});say('Recalculating planning estimates…');render();
}
function editCandidate(dayIndex,index,action){try{requestCandidateRebuild(editCandidateIntent(candidateIntent(trip,network.revision),dayIndex,index,action));}catch(e){say(e.message+' Original itinerary retained.');}}
function suggestionIntent(data){const pt=(id,region,point)=>({id,waterId:'superior-'+region,point});return {format:'isle-royale-candidate-plan',version:1,notice:NOTICE,networkRevision:network.revision,mode:network.rehearsal?'rehearsal':'live-sketch',prefs:trip.prefs,start:pt('suggested-start','north-shore',data.plan.start),days:[{ended:false,restDay:false,steps:data.plan.stops.map((s,i)=>({to:pt('suggested-stop-'+i,s.region,s.point)}))}],finished:false};}
async function getCoastalPreview(){return previewData??=await (await import('./coastal-preview.mjs')).readCoastalPreview();}
async function loadSuggestion(){try{if(pending)return;const data=await getCoastalPreview();if(network?.revision!==data.bundle.revision){if(!loadNetwork(data.bundle))return;queuedSuggestion=data;$('mobile-coverage').textContent='Coastal and interior candidate geography. Published carries anchor estimates; landings remain unverified.';return;}if(trip.days.length&&!window.confirm('Replace this itinerary with the suggested circuit?'))return;requestCandidateRebuild(suggestionIntent(data),'Suggested circuit loaded. Edit the water estimates or start your own route.');}catch(e){say('Suggested circuit unavailable: '+e.message);}}
function startWorker(){
 worker?.terminate();pending=null;loaded=false;
 if(!bundle)return;
 worker=new Worker(new URL('../../assets/isle-royale-expedition-worker.mjs',import.meta.url),{type:'module'});
 const id=String(++seq);pending={id,kind:'load'};
 worker.onmessage=({data:r})=>{
  if(!pending||r.id!==pending.id)return;
  const p=pending;pending=null;
  if(p.kind==='load'){loaded=r.status==='loaded-network'&&r.revision===network.revision;if(loaded)$('network-panel').open=false;say(loaded?'Planning network ready.':'Routing network did not load: '+(r.message??r.status??'unknown worker response'));render();if(loaded&&waitingCamp){const [record,marker,point,popup]=waitingCamp;waitingCamp=null;if(map.hasLayer(popup))showCamp(record,marker,point);}if(loaded&&queuedSuggestion){const data=queuedSuggestion;queuedSuggestion=null;requestCandidateRebuild(suggestionIntent(data),'Suggested circuit loaded. Edit the water estimates or start your own route.');}return;}
  if(p.kind==='candidate-rebuild'){if(r.status!=='ok'||r.revision!==network.revision||p.revision!==trip.revision){say('Itinerary not changed: '+(r.message??r.status));render();return;}if(p.slot){activePlan=p.slot;for(const id of ['trip-boat','pickup-service','pickup-dock','arrive-date','arrive-time','depart-date','depart-time'])$(id).value='';$('pickup-reservation').value='unknown';}apply(r.trip);if(p.slot){past=[];future=[];render();}syncPace();say(p.message);$('fit-route').click();return;}
  if(p.kind==='compare'){
   comparing=false;
   if(r.status!=='ok'||r.revision!==network.revision||p.request.revision!==trip.revision){say('Comparison unavailable; current route retained.');render();return;}
   showComparison(r,p.request);say('Compare the estimated travel effort, then choose a route.');render();focusPlannerTarget($('comparison'));return;
  }
  if(p.kind==='via'){
   if(r.status!=='ok'||r.revision!==network.revision||r.tripRevision!==trip.revision){editing=null;say('Via edit rejected: '+(r.message??r.status)+'. Original trip retained.');render();return;}
   apply(r.trip,{focus:p.dayIndex});say('Via point '+(p.action==='insert'?'added':p.action==='remove'?'removed':'moved')+'. Other route legs and overnight stops are unchanged.');return;
  }
  if(p.kind==='edit'){
   if(r.status!=='ok'||r.revision!==network.revision||r.tripRevision!==trip.revision){say('Waypoint not moved: '+(r.message??r.status)+'. Original itinerary retained.');render();return;}
   apply(r.trip);say('Earlier waypoint moved. Other days and overnight stops are unchanged.');return;
  }
  if(p.kind==='restore'){
   if(r.status!=='ok'||r.revision!==network.revision){say(r.status==='network-changed'?'Saved trip uses a different geographic revision. Original file retained; review before rerouting.':'Saved trip rejected: '+(r.message??r.status));render();return;}
   apply(r.trip);syncPace();say('Saved trip restored without rerouting.');return;
  }
  if(p.kind==='camps'){if(r.status!=='ok'||r.revision!==network.revision||p.tripRevision!==trip.revision){say('Camp search not available.');render();return;}showCamps(r);say('Camp travel estimates ready.');render();return;}
  if(r.status!=='ok'||r.revision!==network.revision){const detail=network.sketch&&['no-mesh-path','no-mesh-attachment','no-water-region-connection','no-water-component-connection','budget-exceeded'].includes(r.status)?'No connected estimate was found within the modeled water and chart constraints ('+r.status+'). Try a nearby water waypoint.':r.status;say('Route not added: '+detail+'. Prior route retained.');render();return;}
  const q=p.request??requestExtension(trip,r.destination),next=appendExtension(trip,q,r);
  if(next.status!=='ok'){say('Route rejected: '+next.status);render();return;}
  apply(p.endAtCamp?endDay(next.trip,{overnightCandidate:true}):next.trip);
  if(p.fitStop)fitTripPoints(r.legs.flatMap(leg=>leg.geometry));
  if(p.endAtCamp){say('Day ended at '+placeName(last())+'. Confirm access and availability.');return;}
  if(p.manualEntrance){selectedPortage={...p.manualEntrance,first:false};render();say(manualPrompt());return;}
  if($('full-map').open&&r.legs.some(l=>l.mode==='portage'))map.panTo(last().point,{animate:false});
  say('Route extended. Add another waypoint, carry or day boundary.');
 };
 worker.onerror=()=>{pending=null;loaded=false;worker.terminate();say('Routing worker unavailable; route retained. Reload the network to retry.');render();};
 worker.postMessage({id,type:'load-network',bundle,official,rehearsal:network.rehearsal,planning:network.planning,sketch:network.sketch,...((candidateMode()||network.planning)?{precomputed:bundle.precomputed}:{})});render();
}
function physicalWaterId(p){return p?.waterBodyId??p?.waterId??null;}
function pointAt(latlng){
 const point=[latlng.lat,latlng.lng],matches=[...network.waters.values()].filter(w=>w.compiled.inside(w.projection.forward([point[1],point[0]])));
 if(!matches.length)throw Error(network.sketch?'Outside the modeled nearshore corridor or inland lakes. Click water inside the dashed routing boundary; offshore water is not modeled. Your trip is unchanged.':'Choose a point inside a supported waterbody.');
 const bodies=new Set(matches.map(w=>w.waterBodyId??w.id));
 if(bodies.size!==1)throw Error('This map point overlaps different physical waterbodies; choose a clearer point.');
 const selected=matches.find(w=>w.id===last()?.waterId)??matches.sort((a,b)=>String(a.regionId??a.id).localeCompare(String(b.regionId??b.id))||String(a.id).localeCompare(String(b.id)))[0];
 return clickWaypoint(network,{id:'waypoint-'+crypto.randomUUID(),waterId:selected.id,point});
}
function sendVia(dayIndex,index,kind,point=null){
 if(!loaded||pending||comparing){render();return;}
 try{
  const q=requestViaEdit(trip,dayIndex,index,kind,point),id=String(++seq);
  pending={id,kind:'via',dayIndex,action:kind};
  worker.postMessage({id,type:'edit-via',revision:network.revision,trip,dayIndex,index,kind,replacement:q.replacement,waterOptions:routeOptions()});
  say('Recalculating only the affected water legs…');render();
 }catch(e){editing=null;say(e.message+'. Original trip retained.');render();}
}
function routeLineEdit(dayIndex,leg,latlng){
 if(!editMap||pending||!loaded)return;
 try{
  const extensions=dayExtensions(trip.days[dayIndex],{rehearsal:!!(trip.rehearsal||trip.sketch),planning:!!trip.planning});
  const index=extensions.findIndex(legs=>legs.includes(leg))+1;
  if(!index)throw Error('Route extension not found');
  sendVia(dayIndex,index,'insert',pointAt(latlng));
 }catch(e){say(e.message);render();}
}
function moveOnMap(dayIndex,index,latlng){
 try{sendVia(dayIndex,index,'move',pointAt(latlng));}catch(e){say(e.message+'. Original waypoint retained.');render();}
}
function canMoveVia(dayIndex,index){
 try{requestViaEdit(trip,dayIndex,index,'move',trip.days[dayIndex].waypoints[index]);return true;}catch{return false;}
}
function go(point){
 if(!loaded||pending)return;
 if(selectedPortage){say('Finish or cancel the selected portage before choosing another point.');return;}
 if(!routeMode&&!editing){say((point.name??'Water waypoint')+' · '+(candidateMode()?'Candidate reference; not verified access.':'Planning reference. Switch to Route to add this stop.'));return;}

 try{
  if(last()?.trailOnly){say('Choose another campground in the NPS trail table to continue on foot.');return;}
  if(physicalWaterId(last())&&physicalWaterId(point)&&physicalWaterId(last())!==physicalWaterId(point)&&!editing){if(comparing)clearComparison();render();say('To cross to another lake, select the portage entrance on your current lake, then click its opposite endpoint.');return;}
  if(comparing){
   if(network.sketch&&last()?.waterId!==point.waterId){clearComparison();render();say('Choose a point on this same inland lake.');return;}
   const q=requestExtension(trip,point),from=$('wind-from').value,speed=$('wind-speed').value;
   const wind=from===''&&speed===''?null:{fromDegrees:from===''?NaN:Number(from),speedMph:speed===''?NaN:Number(speed)};
   if(wind&&(!Number.isFinite(wind.fromDegrees)||!Number.isFinite(wind.speedMph)||wind.fromDegrees<0||wind.fromDegrees>=360||wind.speedMph<0||wind.speedMph>100))throw Error('Enter both valid wind scenario values, or leave both blank');
   const id=String(++seq);pending={id,kind:'compare',request:q};
   worker.postMessage({id,type:'compare-routes',revision:network.revision,from:q.from,to:q.to,options:{prefs:q.prefs,wind,sameWaterOnly:true,waterOptions:{step:20,maxChecks:100000000,maxExpanded:20000}}});say('Comparing route strategies…');render();return;
  }
  if(editing){sendVia(editing.dayIndex,editing.waypointIndex,'move',point);return;}
  if(!current()){if(!network.rehearsal&&preserveDraft&&readSaved()&&!window.confirm('Start a new draft and replace the saved trip? Restore or export it first if you want to keep it.'))return;apply(startTrip(trip,point));say('Start set. Choose the next campground or water point.');return;}
  if(current().ended){say('Start the next day before extending the trip.');return;}
  const q=requestExtension(trip,point),id=String(++seq);pending={id,kind:'route',request:q};
  worker.postMessage({id,type:'paddle-between',revision:network.revision,from:q.from,to:q.to,options:routeOptions()});say('Calculating paddle route…');render();
 }catch(e){say(e.message);}
}
function showComparison(r,request){
 const box=$('comparison');box.replaceChildren();comparisonLayer.clearLayers();
 for(const [i,v] of r.results.entries()){
  const item=document.createElement('article');item.className='day';const h=document.createElement('strong');h.textContent=v.label;item.append(h);
  const p=document.createElement('p');
  if(v.status!=='ok'){p.textContent=v.status.replaceAll('-',' ');item.append(p);box.append(item);continue;}
  const m=v.route.metrics,e=v.exposure;
  p.textContent=Math.round(m.hours*60)+' min · '+m.paddle.toFixed(2)+' mi paddle · '+m.portage.toFixed(2)+' mi carry · '+m.walking.toFixed(2)+' mi walked';item.append(p);
  const info=document.createElement('p');info.className='fine';info.textContent=(e.maxSampledBoundaryMeters===null?'Boundary distance unavailable':'Maximum sampled boundary distance '+Math.round(e.maxSampledBoundaryMeters)+' m')+' · '+e.coverage+(v.coverage==='partial-search'?' · incomplete search':'')+(v.duplicateOf?' · same path as '+v.duplicateOf:'');item.append(info);
  if(e.wind){const w=document.createElement('p');w.className='fine';w.textContent='Entered wind scenario: average headwind component '+(e.wind.meanHeadwindComponentMph?.toFixed(1)??'—')+' mph; crosswind '+(e.wind.meanCrosswindComponentMph?.toFixed(1)??'—')+' mph';item.append(w);}
  if(network.sketch&&v.duplicateOf){box.append(item);continue;}
  if(!v.duplicateOf)for(const l of v.route.legs)L.polyline(l.geometry,{color:colors[i],weight:3,dashArray:l.mode==='portage'?'3 5':'9 5',interactive:false}).addTo(comparisonLayer);
  const btn=document.createElement('button');btn.textContent='Use '+v.label.toLowerCase();btn.onclick=()=>{if(!loaded||pending||selectedPortage||editing||comparing)return;if(v.route.legs.some(l=>l.mode!=='paddle')){say('Select both ends of each carry before adding it.');return;}const next=appendExtension(trip,request,v.route);if(next.status!=='ok'){say('Comparison expired; compare again.');clearComparison();return;}apply(next.trip);say('Selected route added.');};item.append(btn);box.append(item);
 }
 const note=document.createElement('p');note.className='fine';note.textContent=r.notice+' Sampled mapped-boundary distance is not a measure of wave or weather safety.';box.append(note);
}
function showCamps(r){
 const box=$('camp-results'),frag=document.createDocumentFragment();
 const note=document.createElement('p');
 note.className='fine';
 note.textContent='From your last stop · '+duration(r.hoursRemaining)+' left. '+(r.coverage==='partial'?'Partial search. Some options could not be assessed. ':'')+(candidateMode()?'Candidate approaches only. Landings remain unverified. ':'')+'Estimates exclude breaks, weather and campsite availability.';
 frag.append(note);
 for(const camp of r.results){
  const item=document.createElement('article');
  item.className='day camp-option';
  item.dataset.campId=camp.id;
  item.dataset.campStatus=camp.status;
  const label=document.createElement('strong');label.textContent=camp.name;item.append(label);
  const line=(message,cls='fine')=>{
   const p=document.createElement('p');p.className=cls;p.textContent=message;item.append(p);
  };
  if(camp.hours===undefined){
   line(camp.status==='no-verified-connection'?'No connection in this network.':'Search incomplete. No travel time available.');
   frag.append(item);continue;
  }
  const margin=camp.remainingHours;
  const comparison=margin<0?'over by '+duration(-margin):duration(margin)+' remaining';
  line(duration(camp.hours)+' travel · '+comparison+(camp.coverage==='partial-search'?' · incomplete search':''),'camp-time');
  line(camp.paddle.toFixed(2)+' mi paddle · '+camp.portage.toFixed(2)+' mi carry · '+camp.walking.toFixed(2)+' mi walked');
  const destination=network.places.get(camp.id),here=last();
  if(camp.carries.length){
   const numbers=camp.carries.map(id=>'P'+network.ports.get(id).number);
   line('On another lake. '+numbers.join(' → ')+'. Select both ends of each carry to add it.');
   const first=camp.carries[0];
   if([...$('portage').options].some(o=>o.value===first)){
    const review=document.createElement('button');
    review.type='button';review.textContent='Review '+numbers[0]+' entrance';
    review.onclick=()=>{
     $('portage-panel').open=true;
     $('portage').value=first;
     focusPlannerTarget($('portage'));
    };
    item.append(review);
   }
  }else if(destination.point.every((v,i)=>v===here.point[i]))line('Current endpoint.');
  else if(network.sketch){
   for(const [text,closeDay] of [['Add stop',false],['End day here',true]]){
    const button=document.createElement('button');button.type='button';button.textContent=text;
    button.onclick=()=>chooseCamp(destination,closeDay);item.append(button);
   }
  }else if(camp.status==='within-budget'){
   const button=document.createElement('button');button.type='button';
   button.textContent='Route to camp';
   button.onclick=()=>{routeMode=true;editMap=false;go(destination);};
   item.append(button);
  }
  frag.append(item);
 }
 if(r.unassessed.length){const p=document.createElement('p');p.textContent=r.unassessed.length+' additional camps not evaluated.';frag.append(p);}
 if(!r.results.length){const p=document.createElement('p');p.textContent='No camp approaches available to evaluate.';frag.append(p);}
 box.replaceChildren(frag);
}
function selectPortageEnd(port,point,other){
 if(!loaded||pending||!last()||trip.finished||current()?.ended||editing||comparing)return;
 if(!selectedPortage){
  clearComparison();
  if(physicalWaterId(last())!==physicalWaterId(point)){say('Select a portage end on your current physical waterbody.');return;}
  selectedPortage={id:port.officialPortageId,number:port.number,selectedEndId:point.id,otherEndId:other.id,selectedWaterId:point.waterId,otherWaterId:other.waterId,otherArea:other.areaId};
  say('Portage '+port.number+' entrance selected. Click the opposite end of this same carry to connect it.');if($('full-map').open||!map.getBounds().pad(-.04).contains(other.point))map.fitBounds(L.latLngBounds([point.point,other.point]),{padding:[48,48],maxZoom:15,animate:false});render();return;
 }
 if(selectedPortage.id===port.officialPortageId&&selectedPortage.otherEndId===point.id&&selectedPortage.otherWaterId===point.waterId){
  const id=selectedPortage.id,entryId=selectedPortage.selectedEndId;selectedPortage=null;const requestId=String(++seq);pending={id:requestId,kind:'route'};
  worker.postMessage({id:requestId,type:'cross-portage',revision:network.revision,from:last(),portageId:id,options:{...routeOptions(),entryId}});
  say('Connecting the selected portage entrance and exit…');render();return;
 }
 if(selectedPortage.id===port.officialPortageId&&selectedPortage.selectedEndId===point.id){
  selectedPortage=null;say('Portage selection cancelled.');render();return;
 }
 selectedPortage=null;say('Portage selection cleared. Select the entrance and opposite end of the same carry.');render();
}
// Keep place names below the imagery disclosure, even after Leaflet pans.
function placePopup(maxHeight){
 const top=$('imagery-evidence').querySelector('summary').offsetHeight+16;
 return L.popup({maxWidth:280,minWidth:210,autoPan:true,autoPanPaddingTopLeft:[12,top],
  autoPanPaddingBottomRight:[12,12],maxHeight:Math.max(60,Math.min(maxHeight,map.getSize().y-top-65))});
}
let waitingCamp=null;
function chooseCamp(target,closeDay=false){
 if(!loaded||pending||editing||selectedPortage||comparing||trip.finished||current()?.ended)return;
 const from=last();
 routeMode=true;editMap=false;
 if(from?.id===target.id){if(closeDay)$('end').click();else say('Already at '+placeName(target)+'.');return;}
 if(from&&(from.trailOnly||target.trailOnly)){
  try{
   const next=appendExtension(trip,requestExtension(trip,target),campHike(network,from,target));
   if(next.status!=='ok')throw Error('Could not add trail mileage.');
   apply(closeDay?endDay(next.trip,{overnightCandidate:true}):next.trip);
   say((closeDay?'Day ended at ':'Hike added to ')+placeName(target)+'. NPS trail mileage only. No trail drawn.');
  }catch(e){say(e.message);}
 }else{
  go(target);
  if(pending?.kind==='route'){pending.endAtCamp=closeDay;pending.fitStop=true;}
 }
 if(!from&&last())map.setView(target.point,13,{animate:false});
 else if(from&&last()?.id===target.id)fitTripPoints([from.point,target.point]);
}
function campActions(box,target,reopen){
 const from=last(),here=from?.id===target.id,hike=trailDistance(network,from,target);
 const actions=document.createElement('div'),note=box.querySelector('.campground-info-note');
 actions.className='camp-actions';note.before(actions);
 function action(label,run,key){
  const btn=document.createElement('button');btn.type='button';btn.dataset[key]='true';btn.textContent=label;
  btn.onclick=()=>{map.closePopup();run();};actions.append(btn);
 }
 if(trip.finished){actions.textContent='Trip complete. Reopen your plan to edit.';return;}
 if(pending||editing||comparing||selectedPortage){actions.textContent='Finish or cancel the current action first.';return;}
 if(current()?.ended){
  action('Start next day at '+placeName(from),()=>{$('next').click();if(!here)reopen();},'campNext');return;
 }
 if(from&&!here&&!hike&&physicalWaterId(from)!==physicalWaterId(target)){
  if(from.trailOnly||target.trailOnly){actions.textContent='Choose a connecting camp in the NPS trail table first.';return;}
  const connection=[...network.ports.values()].find(port=>{
   const bodies=[port.entry,port.exit].map(physicalWaterId);
   return bodies.includes(physicalWaterId(from))&&bodies.includes(physicalWaterId(target));
  });
  note.textContent='On another waterbody. Add the connecting portage before this stop.';
  if(connection)action('Review P'+connection.number,()=>showCarry(connection.officialPortageId),'campCarry');
  else portagePicker(actions);
  return;
 }
 if(hike)note.textContent=hike.toFixed(1)+' mi on foot · NPS trail mileage only. No trail drawn.';
 if(!here)action(!from?'Start trip here':hike?'Add hike':'Add stop',()=>chooseCamp(target),'campRoute');
 if(from&&(!here||current().legs.length))action('End day here',()=>chooseCamp(target,true),'campEnd');
 if(!actions.childNodes.length)actions.textContent='Your day starts here.';
}
function showCamp(record,marker,point=null){
 autoExpand(point?.point??record?.point??marker.getLatLng());
 const approach=point??candidateCampApproach(network,record),box=campgroundDetails(record,{name:approach?.name,approach:!!approach,trailOnly:approach?.trailOnly,candidate:candidateMode()});
 if(sketchMode&&!loaded){
  box.querySelector('.campground-info-note').textContent='Loading trip options…';
  const popup=placePopup(300).setLatLng(marker.getLatLng()).setContent(box).openOn(map);
  waitingCamp=[record,marker,point,popup];return;
 }
 if(network?.sketch&&approach)campActions(box,approach,()=>showCamp(record,marker,point));
 else if(approach){const button=document.createElement('button');button.type='button';button.dataset.campRoute='true';button.textContent=(last()?'Route toward ':'Start at ')+(candidateMode()?'candidate approach':'campground approach');const sameBody=!last()||physicalWaterId(last())===physicalWaterId(approach);const atCamp=last()?.point.every((v,i)=>v===approach.point[i])&&sameBody;button.disabled=!loaded||!!pending||!!trip.finished||!!current()?.ended||!!selectedPortage||!!editing||comparing||!sameBody||atCamp;button.onclick=()=>{if(button.disabled||pending||selectedPortage||trip.finished||current()?.ended)return;map.closePopup();routeMode=true;editMap=false;go(approach);};box.append(button);if(!sameBody||atCamp){const why=document.createElement('p');why.textContent=atCamp?'Current estimated endpoint.':'On another waterbody. Select the published portage ends before adding this approach.';box.append(why);}}
 else if(sketchMode){box.querySelector('.campground-info-note').textContent='Trip data unavailable for this campground. Reload the map to try again.';}
 else{const why=document.createElement('p');why.textContent='No modeled campground approach in this network. Inspect the map and choose an appropriate water waypoint yourself.';box.append(why);}
 placePopup(300).setLatLng(marker.getLatLng()).setContent(box).openOn(map);
}
function portagePicker(parent){
 const picker=document.createElement('select');
 picker.className='carry-picker';picker.setAttribute('aria-label','Find any of the 16 portages');
 picker.add(new Option('Portages (16)',''));
 for(const p of official.portages){
  picker.add(new Option('P'+p.number+' · '+p.from+' → '+p.to+' · '+p.distance_miles.toFixed(1)+' mi'+(network.manualCarries.has(p.id)?' · pick ends':''),p.id));
 }
 picker.onchange=()=>{const id=picker.value;picker.value='';if(id)showCarry(id);};
 parent.append(picker);
}
function showCarry(id){
 if(!loaded||pending||editing||comparing)return;
 const record=official.portages.find(p=>p.id===id),port=network.ports.get(id);
 if(!record||(!port&&!network.manualCarries.has(id)))return;
 map.closePopup();
 const area=carryAreas[record.number];
 const bounds=port?L.latLngBounds([port.entry.point,port.exit.point]):null;
 const center=bounds?bounds.getCenter():area.center;
 autoExpand(center);
 if(!$('full-map').open)focusPlannerTarget($('map'));
 if(bounds)map.fitBounds(bounds,{padding:[54,64],maxZoom:16,animate:false});
 else map.setView(center,area.zoom,{animate:false});
 const box=document.createElement('div');box.className='carry-card';
 const heading=document.createElement('strong'),info=document.createElement('p'),detail=document.createElement('p');
 heading.textContent='P'+record.number+' · '+record.from+' ↔ '+record.to;
 info.textContent=record.distance_miles.toFixed(1)+' mi · '+record.terrain;
 detail.textContent=port?(port.context??'Approaches are estimates. Confirm the landings.'):'Pick your own ends. '+area.note+' Only the published mileage counts. No trail line will be drawn.';
 box.append(heading,info,detail);
 const action=(label,handler)=>{
  const b=document.createElement('button');b.type='button';b.textContent=label;
  b.onclick=()=>{map.closePopup();routeMode=true;editMap=false;handler();};
  box.append(b);
 };
 if(selectedPortage){
  if(port&&selectedPortage.id===id&&!selectedPortage.manual)action('Connect selected portage ends',()=>$('confirm-portage-end').click());
  action('Cancel carry',()=>$('cancel').click());
 }else if(!trip.finished&&!current()?.ended){
  if(port){
   if(last()&&![port.entry,port.exit].some(end=>physicalWaterId(end)===physicalWaterId(last()))){
    detail.textContent+=' Reach '+record.from+' or '+record.to+' first.';
   }
   for(const side of ['entry','exit']){
    const a=port[side],b=port[side==='entry'?'exit':'entry'];
    if(last()&&physicalWaterId(a)!==physicalWaterId(last()))continue;
    const name=side==='entry'?record.from:record.to;
    action((last()?'Enter from ':'Start at ')+name,()=>{
     if(!last())go(a);
     if(last())selectPortageEnd(port,a,b);
    });
   }
  }else{
   action('Pick water points',()=>{
    selectedPortage={manual:true,id,number:record.number,first:true};
    render();say(manualPrompt());
   });
   if(last()){
    try{
     checkCarryPoint(record,last());
     action('Use last stop as entrance',()=>{
      selectedPortage={manual:true,id,number:record.number,first:false};
      render();say(manualPrompt());
     });
    }catch{}
   }
  }
 }
 box.append(carrySourceLink(id));
 placePopup(345).setLatLng(center).setContent(box).openOn(map);
}
function manualPrompt(){
 return 'P'+selectedPortage.number+' · Tap water at the '+(selectedPortage.first?'entrance':'opposite end')+'.';
}
function manualTap(point){
 const choice=selectedPortage,fact=network.manualCarries.get(choice.id);
 if(choice.first){
  checkCarryPoint(fact,point);
  if(last()&&physicalWaterId(last())!==physicalWaterId(point))throw Error('Choose the entrance on your current waterbody.');
  selectedPortage=null;
  go(point);
  if(pending?.kind==='route')pending.manualEntrance=choice;
  else if(last()?.id===point.id){selectedPortage={...choice,first:false};render();say(manualPrompt());}
  return;
 }
 const result=manualCrossing(network,last(),point,choice.id);
 const next=appendExtension(trip,requestExtension(trip,point),result);
 if(next.status!=='ok')throw Error('Choose a different water point.');
 apply(next.trip);
 say('P'+choice.number+' added · '+fact.miles.toFixed(1)+' mi published carry. Trail and access gaps omitted.');
}

function drawNetwork(){
 if(network.sketch){
  network.manualMarkers=[...network.manualCarries.values()].map(p=>({...p,point:carryAreas[p.number].center}));
  document.querySelectorAll('.carry-picker').forEach(el=>el.remove());
  portagePicker($('route-toolbar'));portagePicker(document.querySelector('.full-heading'));
 }

 planningSymbols?.dispose();base.clearLayers();
 $('places-panel').querySelector('summary').textContent='Choose a campground or dock';
 $('place-choice').replaceChildren(...[...network.places.values(),...network.trailStops.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=placeName(p)+(p.trailOnly?' · trail only':p.kind==='dock'?' · dock':'');return o;}));
 for(const w of network.waters.values()){
  const polygons=Array.isArray(w.polygons)?w.polygons:[{rings:w.rings??[]}],projected=w.coordinateSystem==='EPSG:32616'&&typeof w.projection?.inverse==='function',hasArtificial=Array.isArray(w.artificialEdges)&&w.artificialEdges.length>0;
  for(const polygon of polygons){
   const rings=(polygon.rings??[]).map(r=>r.map(p=>{const ll=projected?w.projection.inverse(p):p;return [ll[1],ll[0]];}));
   if(rings.length){const candidateMask=candidateMode()&&w.waterBodyId==='lake-superior';L.polygon(rings,{color:candidateMask?'#537b8c':'#187083',weight:candidateMask?1.5:1,stroke:candidateMask||(!hasArtificial&&!w.artificialClip),dashArray:candidateMask?'5 4':undefined,className:candidateMask?'candidate-water-region-'+w.regionId:undefined,fillColor:'#8bc5d3',fillOpacity:candidateMask?0.16:(w.artificialClip?0:.10),interactive:false}).addTo(base);}
  }
 }
 for(const p of network.ports.values())L.polyline(p.geometry,{color:'#a36b2f',weight:3,dashArray:'6 5',interactive:false}).addTo(base);
 planningSymbols=drawPlanningPlaces(L,map,base,network,{onPlace:(point,marker)=>{
    if(document.body.dataset.layout==='map-first'&&point.kind==='campground'&&loaded&&!pending&&!trip.finished&&!current()?.ended&&!editing&&!comparing&&!selectedPortage){routeMode=true;editMap=false;chooseCamp(point);return;}
    if(point.kind==='campground')showCamp(landmarks?.lookup(point.name),marker,point);
    else{autoExpand(point.point);go(point);}
   },onPortage:(port,side,marker)=>{
   if(document.body.dataset.layout==='map-first'&&side!=='area'&&map.getZoom()<=11&&!selectedPortage&&!pending&&!editing&&!comparing){
    // Nearby published carries can overlap at island scale. Do not move their
    // markers away from the coordinates: zoom the existing map to this pair.
    const mobile=matchMedia('(max-width:800px)').matches;
    map.fitBounds([port.entry.point,port.exit.point],{
     paddingTopLeft:[35,55],paddingBottomRight:[35,mobile?155:65],
     maxZoom:15,animate:false
    });
    say('P'+port.number+' · zoomed to both mapped ends. Tap the entrance, then the opposite end. Landing approaches remain unverified.');
    return;
   }
   if(document.body.dataset.layout==='map-first'&&side!=='area'&&map.getZoom()>11){
    const point=port[side],other=port[side==='entry'?'exit':'entry'];
    routeMode=true;editMap=false;
    if(!last())go(point);
    if(last())selectPortageEnd(port,point,other);
    return;
   }
  if(side==='area'||(network.sketch&&map.getZoom()<=11&&!selectedPortage)){
   showCarry(port.officialPortageId??port.id);return;
  }
  const point=port[side],other=port[side==='entry'?'exit':'entry'],name=point.areaId??network.waters.get(point.waterId).name,destination=other.areaId??network.waters.get(other.waterId).name;
   autoExpand(point.point);
   const box=document.createElement('div'),title=document.createElement('strong'),note=document.createElement('p');
   title.textContent='Portage '+port.number+' · '+port.miles.toFixed(1)+' mi';
   // The second click still describes the direction selected on the first.
   const confirmedSide=selectedPortage?.id===port.officialPortageId&&selectedPortage.otherEndId===point.id;
   const first=confirmedSide?other:point,from=confirmedSide?destination:name,to=confirmedSide?name:destination;
   const offset=first.id===port.entry.id?0:1,meters=port.accessGapsMeters;
   const gaps=Array.isArray(meters)&&meters.length===2&&meters.every(v=>Number.isFinite(v)&&v>=0)
    ?'Omitted approach gaps (not drawn or counted): entry '+meters[offset].toFixed(1)+' m + exit '+meters[1-offset].toFixed(1)+' m.'
    :'Approach gap data unavailable. Do not treat this as a continuous route.';
   note.textContent=from+' → '+to+' · '+(port.context?port.context+' ':'')+gaps+(candidateMode()?' Candidate approach; access not accepted.':' Select this end, then its opposite end to connect the published carry.');
   const source=document.createElement('small');
   source.textContent='Evidence ID: '+(port.evidenceId??'unavailable')+' · ';
   box.append(title,note,source,carrySourceLink(port.officialPortageId));
   const button=document.createElement('button');button.type='button';button.disabled=!!selectedPortage?.manual||!loaded||!!pending||!!trip.finished||!!current()?.ended||!!editing||comparing;
   if(selectedPortage?.id===port.officialPortageId&&selectedPortage.otherEndId===point.id){button.textContent='Connect selected portage ends';button.onclick=()=>{map.closePopup();selectPortageEnd(port,point,other);};}
   else if(selectedPortage?.id===port.officialPortageId&&selectedPortage.selectedEndId===point.id){button.textContent='Cancel portage selection';button.onclick=()=>{map.closePopup();selectPortageEnd(port,point,other);};}
   else if(physicalWaterId(last())===physicalWaterId(point)){button.textContent='Select this portage end';button.onclick=()=>{map.closePopup();selectPortageEnd(port,point,other);};}
   else{button.textContent=last()?'Route to this approach':'Start at this approach';button.disabled=button.disabled||!!last();button.onclick=()=>{map.closePopup();go(point);};}
   box.append(button);
   placePopup(285).setLatLng(marker.getLatLng()).setContent(box).openOn(map);
 }});
 // Reference-layer labels must see the just-mounted candidate markers before collision placement.
 landmarks?.setNetwork(network);
 const places=[...network.places.values()].filter(p=>!p.id.startsWith("camp-")).map(p=>p.point);const carries=[...network.ports.values()].flatMap(p=>p.geometry);const focus=[...places,...carries,...(network.manualMarkers??[]).map(m=>m.point)];
 if(focus.length)map.fitBounds(L.latLngBounds(focus),{padding:[28,28],maxZoom:14,animate:false});
 else {
  // Symbol LayerGroups have no getBounds/getLatLng; only geographic layers define water-only focus.
  const bounds=L.latLngBounds([]);
  for(const layer of base.getLayers())if(typeof layer.getBounds==='function')bounds.extend(layer.getBounds());
  if(bounds.isValid())map.fitBounds(bounds,{padding:[20,20],animate:false});
 }
}
// Move the existing Leaflet canvas, never clone the map or the trip. A
// placeholder keeps the page at the same reading position behind the dialog.
function installFullMap(){
 const dialog=$('full-map'),button=$('expand-map'),canvas=$('full-canvas');
 if(!sketchMode||typeof dialog.showModal!=='function')return;
 const stage=$('map').parentElement,space=document.createElement('div');
 let priorFocus=null,scroll=0,zoomWheel=false,fitted=false;
 function open(point){
  if(dialog.open||!loaded)return;
  fitted=false;
  priorFocus=document.activeElement;
  scroll=window.scrollY;
  zoomWheel=map.scrollWheelZoom.enabled();
  space.style.height=stage.offsetHeight+'px';
  space.setAttribute('aria-hidden','true');
  stage.replaceWith(space);
  canvas.append(stage);
  dialog.showModal();
  $('full-status').textContent=routeMode?'Tap modeled water to draw your route.':'Pan, zoom or select a place to inspect it.';
  syncFullMap();
  const center=point??map.getCenter(),zoom=map.getZoom();
  map.invalidateSize({animate:false,pan:false});
  map.setView(center,point?Math.max(zoom,13):zoom,{animate:false});
  map.scrollWheelZoom.enable();
  $('map').focus({preventScroll:true});
 }
 function close(){
  if(!dialog.open)return;
  map.closePopup();
  const center=map.getCenter(),zoom=map.getZoom();
  if(!zoomWheel)map.scrollWheelZoom.disable();
  space.replaceWith(stage);
  dialog.close();
  map.invalidateSize({animate:false,pan:false});
  if(fitted&&trip.days.length)fitTripPoints(trip.days.flatMap(d=>d.legs.flatMap(l=>l.geometry).concat(d.waypoints.map(w=>w.point))));
  else map.setView(center,zoom,{animate:false});
  window.scrollTo({top:scroll,behavior:'instant'});
  const target=priorFocus?.isConnected&&priorFocus!==document.body?priorFocus:button;
  target.focus({preventScroll:true});
 }
 button.hidden=false;
 button.onclick=()=>open();
 $('close-map').onclick=close;
 dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
 // Leaflet consumes Escape while its canvas owns focus.
 dialog.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.target.tagName==='SELECT')return;
  event.preventDefault();event.stopPropagation();close();
 },true);
 map.on('dragstart zoomstart',()=>{fitted=false;});
 window.addEventListener('beforeprint',close);
 $('full-style').onchange=e=>document.querySelector('button[data-basemap="'+e.target.value+'"]').click();
 for(const id of ['route','explore'])$('full-'+id).onclick=()=>{map.closePopup();$(id+'-mode').click();};
 $('full-undo').onclick=()=>{
  map.closePopup();
  if(selectedPortage)$('cancel').click();
  else{$('undo').click();$('full-status').textContent='Last change undone.';}
 };
 $('full-day').onclick=()=>{map.closePopup();$(current()?.ended?'next':'end').click();};
 $('full-fit').onclick=()=>{
  map.closePopup();
  const points=trip.days.flatMap(d=>d.legs.flatMap(l=>l.geometry).concat(d.waypoints.map(w=>w.point)));
  if(points.length){fitTripPoints(points);fitted=true;}
  else $('fit-island').click();
 };
 autoExpand=point=>{
  if($('expand-on-tap').checked&&!dialog.open&&!editing&&!comparing&&!editMap)open(point);
 };
}
let autoExpand=()=>{};
function syncFullMap(){
 if(!$('full-map').open)return;
 const d=current(),row=tripSummary(trip).at(-1);
 $('full-title').textContent=row?'Day '+row.day+' · '+placeName(row.end):'Isle Royale';
 $('full-totals').textContent=row?duration(row.hours)+' est. · '+row.paddle.toFixed(2)+' mi paddle · '+row.walking.toFixed(2)+' mi walk':'Explore lakes, camps and portages';
 $('full-style').value=$('map').dataset.basemap??'topo';
 for(const name of ['route','explore']){
  const control=$('full-'+name);
  control.setAttribute('aria-pressed',String(name==='route'?routeMode:!routeMode&&!editMap));
  control.disabled=!!pending||!!selectedPortage||!!editing||!!comparing;
 }
 if(selectedPortage?.manual)$('full-status').textContent=manualPrompt();
 $('full-fit').disabled=!loaded;
 $('full-undo').textContent=selectedPortage?'Cancel carry':'Undo';
 $('full-undo').disabled=selectedPortage?false:$('undo').disabled;
 $('full-day').textContent=d?.ended?'Next day':'End day';
 $('full-day').disabled=$(d?.ended?'next':'end').disabled;
}
function focusPlannerTarget(target){
 if(!matchMedia('(max-width:800px)').matches){
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'nearest',behavior:'instant'});
  return;
 }
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'start',behavior:'instant'});
 const planner=document.querySelector('.mobile-planner'),nav=$('mobile-section-nav');
 if(!planner||!nav)throw new Error('Mobile planner navigation landmarks are missing');
 const box=target.getBoundingClientRect(),bar=planner.getBoundingClientRect(),bottom=nav.getBoundingClientRect();
 const topClearance=bar.bottom+16,bottomClearance=bottom.top-16;
 const visibleHeight=Math.min(box.height,44),maxTop=bottomClearance-visibleHeight;
 const desiredTop=Math.min(Math.max(box.top,topClearance),maxTop);
 const delta=box.top-desiredTop;
 if(Math.abs(delta)>1)window.scrollTo({top:Math.max(0,window.scrollY+delta),behavior:'instant'});
}
function markMobileSection(id){
 for(const button of document.querySelectorAll('#mobile-section-nav button'))button.removeAttribute('aria-current');
 $(id).setAttribute('aria-current','location');
}
function focusMobileBoat(){
 $('transport-panel').open=true;
 markMobileSection('mobile-nav-boat');
 focusPlannerTarget($('transport-edit').querySelector('summary'));
}
function updateMobilePlanner(phase,{hasPlaces=false}={}){
 const button=$('mobile-planner-action');
 button.hidden=phase==='evidence'||phase==='days'||((publicMode||publicSketch)&&phase==='load');
 $('mobile-day-status').hidden=phase!=='days';
 $('trip-days-title').hidden=phase!=='days';
 if(phase==='evidence')return;
 const startLabel=hasPlaces?'Choose starting place':'Choose starting water on map';
 button.textContent=phase==='days'?'Trip Days':phase==='start'?startLabel:'Load preview network';
 button.onclick=()=>{
  if(phase==='days')focusPlannerTarget($('trip-days-title'));
  else if(phase==='start'&&hasPlaces){
   $('places-panel').open=true;
   focusPlannerTarget($('place-choice'));
  }else if(phase==='start')focusPlannerTarget($('map'));
  else{
   $('network-panel').open=true;
   focusPlannerTarget($('network'));
  }
 };
}
const placeName=point=>(point.name??network?.places.get(point.id)?.name??network?.waters.get(point.waterId)?.name??'Water waypoint').replace(/ \(candidate\)$/,'');
// Leave space for the imagery disclosure, route hint, scale and attribution.
function fitTripPoints(points){
 const mobile=matchMedia('(max-width:800px)').matches;
 const top=mobile?Math.max(52,$('route-hint').offsetHeight+14,$('imagery-evidence').querySelector('summary').offsetHeight+14):32;
 map.fitBounds(L.latLngBounds(points),{paddingTopLeft:[32,top],paddingBottomRight:[32,36],maxZoom:15,animate:false});
}
function sizeMobileAtlas(){
 const stage=$('map').parentElement,nav=$('mobile-section-nav');
 const mobile=matchMedia('(max-width:800px)');
 const resize=()=>{
  if($('full-map').open){map.invalidateSize({animate:false,debounceMoveend:true});return;}
  if(mobile.matches&&nav.offsetHeight){
   // Measure from the top of the document, independently of the current scroll.
   const top=stage.getBoundingClientRect().top+window.scrollY;
   const free=Math.floor(nav.getBoundingClientRect().top-top-6);
   stage.style.setProperty('--visible-atlas',Math.max(300,free)+'px');
  }else stage.style.removeProperty('--visible-atlas');
  map.invalidateSize({animate:false,debounceMoveend:true});
 };
 const observer=new ResizeObserver(resize);
 for(const el of document.querySelectorAll('.masthead,.mobile-planner,.map-heading,.atlas-toolbar,.route-toolbar,.legend,#mobile-section-nav,#map'))observer.observe(el);
 window.addEventListener('resize',resize);
 resize();
}
function showMobileEffort(rows,selected){
 const {days,longest}=dayEffort(rows,trip.prefs);
 const focus=days[selected]??days.at(-1);
 const button=$('mobile-effort');
 button.hidden=!longest||!focus||!!pending||!!editing||!!comparing;
 if(button.hidden)return;
 const label=document.createElement('strong'),times=document.createElement('span');
 label.textContent='Day '+focus.day+' effort'+(focus===longest&&rows.length>1?' · Longest day':'')+' ›';
 times.textContent=focus.rest?'Rest day':!focus.hours?'No travel yet':
  'Paddle '+duration(focus.paddle)+' · Walk '+duration(focus.walk)+' · Handling '+duration(focus.handling);
 button.replaceChildren(label,times);
}
function focusTripDay(index){
 const day=trip.days[index];
 if(!day)return;
 dayFocus=index;
 const points=day.legs.flatMap(l=>l.geometry).concat(day.waypoints.map(w=>w.point));
 fitTripPoints(points);
 render();
 focusPlannerTarget($('map'));
}
function updateExpeditionBrief(rows,selected){
 renderDayEffort($('day-effort'),rows,trip.prefs,{duration,placeName,selected,focusDay:focusTripDay});
 showMobileEffort(rows,selected);
 const d=current();
 const totalPaddle=rows.reduce((n,r)=>n+r.paddle,0),totalCarry=rows.reduce((n,r)=>n+r.portage,0),totalWalk=rows.reduce((n,r)=>n+r.walking,0);
 const totalHours=rows.reduce((n,r)=>n+r.hours,0);
 const carries=trip.days.flatMap(day=>day.legs).filter(leg=>leg.mode==='portage');

 $('brief-days').textContent=String(rows.length);
 $('brief-effort').textContent=rows.length?(totalPaddle+totalCarry+rows.reduce((sum,r)=>sum+r.hike,0)).toFixed(1)+' route mi · '+totalWalk.toFixed(1)+' walk · '+duration(totalHours)+' est.':'—';
 $('brief-overnights').textContent=overnightStatusLabel(rows);
 $('brief-access').textContent=carries.length?carries.length+(carries.length===1?' carry · ':' carries · ')+(candidateMode()||trip.planning?'approaches unverified':'published carries'):'None selected';
 $('brief-state').textContent=trip.sketch||trip.rehearsal?'Candidate-only':trip.planning?'Planning tier':loaded?'Reviewed network':'Not started';
 $('brief-next').textContent=pending?'Route estimate is in progress. The current itinerary remains unchanged.':
  !d?'Pick a dock or campground below, or tap the water to start.':
  trip.finished?'Review each day, its endpoint and carry disclosure before saving your field notebook.':
  d.ended?'This day is closed. Continue to the next day when ready.':
  !d.legs.length?'Add a modeled water waypoint or choose a published carry from this lake.':
  'Add another stop, choose a carry or close the day here.';
 const action=$('brief-action');
 const start=!d&&!$('place-choice').disabled;
 const next=d?.ended&&!trip.finished;
 action.textContent=start?'Choose starting place':next?'Start next day':trip.finished?'Review trip days':'Open map';
 action.disabled=next&&$('next').disabled;
 $('brief-links').hidden=!d;
 $('brief-camp').hidden=$('find-camps').disabled;
 $('brief-pace').disabled=$('paddle').disabled;
 $('brief-camp').onclick=()=>focusPlannerTarget($('remaining'));
 $('brief-pace').onclick=()=>{$('pace-settings').open=true;focusPlannerTarget($('paddle'));};
 action.onclick=()=>{
  if(start){$('places-panel').open=true;focusPlannerTarget($('place-choice'));return;}
  if(next){$('next').click();focusPlannerTarget($('map'));return;}
  if(trip.finished){$('trip-days-title').hidden=false;focusPlannerTarget($('trip-days-title'));return;}
  focusPlannerTarget($('map'));
 };
}
// The minimal strip adapts existing editor actions. It never changes route
// geometry, symbol sizing, map layers, campground markers, or calculations.
function renderTapRoute(rows){
 const d=current(),p=last(),ready=loaded&&!pending&&!editing&&!comparing;
 const title=$('tap-route-title'),note=$('tap-route-note');
 const main=$('tap-route-next'),finish=$('tap-route-finish'),undo=$('tap-route-undo');
 const totals=rows.reduce((n,row)=>n+row.paddle+row.portage+row.hike,0);
 title.textContent=!loaded?'Loading planning map…':trip.finished?'Trip complete · '+totals.toFixed(1)+' mi':
  !d?'Tap your starting point': 'Day '+trip.days.length+' · '+totals.toFixed(1)+' mi planned';
 note.textContent=!loaded?'Preparing campground and portage markers.':
  pending?'Calculating your route; your existing stops are retained.':
  selectedPortage?'P'+selectedPortage.number+' · Tap the opposite portage end on the map. No crossing has been added yet.':
  trip.finished?'Review your days, confirm landings and pickup, and save your plan.':
  d?.ended?'Day '+trip.days.length+' recorded. Continue from this endpoint.':
  !d?'Tap a campground or water point, then tap each next stop on the existing map.':
  'Next: tap a campground, water point or portage. Endpoint: '+placeName(p)+'.';
 if(mapFirstRouteError?.revision===trip.revision&&!pending)note.textContent=mapFirstRouteError.message;
 undo.hidden=!ready||!past.length||!!selectedPortage;
 undo.disabled=$('undo').disabled;
 finish.hidden=!ready||!d||d.ended||trip.finished||!d.legs.length||!!selectedPortage;
 finish.disabled=$('finish').disabled;
 main.hidden=true;main.disabled=true;main.onclick=null;
 if(ready&&selectedPortage){
  main.hidden=false;main.disabled=$('cancel').disabled;main.textContent='Cancel portage';
  main.onclick=()=>$('cancel').click();
 }else if(ready&&trip.finished){
  main.hidden=false;main.disabled=false;main.textContent='Save / export';
  main.onclick=()=>{
   setMapFirstLayout(true);
   const panel=$('export-trip').closest('details');
   panel.open=true;
   panel.scrollIntoView({block:'start',behavior:'instant'});
   panel.querySelector('summary').focus();
  };
 }else if(ready&&d?.ended){
  main.hidden=false;main.disabled=$('next').disabled;main.textContent='Next day';
  main.onclick=()=>$('next').click();
 }else if(ready&&d?.legs.length){
  main.hidden=false;main.disabled=$('end').disabled;main.textContent='End day here';
  main.onclick=()=>$('end').click();
 }
}
function setMapFirstLayout(full){
 document.body.dataset.layout=full?'full':'map-first';
 const button=$('controls-toggle');
 button.setAttribute('aria-expanded',String(full));
 button.textContent=full?'Expand full map':'Back to trip details';
 if(!full&&(!routeMode||editMap)&&!pending&&!editing&&!comparing)$('route-mode').click();
 requestAnimationFrame(()=>map?.invalidateSize({animate:false,debounceMoveend:true}));
}
function render(){
 for(const el of document.querySelectorAll('.carry-picker'))el.disabled=!loaded||!!pending||!!editing||!!comparing;
 const ready=loaded&&!pending,active=ready&&!editing&&!comparing,d=current(),p=last(),open=active&&d&&!d.ended&&!trip.finished;
 document.body.dataset.tripStarted=String(!!d);
 $('active-plan').textContent='Active: Plan '+activePlan;$('alternative-plans').hidden=!network?.sketch;$('copy-plan-b').disabled=!active||!network?.sketch||!d||activePlan!=='A'||!!selectedPortage;$('switch-plan').disabled=!active||!network?.sketch||!readSaved(activePlan==='A'?'B':'A')||!!selectedPortage;$('switch-plan').textContent='Open Plan '+(activePlan==='A'?'B':'A');
 renderBooking();
 $('day-indicator').textContent=d?'Day '+trip.days.length+' · '+(trip.finished?'Trip complete':d.ended?'Day complete':'Planning'):'Isle Royale · Trip plan';
 $('trip-heading').textContent=trip.finished?'Your expedition is ready to review':d?.ended?'Ready for the next day':d?'Your day':'Your expedition';
 $('map-prompt').textContent=pending?'Calculating…':editing?'Waypoint edit':comparing?'Route comparison':trip.finished?'Trip review':d?.ended?'Day '+trip.days.length+' complete':d?'Day '+trip.days.length:'Plan on the map';
 $('pace-chip').textContent=trip.prefs.paddle+' mph · '+(['','single','double','triple'][trip.prefs.carries]??'')+' carry';
 $('fit-route').disabled=!loaded;
 $('place-choice').disabled=!ready||!network?.places.size||!!editing||!!trip.finished||!!d?.ended||!!selectedPortage;
 $('go-place').disabled=$('place-choice').disabled;
 if(network?.sketch)$('go-place').textContent=d?'Add stop':'Start trip here';
 updateMobilePlanner(d?'days':loaded?'start':'load',{hasPlaces:!$('place-choice').disabled});
 $('mobile-planner-action').disabled=!d&&Boolean(pending);
 $('route-hint').textContent=pending?'Calculating route…':comparing?'Tap a destination on this lake to compare paths.':selectedPortage?.manual?manualPrompt():selectedPortage?'Select the opposite portage endpoint.':editMap?'Tap a paddle line to add a via point.':!routeMode?'Explore mode · trip unchanged.':!d?'Choose a campground or tap water to start.':d.ended?'Choose a new day or review this route.':'Choose your next camp, water point or portage.';
 $('route-mode').setAttribute('aria-pressed',String(routeMode));$('explore-mode').setAttribute('aria-pressed',String(!routeMode&&!editMap));$('edit-mode').setAttribute('aria-pressed',String(editMap));$('edit-mode').disabled=!ready||!trip.days.some(day=>day.legs.some(l=>l.mode==='paddle'))||!!editing||comparing||!!selectedPortage;
 const available=p&&network?[...network.ports.values()].filter(x=>[x.entry,x.exit].some(end=>physicalWaterId(end)===physicalWaterId(p))).sort((a,b)=>a.number-b.number):[];
 const prior=$('portage').value;$('portage').replaceChildren(...available.map(x=>{const o=document.createElement('option');o.value=x.officialPortageId;const target=physicalWaterId(x.entry)===physicalWaterId(p)?x.exit:x.entry;o.textContent='P'+x.number+' · '+(physicalWaterId(x.entry)===physicalWaterId(x.exit)?x.entry.areaId+' ↔ '+x.exit.areaId:target.areaId??network.waters.get(target.waterId).name)+' · '+x.miles.toFixed(1)+' mi';return o;}));if(available.some(x=>x.officialPortageId===prior))$('portage').value=prior;
$('cancel').disabled=!selectedPortage&&!editing&&!comparing&&!['route','camps','edit','via','compare','candidate-rebuild'].includes(pending?.kind);$('portage').disabled=!open||!available.length||!!selectedPortage;$('cross').disabled=$('portage').disabled;const confirmEnd=$('confirm-portage-end');confirmEnd.hidden=!selectedPortage||!!selectedPortage.manual;confirmEnd.disabled=!open||!selectedPortage;confirmEnd.textContent=selectedPortage&&!selectedPortage.manual?'Select opposite end · '+(selectedPortage.otherArea??network.waters.get(selectedPortage.otherWaterId).name):'';$('find-camps').disabled=!open||!!selectedPortage||!!p?.trailOnly;const inland=network?.waters.get(p?.waterId);
 const canCompare=!network?.rehearsal&&(!network?.sketch||(inland&&physicalWaterId(p)!=='lake-superior'&&!inland.artificialClip&&!inland.clipBounds));
 $('compare').disabled=!open||!canCompare||!!selectedPortage;
 $('wind-settings').hidden=!canCompare;
 $('camp-budget').hidden=$('find-camps').disabled;
 $('portage-summary').textContent=selectedPortage?'Confirm opposite end · P'+selectedPortage.number:available.length?'Choose a carry · '+available.map(x=>'P'+x.number).join(' / '):'Portage selection';
 $('end').disabled=!open||!d?.legs.length||!!selectedPortage;$('next').disabled=!active||!d?.ended||trip.finished||!!selectedPortage;$('finish').disabled=!open||!d?.legs.length||!!selectedPortage;
 $('undo').disabled=!active||!past.length||!!selectedPortage;$('redo').disabled=!active||!future.length||!!selectedPortage;$('clear').disabled=!active||!d||!!selectedPortage;
 const restDayAllowed=open&&d.legs.length===0&&p?.kind==='campground'&&(candidateMode()?p.overnightCandidate===true:p.overnight===true);
  $('rest-day').disabled=!!selectedPortage||!restDayAllowed;
  $('rest-day').title=restDayAllowed?(network.sketch?'Record a candidate rest day; verify actual access and overnight rules.':'Record a rest day at this designated campground.'):'Rest days require an NPS-designated campground as the current endpoint.';
 const origin=trip.days[0]?.waypoints[0];$('return-start').disabled=!!selectedPortage||!(open&&origin&&p&&physicalWaterId(p)===physicalWaterId(origin)&&(p.id!==origin.id||p.point[0]!==origin.point[0]||p.point[1]!==origin.point[1]));$('return-start').title=$('map-loop').title=origin&&p&&physicalWaterId(p)!==physicalWaterId(origin)?'Select both ends of each carry to return to the starting lake first.':'Return to your starting point on this waterbody, across modeled coastal partitions if needed.';
 for(const [shortcut,target] of [['map-end','end'],['map-next','next'],['map-undo','undo'],['map-loop','return-start']])$(shortcut).disabled=$(target).disabled;
 const readyMapActions=['map-end','map-next','map-undo','map-loop'].filter(id=>!$(id).disabled).length;$('map-actions').hidden=readyMapActions===0;$('map-actions-summary').textContent=matchMedia('(max-width:800px)').matches?'More':readyMapActions?'Day actions · '+readyMapActions+' available':'Day actions';$('map-actions-summary').setAttribute('aria-label',$('map-actions-summary').textContent+(matchMedia('(max-width:800px)').matches?' day actions, '+readyMapActions+' available':''));

 $('print-plan').disabled=!active||!d||network?.rehearsal===true;$('check-transport').disabled=!active||!d||network?.rehearsal===true||!!selectedPortage;$('restore').disabled=!active||!readSaved()||network?.rehearsal===true||!!selectedPortage;$('import-trip').disabled=!active||network?.rehearsal===true||!!selectedPortage;
 for(const id of ['export-trip','export-gpx','export-geojson','export-field'])$(id).disabled=!active||!d||network?.rehearsal===true||((network?.planning===true||publicMode)&&['export-gpx','export-geojson'].includes(id))||(network?.sketch===true&&(['export-gpx','export-geojson','export-field'].includes(id)&&!trip.days.some(day=>day.legs.length)));
 $('load-suggested').disabled=!!pending;$('sketch-start-over').disabled=!active||!d;$('sketch-start-over').hidden=$('sketch-start-over').disabled;$('load-suggested').hidden=$('load-suggested').disabled;$('fit-route').hidden=$('fit-route').disabled;$('edit-mode').hidden=$('edit-mode').disabled;for(const [row,ids] of [['primary-actions',['end','next','finish']],['trip-actions',['rest-day','return-start']],['edit-actions',['undo','redo','cancel']]]){$(row).hidden=ids.every(id=>$(id).disabled);for(const id of ids)$(id).hidden=$(id).disabled;}$('find-camps').hidden=$('find-camps').disabled;$('compare').hidden=$('compare').disabled;$('discovery-actions').hidden=$('find-camps').disabled&&$('compare').disabled;
 for(const k of ['paddle','walk','carries','handling'])$(k).disabled=!!pending||!!editing||comparing||!!selectedPortage;
 for(const k of ['wind-from','wind-speed'])$(k).disabled=!!pending;
 const selected=lines?renderDayRoutes(L,lines,trip,colors,dayFocus,editMap&&active?{onLine:routeLineEdit,onMove:moveOnMap,canMove:canMoveVia}:{}):-1;
 $('route-focus').textContent=selected<0?'Full expedition':selected===trip.days.length-1&&!trip.finished?'Active day · '+(selected+1):'Viewing day '+(selected+1);
 $('route-overview').hidden=trip.days.length<2;
 $('route-overview').textContent=dayFocus===-1||trip.finished&&dayFocus===null?'Focus latest day':'Show all days';
 let total=0,hours=0;const rows=tripSummary(trip);const currentRow=rows[selected]??rows.at(-1);
 $('mobile-day-status').hidden=!d||!currentRow;
 if(d&&currentRow){
  const row=currentRow,focused=trip.days[row.day-1];
  const state=row.restDay?'Rest day':row.ended?'Complete':'Planning';
  $('mobile-day-title').textContent='Day '+row.day+' · '+state;
  $('mobile-day-route').textContent=placeName(row.start)+(focused.legs.length?' → '+placeName(row.end)+' · '+duration(row.hours).replaceAll(' ','\u00a0'):'');
  $('mobile-day-metrics').textContent=row.paddle.toFixed(2)+' mi paddle · '+row.portage.toFixed(2)+' mi carry · '+row.walking.toFixed(2)+' mi walked';
  const tripMiles=rows.reduce((n,r)=>n+r.paddle+r.portage+r.hike,0),tripHours=rows.reduce((n,r)=>n+r.hours,0);
  $('mobile-day-total').textContent='Trip '+tripMiles.toFixed(2)+' mi · '+duration(tripHours).replace(/\s+/g,'')+' est.';
 }
 $('days').replaceChildren(...rows.map(row=>{total+=row.paddle+row.portage+row.hike;hours+=row.hours;const a=document.createElement('article');a.className='day';a.dataset.focused=String(row.day-1===selected);const h=document.createElement('strong');h.textContent='Day '+row.day+' · '+(row.restDay?'Rest day':row.ended?'Complete':'Planning');h.style.borderLeft='4px solid '+colors[(row.day-1)%colors.length];h.style.paddingLeft='8px';const endpoints=document.createElement('p');endpoints.className='fine';endpoints.textContent=trip.days[row.day-1].waypoints.map(placeName).join(' → ')+(row.hike?' · '+row.hike.toFixed(1)+' mi by trail (NPS mileage only)':'');const p=document.createElement('p');p.textContent=row.paddle.toFixed(2)+' mi paddle · '+row.portage.toFixed(2)+' mi portage · '+row.walking.toFixed(2)+' mi walked · '+duration(row.hours);a.append(h,endpoints,p);
 const dayNotesDisclosure=document.createElement('details');dayNotesDisclosure.className='day-notes';
 const dayNotesSummary=document.createElement('summary'),dayNotesField=document.createElement('textarea');
 dayNotesField.rows=3;dayNotesField.maxLength=5000;dayNotesField.value=trip.days[row.day-1].notes??'';
 dayNotesField.placeholder='Wind exposure, carry observations, camp plan, reminders.';
 dayNotesField.setAttribute('aria-label','Field notes for day '+row.day);
 dayNotesField.disabled=!active||!!selectedPortage;
 dayNotesSummary.textContent=dayNotesField.value.trim()?'Field notes':'Add field notes';
 let recording=false;
 dayNotesField.addEventListener('blur',()=>{recording=false;});
 dayNotesField.addEventListener('input',()=>{
  if(!recording){past.push(trip);if(past.length>100)past.shift();recording=true;}
  future=[];
  const days=trip.days.slice();
  days[row.day-1]={...days[row.day-1],notes:dayNotesField.value};
  trip={...trip,days,revision:trip.revision+1};
  const saved=saveDraft();
  dayNotesSummary.textContent=dayNotesField.value.trim()?(saved?'Field notes · saved on this device':'Field notes · unsaved'):'Add field notes';
  for(const id of ['undo','map-undo','edit-actions'])$(id).hidden=false;
  $('map-undo').disabled=$('undo').disabled=false;
  $('redo').disabled=$('redo').hidden=true;
 });
 dayNotesDisclosure.append(dayNotesSummary,dayNotesField);a.append(dayNotesDisclosure);
 if(row.end.kind==='campground'){const info=document.createElement('details');info.className='endpoint-camp';info.open=false;const heading=document.createElement('summary');heading.textContent='Campground information';info.append(heading,campgroundDetails(landmarks?.lookup(row.end.name),{name:row.end.name,endpoint:true,trailOnly:row.end.trailOnly,candidate:candidateMode()}));a.append(info);}if(row.ended){const overnight=document.createElement('p');overnight.className='fine';overnight.textContent=row.endIsDesignatedCampground?'Designated campground endpoint. Check stay limits and current rules.':row.overnightCandidate?'Planned overnight stop. Confirm access and availability.':trip.sketch&&trip.finished&&row.day===rows.length?'Final endpoint only. No overnight stop or pickup confirmed.':'Day endpoint only. Not a designated overnight campground; confirm lawful access before stopping.';a.append(overnight);}
  if(trip.planning||trip.sketch){
   const carries=trip.days[row.day-1].legs.filter(l=>l.mode==='portage');
   if(carries.length){
    const disclosure=document.createElement('details');disclosure.className='carry-disclosure';
    const heading=document.createElement('summary');heading.textContent=carries.map(l=>l.officialPortageId??'Published carry').join(' · ')+' · landing approaches unresolved';
    const list=document.createElement('ul');list.className='carry-disclosure-list';
    for(const leg of carries){const item=document.createElement('li'),g=leg.accessGapsMeters;const detail=Array.isArray(g)&&g.length===2&&g.every(v=>Number.isFinite(v)&&v>=0)?'Omitted approach gaps: entry '+g[0].toFixed(1)+' m + exit '+g[1].toFixed(1)+' m (not drawn or counted because a straight connector would invent an unverified landing or access path).':'Approach gap data unavailable; do not treat as a continuous route.';item.textContent=(leg.officialPortageId??'Published carry')+(candidateMode()?' · Landing pair unresolved; published carry distance only':'')+' · Evidence ID: '+(leg.evidenceId??'unavailable')+' · '+detail;item.append(document.createTextNode(' · '),carrySourceLink(leg.officialPortageId));list.append(item);}
    disclosure.append(heading,list);a.append(disclosure);
   }
  }
 const day=trip.days[row.day-1];if(candidateMode()&&day.legs.some(l=>l.mode==='paddle')){const detail=document.createElement('details'),heading=document.createElement('summary'),list=document.createElement('ul');detail.className='water-evidence';heading.textContent='Water-leg source and uncertainty';detail.append(heading,list);for(const leg of day.legs.filter(l=>l.mode==='paddle')){const item=document.createElement('li');item.textContent=leg.miles.toFixed(2)+' mi modeled water · '+(leg.evidenceId??'source unavailable')+' · not verified navigation. ';const link=document.createElement('a');link.href='https://www.usgs.gov/national-hydrography';link.textContent='USGS hydrography';item.append(link);list.append(item);}a.append(detail);}const extensions=dayExtensions(day,{rehearsal:trip.rehearsal===true||trip.sketch===true,planning:!!trip.planning});
 const focus=document.createElement('button');focus.type='button';focus.className='day-focus';focus.textContent='View day on map';focus.setAttribute('aria-pressed',String(row.day-1===selected));focus.onclick=()=>focusTripDay(row.day-1);a.append(focus);
 const editDisclosure=document.createElement('details');editDisclosure.className='day-edit-disclosure';editDisclosure.open=!matchMedia('(max-width:800px)').matches;const editSummary=document.createElement('summary');editSummary.textContent='Edit stops and day order';const editBody=document.createElement('div');editBody.className='day-edit-body';editDisclosure.append(editSummary,editBody);
 for(let i=1;i<day.waypoints.length-1;i++){
  if([extensions[i-1],extensions[i]].some(legs=>legs.some(l=>l.mode!=='paddle')))continue;
  const button=document.createElement('button');button.textContent='Move waypoint '+(i+1);button.disabled=!ready||!!editing||comparing;
  button.onclick=()=>{routeMode=true;editMap=false;editing={dayIndex:row.day-1,waypointIndex:i};say('Day '+row.day+': click a new water location for waypoint '+(i+1)+'.');render();if(matchMedia('(max-width:800px)').matches)focusPlannerTarget($('map'));};
  const remove=document.createElement('button');remove.textContent='Remove waypoint '+(i+1);remove.disabled=button.disabled;remove.onclick=()=>sendVia(row.day-1,i,'remove');editBody.append(button,remove);
 }
 if(network?.sketch){const controls=document.createElement('div');controls.className='sketch-edits';const control=(label,action,index,disabled=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=!active||disabled;b.onclick=()=>editCandidate(row.day-1,index,action);controls.append(b);};control('Day up','day-up',0,row.day===1);control('Day down','day-down',0,row.day===trip.days.length);control('Remove day','day-remove',0);if(trip.days[row.day]?.legs.length&&day.legs.length&&row.ended){
   const join=document.createElement('button');join.type='button';
   join.disabled=!active||!!selectedPortage;join.textContent='Join days '+row.day+' and '+(row.day+1);
   join.onclick=()=>{try{apply(joinSketchDays(trip,row.day-1),{focus:row.day-1});say('Days joined. The former overnight stop is now a waypoint.');}catch(error){say(error.message);}};
   controls.append(join);
  }
  editBody.append(controls);for(let i=1;i<day.waypoints.length;i++){const block=document.createElement('div');block.className='sketch-step';const name=document.createElement('p');const carries=extensions[i-1].filter(l=>l.mode==='portage');name.textContent='Stop '+i+' · '+(carries.length?'Official carry '+carries[0].officialPortageId+' (candidate approach)':day.waypoints[i].name??'Water waypoint')+(extensions[i-1].some(l=>l.preference==='shoreline')?' · shoreline preference':'')+' · estimate';block.append(name);const buttons=document.createElement('div');buttons.className='sketch-edits';for(const [label,action,disabled] of [['Up','up',i===1],['Down','down',i===day.waypoints.length-1],['Remove','remove',false]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',label+' stop '+i+' day '+row.day);b.disabled=!active||disabled;b.onclick=()=>editCandidate(row.day-1,i-1,action);buttons.append(b);}if(i<day.waypoints.length-1){
    const split=document.createElement('button');
    split.type='button';split.disabled=!active||!!selectedPortage;split.textContent='End day here';
    split.setAttribute('aria-label','End day here · stop '+i+' day '+row.day);
    split.onclick=()=>{
     try{
      const nextTrip=splitSketchDay(trip,row.day-1,i);
      apply(nextTrip,{focus:row.day-1});
      say('Day split. Notes stay with the first day. '+(nextTrip.days[row.day-1].overnightCandidate?'Candidate campground approach remains unverified.':'Custom endpoint only. No overnight campground selected.'));
     }catch(error){say(error.message);}
    };
    buttons.append(split);
   }
   block.append(buttons);editBody.append(block);}}
 if(editBody.childElementCount)a.append(editDisclosure);
 return a;}));$('summary').textContent=total.toFixed(2)+' mi · '+duration(hours);updateExpeditionBrief(rows,selected);renderTapRoute(rows);syncFullMap();
}
try{
 for(const el of document.querySelectorAll('[data-symbol]'))el.innerHTML=symbols[el.dataset.symbol]??'';
 if(!window.L)throw Error('Map library unavailable');
 map=L.map('map',{scrollWheelZoom:false,zoomSnap:1,zoomDelta:1,maxZoom:18});
 installFullMap();
 sizeMobileAtlas();
 createAtlas(L,map,{map:$('map'),buttons:document.querySelectorAll('[data-basemap]'),state:$('basemap-state'),retry:$('retry-basemap'),island:$('fit-island')});base=L.featureGroup().addTo(map);lines=L.layerGroup().addTo(map);comparisonLayer=L.layerGroup().addTo(map);
 $('fit-interior').onclick=()=>map.fitBounds([[47.986,-88.815],[48.109,-88.626]],{padding:[20,20],maxZoom:13,animate:false});
 // Reference layer must never prevent startup of the underlying routing editor.
 installLandmarks(L,map,{panel:$('landmark-detail'),landmarkState:$('landmark-state'),toggle:$('landmark-toggle'),directory:$('atlas-portage-directory'),onCarry:showCarry,campDirectory:$('atlas-campground-directory'),onPoint:(p)=>{autoExpand(p.point);if($('full-map').open)$('full-status').textContent=p.name+' · Reference only. Landing access unverified.';},onCamp:(record,marker)=>{
   if(document.body.dataset.layout==='map-first'&&loaded&&!pending&&!trip.finished&&!current()?.ended&&!editing&&!comparing&&!selectedPortage&&network){
    const point=candidateCampApproach(network,record);
    if(point){routeMode=true;editMap=false;chooseCamp(point);return;}
   }
   showCamp(record,marker);
  }}).then(a=>{landmarks=a;if(network)a.setNetwork(network);render();}).catch(()=>{$('landmark-state').textContent='Island references unavailable';$('landmark-state').dataset.state='unavailable';$('landmark-toggle').disabled=true;$('campground-directory-state').textContent='Official campground inventory unavailable. See the NPS campground table.';});
 // Research-only overlay is served by the evidence harness, never a routable bundle.
 const evidenceMode=publicMode?null:params.get('evidence');
 if(['pilot','five-day'].includes(evidenceMode)){
  updateMobilePlanner('evidence');
  const res=await fetch('./pilot-review-map.geojson');
  if(!res.ok)throw Error('Pilot evidence artifact is not available in this preview');
  const doc=await res.json();
  if(doc.type!=='FeatureCollection'||doc.properties?.status!=='candidate-only'||!Array.isArray(doc.features)||doc.features.length>300)throw Error('Invalid pilot evidence overlay');
  let rehearsal=null;
  if(evidenceMode==='five-day'){
   const [a,b]=await Promise.all([fetch('./five-day-rehearsal.json'),fetch('./five-day-rehearsal.geojson')]);
   if(!a.ok||!b.ok)throw Error('Five-day evidence unavailable');
   rehearsal=await a.json();const traces=await b.json();
   if(rehearsal.status!=='candidate-five-day-rehearsal'||rehearsal.days?.length!==5||rehearsal.acceptedLandings!==0||traces.properties?.status!=='candidate-only'||traces.features?.length>100)throw Error('Invalid five-day evidence');
   doc.features=[...doc.features.filter(f=>f.properties.kind==='water'),...traces.features];
  }
  const labels=L.geoJSON(doc,{style:f=>{
   const k=f.properties.kind??f.properties.mode;
   return k==='water'?{color:'#52899b',weight:1.5,stroke:!f.properties.artificialClip,fillColor:'#b3d8df',fillOpacity:f.properties.artificialClip?0:.12,interactive:false}:k==='paddle'?{color:f.properties.day?colors[(f.properties.day-1)%colors.length]:'#25698e',weight:4,interactive:false}:{color:'#a06f35',weight:3,dashArray:'5 5',interactive:false};
  },pointToLayer:(f,ll)=>{
   const k=f.properties.kind;return L.circleMarker(ll,{radius:k==='camp-reference'?6:4,color:k==='camp-reference'?'#276744':'#a36d32',fillColor:k==='water-approach'?'#fff':'#e7b574',fillOpacity:1,weight:2});
  },onEachFeature:(f,layer)=>{
   const p=f.properties,tip=document.createElement('span');tip.textContent=p.name??p.id??(p.mode==='paddle'?p.water:'Portage '+p.number);if(layer.bindTooltip)layer.bindTooltip(tip);
  }}).addTo(base);
  const focus=L.geoJSON({type:'FeatureCollection',features:doc.features.filter(f=>f.properties.kind!=='water')});
  map.fitBounds(focus.getBounds().isValid()?focus.getBounds():labels.getBounds(),{padding:[26,26],maxZoom:14,animate:false});
  $('availability').textContent='Candidate-only source overlay. No landing has been accepted.';
  $('map-prompt').textContent='Review actual geography and unresolved access points';
  $('trip-heading').textContent='Pilot geographic review';
  $('status').textContent='Paddle and carry traces are separate evidence. Unresolved endpoints are not connected.';
  $('network').disabled=true;
  $('network-panel').open=false;
  document.querySelector('.legend').insertAdjacentText('beforeend',' · Amber circles: unresolved access · Green outlines: campground references');
  if(rehearsal){
   $('trip-heading').textContent='Five-day geographic rehearsal';
   $('day-indicator').textContent='Evidence · not accepted for routing';
   $('summary').textContent=rehearsal.days.reduce((n,d)=>n+d.paddleMiles+d.officialPortageMiles,0).toFixed(2)+' mi modeled';
   $('status').textContent='Five-day candidate: paddle and carry traces are separate evidence. Access gaps and overnight approaches remain unresolved.';
   $('days').replaceChildren(...rehearsal.days.map(d=>{
    const el=document.createElement('article');el.className='day';
    const title=document.createElement('strong');title.textContent='Day '+d.day+' · '+d.start+' → '+d.end;
    title.style.borderLeft='4px solid '+colors[(d.day-1)%colors.length];title.style.paddingLeft='8px';
    const desc=document.createElement('p');desc.textContent=d.paddleMiles.toFixed(2)+' mi paddle · '+d.officialPortageMiles.toFixed(2)+' mi carry · '+duration(d.movementHandlingMinutes/60)+' estimated';
    const note=document.createElement('p');note.className='fine';note.textContent='Unresolved access; not an accepted overnight or pickup.';
    el.append(title,desc,note);return el;
   }));
  }
  // Skip interactive route initialization entirely in evidence mode.
 } else {
 if(rehearsalMode){const warning=document.createElement('p');warning.className='notice';warning.id='rehearsal-warning';warning.textContent='Geographic rehearsal only. Landings and campground approaches are unresolved; route gaps are not drawn. No public route or export.';document.querySelector('.trip-core').prepend(warning);$('availability').textContent='Load the candidate rehearsal artifact (not an accepted network).';$('save-state').textContent='Rehearsal is temporary and cannot be saved or exported.';}
 const response=await fetch(new URL('../data/official-portages-2026.json',import.meta.url));if(!response.ok)throw Error('Official portage table unavailable');official=await response.json();
loadNetwork=function(candidate){routeMode=true;editMap=false;selectedPortage=null;const compiled=compilePaddleNetwork(candidate,official,{rehearsal:rehearsalMode,sketch:sketchMode,planning:publicMode||candidate.purpose==='accepted-planning-not-navigation'});if(trip.days.length&&!window.confirm('Replace current draft with a new geographic network?'))return false;bundle=candidate;network=compiled;editing=null;clearCamps();trip=newTrip(prefs(),{rehearsal:compiled.rehearsal,sketch:compiled.sketch,planning:compiled.planning});dayFocus=null;past=[];future=[];preserveDraft=true;drawNetwork();$('availability').textContent=(network.sketch?'Candidate-only planning sketch · no geographic acceptance':network.planning?'Development planning preview loaded · not production approval':'Development network loaded')+' · '+network.revision;startWorker();return true;};
 $('network').onchange=async()=>{try{const f=$('network').files[0];if(publicMode||sketchMode||!f||f.size>15000000)throw Error('Network file missing or too large');loadNetwork(JSON.parse(await f.text()));}catch(e){say('Network not accepted: '+e.message);}};
map.on('click',e=>{if(!loaded||pending)return;
 if(selectedPortage?.manual){try{manualTap(pointAt(e.latlng));}catch(error){say(error.message);$('route-hint').textContent=error.message;}return;}
 if(!routeMode&&!editing){if(!editMap)autoExpand(e.latlng);return;}if(selectedPortage){say('Click the opposite endpoint marker of the selected portage, or cancel the selection.');return;}try{const point=pointAt(e.latlng);autoExpand(point.point);go(point);}catch(e){say(e.message);}});
 $('route-mode').onclick=()=>{if(pending||editing||comparing){say('Complete or cancel the current calculation or edit first.');return;}routeMode=true;editMap=false;render();say('Route mode: tap a water point or place.');};
 $('edit-mode').onclick=()=>{if(!loaded||pending||editing||comparing)return;routeMode=false;editMap=true;render();say('Tap a paddle line to add a via point; drag custom handles to move them.');};
 $('explore-mode').onclick=()=>{if(pending||editing||comparing){say('Complete or cancel the current calculation or edit first.');return;}routeMode=false;editMap=false;render();say('Explore mode: your trip will not change.');};
 for(const [shortcut,target] of [['map-end','end'],['map-next','next'],['map-undo','undo'],['map-loop','return-start']])$(shortcut).onclick=()=>$(target).click();
 $('rest-day').onclick=()=>{try{apply(restDay(trip));say(network.sketch?'Candidate rest day recorded. Overnight access is not verified.':'Rest day recorded at this campground. Check stay limits before travelling.');}catch(e){say(e.message);}};
 $('return-start').onclick=()=>{try{const q=returnStart(trip);routeMode=true;editMap=false;go(q.to);}catch(e){say(e.message);}};
 $('route-overview').onclick=()=>{if(dayFocus===-1||trip.finished&&dayFocus===null){dayFocus=trip.days.length-1;const d=trip.days.at(-1),pts=d.legs.flatMap(l=>l.geometry).concat(d.waypoints.map(w=>w.point));if(pts.length)fitTripPoints(pts);}else{dayFocus=-1;$('fit-route').click();}render();};
 $('go-place').onclick=()=>{const id=$('place-choice').value,p=network?.places.get(id)??network?.trailStops.get(id);if(p)network.sketch&&!comparing?chooseCamp(p):go(p);};
 $('fit-route').onclick=()=>{const points=trip.days.flatMap(d=>d.legs.flatMap(l=>l.geometry).concat(d.waypoints.map(w=>w.point)));if(points.length){fitTripPoints(points);if(!$('full-map').open&&matchMedia('(max-width:800px)').matches&&$('map').getBoundingClientRect().bottom>$('mobile-section-nav').getBoundingClientRect().top)focusPlannerTarget($('map'));}else {const b=L.latLngBounds([]);for(const layer of base.getLayers())if(typeof layer.getBounds==='function')b.extend(layer.getBounds());if(b.isValid())map.fitBounds(b,{padding:[20,20]});}};
$('cross').onclick=()=>{try{if(!loaded||pending||!last())return;routeMode=true;editMap=false;const port=[...network.ports.values()].find(p=>p.officialPortageId===$('portage').value);if(!port)throw Error('Choose a published portage.');if(physicalWaterId(port.entry)===physicalWaterId(port.exit)){showCarry(port.officialPortageId);return;}const side=physicalWaterId(last())===physicalWaterId(port.entry)?'entry':physicalWaterId(last())===physicalWaterId(port.exit)?'exit':null;if(!side)throw Error('Paddle to one of this portage’s two approach waters first.');selectPortageEnd(port,port[side],port[side==='entry'?'exit':'entry']);}catch(e){say(e.message);}};
 $('confirm-portage-end').onclick=()=>{if(!selectedPortage||pending)return;const p=network.ports.get(selectedPortage.id);if(!p)return;const side=p.entry.id===selectedPortage.otherEndId?'entry':'exit';selectPortageEnd(p,p[side],p[side==='entry'?'exit':'entry']);};
 $('compare').onclick=()=>{routeMode=true;editMap=false;clearComparison();comparing=true;say('Click a destination to compare route strategies.');render();focusPlannerTarget($('map'));};
 $('wind-from').oninput=$('wind-speed').oninput=()=>{if(!pending&&!comparing){clearComparison();render();}};
 $('find-camps').onclick=()=>{try{if(!loaded||pending||!last())return;const hoursRemaining=Number($('remaining').value);if(!$('remaining').value||!Number.isFinite(hoursRemaining)||hoursRemaining<0||hoursRemaining>24)throw Error('Enter 0–24 hours');clearCamps();const id=String(++seq);pending={id,kind:'camps',tripRevision:trip.revision};worker.postMessage({id,type:'reachable-camps',revision:network.revision,from:last(),options:{hoursRemaining,prefs:trip.prefs,waterOptions:routeOptions()}});say('Evaluating campsite travel times…');render();}catch(e){say(e.message);}};
 $('remaining').oninput=()=>{$('camp-results').replaceChildren();if(pending?.kind==='camps')startWorker();};
$('cancel').onclick=()=>{editing=null;selectedPortage=null;clearComparison();if(pending)startWorker();render();say('Edit, portage selection or search cancelled; trip retained.');};
 $('end').onclick=()=>{try{const stop=last(),overnight=candidateMode()?stop?.kind==='campground'&&stop.overnightCandidate===true:stop?.kind==='campground'&&stop.overnight===true;apply(endDay(trip,candidateMode()?{overnightCandidate:overnight}:{overnightVerified:overnight}));say(overnight?(candidateMode()?'Candidate campground endpoint recorded; landing and overnight access unverified.':'Day closed at a designated campground. Check stay limits and current rules.'):'Day endpoint recorded. This is not a designated overnight campground; confirm lawful access before stopping.');}catch(e){say(e.message);}};
 $('next').onclick=()=>{try{apply(nextDay(trip));say('New day starts at the previous endpoint.');}catch(e){say(e.message);}};
 $('finish').onclick=()=>{try{apply(endDay(trip,{finish:true}));$('fit-route').click();say('Trip finished.');}catch(e){say(e.message);}};
 $('undo').onclick=()=>{if(past.length){clearCamps();future.push(trip);trip=past.pop();dayFocus=null;syncPace();saveDraft();render();}};
 $('redo').onclick=()=>{if(future.length){clearCamps();past.push(trip);trip=future.pop();dayFocus=null;syncPace();saveDraft();render();}};
 $('restore').onclick=()=>{try{const raw=readSaved();if(!raw||raw.length>2500000)throw Error('Saved draft unavailable');requestRestore(JSON.parse(raw));}catch(e){say(e.message);}};
 $('import-trip').onchange=async()=>{try{const file=$('import-trip').files[0];if(!file||file.size>5000000)throw Error('Trip file missing or too large');requestRestore(JSON.parse(await file.text()));}catch(e){say(e.message);}finally{$('import-trip').value='';}};
 $('export-trip').onclick=()=>{
  if(network?.rehearsal)return;
  try{
   const doc=network.sketch?candidateIntent(trip,network.revision):snapshotTrip(trip,network.revision);
   downloadFile('isle-royale-trip.json','application/json',JSON.stringify(doc,null,2));
  }catch(error){say(error.message);}
 };
 $('export-gpx').onclick=()=>{if(network?.rehearsal||publicMode||$('export-gpx').disabled)return;downloadFile('isle-royale-trip.gpx','application/gpx+xml',network.sketch?sketchGPX(trip,network.revision):tripGPX(trip,network.revision));};
 $('weather-region').onchange=()=>{weatherRequest++;$('weather-result').replaceChildren();$('weather-load').disabled=false;};
 $('weather-load').onclick=async()=>{
  const region=$('weather-region').value,token=++weatherRequest,box=$('weather-result');
  $('weather-load').disabled=true;box.textContent='Retrieving NWS regional forecast…';
  try{
   const response=await fetch('/api/isle-royale-expedition-weather?region='+encodeURIComponent(region),{signal:AbortSignal.timeout(10000),cache:'no-store'});
   const data=await response.json();if(token!==weatherRequest)return;
   if(!response.ok||data.status!=='forecast'||data.region!==region||!Array.isArray(data.periods)||Date.now()-Date.parse(data.issuedAt)>12*3600000||!Number.isFinite(Date.parse(data.issuedAt))||Date.parse(data.issuedAt)>Date.now()+300000)throw Error('Forecast unavailable');
   box.replaceChildren();
   const note=document.createElement('p');note.className='fine';note.textContent='NWS grid issued '+new Date(data.issuedAt).toLocaleString('en-US',{timeZone:'America/Detroit'})+' ET. Next 24 hours sampled every 3 hours.';box.append(note);
   for(const p of data.periods.filter(p=>Date.parse(p.time)>=Date.now()).slice(0,24).filter((_,i)=>i%3===0)){
    const row=document.createElement('p'),val=(v,u)=>Number.isFinite(v)?v+' '+u:'unknown';
    row.textContent=new Date(p.time).toLocaleString('en-US',{timeZone:'America/Detroit',weekday:'short',hour:'numeric',minute:'2-digit'})+' ET · Wind '+val(p.windMph,'mph')+' from '+val(p.windFromDegrees,'°')+' · Gust '+val(p.gustMph,'mph')+' · Wave '+val(p.waveHeightFt,'ft');box.append(row);
   }
  }catch(e){if(token===weatherRequest)box.textContent='Regional forecast unavailable. Use the official forecast links; no calm-water assumption has been made.';}
  finally{if(token===weatherRequest)$('weather-load').disabled=false;}
 };
 $('controls-toggle').onclick=()=>setMapFirstLayout(document.body.dataset.layout!=='full');
 $('controls-toggle').setAttribute('aria-expanded',String(document.body.dataset.layout==='full'));
 $('controls-toggle').textContent=document.body.dataset.layout==='full'?'Expand full map':'Back to trip details';
 $('tap-route-undo').onclick=()=>$('undo').click();
 $('tap-route-finish').onclick=()=>$('finish').click();
 $('mobile-logistics').onclick=focusMobileBoat;
 $('mobile-nav-boat').onclick=focusMobileBoat;
 $('mobile-nav-route').onclick=()=>{markMobileSection('mobile-nav-route');focusPlannerTarget($('route-toolbar'));};
 $('mobile-nav-camps').onclick=()=>{$('places-panel').open=true;markMobileSection('mobile-nav-camps');focusPlannerTarget($('places-panel').querySelector('summary'));};
 $('mobile-nav-prepare').onclick=()=>{markMobileSection('mobile-nav-prepare');focusPlannerTarget($('trip-tools'));};
 $('mobile-effort').onclick=()=>{markMobileSection('mobile-nav-route');focusPlannerTarget($('day-effort'));};
 $('mobile-day-details').onclick=()=>{markMobileSection('mobile-nav-route');focusPlannerTarget($('trip-days-title'));};
 for(const id of ['pickup-service','pickup-dock','depart-date'])$(id).addEventListener('input',()=>{$('pickup-reservation').value='unknown';renderBooking();});
 for(const id of ['trip-boat','pickup-reservation'])$(id).addEventListener('input',renderBooking);
 $('print-plan').onclick=()=>{if(!$('print-plan').disabled){$('transport-panel').open=true;$('transport-edit').open=true;window.print();}};
 $('copy-plan-b').onclick=()=>{try{if($('copy-plan-b').disabled)return;if(readSaved('B')&&!window.confirm('Replace the saved Plan B with a copy of Plan A?'))return;const doc=JSON.stringify(candidateIntent(trip,network.revision));if(doc.length>2500000)throw Error('Large draft');localStorage.setItem(slotKey('B'),doc);say('Plan B saved separately. Open it to try an alternative without changing Plan A.');render();}catch(e){say('Plan B could not be saved: '+e.message);}};
 $('switch-plan').onclick=()=>{try{if($('switch-plan').disabled)return;const slot=activePlan==='A'?'B':'A',raw=readSaved(slot);if(!raw||raw.length>2500000)throw Error('Saved plan unavailable');requestCandidateRebuild(JSON.parse(raw),'Plan '+slot+' opened. Reconfirm boat and pickup details.',slot);}catch(e){say(e.message);}};
 renderBooking();
 $('check-transport').onclick=()=>{try{
  transport=transportPlan(trip,{arrivalDate:$('arrive-date').value,departureDate:$('depart-date').value,arrivalTime:$('arrive-time').value,departureTime:$('depart-time').value,departureDayStart:$('depart-start').value,checkInMinutes:Number($('check-in').value)});
  const p=document.createElement('p');p.textContent=transport.dateMatch?'Planned pickup: '+transport.pickupLocation+' · '+(transport.departureSlackMinutes<0?'Estimated clock shortfall '+Math.abs(transport.departureSlackMinutes)+' min':'Estimated clock margin '+transport.departureSlackMinutes+' min'):'Dates span '+transport.expectedDays+' days, but your itinerary has '+transport.plannedDays+' days. Align these before assessing the pickup margin.';
  const note=document.createElement('p');note.className='fine';note.textContent=transport.notice;const closure=document.createElement('p');closure.textContent=transport.access.status==='published-seasonal-closure'?'Trip overlaps published island seasonal closure (Nov 1–Apr 15). Adjust dates and check current park rules.':transport.access.notice;$('transport-result').replaceChildren(p,closure,note);
 }catch(e){clearTransport();say(e.message);}};
 for(const id of ['arrive-date','arrive-time','depart-date','depart-time','depart-start','check-in'])$(id).oninput=clearTransport;
 $('export-field').onclick=()=>{
  if($('export-field').disabled||network?.rehearsal)return;
  downloadFile('isle-royale-field-notebook.html','text/html',fieldNotebook(trip,network.revision,transport));
 };
 $('export-geojson').onclick=()=>{if(network?.rehearsal||publicMode||$('export-geojson').disabled)return;downloadFile('isle-royale-trip.geojson','application/geo+json',JSON.stringify(network.sketch?sketchGeoJSON(trip,network.revision):tripGeoJSON(trip,network.revision)));};
 $('clear').onclick=()=>{if(window.confirm('Clear this draft?'))apply(newTrip(prefs(),{rehearsal:network?.rehearsal===true,sketch:network?.sketch===true,planning:network?.planning===true}));};
 for(const k of ['paddle','walk','carries','handling'])$(k).onchange=()=>{try{if(!$(k).value||!$(k).validity.valid)throw Error('Enter a pace or handling value within the displayed limits.');apply(updatePace(trip,prefs()));say('Travel estimates updated. Route unchanged.');}catch(e){syncPace();say(e.message);}};
 $('suggested-controls').hidden=publicMode||(!sketchMode&&!rehearsalMode);$('load-suggested').onclick=loadSuggestion;$('sketch-start-over').onclick=()=>$('clear').click();$('open-live-sketch').hidden=sketchMode;
 render();
 if(publicMode){
  $('network-panel').hidden=true;$('network').disabled=true;
  $('mobile-coverage').textContent='Interior planning coverage only. Approaches are approximate; portage gaps are not drawn. Confirm actual landings, permits and conditions. Chippewa is not routed.';
  const warning=document.createElement('p');warning.className='notice';warning.textContent='Planning estimates, not navigation. Confirm water access and campground availability independently. Mapped paddle mileage and published carry lengths omit access gaps.';document.querySelector('.trip-core').prepend(warning);
  try{loadNetwork(await (await import('./interior-release.mjs')).loadInteriorRelease());}catch(e){say('Routing unavailable: '+e.message);$('route-hint').textContent='Verified planning data unavailable; no route will be invented.';$('mobile-planner-action').hidden=true;}
 }else if(sketchMode){
  $('network-panel').hidden=true;$('network').disabled=true;
  $('mobile-coverage').textContent='Live sketch · landings unverified.';
  $('save-state').textContent='Live sketches stay on this device. Export a planning estimate, never a navigation route.';
  try{const data=await getCoastalPreview();
   const {traces}=await import('./portage-traces.mjs');
   const {withCampStops}=await import('./camp-stops.mjs');
   const trails=await fetch(new URL('../data/isle-royale-trail-mileage-2026.json',import.meta.url)).then(r=>r.json()).catch(()=>null);
   loadNetwork(withCampStops({...data.bundle,portages:[...data.bundle.portages,...traces]},trails));}catch(e){say('Candidate coastal evidence unavailable: '+e.message+'; no route invented.');}
 }else if(rehearsalMode&&params.get('demo')==='1'){
  try{loadNetwork(await (await import('./owner-review-network.mjs')).readOwnerReviewNetwork());$('mobile-coverage').textContent='Interior experience rehearsal. Candidate landings and access remain unverified. Chippewa is excluded; this is not a navigation or trip release.';$('rehearsal-warning').textContent='Owner inspection: real source geography, unverified landings and campground approaches. Chippewa connector and pickup excluded. No navigation, save or export.';}catch(e){say('Demo could not load: '+e.message+'. Use the local rehearsal file.');}
 }
 }
}catch(e){say(e.message);}
