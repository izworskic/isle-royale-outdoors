const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const net=import('../public/assets/isle-royale-paddle-network.mjs'),trip=import('../public/assets/isle-royale-trip-editor.mjs');
const official=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/isle-royale-map/data/official-portages-2026.json'),'utf8'));
const review={review:'accepted',evidenceId:'synthetic-only',reviewReceipt:'synthetic-test'};
const ring=(x)=>[[x,48],[x+.01,48],[x+.01,48.01],[x,48.01],[x,48]];
const fixture=()=>{const p=official.portages.find(p=>p.number===10);
 return {schemaVersion:1,revision:'synthetic',...review,water:[{id:'a',name:p.from,rings:[ring(-88.8)],source:'synthetic',...review},{id:'b',name:p.to,rings:[ring(-88.78)],source:'synthetic',...review}],portages:[{officialPortageId:p.id,...review,entry:{id:'in',waterId:'a',point:[48.005,-88.792],...review},exit:{id:'out',waterId:'b',point:[48.005,-88.778],...review},geometry:[[48.005,-88.792],[48.005,-88.778]]}],places:[{id:'camp',name:'Synthetic camp',kind:'campground',overnight:true,waterId:'b',point:[48.006,-88.775],...review}]};};
test('click, carry and resume preserve continuous exact endpoint geometry',async()=>{
 const n=await net,t=await trip,f=fixture(),g=n.compilePaddleNetwork(f,official),start=n.clickWaypoint(g,{id:'start',waterId:'a',point:[48.005,-88.798]}),end=g.places.get('camp');
 let s=t.startTrip(t.newTrip(),start),r=n.crossPortage(g,start,f.portages[0].officialPortageId,{shoreWeight:0});
 assert.equal(r.status,'ok');assert.deepEqual(r.legs.map(x=>x.mode),['paddle','portage']);assert.equal(r.legs[1].miles,.2);
 s=t.appendExtension(s,t.requestExtension(s,r.destination),r).trip;
 const p=n.paddleBetween(g,r.destination,end,{shoreWeight:0});assert.equal(p.status,'ok');
 s=t.appendExtension(s,t.requestExtension(s,end),p).trip;
 assert.equal(s.days[0].waypoints.at(-1).id,'camp');s=t.nextDay(t.endDay(s,{overnightVerified:true}));assert.deepEqual(s.days[1].waypoints[0],end);
 const reverse=n.crossPortage(g,end,f.portages[0].officialPortageId,{shoreWeight:0});assert.equal(reverse.status,'ok');assert.equal(reverse.destination.id,'in');
});
test('reviewed geometry contract rejects candidate inputs and unsupported crosses',async()=>{
 const n=await net,f=fixture();f.portages[0].entry.review='candidate-not-reviewed';assert.throws(()=>n.compilePaddleNetwork(f,official));
 const h=fixture();h.water[0].name='Wrong';assert.throws(()=>n.compilePaddleNetwork(h,official));
 const g=n.compilePaddleNetwork(fixture(),official),a=n.clickWaypoint(g,{id:'a',waterId:'a',point:[48.005,-88.798]}),z=g.places.get('camp');
 assert.equal(n.paddleBetween(g,a,z).status,'select-portage');assert.equal(n.crossPortage(g,a,'unreviewed').status,'unreviewed-portage');
 assert.throws(()=>n.clickWaypoint(g,{id:'land',waterId:'a',point:[48.005,-88.785]}));
});

