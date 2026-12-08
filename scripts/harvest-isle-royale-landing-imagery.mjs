import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dir=process.argv[2]??'routing-evidence',folder=dir+'/landing-imagery';await mkdir(folder,{recursive:true});
const read=async p=>JSON.parse(await readFile(dir+'/'+p,'utf8'));
const [candidates,audit,pois]=await Promise.all(['portage-candidates.json','pilot-geographic-audit.json','nps-national-pois.json'].map(read));
const targets=[];
for(const p of candidates.portages)if(p.candidates.length){
 const c=p.candidates[0];targets.push({id:'p'+p.number+'-from',kind:'trail-endpoint',point:c.from.point},{id:'p'+p.number+'-to',kind:'trail-endpoint',point:c.to.point});
}
for(const p of audit.additionalPortages)if(p.endpoints)p.endpoints.forEach((point,i)=>targets.push({id:'p'+p.number+'-'+i,kind:'trail-endpoint',point}));
const names=new Set(['W. Chickenbone Lake','Lake Richie Canoe','Intermediate Lake','Wood Lake','Lake Whittlesey','McCargoe Cove','Chippewa Harbor']);
for(const f of pois.features){const p=f.properties;if(names.has(p.MAPLABEL)&&p.POITYPE==='Campground')targets.push({id:'camp-'+p.OBJECTID,kind:'facility-reference',name:p.MAPLABEL,point:f.geometry.coordinates});}
const unique=[...new Map(targets.map(x=>[x.id,x])).values()].slice(0,30);
const base='https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage';
const records=[];
async function acquire(t){
 const [lon,lat]=t.point,dy=110/111195,dx=dy/Math.cos(lat*Math.PI/180),bbox=[lon-dx,lat-dy,lon+dx,lat+dy];
 const url=base+'?'+new URLSearchParams({bbox:bbox.join(','),bboxSR:'4326',imageSR:'4326',size:'768,768',format:'png',f:'image',adjustAspectRatio:'false',interpolation:'RSP_NearestNeighbor'});
 try{
  let res;
  for(let attempt=0;attempt<2;attempt++){
   try{res=await fetch(url,{signal:AbortSignal.timeout(20000)});if(res.ok)break;if(attempt===1)throw Error('HTTP '+res.status);}
   catch(e){if(attempt===1)throw e;}
  }
  if(!res.ok)throw Error('HTTP '+res.status);
  const bytes=Buffer.from(await res.arrayBuffer());
  if(bytes.length>4000000||bytes.length<1000||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Invalid PNG response');
  const file=t.id+'.png';await writeFile(folder+'/'+file,bytes);
  return {...t,bbox,requestedExtentOnly:true,file,url,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,status:'image-acquired-review-required'};
 }catch(e){return {...t,bbox,url,status:'unavailable',error:e.message};}
}
// Bounded concurrency to avoid stressing public service.
for(let i=0;i<unique.length;i+=4)records.push(...await Promise.all(unique.slice(i,i+4).map(acquire)));
const receipt={status:'unreviewed-imagery',source:base,retrievedAt:new Date().toISOString(),records,notice:'Imagery dates and exact returned extent require verification; requested bbox is not surveyed georeferencing. No automated landing interpretation or release acceptance.'};
await writeFile(folder+'/receipt.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify({status:receipt.status,total:records.length,acquired:records.filter(x=>x.file).length,unavailable:records.filter(x=>!x.file).map(x=>({id:x.id,error:x.error}))},null,2));
if(!records.some(x=>x.file))process.exitCode=1;
