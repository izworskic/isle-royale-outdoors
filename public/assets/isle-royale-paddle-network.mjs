import {maskFor,distanceMiles} from './isle-royale-water-source.mjs';
import {compileWaterMask,shoreRoute} from './isle-royale-shore-routing.mjs';
import {publishedPortages,metrics,settings} from './isle-royale-expedition-engine.mjs';
// Release input is a separately reviewed, versioned asset. Candidate harvests must never be passed here.
const label=x=>typeof x==='string'&&x.trim().length>0;
const coord=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const lonlat=p=>[p[1],p[0]];
function reviewed(x){return x?.review==='accepted'&&label(x.evidenceId)&&label(x.reviewReceipt);}
export function compilePaddleNetwork(bundle,official){
 if(bundle?.schemaVersion!==1||!reviewed(bundle)||!label(bundle.revision)||!Array.isArray(bundle.water)||!Array.isArray(bundle.portages)||!Array.isArray(bundle.places)||bundle.water.length>100||bundle.portages.length>16||bundle.places.length>300)throw Error('Unaccepted paddle network');
 const waters=new Map(),ports=new Map(),places=new Map(),inventory=new Map(publishedPortages(official).map(p=>[p.id,p]));
 for(const w of bundle.water){
  if(!reviewed(w)||!label(w.id)||waters.has(w.id)||!label(w.source)||!Array.isArray(w.rings))throw Error('Unaccepted water geometry');
  const c=maskFor(w);waters.set(w.id,{...w,...c,compiled:compileWaterMask(c.mask)});
 }
 function point(p){
  const w=waters.get(p?.waterId);
  if(!w||!label(p.id)||!coord(p.point)||!w.compiled.inside(w.projection.forward(lonlat(p.point))))throw Error('Point outside accepted water');
  return {id:p.id,point:[...p.point],waterId:p.waterId,evidenceId:w.evidenceId,kind:'waypoint',overnight:false};
 }
 for(const p of bundle.portages){
  const fact=inventory.get(p.officialPortageId);
  if(!reviewed(p)||!fact||ports.has(p.officialPortageId)||!Array.isArray(p.geometry)||p.geometry.length<2||p.geometry.length>10000||!p.geometry.every(coord))throw Error('Unaccepted portage geometry');
  const a=point(p.entry),z=point(p.exit);
  if(a.waterId===z.waterId||!same(p.geometry[0],a.point)||!same(p.geometry.at(-1),z.point)||!reviewed(p.entry)||!reviewed(p.exit)||a.id===z.id)throw Error('Unaccepted landing transition');
  if(waters.get(a.waterId).name!==fact.from||waters.get(z.waterId).name!==fact.to)throw Error('Portage waterbody identity mismatch');
  ports.set(p.officialPortageId,{...p,entry:a,exit:z,miles:fact.miles,number:fact.number});
 }
 for(const p of bundle.places){
  if(!reviewed(p)||!['campground','dock','pickup'].includes(p.kind)||places.has(p.id)||!label(p.name))throw Error('Unaccepted place');
  const q=point(p);places.set(p.id,{...q,name:p.name,kind:p.kind,overnight:p.kind==='campground'&&p.overnight===true,evidenceId:p.evidenceId});
 }
 return {revision:bundle.revision,waters,ports,places,point,routeCache:new Map(),cacheVertices:0,cacheHits:0};
}
export function clickWaypoint(network,p){
 return network.point(p);
}
export function paddleBetween(network,from,to,options={}){
 const a=network.point(from),b=network.point(to);
 if(a.waterId!==b.waterId)return {status:'select-portage',legs:[]};
 if(same(a.point,b.point))return {status:a.id===b.id?'same-point':'coincident-waypoints',legs:[]};
 const w=network.waters.get(a.waterId);
 // Geometry cache belongs to one immutable compiled network. Key includes exact endpoints
 // and every supported search option; pace and waypoint IDs are deliberately not geometry inputs.
 const keys=['step','shoreWeight','preferredShore','maxExpanded','maxChecks'];
 if(keys.some(k=>options[k]!==undefined&&!Number.isFinite(options[k])))throw Error('Invalid water search options');
 const key=JSON.stringify([a.waterId,a.point,b.point,keys.map(k=>options[k]??null)]);
 const cache=network.routeCache;
 if(cache.has(key)){
  const hit=cache.get(key);cache.delete(key);cache.set(key,hit);network.cacheHits++;
  return {status:'ok',revision:network.revision,legs:[{...structuredClone(hit),from:a.id,to:b.id}]};
 }
 const r=shoreRoute(w.compiled,w.projection.forward(lonlat(a.point)),w.projection.forward(lonlat(b.point)),options);
 if(r.status!=='ok'||r.geometry.length<2||!r.geometry.every((p,i)=>!i||w.compiled.clear(r.geometry[i-1],p)))return {status:r.status==='ok'?'invalid-geometry':r.status,legs:[]};
 const raw=r.geometry.map(w.projection.inverse);const geometry=raw.map(lonlat);geometry[0]=a.point;geometry[geometry.length-1]=b.point;
 // Recheck the exact returned endpoint coordinates after inverse projection.
 if(!geometry.every((p,i)=>!i||w.compiled.clear(w.projection.forward(lonlat(geometry[i-1])),w.projection.forward(lonlat(p)))))return {status:'invalid-geometry',legs:[]};
 const miles=geometry.reduce((n,p,i)=>n+(i?distanceMiles(lonlat(geometry[i-1]),lonlat(p)):0),0);
 const leg={mode:'paddle',from:a.id,to:b.id,miles,geometry,evidenceId:w.evidenceId};
 if(geometry.length<=10000){
  while(cache.size>=256||network.cacheVertices+geometry.length>100000){
   const oldest=cache.keys().next().value;if(oldest===undefined)break;
   network.cacheVertices-=cache.get(oldest).geometry.length;cache.delete(oldest);
  }
  cache.set(key,structuredClone(leg));network.cacheVertices+=geometry.length;
 }
 return {status:'ok',revision:network.revision,legs:[leg]};
}
export function crossPortage(network,from,id,options={}){
 const p=network.ports.get(id);if(!p)return {status:'unreviewed-portage',legs:[]};
 const a=network.point(from),reverse=a.waterId===p.exit.waterId;
 const entry=reverse?p.exit:p.entry,exit=reverse?p.entry:p.exit;
 if(a.waterId!==entry.waterId)return {status:'wrong-waterbody',legs:[]};
 const legs=[];
 let startId=a.id;
 if(!same(a.point,entry.point)){
  const r=paddleBetween(network,a,entry,options);if(r.status!=='ok')return r;
  legs.push(...r.legs);startId=entry.id;
 }
 legs.push({mode:'portage',from:startId,to:exit.id,miles:p.miles,officialPortageId:id,evidenceId:p.evidenceId,geometry:reverse?[...p.geometry].reverse():p.geometry});
 return {status:'ok',revision:network.revision,legs,destination:exit};
}

