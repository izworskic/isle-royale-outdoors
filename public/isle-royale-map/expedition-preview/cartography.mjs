// Display cartography is deliberately separate from reviewed routing geometry.
const national='https://basemap.nationalmap.gov/arcgis/rest/services/';
const credit='<a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">USGS The National Map</a>';
export const basemaps=Object.freeze({
 topo:{label:'Topographic',url:national+'USGSTopo/MapServer/tile/{z}/{y}/{x}',attribution:credit,maxNativeZoom:16},
 imagery:{label:'Aerial imagery',url:national+'USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',attribution:credit+' · historical orthoimagery',maxNativeZoom:16},
 standard:{label:'Standard',url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxNativeZoom:18}
});
export const islandBounds=[[47.84,-89.25],[48.20,-88.41]];
export function createAtlas(L,map,controls){
 let active=null,kind=null,generation=0,timer=null;
 function state(value,message){
  controls.state.dataset.state=value;controls.state.textContent=message;
  controls.state.hidden=value==='ready';controls.retry.hidden=!['partial','unavailable'].includes(value);
 }
 function select(name){
  const spec=basemaps[name];if(!spec)throw Error('Unknown map style');
  clearTimeout(timer);const token=++generation;
  if(active){active.off();map.removeLayer(active);}
  kind=name;let loaded=0,errors=0;
  const layer=L.tileLayer(spec.url,{attribution:spec.attribution,maxZoom:18,maxNativeZoom:spec.maxNativeZoom,keepBuffer:1,detectRetina:false,updateWhenIdle:true});
  active=layer;
  for(const el of controls.buttons)el.setAttribute('aria-pressed',String(el.dataset.basemap===name));
  controls.map.dataset.basemap=name;
  const isCurrent=()=>token===generation;
  const begin=()=>{if(!isCurrent())return;loaded=0;errors=0;state('loading','Loading '+spec.label.toLowerCase()+' map…');clearTimeout(timer);timer=setTimeout(()=>{if(isCurrent())state('unavailable','Map tiles are slow or unavailable. Try another map style.');},12000);};
  layer.on('loading',begin);
  layer.on('tileload',()=>{if(isCurrent())loaded++;});
  layer.on('tileerror',()=>{if(isCurrent())errors++;});
  layer.on('load',()=>{if(!isCurrent())return;clearTimeout(timer);if(loaded>0&&!errors)state('ready','Map tiles loaded');else state(loaded?'partial':'unavailable',loaded?'Some map tiles are missing. Try another map style.':'Map tiles unavailable. Try another map style.');});
  begin();layer.addTo(map);
 }
 const fitIsland=()=>map.fitBounds(islandBounds,{padding:[16,16],animate:false});
 for(const el of controls.buttons)el.addEventListener('click',()=>select(el.dataset.basemap));
 controls.island.addEventListener('click',fitIsland);
 controls.retry.addEventListener('click',()=>select(kind??'topo'));
 L.control.scale({position:'bottomleft',metric:true,imperial:true,maxWidth:110}).addTo(map);
 fitIsland();select('topo');
 return {select,fitIsland,get style(){return kind;}};
}
