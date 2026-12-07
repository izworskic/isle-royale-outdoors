import {NHD,queryURL,getJSON,candidates,maskFor,distanceMiles} from '../../assets/isle-royale-water-source.mjs';
import {compileWaterMask} from '../../assets/isle-royale-shore-routing.mjs';
const $=id=>document.getElementById(id),say=s=>$('status').textContent=s;
let map,lakes=[],active,projection,mask,worker,seq=0,pending=null,loaded=false,points=[],legs=[],polygon,routeLayer;
const ll=p=>[p[1],p[0]];
function resetWorker(){
 worker?.terminate();pending=null;loaded=false;seq++;
 if(!active)return;
 worker=new Worker(new URL('../../assets/isle-royale-expedition-worker.mjs',import.meta.url),{type:'module'});
 const id=String(++seq);pending={id,kind:'load'};
 worker.onmessage=({data:r})=>{
  if(!pending||r.id!==pending.id)return;
  const request=pending;pending=null;
  if(request.kind==='load'){loaded=r.status==='loaded-water';say(loaded?'Click a point inside the lake to begin or continue.':'Water mask could not be loaded.');render();return;}
  if(r.status==='ok'&&r.revision===active.id&&Array.isArray(r.geometry)&&r.geometry.length>=2){
   const xy=r.geometry;
   if(!xy.every((p,i)=>!i||mask.clear(xy[i-1],p))||Math.hypot(xy[0][0]-request.from[0],xy[0][1]-request.from[1])>1e-6||Math.hypot(xy.at(-1)[0]-request.to[0],xy.at(-1)[1]-request.to[1])>1e-6){say('Route failed geometry verification. Your previous route is unchanged.');render();return;}
   const geo=xy.map(projection.inverse),miles=geo.reduce((n,p,i)=>n+(i?distanceMiles(geo[i-1],p):0),0);
   legs.push({geo,miles});points.push(request.destination);say('Waypoint added. Click another water location to extend.');
  }else say('No route at this resolution or search budget. Your previous route is unchanged.');
  render();
 };
 worker.onerror=()=>{pending=null;loaded=false;worker.terminate();say('Routing worker unavailable; previous route retained. Select the lake again to retry.');render();};
 worker.postMessage({id,type:'load-water',mask:maskFor(active).mask});render();
}
function render(){
 if(routeLayer){routeLayer.clearLayers();for(const l of legs)L.polyline(l.geo.map(ll),{color:'#176c93',weight:4}).addTo(routeLayer);
 for(const [i,p] of points.entries())L.circleMarker(ll(p),{radius:i===0?7:5,color:'#fff',weight:2,fillColor:'#176c93',fillOpacity:1}).bindTooltip('Waypoint '+(i+1)).addTo(routeLayer);}
 const miles=legs.reduce((n,l)=>n+l.miles,0),speed=Number($('speed').value);
 $('distance').textContent=miles.toFixed(2)+' mi';$('time').textContent=speed>=.5&&speed<=6?Math.round(miles/speed*60)+' min paddling':'Enter a speed from 0.5 to 6 mph';
 $('waypoints').replaceChildren(...points.map((p,i)=>{const e=document.createElement('li');e.textContent=i===0?'Start':('Waypoint '+(i+1)+' · '+legs[i-1].miles.toFixed(2)+' mi');return e;}));
 $('undo').disabled=!points.length||!!pending;$('clear').disabled=!points.length||!!pending;$('cancel').disabled=pending?.kind!=='route';
}
function choose(){
 active=lakes.find(x=>x.id===$('lake').value);if(!active)return;
 points=[];legs=[];if(polygon)polygon.remove();
 const c=maskFor(active);projection=c.projection;mask=compileWaterMask(c.mask);
 polygon=L.polygon(active.rings.map(r=>r.map(ll)),{color:'#187083',weight:2,fillColor:'#8bc5d3',fillOpacity:.35,interactive:false}).addTo(map);map.fitBounds(polygon.getBounds(),{padding:[20,20]});
 say('Preparing '+active.name+'…');resetWorker();
}
try{
 if(!window.L)throw Error('Map library unavailable');
 map=L.map('map',{scrollWheelZoom:false}).fitBounds([[47.97,-88.83],[48.11,-88.62]]);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:18}).addTo(map);routeLayer=L.layerGroup().addTo(map);
 lakes=candidates(await getJSON(queryURL(NHD,{water:true}))).sort((a,b)=>a.name.localeCompare(b.name));
 $('lake').replaceChildren(...lakes.map(x=>{const o=document.createElement('option');o.value=x.id;o.textContent=x.name;return o;}));$('lake').disabled=false;
 const richie=lakes.find(x=>/richie|ritchie/i.test(x.name));if(richie)$('lake').value=richie.id;
 $('lake').addEventListener('change',()=>{try{choose();}catch(e){say(e.message);}});
 map.on('click',({latlng})=>{
  if(!loaded||pending)return;
  const p=[latlng.lng,latlng.lat],xy=projection.forward(p);
  if(!mask.inside(xy)){say('Choose a point inside the mapped water, not on land or the boundary.');return;}
  if(!points.length){points.push(p);say('Start set. Click your next waypoint.');render();return;}
  const from=projection.forward(points.at(-1));if(Math.hypot(from[0]-xy[0],from[1]-xy[1])<1)return;
  const id=String(++seq);pending={id,kind:'route',destination:p,from,to:xy};say('Finding a water-only route…');
  worker.postMessage({id,type:'shore-route',revision:active.id,from,to:xy,options:{step:30,shoreWeight:Number($('preference').value),preferredShore:80,maxChecks:100000000,maxExpanded:20000}});render();
 });
 $('undo').onclick=()=>{points.pop();legs.pop();render();say(points.length?'Waypoint removed.':'Click a starting point.');};
 $('clear').onclick=()=>{points=[];legs=[];render();say('Click a starting point.');};
 $('cancel').onclick=()=>{resetWorker();say('Search cancelled. Previous route retained.');};
 $('speed').oninput=render;
 choose();
}catch(e){say('Candidate geometry unavailable: '+e.message+'. No route has been drawn.');}
