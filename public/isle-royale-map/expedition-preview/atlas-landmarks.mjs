// Reference labels are not surveyed landing coordinates or routing waypoints.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ferry=new Set(['Rock Harbor','Windigo','McCargoe Cove','Belle Isle','Daisy Farm','Chippewa Harbor','Malone Bay']);
const core=new Set(['West Chickenbone','Lake Richie Canoe','Intermediate Lake','Wood Lake','Lake Whittlesey','McCargoe Cove','Chippewa Harbor']);
const overview=new Set(['Windigo','Rock Harbor','McCargoe Cove','Chippewa Harbor','Malone Bay','Todd Harbor','Siskiwit Bay']);
const lakeOverview=new Set(['Siskiwit Lake','Chickenbone Lake','Lake Richie']);
const tent='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 16 10 3l8 13H2Zm8-7-4 7h8l-4-7Z" fill="currentColor"/></svg>';
const dock='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v12M7 5h6M3 10c0 5 3 7 7 8 4-1 7-3 7-8M3 10l-1 3m15-3 1 3" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="2.5" r="1.5" fill="none" stroke="currentColor"/></svg>';
export async function installLandmarks(L,map,{panel,landmarkState,toggle,directory}){
 const [ref,official]=await Promise.all([fetch('./atlas-reference.json').then(r=>{if(!r.ok)throw Error('Facility references unavailable');return r.json();}),fetch('../data/official-portages-2026.json').then(r=>{if(!r.ok)throw Error('Portage directory unavailable');return r.json();})]);
 if(ref.schemaVersion!==1||!Array.isArray(ref.points)||ref.points.length!==38||!Array.isArray(official.portages)||official.portages.length!==16)throw Error('Invalid atlas reference inventory');
 const pane=map.createPane('atlasReferencePane');pane.style.zIndex=390;
 const layer=L.layerGroup().addTo(map),entries=[];
 let networkNames=new Set(),enabled=true;
 function detail(title,description){
  panel.replaceChildren();const name=document.createElement('strong');name.textContent=title;const body=document.createElement('p');body.textContent=description;panel.append(name,body);panel.hidden=false;
 }
 function marker(p){
  const gateway=p.kind==='gateway'||ferry.has(p.name);
  const label=escape(p.name);
  const m=L.marker(p.point,{pane:'atlasReferencePane',keyboard:true,interactive:true,bubblingMouseEvents:false,title:p.name,icon:L.divIcon({className:'atlas-landmark '+(gateway?'gateway':'camp'),html:gateway?dock:tent,iconSize:[22,22],iconAnchor:[11,11]}),zIndexOffset:gateway?60:20});
  m.bindTooltip(label,{direction:'right',offset:[11,0],className:'atlas-name',permanent:false,opacity:1});
  m.on('click',()=>{detail(p.name,(p.kind==='gateway'?'Visitor gateway reference.': 'NPS campground reference.')+(gateway?' Ferry service may be available by advance arrangement; confirm operator stops and schedule.':'')+' Reference position, not a verified landing.');if(map.getZoom()<12)map.setView(p.point,12,{animate:false});});
  return m;
 }
 for(const p of ref.points){
  if(!Number.isInteger(p.id)||typeof p.name!=='string'||!Array.isArray(p.point)||p.point.length!==2||!p.point.every(Number.isFinite))throw Error('Invalid reference');
  // Rock Harbor gateway and campground nearly overlap. Keep both in inventory,
  // choose gateway at overview scale and avoid double marker at detailed scale.
  if(p.kind==='camp'&&p.name==='Rock Harbor')continue;
  entries.push({name:p.name,kind:p.kind,point:p.point,marker:marker(p),priority:p.kind==='gateway'?100:ferry.has(p.name)?90:core.has(p.name)?70:20});
 }
 // The published endpoint anchors are approximate named-area labels only.
 for(const a of Object.values(official.endpoint_anchors??{})){
  if(a.role?.includes('centroid')&&Number.isFinite(a.lat)&&Number.isFinite(a.lng)&&typeof a.label==='string'){
   const name=a.label,point=[a.lat,a.lng],m=L.marker(point,{pane:'atlasReferencePane',interactive:false,keyboard:false,icon:L.divIcon({className:'atlas-water-label',html:escape(name),iconSize:[108,20],iconAnchor:[54,10]})});
   entries.push({name,point,kind:'water',marker:m,priority:lakeOverview.has(name)?65:10});
  }
 }
 function render(){
  layer.clearLayers();if(!enabled)return;
  const zoom=map.getZoom(),size=map.getSize(),bounds=map.getBounds().pad(-.02),occupied=[];
  const eligible=entries.filter(e=>bounds.contains(e.point)&&!networkNames.has(e.name)&&(zoom>=11||e.kind==='gateway'||overview.has(e.name)||(e.kind==='water'&&lakeOverview.has(e.name))));
  for(const e of eligible.sort((a,b)=>b.priority-a.priority||a.name.localeCompare(b.name))){
   const p=map.latLngToContainerPoint(e.point),w=e.kind==='water'?108:24,h=24,rect=[p.x-w/2,p.y-h/2,p.x+w/2,p.y+h/2];
   if(occupied.some(b=>rect[0]<b[2]+3&&rect[2]>b[0]-3&&rect[1]<b[3]+3&&rect[3]>b[1]-3))continue;
   occupied.push(rect);layer.addLayer(e.marker);
   if(e.kind!=='water'&&(e.kind==='gateway'||((zoom>=12&&core.has(e.name))||overview.has(e.name)))){
    const tw=Math.min(130,e.name.length*6+20),t=[p.x+11,p.y-10,p.x+11+tw,p.y+10];
    if(t[2]<size.x-5&&!occupied.slice(0,-1).some(b=>t[0]<b[2]+3&&t[2]>b[0]-3&&t[1]<b[3]+3&&t[3]>b[1]-3)){
     occupied.push(t);e.marker.openTooltip();
    }
   }
  }
  landmarkState.textContent='36 campground references · 16 official portages';landmarkState.dataset.state='ready';
 }
 // Official carry list has real published lengths, but no fabricated line or midpoint.
 for(const p of official.portages){
  const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.textContent='P'+p.number+' · '+p.from+' → '+p.to+' · '+Number(p.distance_miles).toFixed(1)+' mi';
  button.onclick=()=>{const a=Object.values(official.endpoint_anchors).find(a=>a.label===p.from),b=Object.values(official.endpoint_anchors).find(a=>a.label===p.to);if(a&&b)map.fitBounds([[a.lat,a.lng],[b.lat,b.lng]],{padding:[45,45],maxZoom:13,animate:false});detail('Portage '+p.number+' · '+Number(p.distance_miles).toFixed(1)+' mi',p.from+' to '+p.to+'. Official NPS published distance; map labels are approximate waterbody references, not portage landings.');};row.append(button);directory.append(row);
 }
 toggle.addEventListener('click',()=>{enabled=!enabled;toggle.setAttribute('aria-pressed',String(enabled));render();});
 map.on('zoomend moveend resize',render);render();
 return {setNetwork(network){networkNames=new Set([...network.places.values()].map(p=>p.name.replace(/ \(candidate\)$/,'' ).replace(/ area$/,'')));render();}};
}
