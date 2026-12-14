import {maskFor,distanceMiles} from './isle-royale-water-source.mjs';
import {compileWaterMask,shoreRoute} from './isle-royale-shore-routing.mjs';
import {compileWaterMesh,meshWaterRoute} from './isle-royale-water-mesh.mjs';
import {publishedPortages,metrics,settings,hikingMatrix} from './isle-royale-expedition-engine.mjs';
// Release input is a separately reviewed, versioned asset. Candidate harvests must never be passed here.
const label=x=>typeof x==='string'&&x.trim().length>0;
const coord=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const lonlat=p=>[p[1],p[0]];
function reviewed(x){return x?.review==='accepted'&&label(x.evidenceId)&&label(x.reviewReceipt);}
export function compilePaddleNetwork(bundle,official,{rehearsal=false,planning=false,sketch=false}={}){
 if(Number(rehearsal)+Number(planning)+Number(sketch)>1)throw Error('Conflicting geography tiers');
 const candidateTier=rehearsal||sketch;
 const logicalTransitions=candidateTier||planning;
 if(bundle?.requirePortageAccessAreas!==undefined&&typeof bundle.requirePortageAccessAreas!=='boolean')throw Error('Invalid portage access-area contract');
 if(planning&&bundle?.purpose!=='accepted-planning-not-navigation')throw Error('Planning network must be separately accepted');
 const validEvidence=x=>candidateTier?x?.review==='candidate-only'&&label(x.evidenceId):planning?x?.review==='accepted-planning'&&label(x.evidenceId)&&label(x.reviewReceipt):reviewed(x);
 if(candidateTier&&bundle?.purpose!=='geographic-rehearsal-not-release')throw Error('Not an isolated geographic rehearsal');
 if(bundle?.schemaVersion!==1||!validEvidence(bundle)||!label(bundle.revision)||!Array.isArray(bundle.water)||!Array.isArray(bundle.portages)||!Array.isArray(bundle.places)||bundle.water.length>100||bundle.portages.length>16||bundle.places.length>300||(bundle.seams!==undefined&&(!Array.isArray(bundle.seams)||bundle.seams.length>500)))throw Error('Unaccepted paddle network');
 const waters=new Map(),ports=new Map(),places=new Map(),inventory=new Map(publishedPortages(official).map(p=>[p.id,p]));
 for(const w of bundle.water){
  if(!validEvidence(w)||!label(w.id)||waters.has(w.id)||!label(w.source)||(!Array.isArray(w.rings)&&!Array.isArray(w.polygons)))throw Error('Unaccepted water geometry');
  const c=maskFor(w),compiled=compileWaterMask(c.mask);
  let mesh=null;
  if(w.mesh!==undefined){if(!validEvidence(w.mesh)||w.mesh.evidenceId!==w.evidenceId)throw Error('Unaccepted water mesh evidence');mesh=compileWaterMesh(compiled,w.mesh,c.projection.forward);}
  waters.set(w.id,{...w,...c,compiled,mesh});
 }
 function point(p){
  const w=waters.get(p?.waterId);
  if(!w||!label(p.id)||!coord(p.point)||!w.compiled.inside(w.projection.forward(lonlat(p.point))))throw Error('Point outside accepted water');
  return {id:p.id,point:[...p.point],waterId:p.waterId,waterBodyId:w.waterBodyId??w.id,regionId:w.regionId??w.id,areaId:p.areaId??null,evidenceId:w.evidenceId,kind:'waypoint',overnight:false,...(candidateTier?{candidate:true}:planning?{planningEstimate:true}:{})};
 }
 for(const p of bundle.portages){
  const fact=inventory.get(p.officialPortageId);
  if(!validEvidence(p)||!fact||ports.has(p.officialPortageId)||!Array.isArray(p.geometry)||p.geometry.length<2||p.geometry.length>10000||!p.geometry.every(coord))throw Error('Unaccepted portage geometry');
  const a=point(p.entry),z=point(p.exit);
  const samePhysicalWater=a.waterBodyId===z.waterBodyId;
  // Opposite bays may share one coastal mesh. Only a deliberate sketch
  // crossing with distinct named areas may connect them inside that mesh.
  const namedSketch=sketch&&p.explicitOnly===true&&samePhysicalWater&&a.waterBodyId==='lake-superior'&&!same(a.point,z.point);
  if((a.waterId===z.waterId&&!namedSketch)||!validEvidence(p.entry)||!validEvidence(p.exit)||a.id===z.id||samePhysicalWater!==(p.sameWaterBodyTransition===true))throw Error('Unaccepted landing transition');
  if(samePhysicalWater&&(!label(a.areaId)||!label(z.areaId)||a.areaId===z.areaId))throw Error('Same-waterbody portage requires distinct named access areas');
  if(bundle.requirePortageAccessAreas===true&&(!label(a.areaId)||!label(z.areaId)))throw Error('Portage requires explicit named access-area identities');
  if(!logicalTransitions&&(!same(p.geometry[0],a.point)||!same(p.geometry.at(-1),z.point)))throw Error('Unaccepted landing transition');
  const names=w=>[w.name,...(logicalTransitions&&Array.isArray(w.candidateAliases)?w.candidateAliases:[])];
  const endpointMatches=(p,w,expected)=>label(p.areaId)?p.areaId===expected:names(w).includes(expected);
  if(!endpointMatches(a,waters.get(a.waterId),fact.from)||!endpointMatches(z,waters.get(z.waterId),fact.to))throw Error('Portage access-area identity mismatch');
  if(logicalTransitions){
   const gaps=[distanceMiles(lonlat(a.point),lonlat(p.geometry[0]))*1609.344,distanceMiles(lonlat(z.point),lonlat(p.geometry.at(-1)))*1609.344];
   if(gaps.some(g=>g>60))throw Error('Rehearsal access gap exceeds evidence limit');
   p.accessGapsMeters=gaps;
  }
  ports.set(p.officialPortageId,{...p,entry:a,exit:z,miles:fact.miles,number:fact.number});
 }
 const seams=new Map();
 for(const seam of bundle.seams??[]){
  if(!validEvidence(seam)||!label(seam.id)||seams.has(seam.id)||!validEvidence(seam.from)||!validEvidence(seam.to))throw Error('Unaccepted water-region seam');
  const from=point(seam.from),to=point(seam.to);
  if(from.waterId===to.waterId||from.waterBodyId!==to.waterBodyId||!same(from.point,to.point))throw Error('Water-region seam identity or coordinate mismatch');
  seams.set(seam.id,{id:seam.id,from,to,evidenceId:seam.evidenceId});
 }
 for(const p of bundle.places){
  if(!validEvidence(p)||!['campground','dock','pickup'].includes(p.kind)||places.has(p.id)||!label(p.name))throw Error('Unaccepted place');
  const q=point(p);places.set(p.id,{...q,...(sketch?{trailName:p.trailName}:{}),name:p.name,kind:p.kind,overnight:p.kind==='campground'&&p.overnight===true&&!candidateTier,overnightCandidate:candidateTier&&p.kind==='campground'&&p.overnightCandidate===true,evidenceId:p.evidenceId});
 }
 // Trail stops have no water identity. They never enter the paddle graph.
 const trails=sketch&&bundle.trails?hikingMatrix(bundle.trails):null,trailStops=new Map();
 if(trails)for(const p of bundle.trailStops){
  if(!coord(p.point)||!validEvidence(p)||!trails.camps.includes(p.trailName)||places.has(p.id)||waters.has(p.waterId)||trailStops.has(p.id))throw Error('Invalid trail stop');
  trailStops.set(p.id,{...p,trailOnly:true,candidate:true,overnight:false});
 }
 const manualCarries=new Map();
 if(sketch)for(const fact of inventory.values()){
  if([6,12,16].includes(fact.number)&&!ports.has(fact.id))manualCarries.set(fact.id,fact);
 }
 return {revision:bundle.revision,rehearsal,planning,sketch,manualCarries,trailStops,trails,waters,ports,seams,places,point,routeCache:new Map(),cacheVertices:0,cacheHits:0};
}
export function clickWaypoint(network,p){
 return network.point(p);
}
const searchKeys=['step','shoreWeight','preferredShore','maxExpanded','maxChecks'];
function cacheKey(a,b,options){
 if(searchKeys.some(k=>options[k]!==undefined&&!Number.isFinite(options[k])))throw Error('Invalid water search options');
 return JSON.stringify([a.waterId,a.point,b.point,searchKeys.map(k=>options[k]??null)]);
}
function cacheLeg(network,key,leg){
 const cache=network.routeCache,geometry=leg.geometry;
 if(geometry.length>10000)return;
 if(cache.has(key)){network.cacheVertices-=cache.get(key).geometry.length;cache.delete(key);}
 while(cache.size>=256||network.cacheVertices+geometry.length>100000){
  const oldest=cache.keys().next().value;if(oldest===undefined)break;
  network.cacheVertices-=cache.get(oldest).geometry.length;cache.delete(oldest);
 }
 cache.set(key,structuredClone(leg));network.cacheVertices+=geometry.length;
}
function paddleBetweenRaw(network,from,to,options={}){
 const a=network.point(from),b=network.point(to),debug=options.diagnostics===true;
 if(a.waterId!==b.waterId)return a.waterBodyId===b.waterBodyId?paddleAcrossRegions(network,a,b,options):{status:'select-portage',legs:[]};
 if(same(a.point,b.point))return {status:a.id===b.id?'same-point':'coincident-waypoints',legs:[]};
 const w=network.waters.get(a.waterId);
 const key=cacheKey(a,b,options),cache=network.routeCache;
 if(cache.has(key)){
  const hit=cache.get(key);cache.delete(key);cache.set(key,hit);network.cacheHits++;
  return {status:'ok',revision:network.revision,legs:[{...structuredClone(hit),from:a.id,to:b.id}],...(debug?{diagnostics:{waterId:a.waterId,from:a.id,to:b.id,cacheHit:true,method:'cache',returnedMiles:hit.miles,vertices:hit.geometry.length}}:{})};
 }
 const start=w.projection.forward(lonlat(a.point)),end=w.projection.forward(lonlat(b.point));
 const startComponent=w.compiled.componentAt?.(start)??0,endComponent=w.compiled.componentAt?.(end)??0;
 if(startComponent<0||endComponent<0)return {status:'outside-water',legs:[],...(debug?{diagnostics:{waterId:a.waterId,from:a.id,to:b.id,startComponent,endComponent}}:{})};
 if(startComponent!==endComponent)return {status:'no-water-component-connection',legs:[],...(debug?{diagnostics:{waterId:a.waterId,from:a.id,to:b.id,startComponent,endComponent,reason:'endpoints lie in separate source polygon components'}}:{})};
 let meshResult=null,fallbackResult=null,method=w.mesh?'mesh':'shore-grid';
 let r=w.mesh?(meshResult=meshWaterRoute(w.compiled,w.mesh,start,end,options)):shoreRoute(w.compiled,start,end,options);
 if(network.sketch&&w.mesh&&['no-mesh-attachment','no-mesh-path'].includes(r.status)){
  method='mesh-visibility-recovery';fallbackResult=meshWaterRoute(w.compiled,w.mesh,start,end,{...options,repairDisconnected:true});r=fallbackResult;
 }
 if(w.mesh&&!(w.mesh.obstacles?.length)&&['no-mesh-attachment','no-mesh-path','budget-exceeded'].includes(r.status)){
  method='shore-grid-fallback';fallbackResult=shoreRoute(w.compiled,start,end,options);r=fallbackResult;
 }
 const diagnostics=debug?{waterId:a.waterId,from:a.id,to:b.id,method,meshStatus:meshResult?.status??null,meshExpanded:meshResult?.expanded??null,meshChecks:meshResult?.checks??null,meshRawVertices:meshResult?.rawVertices??null,meshShortcutAttempts:meshResult?.shortcutAttempts??null,meshObstacleCount:w.mesh?.obstacles?.length??0,meshBlockedEdges:w.mesh?.blockedEdges??0,fallbackStatus:fallbackResult?.status??null,fallbackExpanded:fallbackResult?.expanded??null,fallbackChecks:fallbackResult?.checks??null,gridExpanded:r.expanded??null,gridChecks:r.checks??null}:null;
 if(r.status!=='ok'||r.geometry.length<2||!r.geometry.every((p,i)=>!i||w.compiled.clear(r.geometry[i-1],p)))return {status:r.status==='ok'?'invalid-geometry':r.status,legs:[],...(debug?{diagnostics}:{})};
 const raw=r.geometry.map(w.projection.inverse),geometry=raw.map(lonlat);geometry[0]=a.point;geometry[geometry.length-1]=b.point;
 if(!geometry.every((p,i)=>!i||w.compiled.clear(w.projection.forward(lonlat(geometry[i-1])),w.projection.forward(lonlat(p)))))return {status:'invalid-geometry',legs:[],...(debug?{diagnostics:{...diagnostics,postProjection:'failed'}}:{})};
 const miles=geometry.reduce((n,p,i)=>n+(i?distanceMiles(lonlat(geometry[i-1]),lonlat(p)):0),0);
 const leg={mode:'paddle',from:a.id,to:b.id,miles,geometry,evidenceId:w.evidenceId};
 cacheLeg(network,key,leg);
 return {status:'ok',revision:network.revision,legs:[leg],...(debug?{diagnostics:{...diagnostics,returnedMiles:miles,vertices:geometry.length}}:{})};
}
// A clicked coordinate can legitimately belong to more than one candidate
// coastal partition. Region membership is search state, not visitor intent.
// Preserve the actual requested coordinates/IDs and only compare routes
// wholly validated by the existing source masks and chart buffers.
export function paddleBetween(network,from,to,options={}){
 const a=network.point(from),b=network.point(to);
 if(!network.sketch||a.waterBodyId!=='lake-superior'||b.waterBodyId!==a.waterBodyId||same(a.point,b.point))return paddleBetweenRaw(network,a,b,options);
 const aliases=p=>{
  if(!p.id.startsWith('waypoint-')&&!p.id.startsWith('camp-'))return [p];
  return [p,...[...network.waters.values()].filter(w=>w.id!==p.waterId&&(w.waterBodyId??w.id)===p.waterBodyId&&w.compiled.inside(w.projection.forward(lonlat(p.point)))).map(w=>network.point({...p,waterId:w.id}))];
 };
 const origins=aliases(a),targets=aliases(b),lower=distanceMiles(lonlat(a.point),lonlat(b.point));
 const pairs=origins.flatMap(x=>targets.map(y=>[x,y])).sort((x,y)=>Number(y[0].waterId===y[1].waterId)-Number(x[0].waterId===x[1].waterId));
 let best=null,firstFailure=null,bestMiles=Infinity;
 for(const [x,y] of pairs){
  const r=paddleBetweenRaw(network,x,y,options);
  if(r.status!=='ok'||!r.legs.length){firstFailure??=r;continue;}
  const miles=r.legs.reduce((n,l)=>n+l.miles,0);
  if(miles<bestMiles){best=r;bestMiles=miles;}
  // The unweighted geodesic is a lower bound; no seam search can improve a direct result.
  if((options.shoreWeight??1.5)===0&&bestMiles<=lower+1e-6)break;
 }
 if(!best)return firstFailure??{status:'no-water-region-connection',legs:[]};
 const legs=structuredClone(best.legs);legs[0].from=a.id;legs.at(-1).to=b.id;
 return {...best,legs};
}
function paddleAcrossRegions(network,from,to,options={}){
 const a=network.point(from),b=network.point(to),debug=options.diagnostics===true;
 if(a.waterId===b.waterId)return paddleBetweenRaw(network,a,b,options);
 if(a.waterBodyId!==b.waterBodyId)return {status:'select-portage',legs:[]};
 // Search the seam graph using actual, source-validated in-region paddle costs.
 // A straight-line seam heuristic can select a seam in a disconnected polygon.
 const nodes=new Map(),byWater=new Map(),seamLinks=new Map();
 const add=(key,point,kind,seamId=null)=>{
  const node={key,point,kind,seamId};nodes.set(key,node);
  if(!byWater.has(point.waterId))byWater.set(point.waterId,[]);
  byWater.get(point.waterId).push(node);
 };
 add('@start',a,'start');add('@destination',b,'destination');
 for(const seam of network.seams.values()){
  if(seam.from.waterBodyId!==a.waterBodyId)continue;
  const fk='@seam:'+seam.id+':from',tk='@seam:'+seam.id+':to';
  add(fk,seam.from,'seam-from',seam.id);add(tk,seam.to,'seam-to',seam.id);
  seamLinks.set(fk,tk);seamLinks.set(tk,fk);
 }
 for(const [waterId,group] of byWater){
  if(group.length>32)return {status:'region-seam-search-limit',legs:[],...(debug?{diagnostics:{waterId,nodes:group.length,limit:32}}:{})};
 }
 const best=new Map([['@start',0]]),previous=new Map(),done=new Set(),failures=[];
 let routeAttempts=0,seamHops=0;
 const relax=(fromKey,toKey,cost,edge)=>{
  if(!Number.isFinite(cost)||cost<0)return;
  if(cost<(best.get(toKey)??Infinity)){best.set(toKey,cost);previous.set(toKey,{from:fromKey,to:toKey,...edge});}
 };
 while(done.size<nodes.size){
  let key=null,cost=Infinity;
  for(const [k,v] of best)if(!done.has(k)&&v<cost){key=k;cost=v;}
  if(key===null)break;
  const current=nodes.get(key);done.add(key);
  if(key==='@destination')break;
  const linked=seamLinks.get(key);
  if(linked&&!done.has(linked)){relax(key,linked,0,{kind:'seam'});seamHops++;}
  const group=byWater.get(current.point.waterId)??[];
  for(const next of group){
   if(next.key===key||done.has(next.key))continue;
   if(current.point.point.every((v,i)=>v===next.point.point[i])){
    relax(key,next.key,0,{kind:'coincident',route:{status:'coincident-waypoints',legs:[]}});
    continue;
   }
   routeAttempts++;
   const r=paddleBetweenRaw(network,current.point,next.point,options);
   if(r.status!=='ok'){
    failures.push({from:current.point.id,to:next.point.id,waterId:current.point.waterId,status:r.status,diagnostics:r.diagnostics??null});
    continue;
   }
   const miles=r.legs.reduce((sum,l)=>sum+(Number.isFinite(l.miles)?l.miles:0),0);
   relax(key,next.key,miles,{kind:'route',route:r});
  }
 }
 if(!best.has('@destination'))return {status:failures.some(x=>x.status==='budget-exceeded')?'budget-exceeded':'no-water-region-connection',legs:[],...(debug?{diagnostics:{routeAttempts,seamHops,failures}}:{})};
 const chain=[];let cursor='@destination',guard=0;
 while(cursor!=='@start'&&guard++<=nodes.size+1){
  const edge=previous.get(cursor);if(!edge)return {status:'no-water-region-connection',legs:[]};
  chain.unshift(edge);cursor=edge.from;
 }
 if(cursor!=='@start')return {status:'no-water-region-connection',legs:[]};
 const legs=[],steps=[];let currentPoint=a;const regionPath=[a.waterId];
 for(const edge of chain){
  const fromNode=nodes.get(edge.from),toNode=nodes.get(edge.to);
  if(edge.kind==='route'){
   if(!edge.route||edge.route.status!=='ok')return {status:'invalid-region-route-chain',legs:[]};
   if(edge.route.legs.length)legs.push(...structuredClone(edge.route.legs));
   currentPoint=toNode.point;
   steps.push({kind:'route',waterId:fromNode.point.waterId,from:fromNode.point.id,to:toNode.point.id,miles:edge.route.legs.reduce((n,l)=>n+(l.miles??0),0),diagnostics:edge.route.diagnostics??null});
  }else if(edge.kind==='coincident'){
   currentPoint=toNode.point;
   steps.push({kind:'coincident',waterId:fromNode.point.waterId,from:fromNode.point.id,to:toNode.point.id,miles:0});
  }else{
   if(!fromNode.point.point.every((v,i)=>v===toNode.point.point[i]))return {status:'invalid-water-region-seam',legs:[]};
   if(legs.length){
    const last=legs.at(-1);
    if(!last.geometry?.length||!last.geometry.at(-1).every((v,i)=>v===fromNode.point.point[i]))return {status:'invalid-water-region-seam',legs:[]};
    last.to=toNode.point.id;
   }else if(currentPoint.point.every((v,i)=>v===fromNode.point.point[i])){
    currentPoint={...toNode.point,id:a.id};
   }
   currentPoint=toNode.point;regionPath.push(toNode.point.waterId);
   steps.push({kind:'seam',id:fromNode.seamId,from:fromNode.point.waterId,to:toNode.point.waterId});
  }
 }
 if(!legs.length&& !currentPoint.point.every((v,i)=>v===b.point[i]))return {status:'invalid-region-route-chain',legs:[]};
 if(legs.length&& !legs.at(-1).geometry.at(-1).every((v,i)=>v===b.point[i]))return {status:'invalid-region-route-chain',legs:[]};
 if(legs.length){legs[0].from=a.id;for(let i=1;i<legs.length;i++){if(!same(legs[i-1].geometry.at(-1),legs[i].geometry[0]))return {status:'invalid-region-route-chain',legs:[]};legs[i].from=legs[i-1].to;}legs.at(-1).to=b.id;}
 return {status:'ok',revision:network.revision,legs,coverage:'evaluated-region-seams',...(debug?{diagnostics:{regionPath,routeAttempts,seamHops,routeFailures:failures,steps,actualMiles:legs.reduce((n,l)=>n+(l.miles??0),0)}}:{})};
}
export function crossWaterSeam(network,from,id,options={}){
 const seam=network.seams.get(id);if(!seam)return {status:'unreviewed-water-seam',legs:[]};
 const a=network.point(from),reverse=a.waterId===seam.to.waterId,entry=reverse?seam.to:seam.from,exit=reverse?seam.from:seam.to;
 if(a.waterId!==entry.waterId)return {status:'wrong-water-region',legs:[]};
 const legs=[];
 if(!same(a.point,entry.point)){const r=paddleBetween(network,a,entry,options);if(r.status!=='ok')return r;legs.push(...r.legs);}
 return {status:'ok',revision:network.revision,legs,destination:exit};
}

