import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {compilePaddleNetwork,seedFixedRoutes,expeditionRoute} from '../public/assets/isle-royale-paddle-network.mjs';
import {newTrip,startTrip,requestExtension,appendExtension,endDay,nextDay,dayExtensions,tripSummary,updatePace} from '../public/assets/isle-royale-trip-editor.mjs';
import {snapshotTrip,restoreTrip,tripGPX,tripGeoJSON} from '../public/assets/isle-royale-trip-persistence.mjs';
import {interiorReviewScope} from '../public/isle-royale-map/expedition-preview/owner-review-network.mjs';
const bundle=interiorReviewScope(JSON.parse(await readFile('routing-evidence/interactive-rehearsal-network.json','utf8')));
const official=JSON.parse(await readFile('public/isle-royale-map/data/official-portages-2026.json','utf8'));
assert.equal(bundle.purpose,'geographic-rehearsal-not-release');
assert.throws(()=>compilePaddleNetwork(bundle,official));
const start=performance.now(),network=compilePaddleNetwork(bundle,official,{rehearsal:true});
const seeded=seedFixedRoutes(network,bundle.precomputed),compileMs=performance.now()-start;
const options={waterOptions:bundle.precomputed.waterOptions};
const place=id=>{const p=network.places.get(id);assert.ok(p,id);return p;};
const sequence=['arrival','west-chickenbone','richie-canoe','intermediate','wood','intermediate','wood','richie-canoe'];
let trip=startTrip(newTrip({}, {rehearsal:true}),place(sequence[0]));
const times=[],routes=[];
function calculate(a,b){
 const t=performance.now(),r=expeditionRoute(network,a,b,options);times.push(performance.now()-t);assert.equal(r.status,'ok',a.id+' to '+b.id);
 assert.ok(r.legs.length);assert.ok(r.legs.every(l=>l.miles>0&&l.geometry.length>=2));
 return r;
}
for(let i=1;i<sequence.length;i++){
 const to=place(sequence[i]),from=place(sequence[i-1]),q=requestExtension(trip,to),r=calculate(from,to);
 const before=structuredClone(trip),a=appendExtension(trip,q,r);assert.equal(a.status,'ok');assert.deepEqual(trip,before);
 trip=a.trip;routes.push({from:from.id,to:to.id,legs:r.legs.length,paddle:r.metrics.paddle,portage:r.metrics.portage,hours:r.metrics.hours});
 assert.equal(dayExtensions(trip.days.at(-1),{rehearsal:true}).length,1);
 assert.equal(appendExtension(trip,q,r).status,'stale');
 if(i<sequence.length-1){trip=endDay(trip,{overnightCandidate:true});trip=nextDay(trip);assert.deepEqual(trip.days.at(-1).waypoints[0],to);}
 else trip=endDay(trip,{finish:true});
}
assert.equal(trip.days.length,7);assert.equal(trip.finished,true);
assert.equal(tripSummary(trip).length,7);
assert.ok(routes[4].portage>0);assert.ok(Math.abs(routes[4].portage-routes[5].portage)<1e-8);
assert.ok(Math.abs(routes[4].paddle-routes[5].paddle)<1e-6);
const baseline=tripSummary(trip).reduce((n,d)=>n+d.hours,0);
const slower=updatePace(trip,{paddle:1.5,carries:3});
assert.ok(tripSummary(slower).reduce((n,d)=>n+d.hours,0)>baseline);
assert.deepEqual(slower.days,trip.days);
assert.throws(()=>snapshotTrip(trip,network.revision));
assert.throws(()=>tripGPX(trip,network.revision));
assert.throws(()=>tripGeoJSON(trip,network.revision));
assert.throws(()=>restoreTrip(network,{trip}));
const blocked=[...network.ports.keys()];
const no=expeditionRoute(network,place('arrival'),place('wood'),{...options,avoidPortages:blocked});
assert.notEqual(no.status,'ok');assert.deepEqual(no.legs,[]);
const limited=expeditionRoute(network,place('arrival'),place('wood'),{...options,maxSearches:1});
assert.notEqual(limited.status,'ok');assert.deepEqual(limited.legs,[]);
const warm=[];
for(let i=0;i<35;i++){
 const ix=i%(sequence.length-1),t=performance.now(),r=expeditionRoute(network,place(sequence[ix]),place(sequence[ix+1]),options);
 warm.push(performance.now()-t);assert.equal(r.status,'ok');
}
const p95=a=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1];
const receipt={status:'candidate-pressure-test-pass',revision:network.revision,acceptedLandings:0,compileMs,seeded,routes,days:trip.days.length,initialSearchMs:times,warmSearchCount:warm.length,warmP95Ms:p95(warm),warmMaxMs:Math.max(...warm),blocked:no.status,budget:limited.status,cacheHits:network.cacheHits,notes:'Retained geography only. Node engine timing, not measured visitor task time. No acceptance of physical access or navigation.'};
await mkdir('live-cartography-evidence',{recursive:true});
await writeFile('live-cartography-evidence/pressure-receipt.json',JSON.stringify(receipt,null,2));
console.log(JSON.stringify(receipt,null,2));
assert.ok(receipt.warmP95Ms<=500,'Warm route p95 exceeds 500 ms');
