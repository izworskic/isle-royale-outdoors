const test=require('node:test'),assert=require('node:assert/strict');
const shore=import('../public/assets/isle-royale-shore-routing.mjs');
const trip=import('../public/assets/isle-royale-trip-editor.mjs');
// Synthetic fixtures: deliberately not actual Isle Royale geography or a navigation test.
const outer=[[0,0],[1000,0],[1000,600],[0,600],[0,0]];
const island=[[400,150],[600,150],[600,450],[400,450],[400,150]];
const mask=(s,rings=[outer,island])=>s.compileWaterMask({schemaVersion:1,units:'meters',revision:'synthetic',evidenceId:'fixture-only',rings});
test('water routes wrap around an island, never cut through it',async()=>{
 const s=await shore,m=mask(s),a=[100,300],b=[900,300];
 assert.equal(m.clear(a,b),false);
 const r=s.shoreRoute(m,a,b,{step:25,shoreWeight:0});
 assert.equal(r.status,'ok');assert.ok(r.meters>800);assert.deepEqual(r.geometry[0],a);assert.deepEqual(r.geometry.at(-1),b);
 for(let i=1;i<r.geometry.length;i++)assert.ok(m.clear(r.geometry[i-1],r.geometry[i]));
 assert.equal(s.shoreRoute(m,[500,300],b).status,'outside-water');
});
test('concave bay cannot be crossed through its peninsula',async()=>{
 const s=await shore,m=mask(s,[[[0,0],[1000,0],[1000,600],[650,600],[650,200],[350,200],[350,600],[0,600],[0,0]]]);
 const r=s.shoreRoute(m,[150,500],[850,500],{step:25,shoreWeight:0});
 assert.equal(r.status,'ok');assert.ok(r.geometry.some(p=>p[1]<200));assert.ok(r.geometry.every((p,i)=>!i||m.clear(r.geometry[i-1],p)));
});
test('shore preference avoids longer offshore segments without changing reported physical distance',async()=>{
 const s=await shore,m=mask(s,[outer]),a=[50,100],b=[950,100];
 const direct=s.shoreRoute(m,a,b,{step:25,shoreWeight:0}),preferred=s.shoreRoute(m,a,b,{step:25,shoreWeight:3,preferredShore:30});
 assert.equal(direct.meters,900);assert.equal(preferred.status,'ok');assert.ok(preferred.geometry.some(p=>p[1]<75));assert.ok(preferred.meters>=900);
});
test('budget exhaustion and boundary contact do not yield a fabricated route',async()=>{
 const s=await shore,m=mask(s);
 assert.equal(s.shoreRoute(m,[100,300],[900,300],{maxExpanded:1}).status,'budget-exceeded');
 assert.equal(s.shoreRoute(m,[0,100],[900,300]).status,'outside-water');
 assert.equal(m.clear([100,150],[900,150]),false);
 assert.throws(()=>mask(s,[[[0,0],[1000,0],[0,600],[1,1]]]));
});
const w=(id,x,kind='waypoint')=>({id,point:[48,x],evidenceId:'synthetic-only',kind,overnight:kind==='campground'});
const result=(a,b,mode='paddle')=>({status:'ok',legs:[{from:a.id,to:b.id,mode,miles:1,geometry:[a.point,b.point],evidenceId:'synthetic-only',...(mode==='portage'?{officialPortageId:'fixture'}:{})}]});
test('click several waypoints and a portage, then start day two at exactly the previous camp',async()=>{
 const t=await trip,a=w('start',-89),b=w('bend',-88.9),c=w('camp',-88.8,'campground'),d=w('pickup',-88.7);
 let s=t.startTrip(t.newTrip(),a);
 for(const [from,to,mode] of [[a,b,'paddle'],[b,c,'portage']]){const q=t.requestExtension(s,to),r=t.appendExtension(s,q,result(from,to,mode));assert.equal(r.status,'ok');s=r.trip;}
 assert.equal(s.days.length,1);assert.equal(s.days[0].waypoints.length,3);
 s=t.nextDay(t.endDay(s,{overnightVerified:true}));assert.deepEqual(s.days[1].waypoints[0],c);
 s=t.appendExtension(s,t.requestExtension(s,d),result(c,d)).trip;
 s=t.endDay(s,{finish:true});assert.equal(s.finished,true);assert.equal(t.tripSummary(s)[0].portage,1);assert.equal(t.tripSummary(s)[0].walking,3);assert.equal(s.days[1].waypoints.at(-1).id,'pickup');
});
test('late worker reply, discontinuous geometry, noncamp overnight and pace changes',async()=>{
 const t=await trip,a=w('a',-89),b=w('b',-88.9),s=t.startTrip(t.newTrip(),a),q=t.requestExtension(s,b);
 const changed=t.updatePace(s,{paddle:3});assert.equal(t.appendExtension(changed,q,result(a,b)).status,'stale');
 const bad=result(a,b);bad.legs[0].geometry[1]=[48,-88];assert.equal(t.appendExtension(s,q,bad).status,'invalid-route');
 const accepted=t.appendExtension(s,q,result(a,b)).trip;
 assert.throws(()=>t.endDay(accepted,{overnightVerified:true}));
 assert.equal(t.tripSummary(t.updatePace(accepted,{paddle:4}))[0].hours,.25);
});

