import {readFile,writeFile} from 'node:fs/promises';
import {maskFor,distanceMiles} from '../public/assets/isle-royale-water-source.mjs';
import {compileWaterMask,shoreRoute} from '../public/assets/isle-royale-shore-routing.mjs';
const dir=process.argv[2]??'routing-evidence';
const water=JSON.parse(await readFile(dir+'/water-candidates.json','utf8'));
const names=['Chickenbone Lake','Lake Livermore','LeSage Lake','Lake Richie'];
const receipt={status:'candidate-validation-only',waterTests:[],trailFeatures:[],unresolved:['McCargoe Cove coastal mask','Chippewa Harbor coastal mask','reviewed portage landings','overnight access','complete end-to-end route']};
for(const name of names){
 const rows=water.filter(w=>w.name.toLowerCase()===name.toLowerCase());
 if(rows.length!==1){receipt.waterTests.push({name,status:'missing-or-ambiguous'});continue;}
 const {mask,projection}=maskFor(rows[0]),m=compileWaterMask(mask);
 const [minX,minY,maxX,maxY]=m.bounds;
 const points=[]; // Deterministic coverage sample, NOT claimed portage landings.
 for(let i=1;i<16;i++)for(let j=1;j<16;j++){
  const p=[minX+(maxX-minX)*i/16,minY+(maxY-minY)*j/16];
  if(m.inside(p)&&m.shore(p)>30)points.push(p);
 }
 let pair=null,score=-1;
 for(const a of points)for(const b of points){const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d<150||d>1200||d<score)continue;if(!m.clear(a,b)){pair=[a,b];score=d;}}
 if(!pair&&points.length>=2){for(const a of points)for(const b of points){const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d<=1200&&d>score){pair=[a,b];score=d;}}}
 if(!pair){receipt.waterTests.push({name,status:'no-test-pair'});continue;}
 const [a,b]=pair,started=performance.now(),r=shoreRoute(m,a,b,{step:40,shoreWeight:0,maxChecks:100000000,maxExpanded:20000});
 const elapsedMs=performance.now()-started;
 const verified=r.status==='ok'&&r.geometry.every((p,i)=>!i||m.clear(r.geometry[i-1],p));
 const geo=verified?r.geometry.map(projection.inverse):[];
 receipt.waterTests.push({name,sourceId:rows[0].id,holes:mask.rings.length-1,straightLineBlocked:!m.clear(a,b),status:verified?'water-mask-pass':r.status,elapsedMs:Math.round(elapsedMs),routeMiles:verified?geo.reduce((n,p,i)=>n+(i?distanceMiles(geo[i-1],p):0),0):null,vertices:geo.length});
 if(verified)await writeFile(dir+'/'+name.toLowerCase().replace(/[^a-z]+/g,'-')+'-sample.geojson',JSON.stringify({type:'Feature',properties:{name,status:'sample-not-navigation'},geometry:{type:'LineString',coordinates:geo}}));
}
try{
 const trails=JSON.parse(await readFile(dir+'/nps-trails.json','utf8'));
 receipt.trailFeatures=trails.features.filter(f=>/indian portage|chickenbone|livermore|lesage|richie|chippewa/i.test(JSON.stringify(f.properties??f.attributes))).map(f=>({id:(f.properties??f.attributes).OBJECTID_1,label:(f.properties??f.attributes).MAPLABEL,alternate:(f.properties??f.attributes).TRLALTNAME,geometry:f.geometry?.type??'esri',vertices:(f.geometry?.type==='LineString'?f.geometry.coordinates.length:f.geometry?.type==='MultiLineString'?f.geometry.coordinates.reduce((n,r)=>n+r.length,0):0)}));
}catch(e){receipt.trailError=e.message;}
await writeFile(dir+'/interior-validation.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
if(receipt.waterTests.length!==4||receipt.waterTests.some(x=>x.status!=='water-mask-pass'))process.exitCode=1;
