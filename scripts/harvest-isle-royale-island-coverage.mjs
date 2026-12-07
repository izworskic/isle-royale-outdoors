import {writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {NHD,queryURL,getJSON} from '../public/assets/isle-royale-water-source.mjs';
const dir=process.argv[2]??'routing-evidence';await mkdir(dir,{recursive:true});
const trails='https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0';
const regions=[{id:'west',bbox:[-89.28,47.81,-88.83,48.06]},{id:'central',bbox:[-88.86,47.92,-88.60,48.14]},{id:'east',bbox:[-88.64,48.06,-88.42,48.21]}];
const sha=s=>createHash('sha256').update(s).digest('hex');
function query(kind,bbox){
 const u=new URL(queryURL(kind==='water'?NHD:trails,{water:kind==='water'}));
 if(kind==='water')u.searchParams.set('where',"FTYPE = 390 AND (GNIS_NAME IS NULL OR GNIS_NAME <> 'Lake Superior')");
 u.searchParams.set('geometry',bbox.join(','));u.searchParams.set('geometryType','esriGeometryEnvelope');u.searchParams.set('inSR','4326');u.searchParams.set('spatialRel','esriSpatialRelIntersects');return u.toString();
}
function tiles([x,y,X,Y]){const a=(x+X)/2,b=(y+Y)/2;return [[x,y,a,b],[a,y,X,b],[x,b,a,Y],[a,b,X,Y]];}
async function acquire(kind,bbox,allowEmpty=false){
 const url=query(kind,bbox);let raw,last;
 for(let i=0;i<2;i++)try{raw=await getJSON(url,{timeout:20000});break;}catch(e){last=e;}
 if(!raw)throw last;
 if(raw.type!=='FeatureCollection'||!Array.isArray(raw.features)||(!allowEmpty&&!raw.features.length)||raw.features.length>=2000)throw Error('Empty or incomplete response');
 return {raw,receipt:{url,bounds:bbox,features:raw.features.length,sha256:sha(JSON.stringify(raw))}};
}
const tasks=regions.flatMap(region=>['water','trails'].map(kind=>({region,kind})));
const records=await Promise.all(tasks.map(async({region,kind})=>{
 const file=region.id+'-'+kind+'.json',url=query(kind,region.bbox),parts=[];let raw,initialError=null;
 try{
  // The central NHD request repeatedly returned HTTP 502. Query smaller complete
  // envelopes instead; every tile must succeed. Retain exact geometry and provenance.
  if(kind==='water'&&region.id==='central')initialError='central region proactively tiled after repeated upstream 502';
  else try{const r=await acquire(kind,region.bbox);raw=r.raw;parts.push(r.receipt);}catch(e){initialError=e.message;}
  if(!raw){
   const byId=new Map();
   for(const bbox of tiles(region.bbox)){
    const r=await acquire(kind,bbox,true);parts.push(r.receipt);
    for(const feature of r.raw.features){
     const p=feature.properties??{},id=p.PERMANENT_IDENTIFIER??p.FEATUREID??p.OBJECTID??feature.id;
     if(id===undefined||id===null)throw Error('Missing source feature identity');
     const k=String(id),s=JSON.stringify(feature),old=byId.get(k);
     if(old&&JSON.stringify(old.geometry)!==JSON.stringify(feature.geometry))throw Error('Conflicting source geometry across tiles '+k);
     if(!old)byId.set(k,JSON.parse(s));
    }
   }
   if(!byId.size)throw Error('Empty region after complete tile acquisition');
   raw={type:'FeatureCollection',features:[...byId.values()]};
  }
  const data=JSON.stringify(raw);await writeFile(dir+'/'+file,data);
  return {region:region.id,kind,file,bounds:region.bbox,url,status:'acquired-candidate',strategy:parts.length>1?'complete-tiles':'whole-region',initialError,parts,features:raw.features.length,sha256:sha(data),bytes:Buffer.byteLength(data)};
 }catch(e){return {region:region.id,kind,bounds:region.bbox,url,status:'unavailable',initialError,parts,error:e.message};}
}));
const receipt={status:'candidate-only',retrievedAt:new Date().toISOString(),regions:records};
await writeFile(dir+'/island-coverage-receipt.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
if(records.some(r=>r.status!=='acquired-candidate'))process.exitCode=1;
