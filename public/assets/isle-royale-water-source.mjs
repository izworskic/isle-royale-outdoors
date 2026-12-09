// Candidate data only; no automatically acquired geometry is certified for release.
export const NHD='https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/12';
export const MI_NHD='https://gisp.mcgi.state.mi.us/maps/rest/services/BaseMap/StreetMap/MapServer/2';
export const TRAILS='https://services1.arcgis.com/XBhYkoXKJCRHbe7M/arcgis/rest/services/Isle_Royale_WFL1/FeatureServer/1';
export const corridor=Object.freeze([-88.83,47.97,-88.62,48.11]);
export function queryURL(base,{water=false,format='geojson'}={}){
 if(!water)return base+'/query?'+new URLSearchParams({where:'1=1',outFields:'*',returnGeometry:'true',outSR:'4326',f:'geojson',resultRecordCount:'2000'});
 const mi=base===MI_NHD;
 const p=new URLSearchParams({where:water?(mi?'FType = 390':'FTYPE = 390'):'1=1',geometry:corridor.join(','),geometryType:'esriGeometryEnvelope',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outSR:'4326',returnGeometry:'true',outFields:water?(mi?'OBJECTID,Permanent_Identifier,GNIS_Name,FCode,FDate,Resolution':'OBJECTID,PERMANENT_IDENTIFIER,GNIS_NAME,FCODE,FDATE,RESOLUTION'):'OBJECTID_1,MAPLABEL,TRLALTNAME,OPENTOPUBL,TRLUSE',f:format,resultRecordCount:mi?'1000':'2000'});
 return base+'/query?'+p;
}
export async function getJSON(url,{fetcher=fetch,timeout=30000}={}){
 const res=await fetcher(url,{signal:AbortSignal.timeout(timeout)});
 if(!res.ok)throw Error('Source HTTP '+res.status);
 const raw=await res.text();if(raw.length>15000000)throw Error('Source size limit exceeded');
 const data=JSON.parse(raw);if(data.error)throw Error('Source error '+data.error.code+': '+String(data.error.message).slice(0,200)+' '+(data.error.details??[]).join(' ').slice(0,300));if(data.exceededTransferLimit||data.properties?.exceededTransferLimit)throw Error('Source query incomplete');
 return data;
}
const valid=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[0]>=-89.5&&p[0]<=-88&&p[1]>=47.7&&p[1]<=48.4;
export function candidates(data,source=NHD){
 if(data?.type!=='FeatureCollection'||!Array.isArray(data.features)||!data.features.length||data.features.length>=2000||data.exceededTransferLimit||data.properties?.exceededTransferLimit)throw Error('Incomplete waterbody response');
 const out=[];
 for(const f of data.features){
  const p=Object.fromEntries(Object.entries(f.properties??{}).map(([k,v])=>[k.toUpperCase(),v])),g=f.geometry;if(!g||!['Polygon','MultiPolygon'].includes(g.type))continue;
  if(typeof p.GNIS_NAME!=='string'||!p.GNIS_NAME.trim()||/superior/i.test(p.GNIS_NAME)||![39000,39004,39009,39010,39011,39012].includes(Number(p.FCODE)))continue;
  const polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  for(const [i,rings] of polygons.entries()){
   if(!rings.length||rings.some(r=>r.length<4||!r.every(valid)||r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1]))continue;
   if(rings.reduce((n,r)=>n+r.length,0)>50000)continue;
   const id=p.PERMANENT_IDENTIFIER??p.OBJECTID;
   if(id===null||id===undefined)continue;
   out.push({id:String(id)+':'+i,name:p.GNIS_NAME,rings:rings.map(r=>r.map(v=>[v[0],v[1]])),source,sourceDate:p.FDATE??null,resolution:p.RESOLUTION??null,review:'candidate-not-reviewed'});
  }
 }
 if(!out.length)throw Error('No usable named inland waterbody candidates');
 return out;
}
const UTM_A=6378137,UTM_E2=0.0066943799901413165,UTM_EP2=UTM_E2/(1-UTM_E2),UTM_K=.9996,UTM_LON0=-87*Math.PI/180;
function utm16Forward(p){
 const lon=p[0]*Math.PI/180,lat=p[1]*Math.PI/180;
 if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(p[1])>84||p[0]<-90||p[0]>-84)throw Error('Coordinate outside EPSG:32616 domain');
 const sin=Math.sin(lat),cos=Math.cos(lat),tan=Math.tan(lat),n=UTM_A/Math.sqrt(1-UTM_E2*sin*sin),t=tan*tan,c=UTM_EP2*cos*cos,a=cos*(lon-UTM_LON0),e4=UTM_E2*UTM_E2,e6=e4*UTM_E2;
 const m=UTM_A*((1-UTM_E2/4-3*e4/64-5*e6/256)*lat-(3*UTM_E2/8+3*e4/32+45*e6/1024)*Math.sin(2*lat)+(15*e4/256+45*e6/1024)*Math.sin(4*lat)-(35*e6/3072)*Math.sin(6*lat));
 const x=500000+UTM_K*n*(a+(1-t+c)*a**3/6+(5-18*t+t*t+72*c-58*UTM_EP2)*a**5/120);
 const y=UTM_K*(m+n*tan*(a*a/2+(5-t+9*c+4*c*c)*a**4/24+(61-58*t+t*t+600*c-330*UTM_EP2)*a**6/720));
 return [x,y];
}
function utm16Inverse(p){
 const x=p[0]-500000,y=p[1]/UTM_K,e4=UTM_E2*UTM_E2,e6=e4*UTM_E2;
 const m=y,mu=m/(UTM_A*(1-UTM_E2/4-3*e4/64-5*e6/256)),root=Math.sqrt(1-UTM_E2),e1=(1-root)/(1+root);
 const phi1=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu);
 const sin=Math.sin(phi1),cos=Math.cos(phi1),tan=Math.tan(phi1),n=UTM_A/Math.sqrt(1-UTM_E2*sin*sin),t=tan*tan,c=UTM_EP2*cos*cos,r=UTM_A*(1-UTM_E2)/Math.pow(1-UTM_E2*sin*sin,1.5),d=x/(n*UTM_K);
 const lat=phi1-(n*tan/r)*(d*d/2-(5+3*t+10*c-4*c*c-9*UTM_EP2)*d**4/24+(61+90*t+298*c+45*t*t-252*UTM_EP2-3*c*c)*d**6/720);
 const lon=UTM_LON0+(d-(1+2*t+c)*d**3/6+(5-2*c+28*t-3*c*c+8*UTM_EP2+24*t*t)*d**5/120)/cos;
 return [lon*180/Math.PI,lat*180/Math.PI];
}
// Local equirectangular approximation, appropriate only for small inland-lake preview distances.
// Final reporting uses spherical haversine over geographic vertices; offshore/whole-island route
// compilation requires a reviewed metric CRS and topology.
export function projection(candidate){
 if(candidate?.coordinateSystem==='EPSG:32616')return {forward:utm16Forward,inverse:utm16Inverse};
 const ring=candidate.rings[0],lon=ring[0][0],lat=ring[0][1],k=Math.PI/180*6371008.8,x=k*Math.cos(lat*Math.PI/180);
 return {forward:p=>[(p[0]-lon)*x,(p[1]-lat)*k],inverse:p=>[p[0]/x+lon,p[1]/k+lat]};
}
export function distanceMiles(a,b){
 const r=Math.PI/180,dy=(b[1]-a[1])*r,dx=(b[0]-a[0])*r,h=Math.sin(dy/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dx/2)**2;
 return 2*6371008.8*Math.asin(Math.sqrt(Math.min(1,h)))/1609.344;
}
export function maskFor(candidate){
 const p=projection(candidate);
 if(candidate?.coordinateSystem==='EPSG:32616'&&Array.isArray(candidate.polygons)){
  return {projection:p,mask:{schemaVersion:1,units:'meters',revision:candidate.revision,evidenceId:candidate.evidenceId,polygons:candidate.polygons,artificialEdges:candidate.artificialEdges??[]}};
 }
 return {projection:p,mask:{schemaVersion:1,units:'meters',revision:candidate.id,evidenceId:candidate.source+'#'+candidate.id,rings:candidate.rings.map(r=>r.map(p.forward))}};
}

export async function loadWaterCandidates({fetcher=fetch,timeout=20000}={}){
 const errors=[];for(const source of [NHD,MI_NHD])try{const url=queryURL(source,{water:true}),raw=await getJSON(url,{fetcher,timeout});return {source,url,raw,rows:candidates(raw,source),errors};}catch(e){errors.push({source,message:e.message});}
 throw Error(errors.map(x=>x.source+': '+x.message).join('; '));
}
