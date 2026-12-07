import {readFile,writeFile} from 'node:fs/promises';
import {maskFor,distanceMiles} from '../public/assets/isle-royale-water-source.mjs';
import {compileWaterMask} from '../public/assets/isle-royale-shore-routing.mjs';
const dir=process.argv[2]??'routing-evidence';
const [water,trails,official]=await Promise.all([readFile(dir+'/water-candidates.json','utf8'),readFile(dir+'/nps-trails.json','utf8'),readFile('public/isle-royale-map/data/official-portages-2026.json','utf8')].map(async p=>JSON.parse(await p)));
const names=['Chickenbone Lake','Lake Livermore','LeSage Lake','Lake Richie'];
const bodies=new Map(names.map(name=>{const rows=water.filter(x=>x.name===name);if(rows.length!==1)throw Error('Ambiguous lake '+name);const c=maskFor(rows[0]);return [name,{...c,compiled:compileWaterMask(c.mask)}];}));
const coastalNames=['McCargoe Cove','Chippewa Harbor'];
const coast=new Map();
for(const name of coastalNames){
 try{
  const f=JSON.parse(await readFile(dir+'/'+name.toLowerCase().replaceAll(' ','-')+'-water-candidate.geojson','utf8')),g=f.geometry;
  const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  coast.set(name,polys.map((rings,i)=>{const c=maskFor({id:name+':'+i,source:'USGS NHD clipped Lake Superior polygon',rings});return {...c,compiled:compileWaterMask(c.mask),clip:f.properties.clipBounds};}));
 }catch(e){console.warn('No coastal candidate: '+name+': '+e.message);}
}
const nodes=new Map(),adj=new Map(),endpoints=[],trailRows=[],mainline=new Set();
const key=p=>p[0].toFixed(6)+','+p[1].toFixed(6);
const meters=(a,b)=>distanceMiles(a,b)*1609.344;
function node(p){const k=key(p);if(!nodes.has(k)){nodes.set(k,p.slice(0,2));adj.set(k,[]);}return k;}
function edge(a,b,source){if(a===b)return;const d=meters(nodes.get(a),nodes.get(b));if(d<=0)return;adj.get(a).push({to:b,d,source});adj.get(b).push({to:a,d,source});}
for(const f of trails.features){
 const p=f.properties??{},label=p.MAPLABEL??p.TRLNAME??'';
 if(!/indian portage|chickenbone lake access|lake livermore access|lake lesage access|lake richie access|lake richie trail|chippewa harbor|mccargoe cove/i.test(label))continue;
 const source=String(p.FEATUREID??p.OBJECTID??p.OBJECTID_1??f.id??label),g=f.geometry;
 const lines=g?.type==='LineString'?[g.coordinates]:g?.type==='MultiLineString'?g.coordinates:[];
 for(const line of lines){
  if(line.length<2||line.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))continue;
  const keys=line.map(node);for(let i=1;i<keys.length;i++)edge(keys[i-1],keys[i],source);
  if(/indian portage|chippewa harbor/i.test(label))for(const k of keys)mainline.add(k);
  endpoints.push({key:keys[0],label,source},{key:keys.at(-1),label,source});
  trailRows.push({label,source,vertices:keys.length});
 }
}
// Candidate junctions: connect only source endpoints to nearby source vertices, never lake centroids.
// The inferred short joins are reported separately and require independent geographic review.
for(const ep of endpoints){
 let best=null,dist=12;
 for(const [k,p] of nodes){if(k===ep.key)continue;const d=meters(nodes.get(ep.key),p);if(d<dist){dist=d;best=k;}}
 if(best)edge(ep.key,best,'inferred-junction');
}
const shoreCandidates=new Map();
for(const [name,c] of bodies){
 const candidates=[];
 for(const ep of endpoints){
  if(!/access trail/i.test(ep.label))continue;
  const p=nodes.get(ep.key),xy=c.projection.forward(p),shore=c.compiled.shore(xy);
  if(shore<=45)candidates.push({...ep,point:p,shoreMeters:Math.round(shore)});
 }
 shoreCandidates.set(name,[...new Map(candidates.map(x=>[x.key,x])).values()]);
}
// Distinct northern/southern landing hypotheses must follow official descriptions.
// Mainline vertices near the real water boundary are candidates, not accepted landings.
// Limit each shoreline contact cluster to one representative, with no artificial clip-edge contacts.
function regionalContacts(masks,sector,{includeAccess=false,maxShore=30}={}){
 const opts=[];
 const keys=includeAccess?new Set([...mainline,...endpoints.filter(e=>/access trail/i.test(e.label)).map(e=>e.key)]):mainline;
 for(const k of keys){
  const p=nodes.get(k);
  for(const c of masks){
   if(!sector(p,c))continue;
   if(c.clip){const [w,s,e,n]=c.clip;if(Math.min(p[0]-w,e-p[0],p[1]-s,n-p[1])<.0015)continue;}
   const xy=c.projection.forward(p),shore=c.compiled.shore(xy);
   if(shore<=maxShore)opts.push({key:k,label:'Indian Portage Trail shoreline contact',source:'mainline-candidate',point:p,shoreMeters:Math.round(shore),component:c.mask.revision});
  }
 }
 opts.sort((a,b)=>a.shoreMeters-b.shoreMeters);
 const out=[];for(const p of opts)if(!out.some(q=>meters(p.point,q.point)<35)){out.push(p);if(out.length>=20)break;}
 return out;
}
function lakeTip(name,which){
 const c=bodies.get(name),[,,,north]=c.compiled.bounds,[,south]=c.compiled.bounds;
 return regionalContacts([c],(p,mask)=>{const y=mask.projection.forward(p)[1];return which==='north'?y>=south+(north-south)*.75:y<=south+(north-south)*.35;},{includeAccess:which==='south',maxShore:which==='south'?45:30});
}
const special={
 northChickenbone:lakeTip('Chickenbone Lake','north'),
 southRichie:lakeTip('Lake Richie','south'),
 mccargoe:regionalContacts(coast.get('McCargoe Cove')??[],()=>true),
 chippewa:regionalContacts(coast.get('Chippewa Harbor')??[],()=>true,{includeAccess:true,maxShore:45})
};
function path(start,end,limit){
 const dist=new Map([[start,0]]),prev=new Map(),done=new Set(),open=[[0,start]];
 while(open.length){
  open.sort((a,b)=>b[0]-a[0]);const [d,k]=open.pop();
  if(done.has(k)||d!==dist.get(k)||d>limit)continue;
  if(k===end){const keys=[k],edges=[];let cur=k;while(cur!==start){const e=prev.get(cur);edges.unshift(e);cur=e.from;keys.unshift(cur);}return {meters:d,geometry:keys.map(k=>nodes.get(k)),sources:[...new Set(edges.map(e=>e.source))],inferredJoinMeters:edges.filter(e=>e.source==='inferred-junction').reduce((n,e)=>n+e.d,0)};}
  done.add(k);
  for(const e of adj.get(k)){const next=d+e.d;if(next<(dist.get(e.to)??Infinity)&&next<=limit){dist.set(e.to,next);prev.set(e.to,{...e,from:k});open.push([next,e.to]);}}
 }
 return null;
}
const richie=bodies.get('Lake Richie');
const southernDiagnostics=[...new Set([...mainline,...endpoints.filter(e=>/richie.*access/i.test(e.label)).map(e=>e.key)])].map(k=>{const p=nodes.get(k),xy=richie.projection.forward(p);return {key:k,yFraction:(xy[1]-richie.compiled.bounds[1])/(richie.compiled.bounds[3]-richie.compiled.bounds[1]),shoreMeters:Math.round(richie.compiled.shore(xy))};}).filter(x=>x.yFraction<=.4&&x.yFraction>=-.1).sort((a,b)=>a.shoreMeters-b.shoreMeters).slice(0,5);
const finalDiagnostics=[];
for(const a of special.southRichie)for(const b of special.chippewa){const r=path(a.key,b.key,6000);finalDiagnostics.push({from:a.key,to:b.key,mappedMiles:r?r.meters/1609.344:null,fromShoreMeters:a.shoreMeters,toShoreMeters:b.shoreMeters,sourceIDs:r?.sources??[]});}
const checks=[{n:11,from:'McCargoe Cove',to:'Chickenbone Lake',a:special.mccargoe,b:special.northChickenbone},{n:10,from:'Chickenbone Lake',to:'Lake Livermore'},{n:9,from:'Lake Livermore',to:'LeSage Lake'},{n:8,from:'LeSage Lake',to:'Lake Richie'},{n:6,from:'Lake Richie',to:'Chippewa Harbor',a:special.southRichie,b:special.chippewa}],results=[];
for(const check of checks){
 const p=official.portages.find(p=>p.number===check.n),expected=p.distance_miles*1609.344,options=[];
 for(const a of (check.a??shoreCandidates.get(check.from)??[]))for(const b of (check.b??shoreCandidates.get(check.to)??[])){
  const r=path(a.key,b.key,expected*1.5+100);if(!r)continue;
  const delta=Math.abs(r.meters-expected),tolerance=Math.max(100,expected*.25);
  if(delta<=tolerance)options.push({...r,from:a,to:b,deltaMeters:Math.round(delta)});
 }
 options.sort((a,b)=>a.deltaMeters-b.deltaMeters);
 const candidates=options.slice(0,5);
 results.push({number:p.number,id:p.id,from:check.from,to:check.to,officialMiles:p.distance_miles,status:candidates.length?'candidate-review-required':'unresolved',candidateCount:options.length,candidates});
}
const receipt={status:'candidate-only-never-routable',trailRows,allTrailLabels:[...new Set(trails.features.map(f=>f.properties?.MAPLABEL??f.properties?.TRLNAME??'unknown'))],southernDiagnostics,finalDiagnostics,specialContactCounts:Object.fromEntries(Object.entries(special).map(([k,v])=>[k,v.length])),shoreCandidateCounts:Object.fromEntries([...shoreCandidates].map(([n,v])=>[n,v.length])),portages:results};
await writeFile(dir+'/portage-candidates.json',JSON.stringify(receipt,null,2));
console.log(JSON.stringify({...receipt,portages:results.map(p=>({...p,candidates:p.candidates.map(c=>({mappedMiles:c.meters/1609.344,deltaMeters:c.deltaMeters,fromShoreMeters:c.from.shoreMeters,toShoreMeters:c.to.shoreMeters,inferredJoinMeters:c.inferredJoinMeters,vertices:c.geometry.length,sources:c.sources}))}))},null,2));
