// Candidate data only; no automatically acquired geometry is certified for release.
export const NHD='https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/12';
export const TRAILS='https://services1.arcgis.com/XBhYkoXKJCRHbe7M/arcgis/rest/services/Isle_Royale_WFL1/FeatureServer/1';
export const corridor=Object.freeze([-88.83,47.97,-88.62,48.11]);
export function queryURL(base,{water=false,format='geojson'}={}){
 const p=new URLSearchParams({where:water?'FTYPE = 390':'1=1',geometry:corridor.join(','),geometryType:'esriGeometryEnvelope',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outSR:'4326',returnGeometry:'true',outFields:water?'OBJECTID,PERMANENT_IDENTIFIER,GNIS_NAME,FCODE,FDATE,RESOLUTION':'OBJECTID,MAPLABEL',f:format,resultRecordCount:'2000'});
 return base+'/query?'+p;
}
export async function getJSON(url,{fetcher=fetch,timeout=30000}={}){
 const res=await fetcher(url,{signal:AbortSignal.timeout(timeout)});
 if(!res.ok)throw Error('Source HTTP '+res.status);
 const raw=await res.text();if(raw.length>15000000)throw Error('Source size limit exceeded');
 const data=JSON.parse(raw);if(data.error||data.exceededTransferLimit||data.properties?.exceededTransferLimit)throw Error('Source query incomplete or failed');
 return data;
}
const valid=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[0]>=-89.5&&p[0]<=-88&&p[1]>=47.7&&p[1]<=48.4;
export function candidates(data){
 if(data?.type!=='FeatureCollection'||!Array.isArray(data.features)||!data.features.length||data.features.length>=2000||data.exceededTransferLimit||data.properties?.exceededTransferLimit)throw Error('Incomplete waterbody response');
 const out=[];
 for(const f of data.features){
  const p=f.properties??{},g=f.geometry;if(!g||!['Polygon','MultiPolygon'].includes(g.type))continue;
  if(typeof p.GNIS_NAME!=='string'||!p.GNIS_NAME.trim()||/superior/i.test(p.GNIS_NAME)||![39000,39004,39009,39010,39011,39012].includes(Number(p.FCODE)))continue;
  const polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  for(const [i,rings] of polygons.entries()){
   if(!rings.length||rings.some(r=>r.length<4||!r.every(valid)||r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1]))continue;
   if(rings.reduce((n,r)=>n+r.length,0)>50000)continue;
   const id=p.PERMANENT_IDENTIFIER??p.OBJECTID;
   if(id===null||id===undefined)continue;
   out.push({id:String(id)+':'+i,name:p.GNIS_NAME,rings:rings.map(r=>r.map(v=>[v[0],v[1]])),source:NHD,sourceDate:p.FDATE??null,resolution:p.RESOLUTION??null,review:'candidate-not-reviewed'});
  }
 }
 if(!out.length)throw Error('No usable named inland waterbody candidates');
 return out;
}
// Local equirectangular approximation, appropriate only for small inland-lake preview distances.
// Final reporting uses spherical haversine over geographic vertices; offshore/whole-island route
// compilation requires a reviewed metric CRS and topology.
export function projection(candidate){
 const ring=candidate.rings[0],lon=ring[0][0],lat=ring[0][1],k=Math.PI/180*6371008.8,x=k*Math.cos(lat*Math.PI/180);
 return {forward:p=>[(p[0]-lon)*x,(p[1]-lat)*k],inverse:p=>[p[0]/x+lon,p[1]/k+lat]};
}
export function distanceMiles(a,b){
 const r=Math.PI/180,dy=(b[1]-a[1])*r,dx=(b[0]-a[0])*r,h=Math.sin(dy/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dx/2)**2;
 return 2*6371008.8*Math.asin(Math.sqrt(Math.min(1,h)))/1609.344;
}
export function maskFor(candidate){
 const p=projection(candidate);
 return {projection:p,mask:{schemaVersion:1,units:'meters',revision:candidate.id,evidenceId:candidate.source+'#'+candidate.id,rings:candidate.rings.map(r=>r.map(p.forward))}};
}