export function crossPortage(network,from,id,options={}){
 const p=network.ports.get(id);if(!p)return {status:'unreviewed-portage',legs:[]};
 const a=network.point(from);
 let entry,exit;
 if(options.entryId!==undefined){
  if(options.entryId===p.entry.id){entry=p.entry;exit=p.exit;}
  else if(options.entryId===p.exit.id){entry=p.exit;exit=p.entry;}
  else return {status:'wrong-portage-entry',legs:[]};
 }else{
  const sameBody=[p.entry,p.exit].filter(x=>x.waterBodyId===a.waterBodyId);
  const exact=[p.entry,p.exit].find(x=>x.waterId===a.waterId);
  if(sameBody.length===1)entry=sameBody[0];
  else if(exact&&p.entry.waterId!==p.exit.waterId)entry=exact;
  else return {status:sameBody.length>1?'select-portage-entry':'wrong-waterbody',legs:[]};
  exit=entry.id===p.entry.id?p.exit:p.entry;
 }
 if(a.waterBodyId!==entry.waterBodyId)return {status:'wrong-waterbody',legs:[]};
 const reverse=entry.id===p.exit.id,legs=[];
 let startId=a.id;
 if(!same(a.point,entry.point)){
  const r=paddleBetween(network,a,entry,options);if(r.status!=='ok')return r;
  legs.push(...r.legs);startId=entry.id;
 }
 legs.push({mode:'portage',from:startId,to:exit.id,miles:p.miles,officialPortageId:id,evidenceId:p.evidenceId,geometry:reverse?[...p.geometry].reverse():p.geometry,...((network.rehearsal||network.sketch||network.planning)?{...((network.rehearsal||network.sketch)?{candidate:true}:{planningEstimate:true}),fromPoint:[...entry.point],toPoint:[...exit.point],accessGapsMeters:reverse?[...p.accessGapsMeters].reverse():[...p.accessGapsMeters]}:{})});
 return {status:'ok',revision:network.revision,legs,destination:exit};
}

