import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root='routing-evidence',out='access-imagery-evidence';
await mkdir(out,{recursive:true});
const report=JSON.parse(await readFile(root+'/five-day-rehearsal.json','utf8'));
if(report.status!=='candidate-five-day-rehearsal'||report.acceptedLandings!==0)throw Error('Expected isolated candidate evidence');
const service='https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer';
const targets=['p2-b','p9-a','p11-a','p5-b','chippewa-area'];
const hash=b=>createHash('sha256').update(b).digest('hex');
async function fetchBytes(url,max){
 let last;
 for(let i=0;i<2;i++)try{
  const r=await fetch(url,{signal:AbortSignal.timeout(25000),redirect:'error'});
  if(!r.ok)throw Error('HTTP '+r.status);
  const data=Buffer.from(await r.arrayBuffer());
  if(data.length>max)throw Error('Response exceeded bound');
  return data;
 }catch(e){last=e;}
 throw last;
}
async function getJSON(url){const b=await fetchBytes(url,4000000),d=JSON.parse(b);if(d.error)throw Error(JSON.stringify(d.error));return d;}
const records=[];
for(const id of targets){
 const a=report.anchors.find(a=>a.id===id);if(!a)throw Error('Missing anchor '+id);
 const [x,y]=a.reference,dy=100/111195,dx=dy/Math.cos(y*Math.PI/180);
 const bbox=[x-dx,y-dy,x+dx,y+dy];
 const row={id,reference:a.reference,candidate:a.point,modeledGapMeters:a.gapMeters,status:'unavailable'};
 try{
  // Query all catalog footprints intersecting the local review window.
  const q=service+'/query?'+new URLSearchParams({where:'1=1',geometry:bbox.join(','),geometryType:'esriGeometryEnvelope',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'*',returnGeometry:'true',outSR:'4326',f:'json'});
  const catalog=await getJSON(q);const catalogBytes=Buffer.from(JSON.stringify(catalog));
  await writeFile(out+'/'+id+'-catalog.json',catalogBytes);row.catalogSha256=hash(catalogBytes);
  if(!Array.isArray(catalog.features)||!catalog.features.length||catalog.exceededTransferLimit)throw Error('No complete catalog footprint evidence');
  row.catalogDates=[...new Set(catalog.features.map(f=>f.attributes?.acquisition_date).filter(d=>d!==undefined&&d!==null))];
  row.catalogCount=catalog.features.length;
  // Export metadata returned by the service is the basis for georeferencing,
  // not the requested bbox. Preserve actual extent and dimensions.
  const u=service+'/exportImage?'+new URLSearchParams({bbox:bbox.join(','),bboxSR:'4326',imageSR:'4326',size:'1024,1024',format:'png',adjustAspectRatio:'false',interpolation:'RSP_NearestNeighbor',f:'json'});
  const meta=await getJSON(u),e=meta.extent;
  if(!e||![e.xmin,e.ymin,e.xmax,e.ymax].every(Number.isFinite)||e.spatialReference?.wkid!==4326||meta.width!==1024||meta.height!==1024)throw Error('Returned extent or dimensions not verified');
  const href=new URL(meta.href,service);if(href.protocol!=='https:'||href.hostname!=='imagery.nationalmap.gov')throw Error('Unexpected image host');
  const image=await fetchBytes(href.toString(),5000000);if(image.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Invalid image');
  await writeFile(out+'/'+id+'.png',image);
  await writeFile(out+'/'+id+'-extent.json',JSON.stringify(meta,null,2));
  // Retain dates of overlapping source footprints; do not assign a single
  // acquisition date to a mosaic unless its exact source is established.
  row.status='georeferenced-review-required';row.returnedExtent=e;row.width=meta.width;row.height=meta.height;row.imageSha256=hash(image);row.image=id+'.png';row.exportURL=u;
  row.dateBasis='Overlapping catalog footprints only; exact mosaic source date not certified';
 }catch(e){row.error=e.message;}
 records.push(row);
}
const receipt={status:'candidate-imagery-only',service,records,acceptedLandings:0,notice:'Georeferencing uses service-returned metadata. Source footprints do not prove current access, depth, or exact mosaic date.'};
await writeFile(out+'/receipt.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
if(records.some(r=>r.status!=='georeferenced-review-required'))process.exitCode=1;