test('automatic route between waterbodies includes carries and preserves direction and endpoints',async()=>{
 const n=await net,t=await trip,f=fixture(),g=n.compilePaddleNetwork(f,official),a=n.clickWaypoint(g,{id:'origin',waterId:'a',point:[48.005,-88.798]}),z=g.places.get('camp');
 const options={waterOptions:{shoreWeight:0},prefs:{paddle:3,carries:2}};
 const r=n.expeditionRoute(g,a,z,options);assert.equal(r.status,'ok');assert.deepEqual(r.legs.map(x=>x.mode),['paddle','portage','paddle']);assert.equal(r.metrics.walking,.2*3);
 const s=t.startTrip(t.newTrip(),a);assert.equal(t.appendExtension(s,t.requestExtension(s,z),r).status,'ok');
 const reverse=n.expeditionRoute(g,z,a,options);assert.equal(reverse.status,'ok');assert.deepEqual(reverse.legs[1].geometry,[...r.legs[1].geometry].reverse());
 assert.equal(n.expeditionRoute(g,a,z,{...options,avoidPortages:[f.portages[0].officialPortageId]}).status,'no-verified-connection');
 assert.equal(n.expeditionRoute(g,a,z,{...options,maxSearches:1}).status,'budget-exceeded');
 const direct=n.expeditionRoute(g,a,g.ports.values().next().value.exit,options);assert.equal(direct.status,'ok');assert.equal(direct.legs.at(-1).mode,'portage');
});

test('reachable camps honor travel effort, carry settings and incomplete search limits',async()=>{
 const n=await net,g=n.compilePaddleNetwork(fixture(),official),a=n.clickWaypoint(g,{id:'origin',waterId:'a',point:[48.005,-88.798]});
 const opt={waterOptions:{shoreWeight:0},prefs:{paddle:3,carries:2}};
 const near=n.reachableCamps(g,a,{...opt,hoursRemaining:3});assert.equal(near.results[0].status,'within-budget');assert.ok(near.results[0].hours>0);assert.equal(near.results[0].portage,.2);
 const far=n.reachableCamps(g,a,{...opt,hoursRemaining:.01});assert.equal(far.results[0].status,'outside-estimated-budget');
 const budget=n.reachableCamps(g,a,{...opt,hoursRemaining:3,maxTotalSearches:1});assert.equal(budget.coverage,'partial');assert.equal(budget.results[0].status,'budget-exceeded');
});

test('seven-day trip survives snapshot restore without rerouting and exports per-leg geometry',async()=>{
 const n=await net,t=await trip,p=await import('../public/assets/isle-royale-trip-persistence.mjs'),g=n.compilePaddleNetwork(fixture(),official),a=n.clickWaypoint(g,{id:'origin',waterId:'a',point:[48.005,-88.798]}),z=g.places.get('camp');
 let s=t.startTrip(t.newTrip(),a),r=n.expeditionRoute(g,a,z,{waterOptions:{shoreWeight:0}});
 assert.equal(r.status,'ok');s=t.appendExtension(s,t.requestExtension(s,z),r).trip;
 for(let i=1;i<7;i++)s=t.nextDay(t.endDay(s,{overnightVerified:true}));
 s=t.endDay(s,{finish:true});const doc=p.snapshotTrip(s,g.revision),restored=p.restoreTrip(g,JSON.parse(JSON.stringify(doc)));
 assert.equal(restored.status,'ok');assert.deepEqual(restored.trip.days,s.days);assert.equal(restored.trip.finished,true);
 const legacy=structuredClone(doc);for(const day of legacy.trip.days)delete day.overnightVerified;const legacyRestored=p.restoreTrip(g,legacy);assert.equal(legacyRestored.status,'ok');assert.ok(legacyRestored.trip.days.slice(0,-1).every(day=>day.overnightVerified));assert.equal(legacyRestored.trip.days.at(-1).overnightVerified,false);
 const geo=p.tripGeoJSON(s,g.revision);assert.equal(geo.features.length,3);assert.deepEqual(geo.features[0].geometry.coordinates[0],[a.point[1],a.point[0]]);
 assert.match(p.tripGPX(s,g.revision),/<trkpt lat="48.005" lon="-88.798">/);
 assert.equal(p.restoreTrip(g,{...doc,networkRevision:'changed'}).status,'network-changed');
 const bad=structuredClone(doc);bad.trip.days[0].legs[0].miles+=1;assert.throws(()=>p.restoreTrip(g,bad));
 const wrong=structuredClone(doc);wrong.trip.days[0].legs[1].geometry[0][0]+=.0001;assert.throws(()=>p.restoreTrip(g,wrong));
 const fake=structuredClone(doc);fake.trip.days[0].waypoints.at(-1).id='fake-camp';assert.throws(()=>p.restoreTrip(g,fake));
});

