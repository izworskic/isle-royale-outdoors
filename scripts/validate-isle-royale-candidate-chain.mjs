import {readFile,writeFile} from 'node:fs/promises';
import {maskFor,distanceMiles} from '../public/assets/isle-royale-water-source.mjs';
import {compileWaterMask,shoreRoute} from '../public/assets/isle-royale-shore-routing.mjs';
const dir=process.argv[2]??'routing-evidence';
const rows=JSON.parse(await readFile(dir+'/water-candidates.json','utf8'));
const matches=JSON.parse(await readFile(dir+'/portage-candidates.json','utf8'));
const receipt={status:'unreviewed-chain-evidence',notes:['Candidate water approaches are not verified landings.','Gaps between mapped trail ends and water points are explicitly excluded from route geometry.','No public navigation or overnight certification.'],waterLegs:[],portages:[]};
function approach(m,p){
 if(m.inside(p)&&m.shore(p)>=3)return {point:p,gapMeters:0};
 for(let radius=3;radius<=60;radius+=3){
  const candidates=[];
  for(let i=0;i<48;i++){const theta=i*Math.PI/24,q=[p[0]+radius*Math.cos(theta),p[1]+radius*Math.sin(theta)];if(m.inside(q)&&m.shore(q)>=3)candidates.push(q);}
  if(candidates.length)return {point:candidates[0],gapMeters:radius};
 }
 return null;
}
const ports=matches.portages.map(p=>({...p,candidate:p.candidates[0]??null}));
for(const p of ports)receipt.portages.push({number:p.number,officialMiles:p.officialMiles,mappedMiles:p.candidate?p.candidate.meters/1609.344:null,status:p.candidate?'candidate-review-required':'unresolved'});
const features=[];
for(const p of ports)if(p.candidate)features.push({type:'Feature',properties:{mode:'portage',number:p.number,officialMiles:p.officialMiles,status:'unreviewed-trail-candidate'},geometry:{type:'LineString',coordinates:p.candidate.geometry}});
for(let i=1;i<ports.length;i++){
 const prior=ports[i-1],next=ports[i],name=prior.to;
 if(name!==next.from||!prior.candidate||!next.candidate){receipt.waterLegs.push({name,status:'missing-trail-candidate'});continue;}
 const row=rows.find(x=>x.name===name);if(!row)throw Error('Missing lake '+name);
 const {mask,projection}=maskFor(row),m=compileWaterMask(mask),a=approach(m,projection.forward(prior.candidate.to.point)),b=approach(m,projection.forward(next.candidate.from.point));
 if(!a||!b){receipt.waterLegs.push({name,status:'unresolved-approach'});continue;}
 if(Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])<25){receipt.waterLegs.push({name,status:'ambiguous-coincident-approaches'});continue;}
 const time=performance.now(),r=shoreRoute(m,a.point,b.point,{step:20,shoreWeight:1.5,preferredShore:80,maxChecks:100000000,maxExpanded:20000}),elapsedMs=Math.round(performance.now()-time);
 const verified=r.status==='ok'&&r.geometry.every((p,i)=>!i||m.clear(r.geometry[i-1],p));
 const geo=verified?r.geometry.map(projection.inverse):[];
 const miles=verified?geo.reduce((n,p,i)=>n+(i?distanceMiles(geo[i-1],p):0),0):null;
 receipt.waterLegs.push({name,fromPortage:prior.number,toPortage:next.number,status:verified?'candidate-water-pass':r.status,shorePreference:1.5,approachGapsMeters:[a.gapMeters,b.gapMeters],miles,elapsedMs,vertices:geo.length});
 if(verified)features.push({type:'Feature',properties:{mode:'paddle',name,status:'unreviewed-water-candidate',miles,approachGapsMeters:[a.gapMeters,b.gapMeters]},geometry:{type:'LineString',coordinates:geo}});
}
await writeFile(dir+'/candidate-chain.geojson',JSON.stringify({type:'FeatureCollection',features}));
await writeFile(dir+'/candidate-chain-receipt.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
