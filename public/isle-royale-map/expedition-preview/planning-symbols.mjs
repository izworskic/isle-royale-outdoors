// Display only compiler-provided places and approach coordinates. No new geometry.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import {accessType,accessLabel,symbols} from './access-symbols.mjs';
export function drawPlanningPlaces(L,map,group,network,{onPlace,onPortage}){
 const labelGroup=L.layerGroup().addTo(group),leaderGroup=L.layerGroup().addTo(group),portGroup=L.layerGroup().addTo(group),overviewGroup=L.layerGroup().addTo(group);
 const places=[],portMarkers=[],candidateRehearsal=!!(network.rehearsal||network.sketch);
 for(const p of network.places.values()){
  // Official NPS campground markers are the single interaction target in
  // live sketch mode. They already expose candidate route actions through
  // the campground popup; do not stack a second hidden approach icon above
  // or below that same site. Keep the route point in the network/chooser.
  if(network.sketch&&(p.kind==='campground'||p.id.startsWith('camp-')))continue;
  const candidate=(network.rehearsal||network.sketch),type=p.kind==='campground'?'camp':accessType(p.name,p.kind),icon=L.divIcon({className:'planning-place '+type+(candidate?' candidate':''),html:symbols[type],iconSize:[28,28],iconAnchor:[14,14]});
  const m=L.marker(p.point,{icon,keyboard:true,title:p.name+' · '+accessLabel(type)+(candidate?' · Unverified approach':''),alt:p.name,bubblingMouseEvents:false,zIndexOffset:1000}).addTo(group);
  const el=m.getElement();el.setAttribute('data-place-id',p.id);el.setAttribute('role','button');el.setAttribute('aria-label',p.name+', '+accessLabel(type)+(candidate?', unverified access':''));
  m.on('click',()=>onPlace(p,m));places.push({p,m});
 }
 // Keep carry marker objects stable across viewport changes. Replacing every
 // marker on moveend can discard an in-flight pointer/focus interaction.
 for(const port of network.ports.values())for(const side of ['entry','exit']){
  const p=port[side],title='Portage '+port.number+' · '+(p.areaId??network.waters.get(p.waterId).name)+((network.rehearsal||network.sketch)?' · candidate approach':' · entrance');
  const m=L.marker(p.point,{keyboard:true,title,alt:title,bubblingMouseEvents:false,zIndexOffset:candidateRehearsal?1200:500,icon:L.divIcon({className:'planning-carry'+((network.rehearsal||network.sketch)?' candidate':''),html:'P'+port.number,iconSize:[27,24],iconAnchor:[13,12]})});
  m.on('add',()=>{const el=m.getElement();el.setAttribute('data-portage-id',port.officialPortageId);el.setAttribute('data-side',side);el.setAttribute('role','button');el.setAttribute('aria-label','P'+port.number+' · '+title);});
  m.on('click',()=>onPortage(port,side,m));portMarkers.push({p,m,port,side});
 }
 for(const port of network.manualMarkers??[]){
  const title='P'+port.number+' · '+port.from+' to '+port.to+' · choose water points';
  const m=L.marker(port.point,{title,keyboard:true,bubblingMouseEvents:false,zIndexOffset:1200,
   icon:L.divIcon({className:'planning-carry manual-carry',html:'P'+port.number,iconSize:[27,24],iconAnchor:[13,12]})});
  m.on('add',()=>{const el=m.getElement();el.dataset.portageId=port.id;el.dataset.side='area';el.setAttribute('role','button');el.setAttribute('aria-label',title);});
  m.on('click',()=>onPortage(port,'area',m));portMarkers.push({p:port,m,port,side:'area'});
 }
 function labels(){
  if(!map.hasLayer(group))return;
  labelGroup.clearLayers();leaderGroup.clearLayers();overviewGroup.clearLayers();
  const size=map.getSize(),zoom=map.getZoom(),mapRect=map.getContainer().getBoundingClientRect();
  const visible=point=>map.getBounds().pad(-.015).contains(point);
  const occupied=[];
  for(const el of map.getContainer().parentElement.querySelectorAll('.atlas-landmark,.leaflet-tooltip.atlas-name,.route-hint,.imagery-evidence,.leaflet-control')){
   const r=el.getBoundingClientRect();
   if(r.width&&r.height&&r.right>mapRect.left&&r.left<mapRect.right&&r.bottom>mapRect.top&&r.top<mapRect.bottom&&getComputedStyle(el).visibility!=='hidden')occupied.push([r.left-mapRect.left,r.top-mapRect.top,r.right-mapRect.left,r.bottom-mapRect.top]);
  }
  const visiblePlaces=places.filter(({p})=>visible(p.point));
  const placeRect=point=>{const xy=map.latLngToContainerPoint(point);return [xy.x-14,xy.y-14,xy.x+14,xy.y+14];};
  const collides=r=>occupied.some(b=>r[0]<b[2]+3&&r[2]>b[0]-3&&r[1]<b[3]+3&&r[3]>b[1]-3);
  const drawPlaceLabels=()=>{
   for(const {p} of visiblePlaces){
    const xy=map.latLngToContainerPoint(p.point),name=p.name.replace(/ \(candidate\)$/,'').replace(/ area$/,''),w=Math.min(150,name.length*6.5+14);
    const choices=[[16,-10],[-w-16,-10],[-w/2,17],[-w/2,-37],[16,14],[-w-16,14],[-w/2,40],[-w/2,-60]];
    const offset=choices.find(([x,y])=>{const r=[xy.x+x,xy.y+y,xy.x+x+w,xy.y+y+20];if(r[0]<2||r[1]<2||r[2]>size.x-2||r[3]>size.y-2||collides(r))return false;occupied.push(r);return true;});
    if(!offset)continue;
    L.marker(p.point,{interactive:false,keyboard:false,zIndexOffset:900,icon:L.divIcon({className:'planning-place-label',html:esc(name),iconSize:[w,20],iconAnchor:[-offset[0],-offset[1]]})}).addTo(labelGroup);
   }
  };
  if(candidateRehearsal){
   // Never distribute portage endpoints around the screen. The old collision
   // algorithm moved their displayed locations by hundreds of pixels and
   // drew leader lines ("porcupine"). That was misleading and hard to tap.
   // Preserve the actual modeled coordinates at every zoom level.
   const sparseOverview=document.body.dataset.layout==='map-first'&&zoom<=11;
   if(sparseOverview){
    // At island scale, many exact portage anchors occupy the same few pixels.
    // Show geographical groups instead of 30+ colliding P1–P16 stickers.
    // Every group is anchored to an actual source point, never a shifted pin.
    for(const {p,m} of portMarkers){
     m.setLatLng(p.point);
     if(portGroup.hasLayer(m))portGroup.removeLayer(m);
    }
    const unique=new Map();
    for(const item of portMarkers){
     const key=item.port.officialPortageId??item.port.id;
     if(!unique.has(key)&&visible(item.p.point))unique.set(key,item);
    }
    const clusters=[],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    for(const item of [...unique.values()].sort((a,b)=>String(a.port.number).localeCompare(String(b.port.number),'en',{numeric:true}))){
     const xy=map.latLngToContainerPoint(item.p.point);
     const closest=clusters.map((c,i)=>({i,d:distance(c.center,xy)})).sort((a,b)=>a.d-b.d)[0];
     if(closest&&closest.d<110){
      const c=clusters[closest.i],n=c.items.length;
      c.center={x:(c.center.x*n+xy.x)/(n+1),y:(c.center.y*n+xy.y)/(n+1)};
      c.items.push(item);
     }else clusters.push({center:xy,items:[item]});
    }
    for(const c of clusters){
     // The pin is the nearest published coordinate to the group center.
     const representative=c.items.slice().sort((a,b)=>distance(map.latLngToContainerPoint(a.p.point),c.center)-distance(map.latLngToContainerPoint(b.p.point),c.center))[0];
     const count=c.items.length,label=count===1?'P'+representative.port.number:count+' portages';
     const width=count===1?36:77;
     const pin=L.marker(representative.p.point,{
      keyboard:true,bubblingMouseEvents:false,zIndexOffset:1250,
      title:count===1?'Portage '+representative.port.number+' · approach unverified':count+' published portages nearby · zoom to modeled approaches',
      icon:L.divIcon({className:'planning-portage-cluster',html:esc(label),iconSize:[width,30],iconAnchor:[width/2,15]})
     });
     pin.on('add',()=>{
      const el=pin.getElement();if(el){
       el.dataset.portageCluster=String(count);
       el.setAttribute('role','button');
       el.setAttribute('aria-label',count+' published portage'+(count===1?'':'s')+' nearby. Zoom to inspect modeled approaches; landing access unverified.');
      }
     });
     pin.on('click',()=>{
      map.setView(representative.p.point,Math.max(14,map.getZoom()+3),{animate:false});
     });
     pin.addTo(overviewGroup);
    }
    return;
   }
   if(document.body.dataset.layout==='map-first'){
    // At lake scale, exact source coordinates can still overlap. Consolidate
    // only the intersecting touch targets. A tap presents a tiny choice list:
    // no marker is relocated and no fictional path is drawn.
    for(const {p,m} of portMarkers){m.setLatLng(p.point);if(portGroup.hasLayer(m))portGroup.removeLayer(m);}
    const bunches=[],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    for(const item of portMarkers.filter(({p})=>visible(p.point))){
     const xy=map.latLngToContainerPoint(item.p.point);
     const nearest=bunches.map((b,i)=>({i,d:distance(xy,b.center)})).sort((a,b)=>a.d-b.d)[0];
     if(nearest&&nearest.d<68){
      const bunch=bunches[nearest.i],n=bunch.items.length;
      bunch.center={x:(bunch.center.x*n+xy.x)/(n+1),y:(bunch.center.y*n+xy.y)/(n+1)};
      bunch.items.push(item);
     }else bunches.push({center:xy,items:[item]});
    }
    for(const bunch of bunches){
     if(bunch.items.length===1){portGroup.addLayer(bunch.items[0].m);continue;}
     const representative=bunch.items.slice().sort((a,b)=>distance(map.latLngToContainerPoint(a.p.point),bunch.center)-distance(map.latLngToContainerPoint(b.p.point),bunch.center))[0];
     const count=bunch.items.length,carriers=new Set(bunch.items.map(x=>x.port.number)).size;
     const label=carriers===1?'P'+representative.port.number+' · 2 ends':carriers+' carries';
     const marker=L.marker(representative.p.point,{
      keyboard:true,bubblingMouseEvents:false,zIndexOffset:1260,
      title:count+' nearby modeled portage endpoints · tap to choose',
      icon:L.divIcon({className:'planning-portage-cluster',html:esc(label),iconSize:[78,30],iconAnchor:[39,15]})
     });
     marker.on('add',()=>{
      const el=marker.getElement();if(el){
       el.dataset.portageCluster=String(count);
       el.setAttribute('role','button');
       el.setAttribute('aria-label',count+' nearby modeled approaches. Tap to choose the intended portage endpoint.');
      }
     });
     marker.on('click',()=>{
      const contents=document.createElement('div'),title=document.createElement('strong'),note=document.createElement('p');
      title.textContent='Which portage endpoint?';
      note.textContent='Modeled approaches only; landings are not verified.';
      contents.append(title,note);
      for(const item of bunch.items){
       const button=document.createElement('button');
       button.type='button';
       const area=item.p.areaId??network.waters.get(item.p.waterId)?.name??'mapped area';
       button.textContent='P'+item.port.number+' · '+area+(item.side==='area'?' · choose water points':' · '+item.side);
       button.style.cssText='display:block;width:100%;min-height:44px;margin-top:5px;text-align:left';
       button.onclick=()=>{map.closePopup();onPortage(item.port,item.side,item.m);};
       contents.append(button);
      }
      L.popup({maxWidth:270,className:'portage-end-choice'}).setLatLng(representative.p.point).setContent(contents).openOn(map);
     });
     marker.addTo(overviewGroup);
    }
    return;
   }
   for(const {p,m,port,side} of portMarkers){
    m.setLatLng(p.point);
    // At island overview, two ends of the same carry may occupy one icon:
    // reveal both in place as the user zooms. Do not scatter either end.
    const paired=network.sketch&&zoom<=11&&side==='exit'&&visible(port.entry.point);
    const show=visible(p.point)&&!paired;
    if(show&&!portGroup.hasLayer(m))portGroup.addLayer(m);
    else if(!show&&portGroup.hasLayer(m))portGroup.removeLayer(m);
    if(show){
     const xy=map.latLngToContainerPoint(p.point);
     occupied.push([xy.x-14,xy.y-13,xy.x+14,xy.y+13]);
    }
   }
   // Only show contextual labels at close zoom, anchored to their exact
   // source points. No free-floating labels or leader lines across water.
   if(zoom>=13){
    for(const {p} of visiblePlaces)occupied.push(placeRect(p.point));
    drawPlaceLabels();
   }
   return;
  }
  // In the reviewed route mode, preserve true portage positions and keep
  // nearby labels clear at overview zooms.
  for(const {p,m} of portMarkers){
   m.setLatLng(p.point);
   if(zoom>=12&&visible(p.point)){
    const xy=map.latLngToContainerPoint(p.point),radius=16;
    occupied.push([xy.x-radius,xy.y-radius,xy.x+radius,xy.y+radius]);
   }
  }
  for(const {p} of visiblePlaces)occupied.push(placeRect(p.point));
  drawPlaceLabels();
  for(const item of portMarkers){
   const {p,m}=item;let show=zoom>=12&&visible(p.point);
   if(show){const xy=map.latLngToContainerPoint(p.point),r=[xy.x-13,xy.y-13,xy.x+13,xy.y+13];show=!collides(r)||zoom>=14;if(show)occupied.push(r);}
   if(show){if(!portGroup.hasLayer(m))portGroup.addLayer(m);}
   else if(portGroup.hasLayer(m))portGroup.removeLayer(m);
  }
 }
 let labelsScheduled=false,disposed=false;
 const scheduleLabels=()=>{if(labelsScheduled)return;labelsScheduled=true;requestAnimationFrame(()=>requestAnimationFrame(()=>{labelsScheduled=false;if(!disposed)labels();}));};
 map.on('zoomend moveend resize',scheduleLabels);map.on('atlaslayout',labels);labels();
 return {dispose(){disposed=true;map.off('atlaslayout',labels);map.off('zoomend moveend resize',scheduleLabels);}};
}
export function renderDayRoutes(L,layer,trip,colors,focus,actions={}){
 layer.clearLayers();
 const selected=Number.isInteger(focus)?focus:trip.finished?-1:trip.days.length-1;
 const indexes=trip.days.map((_,i)=>i).sort((a,b)=>Number(a===selected)-Number(b===selected));
 for(const i of indexes){
  const day=trip.days[i],active=i===selected,muted=selected>=0&&!active,color=colors[i%colors.length];
  for(const leg of day.legs){
   if(leg.manualCarry||leg.mode==='hike')continue; // Never draw a fictitious line across land.
   const dash=leg.mode==='portage'?'7 5':trip.sketch?'10 5':null;
   L.polyline(leg.geometry,{color:'#fffdf5',weight:active?10:6,opacity:muted?.65:.95,dashArray:dash,interactive:false}).addTo(layer);
   const editable=leg.mode==='paddle'&&!!actions.onLine;
   const line=L.polyline(leg.geometry,{color,weight:active?6:muted?3:4,opacity:muted?.52:1,dashArray:dash,interactive:editable,bubblingMouseEvents:false,className:editable?'route-editable':''}).addTo(layer);
   if(editable)line.on('click',e=>actions.onLine(i,leg,e.latlng));
   line.getElement()?.setAttribute('data-route-day',String(i+1));line.getElement()?.setAttribute('data-route-emphasis',active?'active':muted?'muted':'overview');
  }
  for(const [j,w] of day.waypoints.entries()){
   if(actions.onMove&&w.kind==='waypoint'&&j>0&&j<day.waypoints.length-1&&actions.canMove?.(i,j)){
    const m=L.marker(w.point,{draggable:true,keyboard:true,title:'Drag custom waypoint '+(j+1)+' on day '+(i+1),bubblingMouseEvents:false,zIndexOffset:1500,icon:L.divIcon({className:'route-via',html:'',iconSize:[20,20],iconAnchor:[10,10]})}).addTo(layer);
    m.getElement()?.setAttribute('data-via-day',String(i+1));m.getElement()?.setAttribute('data-via-index',String(j));m.on('dragend',()=>actions.onMove(i,j,m.getLatLng()));
   }else L.circleMarker(w.point,{radius:active?6:4,color:'#fff',weight:2,fillColor:color,fillOpacity:muted?.55:1,interactive:false}).addTo(layer);
  }
 }
 return selected;
}