test('indexed coastline predicates match brute-force ray tests and exact edge distances',async()=>{
 const s=await shore;
 const many=Array.from({length:2048},(_,i)=>[1500*Math.cos(i*Math.PI/1024),1500*Math.sin(i*Math.PI/1024)]);many.push([...many[0]]);
 const hole=[[100,100],[400,100],[400,400],[100,400],[100,100]],rings=[many,hole],m=mask(s,rings);
 const bruteInside=(p,r)=>{let hit=false;for(let i=1;i<r.length;i++){const a=r[i-1],b=r[i];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
 const bruteDist=p=>Math.min(...rings.flatMap(r=>r.slice(1).map((b,i)=>{const a=r[i],x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);})));
 for(let i=0;i<100;i++){const p=[Math.sin(i*17.37)*1700+.123,Math.cos(i*9.63)*1700+.456];assert.equal(m.inside(p),bruteInside(p,many)&&!bruteInside(p,hole));assert.ok(Math.abs(m.shore(p)-bruteDist(p))<1e-7);}
 assert.equal(m.clear([0,200],[500,200]),false);assert.equal(m.inside([100,200]),false);
 let checks=0;assert.equal(m.clear([-800,50],[-700,50],()=>checks++),true);assert.ok(checks<m.edgeCount,'short segment should not scan entire coastline');
 const r=s.shoreRoute(m,[0,200],[500,200],{step:25,shoreWeight:0,maxChecks:1000000});assert.equal(r.status,'ok');assert.ok(r.geometry.every((p,i)=>!i||m.clear(r.geometry[i-1],p)));
 assert.equal(s.shoreRoute(m,[0,200],[500,200],{maxChecks:1}).status,'budget-exceeded');
});

test('edit a completed day atomically while preserving later days, overnight points and finish state',async()=>{
 const t=await trip,a=w('start',-89),b=w('bend',-88.9),c=w('camp',-88.8,'campground'),d=w('pickup',-88.7),e=w('replacement',-88.95);
 let s=t.startTrip(t.newTrip(),a);
 for(const [from,to] of [[a,b],[b,c]])s=t.appendExtension(s,t.requestExtension(s,to),result(from,to)).trip;
 s=t.nextDay(t.endDay(s,{overnightVerified:true}));s=t.appendExtension(s,t.requestExtension(s,d),result(c,d)).trip;s=t.endDay(s,{finish:true});
 const q=t.requestDayEdit(s,0,1,e),out=t.applyDayEdit(s,q,result(a,e),result(e,c));
 assert.equal(out.status,'ok');assert.deepEqual(out.trip.days[0].waypoints,[a,e,c]);assert.deepEqual(out.trip.days[1],s.days[1]);assert.equal(out.trip.finished,true);
 assert.equal(t.applyDayEdit(t.updatePace(s,{paddle:3}),q,result(a,e),result(e,c)).status,'stale');
 const rejected=t.applyDayEdit(s,q,result(a,e),{status:'no-water-path'});assert.equal(rejected.status,'unroutable');assert.equal(rejected.trip,s);
 assert.throws(()=>t.requestDayEdit(s,0,2,e));
 const forced=structuredClone(s);forced.days[0].legs[1]={...forced.days[0].legs[1],mode:'portage',officialPortageId:'fixture'};assert.throws(()=>t.requestDayEdit(forced,0,1,e));
});

test('extended 75-day expedition has no duration ceiling at 60 days and preserves overnight boundaries',async()=>{
 const t=await trip,a=w('camp-a',-89,'campground'),b=w('camp-b',-88.9,'campground');
 let s=t.startTrip(t.newTrip(),a);
 for(let i=0;i<75;i++){
  const from=s.days.at(-1).waypoints.at(-1),to=from.id===a.id?b:a;
  if(i%5===4)s=t.restDay(s);
  else{s=t.appendExtension(s,t.requestExtension(s,to),result(from,to)).trip;s=t.endDay(s,{overnightVerified:true});}
  if(i<74)s=t.nextDay(s);
 }
 assert.equal(s.days.length,75);
 assert.equal(t.tripSummary(s).filter(d=>d.restDay).length,15);
 assert.ok(t.tripSummary(s).filter(d=>d.restDay).every(d=>d.paddle===0&&d.hours===0));
 for(let i=1;i<s.days.length;i++)assert.deepEqual(s.days[i].waypoints[0],s.days[i-1].waypoints.at(-1));
 assert.throws(()=>t.returnStart(s));
});
test('loop closure uses original exact waypoint and rest days reject noncamp stops or travel legs',async()=>{
 const t=await trip,a=w('origin',-89),b=w('camp',-88.9,'campground');
 let s=t.startTrip(t.newTrip(),a);assert.throws(()=>t.restDay(s));assert.throws(()=>t.returnStart(s));
 s=t.appendExtension(s,t.requestExtension(s,b),result(a,b)).trip;assert.throws(()=>t.restDay(s));
 const q=t.returnStart(s);assert.deepEqual(q.to,a);assert.deepEqual(q.from,b);
 s=t.appendExtension(s,q,result(b,a)).trip;assert.equal(s.days[0].waypoints.at(-1).id,a.id);
});

test('planning trips reject portages without explicit estimate and omitted-gap metadata',async()=>{
 const t=await trip,a={...w('planning-start',-89),planningEstimate:true},b={...w('planning-end',-88.9),planningEstimate:true};
 const s=t.startTrip(t.newTrip({}, {planning:true}),a),q=t.requestExtension(s,b);
 const forged=result(a,b,'portage');
 assert.equal(t.appendExtension(s,q,forged).status,'invalid-route');
 const disclosed=result(a,b,'portage');
 disclosed.legs[0]={...disclosed.legs[0],planningEstimate:true,fromPoint:[...a.point],toPoint:[...b.point],accessGapsMeters:[14,30]};
 assert.equal(t.appendExtension(s,q,disclosed).status,'ok');
});

test('a custom day endpoint is valid without claiming designated overnight access',async()=>{
 const t=await trip,a=w('custom-start',-89),b=w('custom-day-end',-88.9);
 const s=t.startTrip(t.newTrip(),a),q=t.requestExtension(s,b),added=t.appendExtension(s,q,result(a,b));
 assert.equal(added.status,'ok');
 const ended=t.endDay(added.trip);
 assert.equal(ended.days[0].ended,true);
 assert.equal(ended.days[0].overnightVerified,false);
 assert.equal(t.tripSummary(ended)[0].overnightVerified,false);
 const next=t.nextDay(ended);
 assert.equal(next.days[1].waypoints[0].id,'custom-day-end');
 assert.throws(()=>t.restDay(next),/designated campground/);
});

test('only a designated campground can be marked as an overnight stop',async()=>{
 const t=await trip,a=w('camp-start',-89),camp={...w('verified-camp',-88.9),kind:'campground',overnight:true};
 const s=t.startTrip(t.newTrip(),a),q=t.requestExtension(s,camp),added=t.appendExtension(s,q,result(a,camp));
 assert.equal(added.status,'ok');
 const ended=t.endDay(added.trip,{overnightVerified:true});
 assert.equal(ended.days[0].overnightVerified,true);
 const finished=t.endDay(added.trip,{finish:true}),finishedRow=t.tripSummary(finished)[0];
 assert.equal(finishedRow.endIsDesignatedCampground,true);
 assert.equal(finishedRow.overnightVerified,false);
 const custom=w('custom-stop',-88.8),s2=t.startTrip(t.newTrip(),a),q2=t.requestExtension(s2,custom),added2=t.appendExtension(s2,q2,result(a,custom));
 assert.throws(()=>t.endDay(added2.trip,{overnightVerified:true}),/Only a designated campground/);
 assert.equal(t.tripSummary(t.endDay(added2.trip,{finish:true}))[0].endIsDesignatedCampground,false);
});

test('multipolygon water masks preserve disconnected components and reject cross-component shortcuts',async()=>{
 const s=await shore,rect=(x)=>[[x,0],[x+100,0],[x+100,100],[x,100],[x,0]];
 const m=s.compileWaterMask({schemaVersion:1,units:'meters',revision:'multi',evidenceId:'fixture-only',polygons:[{rings:[rect(0)]},{rings:[rect(300)]}]});
 assert.equal(m.polygonCount,2);assert.equal(m.inside([50,50]),true);assert.equal(m.inside([350,50]),true);assert.equal(m.inside([200,50]),false);
 assert.equal(m.clear([50,50],[350,50]),false);assert.equal(s.shoreRoute(m,[50,50],[350,50],{shoreWeight:0,step:10}).status,'no-water-path-at-resolution');
 assert.throws(()=>s.compileWaterMask({schemaVersion:1,units:'meters',revision:'multi',evidenceId:'fixture-only',polygons:[{rings:[rect(0)]},{rings:[rect(300)]}],rings:[rect(0)]}));
});
test('same physical waterbody portages require an explicit named-area transition',async()=>{
 const fs=require('node:fs'),path=require('node:path'),n=await import('../public/assets/isle-royale-paddle-network.mjs'),official=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/isle-royale-map/data/official-portages-2026.json'),'utf8')),port=official.portages.find(p=>p.number===13),ring=(x)=>[[x,48],[x+.01,48],[x+.01,48.01],[x,48.01],[x,48]];
 const review={review:'accepted',evidenceId:'synthetic-only',reviewReceipt:'synthetic-test'};
 const make=(explicit=true,from='Lane Cove')=>({schemaVersion:1,revision:'superior-synthetic',...review,
  water:[{id:'superior-west',name:'Lake Superior',waterBodyId:'lake-superior',regionId:'western',rings:[ring(-88.81)],source:'synthetic',...review},{id:'superior-east',name:'Lake Superior',waterBodyId:'lake-superior',regionId:'northeastern',rings:[ring(-88.78)],source:'synthetic',...review}],
  portages:[{officialPortageId:port.id,...review,...(explicit?{sameWaterBodyTransition:true}:{}),entry:{id:'lane-entry',waterId:'superior-west',areaId:from,point:[48.005,-88.805],...review},exit:{id:'stockly-exit',waterId:'superior-east',areaId:'Stockly Bay',point:[48.005,-88.775],...review},geometry:[[48.005,-88.805],[48.005,-88.775]]}],places:[]});
 const g=n.compilePaddleNetwork(make(),official),start=n.clickWaypoint(g,{id:'start',waterId:'superior-west',point:[48.005,-88.809]}),target=n.clickWaypoint(g,{id:'target',waterId:'superior-east',point:[48.005,-88.771]});
 const r=n.expeditionRoute(g,start,target,{waterOptions:{shoreWeight:0}});
 assert.equal(r.status,'ok');assert.deepEqual(r.legs.map(x=>x.mode),['paddle','portage','paddle']);assert.equal(r.legs[1].officialPortageId,port.id);
 assert.throws(()=>n.compilePaddleNetwork(make(false),official),/Unaccepted landing transition/);
 assert.throws(()=>n.compilePaddleNetwork(make(true,'wrong-area'),official),/identity mismatch/);
 const sameRegion=make();sameRegion.portages[0].exit.waterId='superior-west';sameRegion.portages[0].exit.point=[48.005,-88.805];assert.throws(()=>n.compilePaddleNetwork(sameRegion,official),/Unaccepted landing transition/);
});

test('artificial regional clip edges constrain masks but never masquerade as shoreline',async()=>{
 const s=await shore,ring=[[0,0],[100,0],[100,100],[0,100],[0,0]];
 const m=s.compileWaterMask({schemaVersion:1,units:'meters',revision:'tile',evidenceId:'fixture-only',polygons:[{rings:[ring]}],artificialEdges:[[0,0,0]]});
 assert.equal(m.artificialEdgeCount,1);assert.equal(m.shoreEdgeCount,3);
 assert.equal(m.inside([50,1]),true);assert.equal(m.inside([50,-1]),false);
 assert.ok(m.shore([50,1])>40,'the artificial tile edge must not be measured as coast');
 assert.equal(m.clearWithMargin([30,10],[70,10],20),true,'margin checks ignore artificial tile edges');
 assert.equal(m.clear([50,1],[50,-1]),false,'tile edge still constrains the region mask');
 assert.throws(()=>s.compileWaterMask({schemaVersion:1,units:'meters',revision:'tile',evidenceId:'fixture-only',polygons:[{rings:[ring]}],artificialEdges:[[0,0,8]]}));
});

test('regional seam graph connects overlapping Superior masks without inventing a carry',async()=>{
 const fs=require('node:fs'),path=require('node:path'),n=await import('../public/assets/isle-royale-paddle-network.mjs'),official=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/isle-royale-map/data/official-portages-2026.json'),'utf8'));
 const review={review:'accepted',evidenceId:'synthetic-seam',reviewReceipt:'synthetic-seam-review'},ring=(x)=>[[x,48],[x+.02,48],[x+.02,48.02],[x,48.02],[x,48]];
 const water=(id,x)=>({id,name:'Lake Superior',waterBodyId:'lake-superior',regionId:id,rings:[ring(x)],source:'synthetic',...review});
 const point=(id,waterId,lon)=>({id,waterId,point:[48.01,lon],...review});
 const seam=(id,from,to)=>({id,fromWaterId:from.waterId,toWaterId:to.waterId,from,to,...review});
 const bundle={schemaVersion:1,revision:'seam-fixture',...review,water:[water('west',-88.81),water('north',-88.805),water('east',-88.80)],portages:[],places:[],seams:[
  seam('west-north',point('wn-west','west',-88.797),point('wn-north','north',-88.797)),
  seam('north-east',point('ne-north','north',-88.791),point('ne-east','east',-88.791))
 ]};
 const g=n.compilePaddleNetwork(bundle,official),a=n.clickWaypoint(g,{id:'start',waterId:'west',point:[48.01,-88.809]}),z=n.clickWaypoint(g,{id:'finish',waterId:'east',point:[48.01,-88.781]});
 const r=n.paddleBetween(g,a,z,{shoreWeight:0});assert.equal(r.status,'ok');assert.equal(r.coverage,'evaluated-region-seams');assert.equal(r.legs.length,3);assert.ok(r.legs.every(l=>l.mode==='paddle'));
 const exp=n.expeditionRoute(g,a,z,{waterOptions:{shoreWeight:0}});assert.equal(exp.status,'ok');assert.equal(exp.legs.length,3);
 const noSeams=n.compilePaddleNetwork({...bundle,seams:[]},official);assert.equal(n.paddleBetween(noSeams,a,z).status,'no-water-region-connection');
 const bad=structuredClone(bundle);bad.seams[0].to.point[1]+=.001;assert.throws(()=>n.compilePaddleNetwork(bad,official),/coordinate mismatch/);
});
