// Reference labels are not surveyed landing coordinates or routing waypoints.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import {accessType,accessLabel,accessNote,symbols,cleanName} from './access-symbols.mjs';
import {campgroundInventory,campgroundKey} from './campground-details.mjs';
const core=new Set(['West Chickenbone','Lake Richie Canoe','Intermediate Lake','Wood Lake','Lake Whittlesey','McCargoe Cove','Chippewa Harbor']);
const overview=new Set(['Windigo','Rock Harbor','McCargoe Cove','Chippewa Harbor','Malone Bay','Todd Harbor','Siskiwit Bay']);
const lakeOverview=new Set(['Siskiwit Lake','Chickenbone Lake','Lake Richie']);
export async function installLandmarks(L,map,{panel,landmarkState,toggle,directory,campDirectory,onCamp,onPoint,onCarry}){
 const [ref,official]=await Promise.all([fetch(new URL('./atlas-reference.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Facility references unavailable');return r.json();}),fetch(new URL('../data/official-portages-2026.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Portage directory unavailable');return r.json();})]);
 if(ref.schemaVersion!==1||!Array.isArray(ref.points)||ref.points.length!==38||!Array.isArray(official.portages)||official.portages.length!==16)throw Error('Invalid atlas reference inventory');
 const camps=campgroundInventory(ref);
 const pane=map.createPane('atlasReferencePane');pane.style.zIndex=390;
 const campPane=map.createPane('atlasCampgroundPane');campPane.style.zIndex=590;
 const layer=L.layerGroup().addTo(map),campLeaders=L.layerGroup().addTo(map),entries=[];
 let networkNames=new Set(),enabled=true,routeNetwork=null;const directoryRows=[];
 function detail(title,description){
  panel.replaceChildren();const name=document.createElement('strong');name.textContent=title;const body=document.createElement('p');body.textContent=description;panel.append(name,body);panel.hidden=false;
 }
 function marker(p){
  const type=p.kind==='camp'?'camp':accessType(p.name,p.kind),gateway=type==='ferry';
  const label=escape(p.name);
  const m=L.marker(p.point,{pane:p.kind==='camp'?'atlasCampgroundPane':'atlasReferencePane',keyboard:true,interactive:true,bubblingMouseEvents:false,title:p.name+' · '+accessLabel(type)+' reference',icon:L.divIcon({className:'atlas-landmark '+type+' reference',html:symbols[type],iconSize:[22,22],iconAnchor:[11,11]}),zIndexOffset:gateway?60:20});
  m.bindTooltip(label,{direction:'right',offset:[11,0],className:'atlas-name',permanent:false,opacity:1});
  m.on('add',()=>{if(p.kind==='camp'){const el=m.getElement();el.setAttribute('data-campground-id',String(p.id));el.setAttribute('role','button');el.setAttribute('aria-label',p.name+' campground information and trip options');}});
  m.on('click',()=>{if(p.kind==='camp'){onCamp(p,m);return;}onPoint?.(p);detail(p.name,(p.kind==='gateway'?'Visitor gateway reference. ': 'NPS campground reference. ')+accessNote(type)+' Reference position, not a verified landing.');if(map.getZoom()<12)map.setView(p.point,12,{animate:false});});
  return m;
 }
 for(const p of ref.points){
  if(!Number.isInteger(p.id)||typeof p.name!=='string'||!Array.isArray(p.point)||p.point.length!==2||!p.point.every(Number.isFinite))throw Error('Invalid reference');
  // Keep every NPS campground, including Rock Harbor. A nearby gateway or
  // candidate water approach is a separate feature, not a replacement campground.
  entries.push({name:p.name,kind:p.kind,point:p.point,marker:marker(p),priority:p.kind==='gateway'?100:accessType(p.name,p.kind)==='ferry'?90:core.has(p.name)?70:20});
 }
 // The published endpoint anchors are approximate named-area labels only.
 for(const a of Object.values(official.endpoint_anchors??{})){
  if(a.role?.includes('centroid')&&Number.isFinite(a.lat)&&Number.isFinite(a.lng)&&typeof a.label==='string'){
   const name=a.label,point=[a.lat,a.lng],m=L.marker(point,{pane:'atlasReferencePane',interactive:false,keyboard:false,icon:L.divIcon({className:'atlas-water-label',html:escape(name),iconSize:[108,20],iconAnchor:[54,10]})});
   entries.push({name,point,kind:'water',marker:m,priority:lakeOverview.has(name)?65:10});
  }
 }
 function render(){
  campLeaders.clearLayers();if(!enabled){layer.clearLayers();map.fire('atlaslayout');return;}
  // Keep campground marker objects on the map across moves and popup auto-pan.
  for(const e of entries)if(e.kind!=='camp'&&layer.hasLayer(e.marker))layer.removeLayer(e.marker);
  const zoom=map.getZoom(),size=map.getSize(),bounds=map.getBounds().pad(-.02),occupied=[],mapRect=map.getContainer().getBoundingClientRect(),routeRects=[...map.getContainer().querySelectorAll('.planning-carry,.planning-place')].map(el=>{const r=el.getBoundingClientRect();return [r.left-mapRect.left,r.top-mapRect.top,r.right-mapRect.left,r.bottom-mapRect.top];}),overlaps=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  // Separate overlapping campground references from route/portage markers in
  // screen space only. Keep the NPS source point unchanged and show a leader.
  const routePixels=routeNetwork?[...routeNetwork.places.values()].filter(p=>!p.id.startsWith("camp-")).map(p=>map.latLngToContainerPoint(p.point)):[];
  if(routeNetwork)for(const p of routeNetwork.ports.values())for(const side of ['entry','exit'])routePixels.push(map.latLngToContainerPoint(p[side].point));
  map.eachLayer(l=>{const el=l.getElement?.();if(el?.dataset?.portageId||el?.dataset?.placeId)routePixels.push(map.latLngToContainerPoint(l.getLatLng()));});
  const usedCamps=[];
  const offsets=[[0,0],...[32,48,64,80].flatMap(r=>Array.from({length:8},(_,i)=>[Math.round(r*Math.cos(i*Math.PI/4)),Math.round(r*Math.sin(i*Math.PI/4))]))];
  function separateCamp(e){const origin=map.latLngToContainerPoint(e.point);if(!bounds.contains(e.point)){e.marker.setLatLng(e.point);return origin;}const others=routePixels.concat(usedCamps),rectAt=q=>[q.x-11,q.y-11,q.x+11,q.y+11],free=q=>q.x>=22&&q.x<=size.x-22&&q.y>=22&&q.y<=size.y-22&&others.every(v=>Math.hypot(v.x-q.x,v.y-q.y)>=32)&&!occupied.some(b=>overlaps(rectAt(q),b))&&!routeRects.some(b=>overlaps(rectAt(q),b));const target=offsets.map(([x,y])=>L.point(origin.x+x,origin.y+y)).find(free)??origin;usedCamps.push(target);const display=map.containerPointToLatLng(target);e.marker.setLatLng(target.equals(origin)?e.point:display);if(!target.equals(origin))L.polyline([e.point,display],{color:'#41664d',weight:1.5,dashArray:'2 3',interactive:false,className:'campground-reference-leader'}).addTo(campLeaders);return target;}
  const eligible=entries.filter(e=>e.kind==='camp'||bounds.contains(e.point)&&!networkNames.has(e.name)&&(zoom>=11||e.kind==='gateway'||overview.has(e.name)||(e.kind==='water'&&lakeOverview.has(e.name))));
  for(const e of eligible.sort((a,b)=>b.priority-a.priority||a.name.localeCompare(b.name))){
   const p=e.kind==='camp'?separateCamp(e):map.latLngToContainerPoint(e.point),w=e.kind==='water'?108:24,h=24,rect=[p.x-w/2,p.y-h/2,p.x+w/2,p.y+h/2];
   if(e.kind!=='camp'&&occupied.some(b=>rect[0]<b[2]+3&&rect[2]>b[0]-3&&rect[1]<b[3]+3&&rect[3]>b[1]-3))continue;
   occupied.push(rect);if(!layer.hasLayer(e.marker))layer.addLayer(e.marker);
   if(routeNetwork?.rehearsal||routeNetwork?.sketch)e.marker.closeTooltip();
   else if(bounds.contains(e.point)&&e.kind!=='water'&&(e.kind==='gateway'||((zoom>=12&&core.has(e.name))||overview.has(e.name)))){
    const tw=Math.min(130,e.name.length*6+20),t=[p.x+11,p.y-10,p.x+11+tw,p.y+10];
    if(t[2]<size.x-5&&!occupied.slice(0,-1).some(b=>overlaps(t,b))&&!routeRects.some(b=>overlaps(t,b))){
     occupied.push(t);e.marker.openTooltip();
    }else e.marker.closeTooltip();
   }
  }
  landmarkState.textContent=routeNetwork?.sketch?'36 campgrounds · 13 mapped carries · 3 with ends you choose':'36 campground references · 16 official portages';landmarkState.dataset.state='ready';
  // Labels must use the final, displaced campground positions after a resize.
  map.fire('atlaslayout');
 }
 // A directory also exposes every campground when symbols overlap at island scale.
 for(const p of [...camps.values()].sort((a,b)=>a.name.localeCompare(b.name))){const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.textContent=p.name;button.dataset.campgroundDirectoryId=String(p.id);button.onclick=()=>{if(!enabled){enabled=true;toggle.setAttribute('aria-pressed','true');}map.setView(p.point,16,{animate:false});render();const e=entries.find(e=>e.kind==='camp'&&e.marker.options.title.startsWith(p.name+' ·'));if(e)onCamp(p,e.marker);};row.append(button);campDirectory.append(row);}
 // Official carry list has real published lengths, but no fabricated line or midpoint.
 for(const p of official.portages){
  const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.textContent='P'+p.number+' · '+p.from+' → '+p.to+' · '+Number(p.distance_miles).toFixed(1)+' mi';
  button.onclick=()=>{if(routeNetwork?.sketch&&onCarry){onCarry(p.id);return;}const a=Object.values(official.endpoint_anchors).find(a=>a.label===p.from),b=Object.values(official.endpoint_anchors).find(a=>a.label===p.to);if(a&&b)map.fitBounds([[a.lat,a.lng],[b.lat,b.lng]],{padding:[45,45],maxZoom:13,animate:false});detail('Portage '+p.number+' · '+Number(p.distance_miles).toFixed(1)+' mi',p.from+' to '+p.to+'. Official NPS published distance; map labels are approximate waterbody references, not portage landings.');};const state=document.createElement('small');state.className='fine';row.append(button,state);directory.append(row);directoryRows.push({p,state});
 }
 toggle.addEventListener('click',()=>{enabled=!enabled;toggle.setAttribute('aria-pressed',String(enabled));render();});
 const scheduleRender=()=>requestAnimationFrame(render);map.on('zoomend moveend resize',scheduleRender);render();
 return {campgrounds:camps,lookup(name){return camps.get(campgroundKey(name));},setNetwork(network){routeNetwork=network;networkNames=new Set([...network.places.values()].map(p=>cleanName(p.name)));for(const {p,state} of directoryRows){const available=network.ports.has(p.id);state.textContent=network.rehearsal||network.sketch?(available?'Published carry · candidate approaches, not verified landings':network.manualCarries?.has(p.id)?'Pick both water points · published mileage only':'Published carry · excluded from this candidate routing scope'):available?'Published carry · reviewed planning approach, not surveyed access':'Published carry · not included in this release scope';}render();scheduleRender();}};
}
