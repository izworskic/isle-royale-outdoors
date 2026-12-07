import {readFile,writeFile} from 'node:fs/promises';
import {maskFor,distanceMiles} from '../public/assets/isle-royale-water-source.mjs';
import {compileWaterMask} from '../public/assets/isle-royale-shore-routing.mjs';
const dir=process.argv[2]??'routing-evidence';
const [water,trails,official]=await Promise.all([readFile(dir+'/water-candidates.json','utf8'),readFile(dir+'/nps-trails.json','utf8'),readFile('public/isle-royale-map/data/official-portages-2026.json','utf8')].map(async p=>JSON.parse(await p)));
const names=['Chickenbone Lake','Lake Livermore','LeSage Lake','Lake Richie'];
const bodies=new Map(names.map(name=>{const rows=water.filter(x=>x.name===name);if(rows.length!==1)throw Error('Ambiguous lake '+name);const c=maskFor(rows[0]);return [name,{...c,compiled:compileWaterMask(c.mask)}];}));
const nodes=new Map(),adj=new Map(),endpoints=[],trailRows=[];
const key=p=>p[0].toFixed(6)+','+p[1].toFixed(6);
const meters=(a,b)=>distanceMiles(a,b)*1609.344;
function node(p){const k=key(p);if(!nodes.has(k)){nodes.set(k,p.slice(0,2));adj.set(k,[]);}return k;}
function edge(a,b,source){if(a===b)return;const d=meters(nodes.get(a),nodes.get(b));if(d<=0)return;adj.get(a).push({to:b,d,source});adj.get(b).push({to:a,d,source});}
for(const f of trails.features){
 const p=f.properties??{},label=p.MAPLABEL??p.TRLNAME??'';
 if(!/indian portage|chickenbone lake access|lake livermore access|lake lesage access|lake richie access|lake richie trail/i.test(label))continue;
 const source=String(p.FEATUREID??p.OBJECTID??p.OBJECTID_1??f.id??label),g=f.geometry;
 const lines=g?.type==='LineString'?[g.coordinates]:g?.type==='MultiLineString'?g.coordinates:[];
 for(const line of lines){
  if(line.length<2||line.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))continue;
  const keys=line.map(node);for(let i=1;i<keys.length;i++)edge(keys[i-1],keys[i],source);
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
const checks=[{n:10,from:'Chickenbone Lake',to:'Lake Livermore'},{n:9,from:'Lake Livermore',to:'LeSage Lake'},{n:8,from:'LeSage Lake',to:'Lake Richie'}],results=[];
for(const check of checks){
 const p=official.portages.find(p=>p.number===check.n),expected=p.distance_miles*1609.344,options=[];
 for(const a of shoreCandidates.get(check.from))for(const b of shoreCandidates.get(check.to)){
  const r=path(a.key,b.key,expected*1.5+100);if(!r)continue;
  const delta=Math.abs(r.meters-expected),tolerance=Math.max(100,expected*.25);
  if(delta<=tolerance)options.push({...r,from:a,to:b,deltaMeters:Math.round(delta)});
 }
 options.sort((a,b)=>a.deltaMeters-b.deltaMeters);
 const candidates=options.slice(0,5);
 results.push({number:p.number,id:p.id,from:check.from,to:check.to,officialMiles:p.distance_miles,status:candidates.length?'candidate-review-required':'unresolved',candidateCount:options.length,candidates});
}
const receipt={status:'candidate-only-never-routable',trailRows,shoreCandidateCounts:Object.fromEntries([...shoreCandidates].map(([n,v])=>[n,v.length])),portages:results};
await writeFile(dir+'/portage-candidates.json',JSON.stringify(receipt,null,2));
console.log(JSON.stringify({...receipt,portages:results.map(p=>({...p,candidates:p.candidates.map(c=>({mappedMiles:c.meters/1609.344,deltaMeters:c.deltaMeters,fromShoreMeters:c.from.shoreMeters,toShoreMeters:c.to.shoreMeters,inferredJoinMeters:c.inferredJoinMeters,vertices:c.geometry.length,sources:c.sources}))}))},null,2));
