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
await writeFile(out+'/receipt.json',JSON.stringify(receipt,null,2));
console.log(JSON.stringify(receipt,null,2));
if(receipt.errors.length)process.exitCode=1;
