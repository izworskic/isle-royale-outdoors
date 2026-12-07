import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {NHD,queryURL,getJSON} from '../public/assets/isle-royale-water-source.mjs';
const dir=process.argv[2]??'routing-evidence';await mkdir(dir,{recursive:true});
const trails='https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0';
// Rectangles are acquisition limits only, never shorelines or landing coordinates.
const regions=[{id:'west',bbox:[-89.28,47.81,-88.83,48.06]},{id:'central',bbox:[-88.86,47.92,-88.60,48.14]},{id:'east',bbox:[-88.64,48.06,-88.42,48.21]}];
const tasks=regions.flatMap(region=>['water','trails'].map(kind=>({region,kind})));
const records=await Promise.all(tasks.map(async({region,kind})=>{
 const url=new URL(queryURL(kind==='water'?NHD:trails,{water:kind==='water'}));
 // The complete Lake Superior polygon is already retained in the corridor harvest.
 // Exclude this repeated multi-megabyte geometry from regional inland queries.
 if(kind==='water')url.searchParams.set('where',"FTYPE = 390 AND (GNIS_NAME IS NULL OR GNIS_NAME <> 'Lake Superior')");
 url.searchParams.set('geometry',region.bbox.join(','));
 url.searchParams.set('geometryType','esriGeometryEnvelope');url.searchParams.set('inSR','4326');
 url.searchParams.set('spatialRel','esriSpatialRelIntersects');
 const file=region.id+'-'+kind+'.json';
 try{
  let raw;try{raw=await getJSON(url.toString(),{timeout:25000});}catch(first){raw=await getJSON(url.toString(),{timeout:25000});}
  if(raw.type!=='FeatureCollection'||!Array.isArray(raw.features)||!raw.features.length||raw.features.length>=2000)throw Error('Empty or incomplete response');
  const data=JSON.stringify(raw);await writeFile(dir+'/'+file,data);
  return {region:region.id,kind,file,bounds:region.bbox,url:url.toString(),status:'acquired-candidate',features:raw.features.length,sha256:createHash('sha256').update(data).digest('hex'),bytes:Buffer.byteLength(data)};
 }catch(e){return {region:region.id,kind,bounds:region.bbox,url:url.toString(),status:'unavailable',error:e.message};}
}));
const receipt={status:'candidate-only',retrievedAt:new Date().toISOString(),regions:records};
await writeFile(dir+'/island-coverage-receipt.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
if(records.some(r=>r.status!=='acquired-candidate'))process.exitCode=1;
