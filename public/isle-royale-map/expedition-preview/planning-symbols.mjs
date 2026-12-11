// Display only compiler-provided places and approach coordinates. No new geometry.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import {accessType,accessLabel,symbols} from './access-symbols.mjs';
export function drawPlanningPlaces(L,map,group,network,{onPlace,onPortage}){
 const labelGroup=L.layerGroup().addTo(group),leaderGroup=L.layerGroup().addTo(group),portGroup=L.layerGroup().addTo(group);
 const places=[],portMarkers=[],coastalRehearsal=(network.rehearsal||network.sketch)&&[...network.waters.values()].some(w=>w.waterBodyId==='lake-superior');
 for(const p of network.places.values()){
  const candidate=(network.rehearsal||network.sketch),type=p.kind==='campground'?'camp':accessType(p.name,p.kind),icon=L.divIcon({className:'planning-place '+type+(candidate?' candidate':''),html:symbols[type],iconSize:[28,28],iconAnchor:[14,14]});
  const m=L.marker(p.point,{icon,keyboard:true,title:p.name+' · '+accessLabel(type)+(candidate?' · Unverified approach':''),alt:p.name,bubblingMouseEvents:false,zIndexOffset:1000}).addTo(group);
  const el=m.getElement();el.setAttribute('data-place-id',p.id);el.setAttribute('role','button');el.setAttribute('aria-label',p.name+', '+accessLabel(type)+(candidate?', unverified access':''));
  m.on('click',()=>onPlace(p,m));places.push({p,m});
 }
 // Keep carry marker objects stable across viewport changes. Replacing every
 // marker on moveend can discard an in-flight pointer/focus interaction.
 for(const port of network.ports.values())for(const side of ['entry','exit']){
  const p=port[side],title='Portage '+port.number+' · '+network.waters.get(p.waterId).name+((network.rehearsal||network.sketch)?' · candidate approach':' · entrance');
  const m=L.marker(p.point,{keyboard:true,title,alt:title,bubblingMouseEvents:false,zIndexOffset:coastalRehearsal?1200:500,icon:L.divIcon({className:'planning-carry'+((network.rehearsal||network.sketch)?' candidate':''),html:'P'+port.number,iconSize:[27,24],iconAnchor:[13,12]})});
  m.on('add',()=>{const el=m.getElement();el.setAttribute('data-portage-id',port.officialPortageId);el.setAttribute('data-side',side);el.setAttribute('role','button');el.setAttribute('aria-label',title);});
  m.on('click',()=>onPortage(port,side,m));portMarkers.push({p,m});
 }
 function labels(){
  if(!map.hasLayer(group))return;
  labelGroup.clearLayers();const occupied=[];
  const size=map.getSize(),zoom=map.getZoom(),mapRect=map.getContainer().getBoundingClientRect();
  const visible=point=>map.getBounds().pad(-.015).contains(point);
  for(const el of map.getContainer().querySelectorAll('.atlas-landmark,.leaflet-tooltip.atlas-name')){const r=el.getBoundingClientRect();if(r.width&&r.height&&r.right>mapRect.left&&r.left<mapRect.right&&r.bottom>mapRect.top&&r.top<mapRect.bottom&&getComputedStyle(el).visibility!=='hidden')occupied.push([r.left-mapRect.left,r.top-mapRect.top,r.right-mapRect.left,r.bottom-mapRect.top]);}
  for(const {p,m} of portMarkers){m.setLatLng(p.point);if(zoom>=(coastalRehearsal?8:12)&&visible(p.point)){const xy=map.latLngToContainerPoint(p.point),radius=coastalRehearsal?68:16;occupied.push([xy.x-radius,xy.y-radius,xy.x+radius,xy.y+radius]);}}
  const collides=r=>occupied.some(b=>r[0]<b[2]+3&&r[2]>b[0]-3&&r[1]<b[3]+3&&r[3]>b[1]-3);
  for(const {p} of places.filter(({p})=>visible(p.point))){
   const xy=map.latLngToContainerPoint(p.point);occupied.push([xy.x-15,xy.y-15,xy.x+15,xy.y+15]);
  }
  for(const {p} of places.filter(({p})=>visible(p.point)).sort((a,b)=>Number(b.p.kind!=='campground')-Number(a.p.kind!=='campground')||a.p.name.localeCompare(b.p.name))){
   const xy=map.latLngToContainerPoint(p.point),name=p.name.replace(/ \(candidate\)$/,'').replace(/ area$/,''),w=Math.min(150,name.length*6.5+14);
   const choices=[[16,-10],[-w-16,-10],[-w/2,17],[-w/2,-37],[16,14],[-w-16,14],[-w/2,40],[-w/2,-60]];
   const offset=choices.find(([x,y])=>{const r=[xy.x+x,xy.y+y,xy.x+x+w,xy.y+y+20];if(r[0]<2||r[1]<2||r[2]>size.x-2||r[3]>size.y-2||collides(r))return false;occupied.push(r);return true;});
   if(!offset)continue;
   L.marker(p.point,{interactive:false,keyboard:false,zIndexOffset:900,icon:L.divIcon({className:'planning-place-label',html:esc(name),iconSize:[w,20],iconAnchor:[-offset[0],-offset[1]]})}).addTo(labelGroup);
  }
  leaderGroup.clearLayers();
  const visiblePorts=[];
  for(const {p,m} of portMarkers){
   // Rehearsal portages are the primary interaction: never suppress their
   // candidate endpoints because nearby place labels happen to collide.
   let show=zoom>=(coastalRehearsal?8:12)&&visible(p.point);
   if(show&&!coastalRehearsal){const xy=map.latLngToContainerPoint(p.point),r=[xy.x-13,xy.y-13,xy.x+13,xy.y+13];show=!collides(r)||zoom>=14;if(show)occupied.push(r);}
   if(show){visiblePorts.push({p,m,screen:map.latLngToContainerPoint(p.point)});if(!portGroup.hasLayer(m))portGroup.addLayer(m);}
   else{m.setLatLng(p.point);if(portGroup.hasLayer(m))portGroup.removeLayer(m);}
  }
  if(coastalRehearsal){
   const remaining=new Set(visiblePorts);
   while(remaining.size){
    const seed=remaining.values().next().value;remaining.delete(seed);
    const cluster=[seed];let expanded=true;
    while(expanded){
     expanded=false;
     for(const item of [...remaining]){
      if(cluster.some(other=>Math.hypot(item.screen.x-other.screen.x,item.screen.y-other.screen.y)<34)){
       cluster.push(item);remaining.delete(item);expanded=true;
      }
     }
    }
    if(cluster.length===1){seed.m.setLatLng(seed.p.point);continue;}
    const center=L.point(cluster.reduce((sum,x)=>sum+x.screen.x,0)/cluster.length,cluster.reduce((sum,x)=>sum+x.screen.y,0)/cluster.length);
    const radius=Math.max(22,Math.min(32,14+cluster.length*4));
    cluster.forEach((item,index)=>{
     const angle=-Math.PI/2+index*2*Math.PI/cluster.length;
     const target=L.point(Math.min(size.x-20,Math.max(20,center.x+Math.cos(angle)*radius)),Math.min(size.y-20,Math.max(20,center.y+Math.sin(angle)*radius)));
     const display=map.containerPointToLatLng(target);
     item.m.setLatLng(display);
     L.polyline([item.p.point,display],{color:'#946b35',weight:1,dashArray:'2 3',opacity:.85,interactive:false,className:'planning-portage-leader'}).addTo(leaderGroup);
    });
   }
  }else for(const item of visiblePorts)item.m.setLatLng(item.p.point);
 }
 map.on('zoomend moveend resize',labels);labels();
 return {dispose(){map.off('zoomend moveend resize',labels);}};
}
export function renderDayRoutes(L,layer,trip,colors,focus,actions={}){
 layer.clearLayers();
 const selected=Number.isInteger(focus)?focus:trip.finished?-1:trip.days.length-1;
 const indexes=trip.days.map((_,i)=>i).sort((a,b)=>Number(a===selected)-Number(b===selected));
 for(const i of indexes){
  const day=trip.days[i],active=i===selected,muted=selected>=0&&!active,color=colors[i%colors.length];
  for(const leg of day.legs){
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
