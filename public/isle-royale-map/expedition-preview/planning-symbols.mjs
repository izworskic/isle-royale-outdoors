// Display only compiler-provided places and approach coordinates. No new geometry.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import {accessType,accessLabel,symbols} from './access-symbols.mjs';
export function drawPlanningPlaces(L,map,group,network,{onPlace,onPortage}){
 const labelGroup=L.layerGroup().addTo(group),leaderGroup=L.layerGroup().addTo(group),portGroup=L.layerGroup().addTo(group);
 const places=[],portMarkers=[],candidateRehearsal=!!(network.rehearsal||network.sketch);
 for(const p of network.places.values()){
  // Existing atlas pins handle the additional sites without duplicate icons.
  if(network.sketch&&p.id.startsWith('camp-'))continue;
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
  labelGroup.clearLayers();leaderGroup.clearLayers();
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
   // Candidate portage labels are interactive, so place every endpoint in a
   // collision-free screen-space slot and retain a leader to its source point.
   for(const {p} of visiblePlaces)occupied.push(placeRect(p.point));
   const visiblePorts=[];
   for(const item of portMarkers){
    const paired=network.sketch&&zoom<=11&&item.side==='exit'&&visible(item.port.entry.point);
    const show=!paired&&visible(item.p.point);
    if(show){
     visiblePorts.push({...item,screen:map.latLngToContainerPoint(item.p.point)});
     if(!portGroup.hasLayer(item.m))portGroup.addLayer(item.m);
    }else{
     item.m.setLatLng(item.p.point);
     if(portGroup.hasLayer(item.m))portGroup.removeLayer(item.m);
    }
   }
   const markerRect=(x,y)=>[x-13.5,y-12,x+13.5,y+12];
   const intersects=(a,b)=>a[0]<b[2]+3&&a[2]>b[0]-3&&a[1]<b[3]+3&&a[3]>b[1]-3;
   const distance2=(a,b)=>(a.x-b.x)*(a.x-b.x)+(a.y-b.y)*(a.y-b.y);
   const remaining=new Set(visiblePorts);
   while(remaining.size){
    const seed=remaining.values().next().value;remaining.delete(seed);
    const cluster=[seed];let expanded=true;
    while(expanded){
     expanded=false;
     for(const item of [...remaining]){
      if(item.port===seed.port&&Math.hypot(item.screen.x-seed.screen.x,item.screen.y-seed.screen.y)<34){
       cluster.push(item);remaining.delete(item);expanded=true;
      }
     }
    }
    cluster.sort((a,b)=>a.screen.x-b.screen.x||a.screen.y-b.screen.y);
    const center={x:cluster.reduce((sum,item)=>sum+item.screen.x,0)/cluster.length,y:cluster.reduce((sum,item)=>sum+item.screen.y,0)/cluster.length};
    const columns=cluster.length===1?1:Math.min(5,Math.ceil(Math.sqrt(cluster.length*1.4)));
    const rows=Math.ceil(cluster.length/columns);
    const anchors=[center];
    // Keep each carry near its real approach, even in a dense chain of lakes.
    for(let y=16;y<=size.y-16;y+=16)for(let x=16;x<=size.x-16;x+=16)anchors.push({x,y});
    anchors.sort((a,b)=>distance2(a,center)-distance2(b,center));
    let placement=null;
    for(const [cellX,cellY] of [[36,34],[40,38],[44,42]]){
     for(const rotated of [false,true]){
      const offsets=cluster.map((_,i)=>{
       const x=(i%columns-(columns-1)/2)*cellX,y=(Math.floor(i/columns)-(rows-1)/2)*cellY;
       return rotated?{x:-y,y:x}:{x,y};
      });
      for(const anchor of anchors){
       const targets=offsets.map(offset=>({x:anchor.x+offset.x,y:anchor.y+offset.y}));
       const rects=targets.map(point=>markerRect(point.x,point.y));
       if(rects.some(r=>r[0]<2||r[1]<2||r[2]>size.x-2||r[3]>size.y-2||collides(r)))continue;
       let overlap=false;
       for(let i=0;i<rects.length&&!overlap;i++)for(let j=i+1;j<rects.length;j++)if(intersects(rects[i],rects[j])){overlap=true;break;}
       if(!overlap){placement=targets;break;}
      }
      if(placement)break;
     }
     if(placement)break;
    }
    if(!placement){
     const free=[];
     for(let y=16;y<=size.y-16;y+=30)for(let x=16;x<=size.x-16;x+=34){const r=markerRect(x,y);if(!collides(r))free.push({x,y});}
     free.sort((a,b)=>distance2(a,center)-distance2(b,center));
     if(free.length>=cluster.length)placement=free.slice(0,cluster.length);
    }
    if(!placement)placement=cluster.map(item=>item.screen);
    for(const [index,item] of cluster.entries()){
     const target=placement[index],display=map.containerPointToLatLng(L.point(target.x,target.y));
     item.m.setLatLng(display);
     occupied.push(markerRect(target.x,target.y));
     if(Math.hypot(target.x-item.screen.x,target.y-item.screen.y)>8)L.polyline([item.p.point,display],{color:'#946b35',weight:1,dashArray:'2 3',opacity:.85,interactive:false,className:'planning-portage-leader'}).addTo(leaderGroup);
    }
   }
   // Use a bounded global label layout in the remaining map space. The
   // dashed leader preserves the relationship to the actual candidate point.
   const orderedPlaces=visiblePlaces.slice().sort((a,b)=>Number(b.p.kind!=='campground')-Number(a.p.kind!=='campground')||a.p.name.localeCompare(b.p.name));
   const maxLabels=size.x<500?2:size.x<800?3:5,maxDistance=Math.max(120,Math.min(240,Math.min(size.x,size.y)*.55));
   let labelCount=0;
   for(const {p} of orderedPlaces){
    if(labelCount>=maxLabels)break;
    const xy=map.latLngToContainerPoint(p.point),name=p.name.replace(/ \(candidate\)$/,'').replace(/ area$/,''),w=Math.min(150,name.length*6.5+14),h=20;
    let best=null,bestDistance=Infinity;
    for(let y=4;y<=size.y-h-4;y+=12)for(let x=4;x<=size.x-w-4;x+=12){
     const rect=[x,y,x+w,y+h];if(collides(rect))continue;
     const center={x:x+w/2,y:y+h/2},distance=Math.hypot(center.x-xy.x,center.y-xy.y);
     if(distance<bestDistance){best={rect,center};bestDistance=distance;}
    }
    if(!best||bestDistance>maxDistance)continue;
    occupied.push(best.rect);
    const labelPoint=map.containerPointToLatLng(L.point(best.center.x,best.center.y));
    L.marker(labelPoint,{interactive:false,keyboard:false,zIndexOffset:900,icon:L.divIcon({className:'planning-place-label',html:esc(name),iconSize:[w,h],iconAnchor:[w/2,h/2]})}).addTo(labelGroup);
    if(bestDistance>24)L.polyline([p.point,labelPoint],{color:'#56765e',weight:1,dashArray:'2 3',opacity:.78,interactive:false,className:'planning-place-leader'}).addTo(leaderGroup);
    labelCount++;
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
