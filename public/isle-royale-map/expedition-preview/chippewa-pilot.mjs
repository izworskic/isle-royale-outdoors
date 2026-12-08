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
 const legend=$('pilot-legend'),mapElement=$('map');
 const mapUnavailable=()=>{
  if(line){line.remove();line=null;}
  if(map){map.remove();map=null;}
  $('basemap-state').textContent='Reference map unavailable. Check the trip details separately.';
  $('basemap-state').dataset.state='unavailable';
  $('basemap-state').hidden=false;
  $('retry-basemap').hidden=true;
  $('fit-island').disabled=true;
  mapElement.removeAttribute('tabindex');
  for(const button of doc.querySelectorAll('[data-basemap]'))button.disabled=true;
  fit.hidden=true;legend.textContent='Map unavailable. No trace is shown.';
 };
 try{
  if(!L)throw Error('Map library is unavailable');
  map=L.map('map',{scrollWheelZoom:false,maxZoom:18});
  createAtlas(L,map,{map:$('map'),buttons:doc.querySelectorAll('[data-basemap]'),state:$('basemap-state'),retry:$('retry-basemap'),island:$('fit-island')});
 }catch{
  mapUnavailable();
 }
 let pin;try{pin=JSON.parse($('chippewa-release-pin').textContent);}catch{return Promise.resolve(false);}
 if(!pin)return Promise.resolve(false);
 status.textContent='Checking the reviewed planning dataset…';
 return Promise.resolve().then(()=>load(pin)).then(result=>{
  if(result?.status!=='accepted-planning')throw Error('Unverified scope');
  const route=result.sections[0];
  const fitTrace=()=>{
   if(!map)return;
   try{map.fitBounds(L.latLngBounds(route.steps[0].geometry),{padding:[24,24],maxZoom:14,animate:false});}
   catch{mapUnavailable();}
  };
  // Render only the reviewed outbound water trace; the return exactly retraces it.
  // Never draw a landing marker, access line, ferry line, or arbitrary waypoint.
  $('camp-name').textContent=result.campground.name+' · same dock area';
  $('camp-notice').textContent=result.days[0].notice;
  $('paddle-notice').textContent=result.days[1].notice+' '+route.waterMiles.toFixed(2)+' mi round trip.';
  $('paddle-limits').textContent=route.limitations;
  $('paddle-source').href=route.source;
  let included=false;
  const reconcile=()=>{
   toggle.setAttribute('aria-pressed',String(included));
   $('outing-state').textContent=included?'Included on Day 2 · '+route.waterMiles.toFixed(2)+' mi round trip. Select the paddle button again to remove it.':'Not included in your plan.';
   fit.hidden=!included||!map;
   if(!map)return;
   if(included){
    try{if(!line)line=L.polyline(route.steps[0].geometry,{color:'#246c8a',weight:4,interactive:false}).addTo(map);}
    catch{mapUnavailable();return;}
    fitTrace();
    if(map)legend.textContent='Reviewed paddle trace. Return follows the same line; no landing or walking route is shown.';
   }else{
    if(line){line.remove();line=null;}
    legend.textContent='Reference map only. Optional paddle not included.';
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
  if(map)legend.textContent='Reference map only. No route is shown.';
  return false;
 });
}
if(typeof document!=='undefined')mountChippewaPilot();