// Hierarchical search: only reviewed landing transitions connect waterbody components.
// Each expansion requests a bounded water path; time includes carrying and handling.
// A failed/budget-limited edge is never replaced with a geometric shortcut.
export function expeditionRoute(network,from,to,{prefs={},waterOptions={},maxSearches=48,avoidPortages=[]}={}){
 const a=network.point(from),z=network.point(to),pace=settings(prefs);
 if(!Number.isInteger(maxSearches)||maxSearches<1||maxSearches>128||!Array.isArray(avoidPortages)||avoidPortages.length>16)throw Error('Invalid expedition search limits');
 if(a.waterId===z.waterId&&same(a.point,z.point))return {status:'same-point',legs:[]};
 const blocked=new Set(avoidPortages),states=new Map([['origin',{point:a,cost:0,legs:[]}]]),done=new Set();
 let searches=0,incomplete=false;
 const keyOf=p=>JSON.stringify([p.waterId,p.id,p.point]);
 const result=(state)=>({status:'ok',revision:network.revision,legs:state.legs,metrics:metrics(state.legs,pace),searches,coverage:incomplete?'partial-search':'evaluated-search'});
 const relax=(key,point,legs,base)=>{
  const cost=base.cost+metrics(legs,pace).hours;
  if(cost<(states.get(key)?.cost??Infinity))states.set(key,{point,cost,legs:[...base.legs,...legs]});
 };
 while(done.size<=network.ports.size*2+2){
  let key=null,best=Infinity;
  for(const [k,v] of states)if(!done.has(k)&&v.cost<best){key=k;best=v.cost;}
  if(key===null)break;
  const s=states.get(key);done.add(key);
  if(key==='destination')return result(s);
  if(s.point.waterId===z.waterId){
   if(same(s.point.point,z.point)&&s.legs.length){
    const legs=structuredClone(s.legs);legs.at(-1).to=z.id;
    if(s.cost<(states.get('destination')?.cost??Infinity))states.set('destination',{point:z,cost:s.cost,legs});
   }else{
    if(searches>=maxSearches)return {status:'budget-exceeded',legs:[],searches};
    searches++;const r=paddleBetween(network,s.point,z,waterOptions);
    if(r.status==='ok')relax('destination',z,r.legs,s);
    else incomplete=true;
   }
  }
  for(const p of network.ports.values()){
   if(blocked.has(p.officialPortageId)||![p.entry.waterId,p.exit.waterId].includes(s.point.waterId))continue;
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
export function reachableCamps(network,from,{hoursRemaining,prefs={},waterOptions={},maxCandidates=8,maxTotalSearches=48,avoidPortages=[]}={}){
 const start=network.point(from),pace=settings(prefs);
 if(!Number.isFinite(hoursRemaining)||hoursRemaining<0||hoursRemaining>24||!Number.isInteger(maxCandidates)||maxCandidates<1||maxCandidates>20||!Number.isInteger(maxTotalSearches)||maxTotalSearches<1||maxTotalSearches>128)throw Error('Invalid reachability request');
 const camps=[...network.places.values()].filter(p=>p.kind==='campground'&&p.overnight===true);
 const lower=p=>distanceMiles(lonlat(start.point),lonlat(p.point))/Math.max(pace.paddle,pace.walk);
 camps.sort((a,b)=>lower(a)-lower(b)||a.id.localeCompare(b.id));
 const results=[],unassessed=[];let searches=0,evaluated=0;
 for(const camp of camps){
  if(evaluated>=maxCandidates||searches>=maxTotalSearches){unassessed.push(camp.id);continue;}
  evaluated++;
  if(start.waterId===camp.waterId&&same(start.point,camp.point)){results.push({id:camp.id,name:camp.name,status:'within-budget',hours:0,paddle:0,portage:0,walking:0,remainingHours:hoursRemaining,coverage:'evaluated-search'});continue;}
  const r=expeditionRoute(network,start,camp,{prefs:pace,waterOptions,maxSearches:Math.min(48,maxTotalSearches-searches),avoidPortages});
  searches+=r.searches??0;
  if(r.status!=='ok'){results.push({id:camp.id,name:camp.name,status:r.status});continue;}
  const m=r.metrics;
  results.push({id:camp.id,name:camp.name,status:m.hours<=hoursRemaining?'within-budget':r.coverage==='partial-search'?'search-incomplete':'outside-estimated-budget',hours:m.hours,paddle:m.paddle,portage:m.portage,walking:m.walking,remainingHours:hoursRemaining-m.hours,coverage:r.coverage});
 }
 results.sort((a,b)=>(a.hours??Infinity)-(b.hours??Infinity));
 return {status:'ok',revision:network.revision,hoursRemaining,results,unassessed,searches,coverage:unassessed.length||results.some(r=>['search-incomplete','budget-exceeded'].includes(r.status)||r.coverage==='partial-search')?'partial':'evaluated',caveat:'Estimated movement and handling only; no weather, availability or permit confirmation.'};
}