// Hierarchical search: only reviewed landing transitions connect waterbody components.
// Each expansion requests a bounded water path; time includes carrying and handling.
// A failed/budget-limited edge is never replaced with a geometric shortcut.
export function expeditionRoute(network,from,to,{prefs={},waterOptions={},maxSearches=48,avoidPortages=[],objective='effort'}={}){
 const a=network.point(from),z=network.point(to),pace=settings(prefs);
 if(!['effort','distance','carry'].includes(objective)||!Number.isInteger(maxSearches)||maxSearches<1||maxSearches>128||!Array.isArray(avoidPortages)||avoidPortages.length>16)throw Error('Invalid expedition search limits');
 if(a.waterId===z.waterId&&same(a.point,z.point))return {status:'same-point',legs:[]};
 if(a.waterBodyId===z.waterBodyId){
  const direct=a.waterId===z.waterId?paddleBetween(network,a,z,waterOptions):paddleAcrossRegions(network,a,z,waterOptions);
  if(direct.status==='ok')return {status:'ok',revision:network.revision,legs:direct.legs,metrics:metrics(direct.legs,pace),searches:1,coverage:direct.coverage??'evaluated-search'};
 }
 const blocked=new Set(avoidPortages),states=new Map([['origin',{point:a,cost:0,legs:[]}]]),done=new Set();
 let searches=0,incomplete=false;
 const keyOf=p=>JSON.stringify([p.waterId,p.id,p.point]);
 const result=(state)=>({status:'ok',revision:network.revision,legs:state.legs,metrics:metrics(state.legs,pace),searches,coverage:incomplete?'partial-search':'evaluated-search'});
 const costOf=legs=>{const m=metrics(legs,pace);return objective==='distance'?m.paddle+m.portage:objective==='carry'?m.walking*1000+m.hours:m.hours;};
 const relax=(key,point,legs,base)=>{
  const cost=base.cost+costOf(legs);
  if(cost<(states.get(key)?.cost??Infinity))states.set(key,{point,cost,legs:[...base.legs,...legs]});
 };
 while(done.size<=network.ports.size*2+network.seams.size*2+2){
  let key=null,best=Infinity;
  for(const [k,v] of states)if(!done.has(k)&&v.cost<best){key=k;best=v.cost;}
  if(key===null)break;
  const s=states.get(key);done.add(key);
  if(key==='destination')return result(s);
  if(s.point.waterBodyId===z.waterBodyId){
   if(s.point.waterId===z.waterId&&same(s.point.point,z.point)&&s.legs.length){
    const legs=structuredClone(s.legs);legs.at(-1).to=z.id;
    if(s.cost<(states.get('destination')?.cost??Infinity))states.set('destination',{point:z,cost:s.cost,legs});
   }else{
    if(searches>=maxSearches)return {status:'budget-exceeded',legs:[],searches};
    searches++;const r=s.point.waterId===z.waterId?paddleBetween(network,s.point,z,waterOptions):paddleAcrossRegions(network,s.point,z,waterOptions);
    if(r.status==='ok')relax('destination',z,r.legs,s);
    else incomplete=true;
   }
  }
  for(const seam of network.seams.values()){
   if(s.point.waterId!==seam.from.waterId&&s.point.waterId!==seam.to.waterId)continue;
   const destination=s.point.waterId===seam.from.waterId?seam.to:seam.from,k=keyOf(destination);
   if(done.has(k))continue;
   if(searches>=maxSearches)return {status:'budget-exceeded',legs:[],searches};
   searches++;const r=crossWaterSeam(network,s.point,seam.id,waterOptions);
   if(r.status==='ok')relax(k,r.destination,r.legs,s);else incomplete=true;
  }
  for(const p of network.ports.values()){
   if(p.explicitOnly||blocked.has(p.officialPortageId)||![p.entry.waterId,p.exit.waterId].includes(s.point.waterId))continue;
   const exit=s.point.waterId===p.entry.waterId?p.exit:p.entry,k=keyOf(exit);
   if(done.has(k))continue;
   if(searches>=maxSearches)return {status:'budget-exceeded',legs:[],searches};
   searches++;const r=crossPortage(network,s.point,p.officialPortageId,waterOptions);
   if(r.status==='ok')relax(k,r.destination,r.legs,s);else incomplete=true;
  }
 }
 return {status:incomplete?'search-incomplete':'no-verified-connection',legs:[],searches};
}

