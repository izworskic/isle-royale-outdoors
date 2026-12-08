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
 let active=null,kind=null,generation=0,timer=null,refreshTimer=null;
 function state(value,message){
  controls.state.dataset.state=value;controls.state.textContent=message;
  controls.state.hidden=value==='ready';controls.retry.hidden=!['partial','unavailable'].includes(value);
 }
 function select(name){
  const spec=basemaps[name];if(!spec)throw Error('Unknown map style');
  clearTimeout(timer);clearTimeout(refreshTimer);const token=++generation;
  // Leaflet owns remove listeners for attribution and map event cleanup.
  // Removing listeners before removing the layer leaks those map listeners.
  if(active){map.removeLayer(active);active.off();}
  kind=name;
  const layer=L.tileLayer(spec.url,{attribution:spec.attribution,maxZoom:18,maxNativeZoom:spec.maxNativeZoom,keepBuffer:1,detectRetina:false,updateWhenIdle:true});
  active=layer;
  for(const el of controls.buttons)el.setAttribute('aria-pressed',String(el.dataset.basemap===name));
  controls.map.dataset.basemap=name;
  const isCurrent=()=>token===generation;
  const visibleCoverage=()=>{
   const container=layer.getContainer(),b=controls.map.getBoundingClientRect();
   if(!container||!b.width||!b.height)return 0;
   const rects=[...container.querySelectorAll('img.leaflet-tile-loaded')].filter(i=>i.complete&&i.naturalWidth>0&&i.naturalHeight>0).map(i=>i.getBoundingClientRect()).map(t=>[Math.max(t.left,b.left),Math.max(t.top,b.top),Math.min(t.right,b.right),Math.min(t.bottom,b.bottom)]).filter(t=>t[2]>t[0]&&t[3]>t[1]);
   // Union coverage, not a sum of overlapping tiles during zoom transitions.
   const xs=[...new Set(rects.flatMap(t=>[t[0],t[2]]))].sort((a,b)=>a-b);let area=0;
   for(let i=1;i<xs.length;i++){const x=(xs[i-1]+xs[i])/2,ys=rects.filter(t=>t[0]<=x&&t[2]>=x).map(t=>[t[1],t[3]]).sort((a,b)=>a[0]-b[0]);let top=-Infinity,length=0;
    for(const [a,z] of ys){length+=Math.max(0,z-Math.max(a,top));top=Math.max(top,z);}
    area+=(xs[i]-xs[i-1])*length;
   }return area/(b.width*b.height);
  };
  const refresh=()=>{if(!isCurrent())return;clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{
   if(!isCurrent())return;const coverage=visibleCoverage();
   controls.state.dataset.coverage=coverage.toFixed(3);
   if(coverage>=.99&&!layer.isLoading()){clearTimeout(timer);state('ready','Map tiles loaded');}
   else if(!layer.isLoading())state(coverage>0?'partial':'unavailable',coverage>0?'Some map tiles are missing. Try another map style.':'Map tiles unavailable. Try another map style.');
  },300);};
  const begin=()=>{if(!isCurrent())return;state('loading','Loading '+spec.label.toLowerCase()+' map…');clearTimeout(timer);timer=setTimeout(()=>{if(isCurrent())state('unavailable','Map tiles are slow or unavailable. Try another map style.');},12000);};
  layer.on('loading',begin);
  layer.on('tileload',()=>{if(isCurrent())refresh();});
  layer.on('tileerror',()=>{if(isCurrent())refresh();});
  layer.on('load',()=>{if(!isCurrent())return;clearTimeout(timer);refresh();});
  layer.on('add',refresh);layer.on('remove',()=>{clearTimeout(refreshTimer);});
  if(controls.refreshMap)map.off('moveend zoomend resize',controls.refreshMap);controls.refreshMap=refresh;map.on('moveend zoomend resize',refresh);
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
