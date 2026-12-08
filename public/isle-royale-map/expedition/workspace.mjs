import {publishedPortages,hikingMatrix,hikingLeg,portageSequence,settings,itinerary} from '../../assets/isle-royale-expedition-engine.mjs';
const $=id=>document.getElementById(id), ids=['paddle','walk','hike','carries','handling'], key='isle-royale-expedition-notebook-v1';
let ports,matrix,inventory,poi,days=[],past=[],future=[],map,markers,ready=false;
const clone=x=>structuredClone(x), status=x=>$('status').textContent=x;
const prefs=()=>settings(Object.fromEntries(ids.map(k=>[k,$(k).valueAsNumber??Number($(k).value)])));
function readPrefs(){return settings(Object.fromEntries(ids.map(k=>[k,Number($(k).value)])));}
const currentMode=()=>$('mode').value;
const places=()=>currentMode()==='canoe'?[...new Set(ports.filter(p=>p.endpointBasis==='official-label').flatMap(p=>[p.from,p.to]))].sort():matrix.camps;
const node=(tag,content,cls)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;if(cls)n.className=cls;return n;};
const displayHours=h=>{const m=Math.round(h*60);return Math.floor(m/60)+'h '+m%60+'m';};
function choices(select,values,wanted){select.replaceChildren(...values.map(v=>{const o=node('option',v);o.value=v;return o;}));if(values.includes(wanted))select.value=wanted;}
function syncSelectors(){
 const all=places(),last=days.at(-1)?.to;
 const a=$('start').value,b=$('finish').value;
 choices($('start'),all,last??a);choices($('finish'),all,b===last?undefined:b);
 $('start').disabled=Boolean(last);$('mode').disabled=days.length>0;
 if($('finish').value===$('start').value&&all.length>1)$('finish').value=all.find(x=>x!==$('start').value);
}
function snapshot(){return clone(days);}
function edit(next){itinerary(next,readPrefs());past.push(snapshot());if(past.length>100)past.shift();future=[];days=next;syncSelectors();render();}
function history(source,target){if(!source.length)return;target.push(snapshot());days=source.pop();syncSelectors();render();}
function makeDay(rest){
 const from=$('start').value,to=rest?from:$('finish').value;
 if(!rest&&from===to){status('Select a different destination, or add a rest day.');return;}
 let legs=[];
 if(!rest){
  if(currentMode()==='hike'){const l=hikingLeg(matrix,from,to);if(!l){status('No published trail distance for this pair.');return;}legs=[l];}
  else {const r=portageSequence(ports,from,to,readPrefs());if(r.status!=='portages-only'){status('No published portage chain connects these waterbodies. No route has been invented.');return;}legs=r.legs;}
 }
 edit([...days,{from,to,legs}]);status(rest?'Rest day added.':currentMode()==='canoe'?'Portage sequence added. Enter your own water-distance estimates for complete time accounting.':'Published trail mileage added.');
}
function updateEstimate(day,leg,raw){
 const next=snapshot(),v=raw.trim()===''?null:Number(raw);
 if(v!==null&&(!Number.isFinite(v)||v<0||v>100)){status('Enter an estimate from 0 to 100 miles, or leave blank.');return;}
 next[day].legs[leg].miles=v;next[day].legs[leg].manual=v!==null;
 edit(next);status('Water estimate updated.');
}
function render(){
 if(!ready)return;
 let s,rows;try{s=readPrefs();rows=itinerary(days,s);}catch(e){status(e.message);return;}
 const frag=document.createDocumentFragment();
 let knownHours=0,unknown=0,paddled=0,carried=0,hiked=0;
 for(const [i,d] of rows.entries()){
  const card=node('article',undefined,'day');
  card.append(node('div','Day '+d.day+' · '+d.from+' → '+d.to,'day-title'));
  const m=d.metrics;knownHours+=m.hours;unknown+=m.unknownPaddle;paddled+=m.paddle;carried+=m.portage;hiked+=m.hike;
  card.append(node('p',d.legs.length?currentMode()==='hike'?m.hike.toFixed(1)+' mi · '+displayHours(m.hours):m.portage.toFixed(1)+' mi carry · '+m.walking.toFixed(1)+' mi walking · '+m.paddle.toFixed(1)+' mi entered paddle':'Rest day'));
  if(m.unknownPaddle)card.append(node('p','Known effort: '+displayHours(m.hours)+' + '+m.unknownPaddle+' unknown water legs','notice'));
  else if(m.manualPaddle)card.append(node('p','Estimated travel: '+displayHours(m.hours)+' (includes your water estimates)','muted'));
  if(d.legs.length){const detail=node('details'),summary=node('summary','Leg details'),list=node('ol',undefined,'legs');detail.append(summary,list);if(m.unknownPaddle)detail.open=true;
   for(const [j,l] of d.legs.entries()){
    const li=node('li');
    if(l.mode==='paddle'){
     const label=node('label','Paddle within '+l.from+' (your estimate, miles)');
     const input=node('input');input.type='number';input.min='0';input.max='100';input.step='.1';input.placeholder='Unknown';input.value=l.miles??'';input.addEventListener('change',()=>updateEstimate(i,j,input.value));label.append(input);li.append(label);
    }else if(l.mode==='portage')li.textContent=l.from+' → '+l.to+' · '+l.miles.toFixed(1)+' mi carry · '+(l.terrain||'Terrain not recorded');
    else li.textContent=l.from+' → '+l.to+' · '+l.miles.toFixed(1)+' mi (published NPS direct trail mileage)';
    list.append(li);
   }card.append(detail);
  }
  if(i===rows.length-1){const remove=node('button','Remove last day');remove.addEventListener('click',()=>edit(days.slice(0,-1)));card.append(remove);}
  frag.append(card);
 }
 $('trip').replaceChildren(frag);
 $('summary').textContent=rows.length?rows.length+' days · '+(currentMode()==='hike'?hiked.toFixed(1)+' trail mi':paddled.toFixed(1)+' entered paddle mi · '+carried.toFixed(1)+' carry mi')+' · '+displayHours(knownHours)+(unknown?' known effort + '+unknown+' unknown water legs':' estimated travel'):'No days added';
 $('undo').disabled=!past.length;$('redo').disabled=!future.length;for(const id of ['save','print','clear'])$(id).disabled=!rows.length;
 $('add').disabled=rows.length>=60;$('rest').disabled=rows.length>=60;
 if(map)renderMarkers();
}
function markerData(){
 if(currentMode()==='canoe')return Object.values(inventory.endpoint_anchors).filter(a=>places().includes(a.label)).map(a=>({name:a.label,lat:a.lat,lon:a.lng}));
 const aliases={'E. Chickenbone Lake':'Chickenbone E.','W. Chickenbone Lake':'Chickenbone W.','N. Lake Desor':'Desor N.','S. Lake Desor':'Desor S.'};
 return poi.points.filter(p=>p.layerTitle==='Campground').map(p=>({...p,name:aliases[p.name]??p.name})).filter(p=>matrix.camps.includes(p.name));
}
function renderMarkers(){
 markers.clearLayers();
 for(const p of markerData()){
  if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon))continue;
  const selected=days.some(d=>d.from===p.name||d.to===p.name)||$('finish').value===p.name;
  const marker=L.circleMarker([p.lat,p.lon],{radius:selected?8:6,color:selected?'#ffffff':'#254d3b',fillColor:selected?'#176b85':'#fffdf8',fillOpacity:1,weight:2});
  const title=node('span',p.name+' · orientation only');marker.bindTooltip(title);
  marker.on('click',()=>{if(!places().includes(p.name))return;$('finish').value=p.name;renderMarkers();status(p.name+' selected as next destination.');});marker.addTo(markers);
 }
}
function setupMap(){
 if(!window.L){$('map').hidden=true;$('map-error').hidden=false;return;}
 try{map=L.map('map',{scrollWheelZoom:false}).fitBounds([[47.79,-89.36],[48.33,-88.18]]);
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
 tiles.on('tileerror',()=>{$('map-error').hidden=false;});tiles.on('load',()=>{$('map-error').hidden=true;});tiles.addTo(map);markers=L.layerGroup().addTo(map);renderMarkers();
 }catch{map=null;$('map-error').hidden=false;}
}
function save(){
 try{localStorage.setItem(key,JSON.stringify({version:1,mode:currentMode(),prefs:readPrefs(),days}));$('restore').disabled=false;status('Trip saved on this device.');}catch{status('Could not save to this device.');}
}
function restore(){
 try{
  const raw=localStorage.getItem(key);if(!raw||raw.length>1000000)throw Error('Saved trip unavailable');
  const v=JSON.parse(raw);if(v.version!==1||!['canoe','hike'].includes(v.mode)||!Array.isArray(v.days))throw Error('Unsupported saved trip');
  const s=settings(v.prefs),safe=[];
  for(const d of v.days){
   if(d.from===d.to&&Array.isArray(d.legs)&&d.legs.length===0){const available=v.mode==='hike'?matrix.camps:ports.filter(p=>p.endpointBasis==='official-label').flatMap(p=>[p.from,p.to]);if(!available.includes(d.from))throw Error('Unknown waypoint');safe.push({from:d.from,to:d.to,legs:[]});continue;}
   if(v.mode==='hike'){const l=hikingLeg(matrix,d.from,d.to);if(!l||l.miles===0)throw Error('Unknown hiking leg');safe.push({from:d.from,to:d.to,legs:[l]});}
   else{const r=portageSequence(ports,d.from,d.to,s);if(r.status!=='portages-only'||!Array.isArray(d.legs)||r.legs.length!==d.legs.length)throw Error('Portage chain changed');for(const [i,l] of r.legs.entries()){const old=d.legs[i];if(old.from!==l.from||old.to!==l.to||old.mode!==l.mode||(l.mode==='portage'&&old.id!==l.id))throw Error('Portage chain changed');if(l.mode==='paddle'&&old.miles!==null){if(!Number.isFinite(old.miles)||old.miles<0||old.miles>100)throw Error('Invalid distance');l.miles=old.miles;l.manual=true;}}safe.push({from:d.from,to:d.to,legs:r.legs});}
  }
  itinerary(safe,s);$('mode').value=v.mode;for(const id of ids)$(id).value=s[id];days=safe;past=[];future=[];syncSelectors();render();status('Saved trip restored.');
 }catch(e){status('Could not restore: '+e.message);}
}
async function load(name){const res=await fetch('../data/'+name);if(!res.ok)throw Error('Source table unavailable');return res.json();}
try{
 [inventory,poi]=await Promise.all([load('official-portages-2026.json'),load('poi-name-reference.json').catch(()=>({points:[]}))]);
 ports=publishedPortages(inventory);matrix=hikingMatrix(await load('isle-royale-trail-mileage-2026.json'));ready=true;
 syncSelectors();setupMap();render();status('Select a start and destination to begin.');
 for(const id of ids)$(id).addEventListener('change',render);
 $('mode').addEventListener('change',()=>{past=[];future=[];syncSelectors();render();});
 $('start').addEventListener('change',()=>{if(map)renderMarkers();});$('finish').addEventListener('change',()=>{if(map)renderMarkers();});
 $('add').addEventListener('click',()=>{try{makeDay(false);}catch(e){status(e.message);}});$('rest').addEventListener('click',()=>{try{makeDay(true);}catch(e){status(e.message);}});
 $('undo').addEventListener('click',()=>history(past,future));$('redo').addEventListener('click',()=>history(future,past));
 $('clear').addEventListener('click',()=>edit([]));$('save').addEventListener('click',save);$('restore').addEventListener('click',restore);$('print').addEventListener('click',()=>window.print());
 try{$('restore').disabled=!localStorage.getItem(key);}catch{}
}catch(e){status('Planning sources unavailable: '+e.message+'. The original map remains available.');}
