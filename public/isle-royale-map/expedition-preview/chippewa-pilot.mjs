import {createAtlas} from './cartography.mjs';
import {loadAcceptedPlanning} from './accepted-planning.mjs';
const unavailable='No independently approved route is configured. The map is reference only.';
export function mountChippewaPilot({doc=document,L=globalThis.L,load=loadAcceptedPlanning}={}){
 const $=id=>doc.getElementById(id);
 const plan=$('approved-days'),toggle=$('toggle-outing'),empty=$('trip-empty'),status=$('pilot-status'),fit=$('fit-trip');
 plan.hidden=true;fit.hidden=true;empty.hidden=false;status.textContent=unavailable;
 $('trip-jump').addEventListener('click',event=>{
  event.preventDefault();const heading=$('trip-days');
  heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});
 });
 let map=null,line=null;
 try{
  if(!L)throw Error('Map library is unavailable');
  map=L.map('map',{scrollWheelZoom:false,maxZoom:18});
  createAtlas(L,map,{map:$('map'),buttons:doc.querySelectorAll('[data-basemap]'),state:$('basemap-state'),retry:$('retry-basemap'),island:$('fit-island')});
 }catch{
  $('basemap-state').textContent='Reference map unavailable.';
  $('basemap-state').dataset.state='unavailable';
  map=null;
 }
 let pin;try{pin=JSON.parse($('chippewa-release-pin').textContent);}catch{return Promise.resolve(false);}
 if(!pin||!map)return Promise.resolve(false);
 status.textContent='Checking the reviewed planning dataset…';
 return Promise.resolve().then(()=>load(pin)).then(result=>{
  if(result?.status!=='accepted-planning')throw Error('Unverified scope');
  const route=result.sections[0];
  const fitTrace=()=>map.fitBounds(L.latLngBounds(route.steps[0].geometry),{padding:[24,24],maxZoom:14,animate:false});
  // Render only the reviewed outbound water trace; the return exactly retraces it.
  // Never draw a landing marker, access line, ferry line, or arbitrary waypoint.
  $('camp-name').textContent=result.campground.name+' · same dock area';
  $('camp-notice').textContent=result.days[0].notice;
  $('paddle-notice').textContent=result.days[1].notice+' '+route.waterMiles.toFixed(2)+' mi round trip.';
  let included=false;
  const reconcile=()=>{
   toggle.setAttribute('aria-pressed',String(included));
   $('outing-state').textContent=included?'Included on Day 2 · '+route.waterMiles.toFixed(2)+' mi round trip.':'Not included in your plan.';
   fit.hidden=!included;
   if(included){
    if(!line)line=L.polyline(route.steps[0].geometry,{color:'#246c8a',weight:4,interactive:false}).addTo(map);
    fitTrace();$('pilot-legend').textContent='Reviewed paddle trace. Return follows the same line; no landing or walking route is shown.';
   }else{
    if(line){line.remove();line=null;}
    $('pilot-legend').textContent='Reference map only. Optional paddle not included.';
   }
  };
  toggle.addEventListener('click',()=>{included=!included;reconcile();});
  fit.addEventListener('click',fitTrace);
  fitTrace();
  empty.hidden=true;plan.hidden=false;status.textContent=result.scope;
  reconcile();
  return true;
 }).catch(()=>{
  if(line)line.remove();status.textContent=unavailable;plan.hidden=true;fit.hidden=true;empty.hidden=false;
  $('pilot-legend').textContent='Reference map only. No route is shown.';
  return false;
 });
}
if(typeof document!=='undefined')mountChippewaPilot();