// Reachability is an estimate of travel effort, never a promise of campsite capacity,
// weather, permits or overnight legality on the intended date. Only accepted access points
// are evaluated. Search budget exhaustion stays visible and is not classified as unreachable.
// A single least-time search for all camp estimates. Only settled access nodes
// expand. A camp is a terminal, never a connection between waterbodies.
export function reachableCamps(network,from,{hoursRemaining,prefs={},waterOptions={},maxCandidates=8,maxTotalSearches=48,avoidPortages=[]}={}){
 const start=network.point(from),pace=settings(prefs);
 if(!Number.isFinite(hoursRemaining)||hoursRemaining<0||hoursRemaining>24||!Number.isInteger(maxCandidates)||maxCandidates<1||maxCandidates>20||!Number.isInteger(maxTotalSearches)||maxTotalSearches<1||maxTotalSearches>128||!Array.isArray(avoidPortages)||avoidPortages.length>16)throw Error('Invalid reachability request');
 const camps=[...network.places.values()].filter(p=>p.kind==='campground'&&((network.rehearsal||network.sketch)?p.overnightCandidate===true:p.overnight===true));
 const near=p=>distanceMiles(lonlat(start.point),lonlat(p.point));
 const interior=network.sketch&&[...network.ports.values()].some(p=>!p.explicitOnly&&[p.entry.waterId,p.exit.waterId].includes(start.waterId));
 const priority=p=>interior&&p.waterBodyId==='lake-superior'?1:0;
 camps.sort((a,b)=>priority(a)-priority(b)||near(a)-near(b)||a.id.localeCompare(b.id));
 const targets=camps.slice(0,maxCandidates),unassessed=camps.slice(maxCandidates).map(p=>p.id);
 const blocked=new Set(avoidPortages),best=new Map(),settled=new Set(),found=new Map();
 const key=p=>JSON.stringify([p.waterId,p.point]);
 const zero={hours:0,paddle:0,portage:0,walking:0,carries:[]};
 best.set(key(start),{point:start,...zero});
 let searches=0,limited=false,failed=false;
 function extend(state,legs){
  const m=metrics(legs,pace);
  return {hours:state.hours+m.hours,paddle:state.paddle+m.paddle,portage:state.portage+m.portage,walking:state.walking+m.walking,
   carries:[...state.carries,...legs.filter(l=>l.mode==='portage').map(l=>l.officialPortageId)]};
 }
 function evaluate(search){
  if(searches>=maxTotalSearches){limited=true;return null;}
  searches++;
  const r=search();
  if(r.status!=='ok'){failed=true;return null;}
  if(r.coverage==='partial-search')failed=true;
  return r;
 }
 function relax(state,destination,search){
  const id=key(destination);
  if(settled.has(id)||best.get(id)?.hours<=state.hours)return;
  const route=evaluate(search);
  if(!route)return;
  const next=extend(state,route.legs);
  if(next.hours<(best.get(id)?.hours??Infinity))best.set(id,{point:destination,...next});
 }
 while(!limited&&targets.length){
  let state=null;
  for(const [id,s] of best)if(!settled.has(id)&&(!state||s.hours<state.hours))state=s;
  if(!state||targets.every(c=>found.get(c.id)?.hours<=state.hours))break;
  const at=state.point;
  settled.add(key(at));
  for(const camp of targets){
   if(at.waterBodyId!==camp.waterBodyId||found.get(camp.id)?.hours<=state.hours)continue;
   const r=same(at.point,camp.point)?{legs:[]}:evaluate(()=>paddleBetween(network,at,camp,waterOptions));
   if(!r)continue;
   const estimate=extend(state,r.legs);
   if(estimate.hours<(found.get(camp.id)?.hours??Infinity))found.set(camp.id,estimate);
  }
  if(targets.every(c=>found.get(c.id)?.hours<=state.hours))break;
  for(const port of network.ports.values()){
   if(port.explicitOnly||blocked.has(port.officialPortageId))continue;
   const entry=[port.entry,port.exit].find(p=>p.waterId===at.waterId);
   if(!entry)continue;
   relax(state,entry===port.entry?port.exit:port.entry,()=>crossPortage(network,at,port.officialPortageId,{...waterOptions,entryId:entry.id}));
  }
  for(const seam of network.seams.values()){
   if(at.waterId!==seam.from.waterId&&at.waterId!==seam.to.waterId)continue;
   relax(state,at.waterId===seam.from.waterId?seam.to:seam.from,()=>crossWaterSeam(network,at,seam.id,waterOptions));
  }
 }
 const incomplete=limited||failed;
 const results=targets.map(({id,name})=>{
  const m=found.get(id);
  if(!m)return {id,name,status:limited?'budget-exceeded':failed?'search-incomplete':'no-verified-connection'};
  return {id,name,...m,status:m.hours<=hoursRemaining?'within-budget':incomplete?'search-incomplete':'outside-estimated-budget',
   remainingHours:hoursRemaining-m.hours,coverage:incomplete?'partial-search':'evaluated-search'};
 }).sort((a,b)=>(a.hours??Infinity)-(b.hours??Infinity));
 return {status:'ok',revision:network.revision,hoursRemaining,results,unassessed,searches,coverage:unassessed.length||incomplete?'partial':'evaluated',caveat:'Estimated movement and handling only; no weather, availability or permit confirmation.'};
}

