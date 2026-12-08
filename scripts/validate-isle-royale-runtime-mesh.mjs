import {readFile,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {maskFor,distanceMiles} from '../public/assets/isle-royale-water-source.mjs';
import {compileWaterMask} from '../public/assets/isle-royale-shore-routing.mjs';
import {compileWaterMesh,meshWaterRoute} from '../public/assets/isle-royale-water-mesh.mjs';
const dir=process.argv[2]??'routing-evidence';
const a=JSON.parse(await readFile(dir+'/runtime-mesh-candidate.json','utf8'));
if(a.status!=='candidate-only')throw Error('Expected evidence-only input');
const p=maskFor(a.water),mask=compileWaterMask(p.mask),start=p.projection.forward(a.start),end=p.projection.forward(a.end);
let t=performance.now();const mesh=compileWaterMesh(mask,a.mesh,p.projection.forward);const compileMs=performance.now()-t;
const independent=JSON.parse(await readFile(dir+'/pilot-margin-route-evidence.json','utf8')).routeTests.find(x=>x.water==='Siskiwit Lake');
if(independent?.status!=='margin-candidate-pass'||!Number.isFinite(independent.miles)||independent.miles<=0)throw Error('Independent route benchmark missing');
const results=[];
for(const [from,to] of [[start,end],[end,start]]){
 t=performance.now();const r=meshWaterRoute(mask,mesh,from,to,{shoreWeight:0,maxChecks:100000000,maxExpanded:100000});
 const routeMs=performance.now()-t;
 if(r.status!=='ok'||!r.geometry.every((v,i)=>!i||mask.clearWithMargin(r.geometry[i-1],v,4.8)))throw Error('Actual source mesh failed: '+r.status);
 const geometry=r.geometry.map(p.projection.inverse),miles=geometry.reduce((n,v,i)=>n+(i?distanceMiles(geometry[i-1],v):0),0);
 // A contained but circuitous portal trace is not a usable route. Compare
 // against the separate UTM/GEOS solution on the same approach hypotheses.
 if(miles>independent.miles*1.35)throw Error('Runtime route quality regression: '+miles+' miles vs '+independent.miles+' independent miles');
 results.push({status:'candidate-runtime-pass',miles,independentMiles:independent.miles,ratio:miles/independent.miles,routeMs,expanded:r.expanded,vertices:geometry.length,rawVertices:r.rawVertices,geometry});
}
const receipt={status:'candidate-only',compileMs,validationChecks:mesh.checks,triangles:a.triangles,nodes:a.mesh.nodes.length,edges:a.mesh.edges.length,results};
await writeFile(dir+'/runtime-mesh-receipt.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify({...receipt,results:results.map(({geometry,...r})=>r)},null,2));