test('water geometry cache reuses exact endpoints across waypoint IDs without sharing mutable results',async()=>{
 const n=await net,g=n.compilePaddleNetwork(fixture(),official),a=n.clickWaypoint(g,{id:'a1',waterId:'a',point:[48.005,-88.798]}),b=n.clickWaypoint(g,{id:'b1',waterId:'a',point:[48.005,-88.793]});
 const opt={shoreWeight:0},r=n.paddleBetween(g,a,b,opt);assert.equal(r.status,'ok');assert.equal(g.cacheHits,0);
 const q=n.paddleBetween(g,{...a,id:'a2'},{...b,id:'b2'},opt);assert.equal(g.cacheHits,1);assert.equal(q.legs[0].from,'a2');assert.equal(q.legs[0].to,'b2');assert.deepEqual(q.legs[0].geometry,r.legs[0].geometry);
 q.legs[0].geometry[0][0]=0;const z=n.paddleBetween(g,a,b,opt);assert.equal(z.legs[0].geometry[0][0],48.005);assert.equal(g.cacheHits,2);
 n.paddleBetween(g,a,b,{shoreWeight:1});assert.equal(g.cacheHits,2);
});

test('fixed landing route artifacts are revision bound, validated atomically and accelerate reuse',async()=>{
 const n=await net,g=n.compilePaddleNetwork(fixture(),official),fresh=n.compilePaddleNetwork(fixture(),official),waterOptions={shoreWeight:0};
 const artifact=n.precomputeFixedRoutes(g,{waterOptions});assert.equal(artifact.routes.length,2);
 assert.equal(n.seedFixedRoutes(fresh,artifact).routes,2);
 const port=fresh.ports.values().next().value,camp=fresh.places.get('camp');
 assert.equal(n.paddleBetween(fresh,port.exit,camp,waterOptions).status,'ok');assert.equal(fresh.cacheHits,1);
 const changed=structuredClone(artifact);changed.networkRevision='wrong';assert.throws(()=>n.seedFixedRoutes(fresh,changed));
 const corrupt=structuredClone(artifact);corrupt.routes[0].leg.geometry.splice(1,0,[48.005,-88.9]);const clean=n.compilePaddleNetwork(fixture(),official);assert.throws(()=>n.seedFixedRoutes(clean,corrupt));assert.equal(clean.routeCache.size,0);
 assert.throws(()=>n.paddleBetween(fresh,port.exit,camp,{shoreWeight:null}));
});

