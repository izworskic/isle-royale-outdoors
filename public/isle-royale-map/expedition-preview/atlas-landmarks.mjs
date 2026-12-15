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
 // Campgrounds beat competing route icons, but popups (700) and tooltips (650) remain usable.
 const campPane=map.createPane('atlasCampgroundPane');campPane.style.zIndex=640;
 const layer=L.layerGroup().addTo(map),campGroups=L.layerGroup().addTo(map),campGroupCache=new Map(),entries=[];
 let networkNames=new Set(),enabled=true,routeNetwork=null;const directoryRows=[];
 function detail(title,description){
  panel.replaceChildren();const name=document.createElement('strong');name.textContent=title;const body=document.createElement('p');body.textContent=description;panel.append(name,body);panel.hidden=false;
 }
 function marker(p){
  const type=p.kind==='camp'?'camp':accessType(p.name,p.kind),gateway=type==='ferry';
  const label=escape(p.name);
  const m=L.marker(p.point,{pane:p.kind==='camp'?'atlasCampgroundPane':'atlasReferencePane',keyboard:true,interactive:true,bubblingMouseEvents:false,title:p.name+' · '+accessLabel(type)+' reference',icon:L.divIcon({className:'atlas-landmark '+type+' reference',html:p.kind==='camp'?'<span class="atlas-camp-core">'+symbols[type]+'</span>':symbols[type],iconSize:p.kind==='camp'?[44,44]:[22,22],iconAnchor:p.kind==='camp'?[22,22]:[11,11]}),zIndexOffset:gateway?60:20});
  m.bindTooltip(label,{direction:'right',offset:[11,0],className:'atlas-name',permanent:false,opacity:1});
  m.on('add',()=>{if(p.kind==='camp'){const el=m.getElement();el.setAttribute('data-campground-id',String(p.id));el.setAttribute('role','button');el.setAttribute('aria-label',p.name+' campground information and trip options');}});
  m.on('click',()=>{if(p.kind==='camp'){onCamp(p,m);return;}onPoint?.(p);detail(p.name,(p.kind==='gateway'?'Visitor gateway reference. ': 'NPS campground reference. ')+accessNote(type)+' Reference position, not a verified landing.');if(map.getZoom()<12)map.setView(p.point,12,{animate:false});});
  return m;
 }
 for(const p of ref.points){
  if(!Number.isInteger(p.id)||typeof p.name!=='string'||!Array.isArray(p.point)||p.point.length!==2||!p.point.every(Number.isFinite))throw Error('Invalid reference');
  // Keep every NPS campground, including Rock Harbor. A nearby gateway or
  // candidate water approach is a separate feature, not a replacement campground.
  entries.push({id:p.id,name:p.name,kind:p.kind,point:p.point,marker:marker(p),priority:p.kind==='gateway'?100:accessType(p.name,p.kind)==='ferry'?90:core.has(p.name)?70:20});
 }
 // The published endpoint anchors are approximate named-area labels only.
 for(const a of Object.values(official.endpoint_anchors??{})){
  if(a.role?.includes('centroid')&&Number.isFinite(a.lat)&&Number.isFinite(a.lng)&&typeof a.label==='string'){
   const name=a.label,point=[a.lat,a.lng],m=L.marker(point,{pane:'atlasReferencePane',interactive:false,keyboard:false,icon:L.divIcon({className:'atlas-water-label',html:escape(name),iconSize:[108,20],iconAnchor:[54,10]})});
   entries.push({name,point,kind:'water',marker:m,priority:lakeOverview.has(name)?65:10});
  }
 }
 function render(){
  if(!enabled){layer.clearLayers();campGroups.clearLayers();map.fire('atlaslayout');return;}
  const zoom=map.getZoom(),size=map.getSize(),bounds=map.getBounds().pad(-.02);
  // At overview, published carries must remain tappable ahead of campsite references.
  // At campsite zoom, give camp choices precedence over nearby planning symbols.
  campPane.style.zIndex=zoom>=13?640:575;
  const occupied=[],mapRect=map.getContainer().getBoundingClientRect();
  const routeRects=[...map.getContainer().querySelectorAll('.planning-carry,.planning-place')].map(el=>{
   const r=el.getBoundingClientRect();return [r.left-mapRect.left,r.top-mapRect.top,r.right-mapRect.left,r.bottom-mapRect.top];
  });
  const overlaps=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  // Every NPS campsite stays anchored at its own source coordinate. At dense
  // scale one group button replaces hit-target overlap; its popup offers
  // individual choices with their actual NPS record IDs, not moved pins.
  // Island overview keeps seven major references; the full 36-site NPS
  // inventory remains in the directory and expands on geographic zoom.
  const sparseOverview=zoom<=11;
  const visibleCamps=entries.filter(e=>e.kind==='camp'&&(!sparseOverview||overview.has(e.name)));
  const groups=[],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  for(const e of visibleCamps.sort((a,b)=>a.name.localeCompare(b.name))){
   const xy=map.latLngToContainerPoint(e.point);
   const match=groups.map((g,i)=>({g,i,dist:distance(g.center,xy)})).sort((a,b)=>a.dist-b.dist)[0];
   if(match&&match.dist<(zoom<=11?82:52)){
    const n=match.g.items.length;match.g.center={x:(match.g.center.x*n+xy.x)/(n+1),y:(match.g.center.y*n+xy.y)/(n+1)};match.g.items.push(e);
   }else groups.push({center:xy,items:[e]});
  }
  // Marker objects stay stable for pointer and keyboard interactions.
  const individual=new Set(groups.filter(g=>g.items.length===1).map(g=>g.items[0]));
  for(const e of entries.filter(e=>e.kind==='camp')){
   if(individual.has(e)){
    e.marker.setLatLng(e.point);
    if(!layer.hasLayer(e.marker))layer.addLayer(e.marker);
   }else if(layer.hasLayer(e.marker)){e.marker.closeTooltip();layer.removeLayer(e.marker);}
  }
  const activeCampGroups=new Set();
  for(const g of groups){
   if(g.items.length<2){occupied.push([g.center.x-22,g.center.y-22,g.center.x+22,g.center.y+22]);continue;}
   const representative=g.items.slice().sort((a,b)=>distance(map.latLngToContainerPoint(a.point),g.center)-distance(map.latLngToContainerPoint(b.point),g.center))[0];
   const anchor=representative.point;
   const key=g.items.map(e=>e.id).join('-');
   let marker=campGroupCache.get(key);
   if(!marker){
   marker=L.marker(anchor,{pane:'atlasCampgroundPane',keyboard:true,interactive:true,bubblingMouseEvents:false,title:g.items.length+' NPS campgrounds · choose a site',
    icon:L.divIcon({className:'atlas-camp-cluster',html:'<span class="atlas-camp-core cluster-core">'+g.items.length+'</span>',iconSize:[44,44],iconAnchor:[22,22]})});
   marker.on('add',()=>{
    const el=marker.getElement();
    el.dataset.campgroundCluster=String(g.items.length);
    el.dataset.campgroundIds=g.items.map(e=>e.id).join(' ');
    el.setAttribute('role','button');
    el.setAttribute('aria-label',g.items.length+' nearby NPS campgrounds. Choose a specific campground.');
    el.addEventListener('keydown',event=>{
     if(event.key!=='Enter'&&event.key!==' ')return;
     event.preventDefault();event.stopPropagation();marker.fire('click');
    });
   });
   marker.on('click',()=>{
    const box=document.createElement('div'),title=document.createElement('strong'),note=document.createElement('p');
    title.textContent=g.items.length+' nearby campgrounds';
    note.textContent='Choose an NPS campground. Positions are references, not verified landings.';
    box.append(title,note);
    for(const e of g.items.slice().sort((a,b)=>a.name.localeCompare(b.name))){
     const button=document.createElement('button');
     button.type='button';button.textContent=e.name;
     button.dataset.campgroundChoiceId=String(e.id);
     button.style.cssText='display:block;width:100%;min-height:44px;text-align:left;margin-top:6px';
     button.onclick=()=>{map.closePopup();onCamp(camps.get(campgroundKey(e.name)),e.marker);};
     box.append(button);
    }
    L.popup({maxWidth:290,maxHeight:Math.max(185,Math.min(350,map.getSize().y-135)),autoPan:true,autoPanPaddingTopLeft:[12,65],autoPanPaddingBottomRight:[12,55]}).setLatLng(marker.getLatLng()).setContent(box).openOn(map);
    // Focus the first option once after openOn mounts the popup. Deferring
    // focus to the next frame steals it back after the visitor chooses
    // another campsite, so Enter can select the wrong (first) campground.
    box.querySelector('button')?.focus({preventScroll:true});
   });
   campGroupCache.set(key,marker);
   }
   marker.setLatLng(anchor);
   if(!campGroups.hasLayer(marker))marker.addTo(campGroups);
   activeCampGroups.add(marker);
   const xy=map.latLngToContainerPoint(anchor);
   occupied.push([xy.x-22,xy.y-22,xy.x+22,xy.y+22]);
  }
  for(const old of campGroups.getLayers())if(!activeCampGroups.has(old))campGroups.removeLayer(old);
  // Retain the original non-camp atlas context and source-label precedence.
  for(const e of entries)if(e.kind!=='camp'&&layer.hasLayer(e.marker))layer.removeLayer(e.marker);
  const others=entries.filter(e=>e.kind!=='camp'&&bounds.contains(e.point)&&!networkNames.has(e.name)&&(zoom>=11||e.kind==='gateway'||overview.has(e.name)||(e.kind==='water'&&lakeOverview.has(e.name))));
  for(const e of others.sort((a,b)=>b.priority-a.priority||a.name.localeCompare(b.name))){
   const p=map.latLngToContainerPoint(e.point),w=e.kind==='water'?108:24;
   const rect=[p.x-w/2,p.y-12,p.x+w/2,p.y+12];
   if(occupied.some(b=>rect[0]<b[2]+3&&rect[2]>b[0]-3&&rect[1]<b[3]+3&&rect[3]>b[1]-3))continue;
   occupied.push(rect);layer.addLayer(e.marker);
   if(routeNetwork?.rehearsal||routeNetwork?.sketch)e.marker.closeTooltip();
   else if(e.kind!=='water'&&(e.kind==='gateway'||(zoom>=12&&core.has(e.name))||overview.has(e.name))){
    const tw=Math.min(130,e.name.length*6+20),t=[p.x+11,p.y-10,p.x+11+tw,p.y+10];
    if(t[2]<size.x-5&&!occupied.slice(0,-1).some(b=>overlaps(t,b))&&!routeRects.some(b=>overlaps(t,b))){
     occupied.push(t);e.marker.openTooltip();
    }else e.marker.closeTooltip();
   }
  }
  for(const g of groups.filter(g=>g.items.length===1)){
   const e=g.items[0];
   if(routeNetwork?.rehearsal||routeNetwork?.sketch)e.marker.closeTooltip();
   else if((zoom>=12&&core.has(e.name))||overview.has(e.name)){
    const p=map.latLngToContainerPoint(e.point),tw=Math.min(130,e.name.length*6+20),t=[p.x+24,p.y-10,p.x+24+tw,p.y+10];
    if(t[2]<size.x-5&&!occupied.some(b=>overlaps(t,b))&&!routeRects.some(b=>overlaps(t,b))){
     occupied.push(t);e.marker.openTooltip();
    }else e.marker.closeTooltip();
   }else e.marker.closeTooltip();
  }
  landmarkState.textContent=routeNetwork?.sketch?'36 campgrounds · 13 mapped carries · 3 with ends you choose':'36 campground references · 16 official portages';
  landmarkState.dataset.state='ready';map.fire('atlaslayout');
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
