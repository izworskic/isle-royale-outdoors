// Display only compiler-provided places and approach coordinates. No new geometry.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tent='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 16 10 3l8 13H2Zm8-7-4 7h8l-4-7Z" fill="currentColor"/></svg>';
const anchor='<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="3" r="2" fill="none" stroke="currentColor"/><path d="M10 5v12M6 8h8M3 11c0 4 3 6 7 7 4-1 7-3 7-7" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
export function drawPlanningPlaces(L,map,group,network,{onPlace,onPortage}){
 const labelGroup=L.layerGroup().addTo(group),portGroup=L.layerGroup().addTo(group);
 const places=[];
 for(const p of network.places.values()){
  const candidate=network.rehearsal,icon=L.divIcon({className:'planning-place '+(p.kind==='campground'?'camp':'dock')+(candidate?' candidate':''),html:p.kind==='campground'?tent:anchor,iconSize:[28,28],iconAnchor:[14,14]});
  const m=L.marker(p.point,{icon,keyboard:true,title:p.name,alt:p.name,bubblingMouseEvents:false,zIndexOffset:1000}).addTo(group);
  const el=m.getElement();el.setAttribute('data-place-id',p.id);el.setAttribute('role','button');el.setAttribute('aria-label',p.name+(candidate?', unverified access':''));
  m.on('click',()=>onPlace(p));places.push({p,m});
 }
 function labels(){
  if(!map.hasLayer(group))return;
  labelGroup.clearLayers();portGroup.clearLayers();const occupied=[];
  const size=map.getSize(),zoom=map.getZoom();
  const visible=point=>map.getBounds().pad(-.015).contains(point);
  const collides=r=>occupied.some(b=>r[0]<b[2]+3&&r[2]>b[0]-3&&r[1]<b[3]+3&&r[3]>b[1]-3);
  for(const {p} of places.filter(({p})=>visible(p.point))){
   const xy=map.latLngToContainerPoint(p.point);occupied.push([xy.x-15,xy.y-15,xy.x+15,xy.y+15]);
  }
  for(const {p} of places.filter(({p})=>visible(p.point)).sort((a,b)=>Number(b.p.kind!=='campground')-Number(a.p.kind!=='campground')||a.p.name.localeCompare(b.p.name))){
   const xy=map.latLngToContainerPoint(p.point),name=p.name.replace(/ \(candidate\)$/,'').replace(/ area$/,''),w=Math.min(150,name.length*6.5+14);
   const choices=[[16,-10],[-w-16,-10],[-w/2,17],[-w/2,-37]];
   const offset=choices.find(([x,y])=>{const r=[xy.x+x,xy.y+y,xy.x+x+w,xy.y+y+20];if(r[0]<2||r[1]<2||r[2]>size.x-2||r[3]>size.y-2||collides(r))return false;occupied.push(r);return true;});
   if(!offset)continue;
   L.marker(p.point,{interactive:false,keyboard:false,zIndexOffset:900,icon:L.divIcon({className:'planning-place-label',html:esc(name),iconSize:[w,20],iconAnchor:[-offset[0],-offset[1]]})}).addTo(labelGroup);
  }
  if(zoom<12)return;
  for(const port of network.ports.values())for(const side of ['entry','exit']){
   const p=port[side];if(!visible(p.point))continue;
   const xy=map.latLngToContainerPoint(p.point),r=[xy.x-13,xy.y-13,xy.x+13,xy.y+13];
   if(collides(r)&&zoom<14)continue;
   occupied.push(r);
   const title='Portage '+port.number+' · '+network.waters.get(p.waterId).name+(network.rehearsal?' · candidate approach':' · entrance');
   const m=L.marker(p.point,{keyboard:true,title,alt:title,bubblingMouseEvents:false,zIndexOffset:500,icon:L.divIcon({className:'planning-carry'+(network.rehearsal?' candidate':''),html:'P'+port.number,iconSize:[27,24],iconAnchor:[13,12]})}).addTo(portGroup);
   const el=m.getElement();el.setAttribute('data-portage-id',port.officialPortageId);el.setAttribute('data-side',side);el.setAttribute('role','button');el.setAttribute('aria-label',title);
   m.on('click',()=>onPortage(port,side,m));
  }
 }
 map.on('zoomend moveend resize',labels);labels();
 return {dispose(){map.off('zoomend moveend resize',labels);}};
}
export function renderDayRoutes(L,layer,trip,colors,focus){
 layer.clearLayers();
 const selected=Number.isInteger(focus)?focus:trip.finished?-1:trip.days.length-1;
 const indexes=trip.days.map((_,i)=>i).sort((a,b)=>Number(a===selected)-Number(b===selected));
 for(const i of indexes){
  const day=trip.days[i],active=i===selected,muted=selected>=0&&!active,color=colors[i%colors.length];
  for(const leg of day.legs){
   const dash=leg.mode==='portage'?'7 5':null;
   L.polyline(leg.geometry,{color:'#fffdf5',weight:active?10:6,opacity:muted?.65:.95,dashArray:dash,interactive:false}).addTo(layer);
   const line=L.polyline(leg.geometry,{color,weight:active?6:muted?3:4,opacity:muted?.52:1,dashArray:dash,interactive:false}).addTo(layer);
   line.getElement()?.setAttribute('data-route-day',String(i+1));line.getElement()?.setAttribute('data-route-emphasis',active?'active':muted?'muted':'overview');
  }
  for(const w of day.waypoints)L.circleMarker(w.point,{radius:active?6:4,color:'#fff',weight:2,fillColor:color,fillOpacity:muted?.55:1,interactive:false}).addTo(layer);
 }
 return selected;
}