test('compare route strategies without altering trip and report sampled exposure honestly',async()=>{
 const n=await net,d=await import('../public/assets/isle-royale-expedition-decisions.mjs'),g=n.compilePaddleNetwork(fixture(),official),a=n.clickWaypoint(g,{id:'origin',waterId:'a',point:[48.005,-88.798]}),z=g.places.get('camp');
 const result=d.compareExpeditionRoutes(g,a,z,{waterOptions:{step:25},wind:{fromDegrees:270,speedMph:10}});
 assert.equal(result.status,'ok');assert.equal(result.results.length,3);
 for(const v of result.results){assert.equal(v.status,'ok');assert.ok(v.route.metrics.portage===.2);assert.ok(v.exposure.sampled>0);assert.ok(v.exposure.wind.meanHeadwindComponentMph<=10);}
 assert.throws(()=>d.exposureSummary(g,result.results[0].route.legs,{wind:{fromDegrees:360,speedMph:1}}));
 const short=d.exposureSummary(g,result.results[0].route.legs,{maxSamples:1});assert.equal(short.coverage,'partial');
 for(const w of g.waters.values())w.artificialClip=true;
 assert.equal(d.exposureSummary(g,result.results[0].route.legs).maxSampledBoundaryMeters,null);
});
test('transport clock assumptions and offline field notebook preserve dates and escape user text',async()=>{
 const n=await net,t=await trip,f=await import('../public/assets/isle-royale-field-notebook.mjs'),g=n.compilePaddleNetwork(fixture(),official),a=n.clickWaypoint(g,{id:'origin',waterId:'a',point:[48.005,-88.798]}),z=g.places.get('camp');
 let s=t.startTrip(t.newTrip(),a),r=n.expeditionRoute(g,a,z,{waterOptions:{shoreWeight:0}});s=t.appendExtension(s,t.requestExtension(s,z),r).trip;s=t.endDay(s,{finish:true});
 const opt={arrivalDate:'2027-07-01',departureDate:'2027-07-01',arrivalTime:'10:00',departureTime:'16:00'};
 const p=f.transportPlan(s,opt);assert.equal(p.dateMatch,true);assert.equal(p.departureDayWindowMinutes,240);assert.ok(p.departureSlackMinutes>0);
 assert.equal(f.transportPlan(s,{...opt,departureDate:'2027-07-02'}).departureSlackMinutes,null);
 assert.throws(()=>f.transportPlan(s,{...opt,arrivalDate:'2027-02-30'}));
 const html=f.fieldNotebook(s,'<script>unsafe</script>',p);assert.match(html,/Geographic revision: &lt;script&gt;/);assert.match(html,/Day 1/);assert.match(html,/Transportation assumptions/);assert.doesNotMatch(html,/<script|https?:\/\//);
});

test('ordinary restore strips untrusted rehearsal endpoint overrides before rendering',async()=>{
 const n=await net,t=await trip,p=await import('../public/assets/isle-royale-trip-persistence.mjs'),g=n.compilePaddleNetwork(fixture(),official),a=n.clickWaypoint(g,{id:'origin',waterId:'a',point:[48.005,-88.798]}),z=g.places.get('camp');
 let s=t.startTrip(t.newTrip(),a),r=n.expeditionRoute(g,a,z,{waterOptions:{shoreWeight:0}});assert.equal(r.status,'ok');
 s=t.appendExtension(s,t.requestExtension(s,z),r).trip;
 const doc=p.snapshotTrip(s,g.revision),last=doc.trip.days[0].legs.at(-1);
 last.toPoint=[48.1,-88.8];last.fromPoint=[48.2,-88.9];last.accessGapsMeters=[10,20];last.candidate=true;
 const restored=p.restoreTrip(g,doc);assert.equal(restored.status,'ok');assert.deepEqual(restored.trip.days,s.days);
 assert.equal(t.dayExtensions(restored.trip.days[0]).length,1);
 assert.equal(t.dayExtensions(doc.trip.days[0]).length,1);
});

test('via insertion, dragging and removal preserve other days, exact endpoints and carry boundaries',async()=>{
 const n=await net,t=await trip,g=n.compilePaddleNetwork(fixture(),official),camp=g.places.get('camp');
 const point=(id,lat,lon)=>n.clickWaypoint(g,{id,waterId:'b',point:[lat,lon]});
 const start=point('start',48.002,-88.779),via=point('via',48.004,-88.776),moved=point('moved',48.007,-88.777);
 const route=(a,b)=>n.paddleBetween(g,a,b,{shoreWeight:0});
 let s=t.startTrip(t.newTrip(),start);s=t.appendExtension(s,t.requestExtension(s,camp),route(start,camp)).trip;
 s=t.nextDay(t.endDay(s,{overnightVerified:true}));s=t.restDay(s);
 const original=structuredClone(s),q=t.requestViaEdit(s,0,1,'insert',via),r=t.applyViaEdit(s,q,[route(start,via),route(via,camp)]);
 assert.equal(r.status,'ok');assert.equal(r.trip.days[0].waypoints.length,3);assert.deepEqual(r.trip.days[1],original.days[1]);
 const m=t.requestViaEdit(r.trip,0,1,'move',moved),movedTrip=t.applyViaEdit(r.trip,m,[route(start,moved),route(moved,camp)]);
 assert.equal(movedTrip.status,'ok');assert.deepEqual(movedTrip.trip.days[0].waypoints[1],moved);
 assert.equal(t.applyViaEdit(t.updatePace(r.trip,{paddle:4}),m,[route(start,moved),route(moved,camp)]).status,'stale');
 assert.equal(t.applyViaEdit(r.trip,m,[route(start,moved),{status:'no-water-path'}]).trip,r.trip);
 const del=t.requestViaEdit(movedTrip.trip,0,1,'remove'),removed=t.applyViaEdit(movedTrip.trip,del,[route(start,camp)]);
 assert.equal(removed.status,'ok');assert.deepEqual(removed.trip.days,original.days);
 const other=n.clickWaypoint(g,{id:'other',waterId:'a',point:[48.005,-88.798]});
 assert.throws(()=>t.requestViaEdit(s,0,1,'insert',other));
 let cross=t.startTrip(t.newTrip(),other);cross=t.appendExtension(cross,t.requestExtension(cross,camp),n.expeditionRoute(g,other,camp,{waterOptions:{shoreWeight:0}})).trip;
 assert.throws(()=>t.requestViaEdit(cross,0,1,'insert',via),/carry/);
});
test('75-day plan restores explicit rest days without a duration cap',async()=>{
 const n=await net,t=await trip,p=await import('../public/assets/isle-royale-trip-persistence.mjs'),g=n.compilePaddleNetwork(fixture(),official),camp=g.places.get('camp');
 let s=t.startTrip(t.newTrip(),camp);
 for(let i=0;i<75;i++){s=t.restDay(s);if(i<74)s=t.nextDay(s);}
 const restored=p.restoreTrip(g,JSON.parse(JSON.stringify(p.snapshotTrip(s,g.revision))));
 assert.equal(restored.status,'ok');assert.deepEqual(restored.trip.days,s.days);
 const bad=p.snapshotTrip(s,g.revision);bad.trip.days[0].ended=false;assert.throws(()=>p.restoreTrip(g,bad));
});

test('custom day endpoint and designated overnight status survive snapshot restore distinctly',async()=>{
 const n=await net,t=await trip,p=await import('../public/assets/isle-royale-trip-persistence.mjs'),g=n.compilePaddleNetwork(fixture(),official);
 const a=n.clickWaypoint(g,{id:'origin',waterId:'a',point:[48.005,-88.798]}),custom=n.clickWaypoint(g,{id:'custom-day-end',waterId:'b',point:[48.005,-88.777]}),camp=g.places.get('camp');
 let s=t.startTrip(t.newTrip(),a),r=n.expeditionRoute(g,a,custom,{waterOptions:{shoreWeight:0}});
 assert.equal(r.status,'ok');s=t.appendExtension(s,t.requestExtension(s,custom),r).trip;
 s=t.endDay(s);assert.equal(s.days[0].overnightVerified,false);
 s=t.nextDay(s);assert.equal(s.days[1].waypoints[0].id,'custom-day-end');
 const next=n.expeditionRoute(g,custom,camp,{waterOptions:{shoreWeight:0}});
 assert.equal(next.status,'ok');s=t.appendExtension(s,t.requestExtension(s,camp),next).trip;
 s=t.endDay(s,{overnightVerified:true,finish:true});
 const restored=p.restoreTrip(g,JSON.parse(JSON.stringify(p.snapshotTrip(s,g.revision))));
 assert.equal(restored.status,'ok');assert.deepEqual(restored.trip.days,s.days);
 assert.equal(restored.trip.days[0].overnightVerified,false);
 assert.equal(restored.trip.days[1].overnightVerified,true);
});

test('cross-region routing rejects disconnected source components and finds an alternate seam path',async()=>{
 const n=await net,source=await import('../public/assets/isle-royale-water-source.mjs'),project=source.projection({coordinateSystem:'EPSG:32616'});
 const square=(x,y)=>[[x,y],[x+.01,y],[x+.01,y+.01],[x,y+.01],[x,y]];
 const projected=ring=>ring.map(([lon,lat])=>project.forward([lon,lat]));
 const review={review:'candidate-only',evidenceId:'synthetic-region-evidence'};
 const water=(id,regions)=>({id,name:'Lake Superior',waterBodyId:'lake-superior',regionId:id,coordinateSystem:'EPSG:32616',revision:'candidate-'+id,evidenceId:'synthetic-'+id,source:'synthetic source water',polygons:regions.map(r=>({rings:[projected(r)]})),...review});
 const point=(id,waterId,p)=>({id,waterId,areaId:id,point:p,...review});
 const aMain=square(-89.02,48),aIsland=square(-88.92,48),bPoly=[[-89.02,48],[-88.90,48],[-88.90,48.02],[-89.02,48.02],[-89.02,48]],cPoly=[[-88.92,48],[-88.89,48],[-88.89,48.02],[-88.92,48.02],[-88.92,48]];
 const ab=[48.005,-89.015],ac=[48.005,-88.915],bc=[48.015,-88.905],start=[48.005,-89.018],finish=[48.015,-88.895];
 const seam=(id,fromId,toId,p)=>({id,review:'candidate-only',evidenceId:'synthetic-'+id,from:point(id+'-from',fromId,p),to:point(id+'-to',toId,p)});
 const bundle={schemaVersion:1,revision:'alternate-seam-test',purpose:'geographic-rehearsal-not-release',review:'candidate-only',evidenceId:'synthetic-candidate',water:[
  water('A',[aMain,aIsland]),water('B',[bPoly]),water('C',[cPoly])
 ],portages:[],places:[],seams:[seam('A-B','A','B',ab),seam('A-C','A','C',ac),seam('B-C','B','C',bc)]};
 const g=n.compilePaddleNetwork(bundle,official,{rehearsal:true});
 const origin=n.clickWaypoint(g,{id:'start',waterId:'A',point:start}),destination=n.clickWaypoint(g,{id:'finish',waterId:'C',point:finish});
 const direct=n.paddleBetween(g,origin,g.seams.get('A-C').from,{shoreWeight:0});assert.equal(direct.status,'no-water-component-connection');
 const route=n.paddleBetween(g,origin,destination,{shoreWeight:0,diagnostics:true});assert.equal(route.status,'ok');
 assert.deepEqual(route.diagnostics.regionPath,['A','B','C']);
 assert.ok(route.legs.length>=2);assert.ok(route.legs.every(l=>l.mode==='paddle'));
 assert.equal(route.legs[0].from,'start');assert.equal(route.legs.at(-1).to,'finish');
});


test('live coastal overlap does not force a long out-and-back through a distant seam',async()=>{
 const n=await net,source=await import('../public/assets/isle-royale-water-source.mjs'),project=source.projection({coordinateSystem:'EPSG:32616'});
 const polygon=(west,east)=>[[west,48],[east,48],[east,48.1],[west,48.1],[west,48]].map(p=>project.forward(p));
 const review={review:'candidate-only',evidenceId:'synthetic-overlap'};
 const water=(id,west,east)=>({id,name:'Lake Superior',waterBodyId:'lake-superior',regionId:id,coordinateSystem:'EPSG:32616',revision:'overlap-'+id,source:'synthetic',polygons:[{rings:[polygon(west,east)]}],...review});
 const seamPoint=[48.09,-88.95];
 const g=n.compilePaddleNetwork({schemaVersion:1,revision:'overlap-detour',purpose:'geographic-rehearsal-not-release',...review,water:[water('A',-89,-88.94),water('B',-88.96,-88.9)],portages:[],places:[],seams:[{id:'distant-seam',...review,from:{id:'A-end',waterId:'A',point:seamPoint,...review},to:{id:'B-end',waterId:'B',point:seamPoint,...review}}]},official,{sketch:true});
 const a={id:'fixed-a',waterId:'A',point:[48.01,-88.95]},b={id:'fixed-b',waterId:'B',point:[48.01,-88.93]};
 const forced=n.paddleBetween(g,a,b,{shoreWeight:0}),corrected=n.paddleBetween(g,{...a,id:'waypoint-a'},{...b,id:'waypoint-b'},{shoreWeight:0});
 assert.equal(forced.status,'ok');assert.equal(corrected.status,'ok');
 assert.ok(forced.legs.reduce((s,l)=>s+l.miles,0)>10);
 assert.ok(corrected.legs.reduce((s,l)=>s+l.miles,0)<1);
 assert.equal(corrected.legs[0].from,'waypoint-a');assert.equal(corrected.legs.at(-1).to,'waypoint-b');
 assert.deepEqual(corrected.legs[0].geometry[0],a.point);assert.deepEqual(corrected.legs.at(-1).geometry.at(-1),b.point);
});