// Fixed access nodes are a much smaller graph than arbitrary water points. Compile only
// reviewed, same-waterbody pairs offline, then seed the runtime cache in the worker.
// The artifact is an optimization; it cannot add a landing, carry or new water coverage.
export function fixedAccessPoints(network){
 const out=new Map();
 for(const p of network.ports.values())for(const q of [p.entry,p.exit]){const old=out.get(q.id);if(old&&(!same(old.point,q.point)||old.waterId!==q.waterId))throw Error('Conflicting fixed access ID');out.set(q.id,q);}
 for(const p of network.places.values()){
  if(out.has(p.id))throw Error('Duplicate fixed access ID');
  out.set(p.id,p);
 }
 return out;
}
export function precomputeFixedRoutes(network,{waterOptions={},maxPairs=128}={}){
 if(!Number.isInteger(maxPairs)||maxPairs<1||maxPairs>256)throw Error('Invalid precompute budget');
 const points=[...fixedAccessPoints(network).values()],routes=[],failures=[];
 let attempted=0,unattempted=0,vertices=0;
 for(const a of points)for(const b of points){
  if(a.id===b.id||a.waterId!==b.waterId||same(a.point,b.point))continue;
  if(attempted>=maxPairs||vertices>=100000){unattempted++;continue;}
  attempted++;
  const r=paddleBetween(network,a,b,waterOptions);
  if(r.status!=='ok'){failures.push({from:a.id,to:b.id,status:r.status});continue;}
  const leg=r.legs[0];
  if(leg.geometry.length>10000||vertices+leg.geometry.length>100000){failures.push({from:a.id,to:b.id,status:'artifact-size-limit'});continue;}
  routes.push({from:a.id,to:b.id,leg});vertices+=leg.geometry.length;
 }
 return {schemaVersion:1,networkRevision:network.revision,waterOptions:structuredClone(waterOptions),routes,attempted,unattempted,failures,vertices};
}
export function seedFixedRoutes(network,artifact){
 if(artifact?.schemaVersion!==1||artifact.networkRevision!==network.revision||!Array.isArray(artifact.routes)||artifact.routes.length>256||!artifact.waterOptions||typeof artifact.waterOptions!=='object')throw Error('Precomputed route revision or contract mismatch');
 const o=artifact.waterOptions;
 // Explicit defaults mirror shoreRoute. Reject malformed values even if no computation is needed.
 const effective={step:40,shoreWeight:1.5,preferredShore:80,maxExpanded:20000,maxChecks:20000000,...o};
 if(!Number.isFinite(effective.step)||effective.step<5||effective.step>200||!Number.isFinite(effective.shoreWeight)||effective.shoreWeight<0||effective.shoreWeight>10||!Number.isFinite(effective.preferredShore)||effective.preferredShore<0||effective.preferredShore>1000||!Number.isInteger(effective.maxExpanded)||effective.maxExpanded<1||effective.maxExpanded>100000||!Number.isInteger(effective.maxChecks)||effective.maxChecks<1||effective.maxChecks>100000000)throw Error('Invalid precomputed preferences');
 const points=fixedAccessPoints(network),prepared=[],seen=new Set();let vertices=0,checks=0;
 for(const item of artifact.routes){
  const a=points.get(item.from),b=points.get(item.to),l=item.leg;
  if(!a||!b||a.id===b.id||a.waterId!==b.waterId||l?.mode!=='paddle'||l.from!==a.id||l.to!==b.id||!Array.isArray(l.geometry)||l.geometry.length<2||l.geometry.length>10000||!l.geometry.every(coord)||!same(l.geometry[0],a.point)||!same(l.geometry.at(-1),b.point))throw Error('Invalid precomputed access route');
  const w=network.waters.get(a.waterId),key=cacheKey(a,b,o);
  if(seen.has(key)||l.evidenceId!==w.evidenceId)throw Error('Duplicate or mismatched route evidence');seen.add(key);
  vertices+=l.geometry.length;checks+=l.geometry.length*w.compiled.edgeCount;
  if(vertices>100000||checks>100000000)throw Error('Precomputed verification budget exceeded');
  const projected=l.geometry.map(p=>w.projection.forward(lonlat(p)));
  if(!projected.every((p,i)=>!i||w.compiled.clear(projected[i-1],p)))throw Error('Precomputed route crosses land');
  const miles=l.geometry.reduce((n,p,i)=>n+(i?distanceMiles(lonlat(l.geometry[i-1]),lonlat(p)):0),0);
  if(!Number.isFinite(l.miles)||miles<=0||Math.abs(miles-l.miles)>1e-6)throw Error('Precomputed distance mismatch');
  prepared.push({key,leg:{mode:'paddle',from:a.id,to:b.id,evidenceId:w.evidenceId,miles,geometry:l.geometry}});
 }
 for(const p of prepared)cacheLeg(network,p.key,p.leg);
 return {status:'ok',routes:prepared.length,vertices};
}
