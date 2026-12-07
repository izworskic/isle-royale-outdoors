import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {NHD,TRAILS,queryURL,getJSON,loadWaterCandidates,corridor} from '../public/assets/isle-royale-water-source.mjs';
const out=process.argv[2]??'routing-evidence';
await mkdir(out,{recursive:true});
const receipt={status:'candidate-only',retrievedAt:new Date().toISOString(),corridor,sources:[],errors:[]};
const digest=s=>createHash('sha256').update(s).digest('hex');
for(const spec of [{name:'nhd-water',base:NHD,water:true,format:'geojson'},{name:'nps-trails',base:TRAILS,water:false,format:'json'}]){
 let url=queryURL(spec.base,spec);
 try{
  const water=spec.water?await loadWaterCandidates({timeout:25000}):null;
  if(water)url=water.url;
  const raw=water?water.raw:await getJSON(url),s=JSON.stringify(raw);
  if(!Array.isArray(raw.features)||!raw.features.length||raw.features.length>=2000)throw Error('Unexpected source feature count');
  await writeFile(out+'/'+spec.name+'.json',s);
  const record={name:spec.name,url,sha256:digest(s),count:raw.features.length,bytes:Buffer.byteLength(s)};
  if(spec.water){const rows=water.rows;record.priorErrors=water.errors;record.candidates=rows.map(x=>({id:x.id,name:x.name,vertices:x.rings.reduce((n,r)=>n+r.length,0),holes:x.rings.length-1}));await writeFile(out+'/water-candidates.json',JSON.stringify(rows));}
  receipt.sources.push(record);
 }catch(e){receipt.errors.push({source:spec.name,message:e.message});}
}
// Independent trail providers are evidence candidates, never silently promoted as verified landings.
if(!receipt.sources.some(s=>s.name==='nps-trails')){
 const source='https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0';
 const url=source+'/query?'+new URLSearchParams({where:'1=1',geometry:corridor.join(','),geometryType:'esriGeometryEnvelope',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outSR:'4326',returnGeometry:'true',outFields:'*',f:'geojson',resultRecordCount:'2000'});
 try{
  const raw=await getJSON(url,{timeout:25000});
  if(!Array.isArray(raw.features)||!raw.features.length||raw.features.length>=2000)throw Error('Unexpected trail count');
  const s=JSON.stringify(raw);await writeFile(out+'/nps-trails.json',s);
  receipt.sources.push({name:'nps-national-trails',url,count:raw.features.length,sha256:digest(s),bytes:Buffer.byteLength(s)});
 }catch(e){receipt.errors.push({source:'nps-national-trails',message:e.message});}
}
const query='[out:json][timeout:25];(way["highway"~"path|footway|track"]["name"~"Indian Portage|Chickenbone|Livermore|LeSage|Richie|Chippewa",i](47.97,-88.83,48.11,-88.62);way["canoe"="portage"](47.97,-88.83,48.11,-88.62);way["portage"](47.97,-88.83,48.11,-88.62););out geom;';
for(const host of ['https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter']){
 try{
  const url=host+'?data='+encodeURIComponent(query),raw=await getJSON(url,{timeout:35000});
  if(!Array.isArray(raw.elements)||!raw.elements.length||raw.remark)throw Error('No complete OSM ways');
  const s=JSON.stringify(raw);await writeFile(out+'/osm-portage-candidates.json',s);
  receipt.sources.push({name:'osm-candidate-trails',url,count:raw.elements.length,sha256:digest(s),bytes:Buffer.byteLength(s),license:'ODbL',attribution:'OpenStreetMap contributors',names:[...new Set(raw.elements.map(e=>e.tags?.name??e.tags?.portage??e.tags?.canoe??'unnamed'))]});break;
 }catch(e){receipt.errors.push({source:host,message:e.message});}
}
await writeFile(out+'/receipt.json',JSON.stringify(receipt,null,2));
console.log(JSON.stringify(receipt,null,2));
if(receipt.errors.length)process.exitCode=1;
