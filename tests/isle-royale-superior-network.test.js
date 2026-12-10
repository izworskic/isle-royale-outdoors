const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const net=import('../public/assets/isle-royale-paddle-network.mjs');
const official=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/isle-royale-map/data/official-portages-2026.json'),'utf8'));
const review={review:'accepted',evidenceId:'synthetic-superior-review',reviewReceipt:'synthetic-test-receipt'};
const ring=(west,east)=>[[west,48.14],[east,48.14],[east,48.16],[west,48.16],[west,48.14]];
const superiorWater=(id,west,east)=>({id,name:'Lake Superior',waterBodyId:'lake-superior',regionId:'northeastern',rings:[ring(west,east)],source:'synthetic-source',...review});
const point=(id,waterId,areaId,lat,lon)=>({id,waterId,areaId,point:[lat,lon],...review});
const fixture=()=>{const p=official.portages.find(x=>x.number===15);const entry=point('duncan-entry','superior-east','Duncan Bay',48.15,-88.53),exit=point('tobin-exit','superior-east-2','Tobin Harbor',48.15,-88.50);return {schemaVersion:1,revision:'superior-same-waterbody-fixture',...review,water:[superiorWater('superior-east',-88.54,-88.52),superiorWater('superior-east-2',-88.51,-88.49)],portages:[{officialPortageId:p.id,sameWaterBodyTransition:true,entry,exit,geometry:[entry.point,exit.point],...review}],places:[],seams:[]};};

test('published Superior portages between bays on the same physical waterbody require explicit named-area transitions',async()=>{
 const n=await net,f=fixture(),g=n.compilePaddleNetwork(f,official),p=official.portages.find(x=>x.number===15),a=g.ports.get(p.id).entry,z=g.ports.get(p.id).exit;
 assert.equal(a.waterBodyId,'lake-superior');assert.equal(z.waterBodyId,'lake-superior');assert.notEqual(a.waterId,z.waterId);
 const crossed=n.crossPortage(g,a,p.id);assert.equal(crossed.status,'ok');assert.equal(crossed.destination.id,z.id);assert.deepEqual(crossed.legs.map(x=>x.mode),['portage']);assert.equal(crossed.legs[0].officialPortageId,p.id);assert.equal(crossed.legs[0].miles,.8);
 const reversed=n.crossPortage(g,z,p.id,{entryId:z.id});assert.equal(reversed.status,'ok');assert.equal(reversed.destination.id,a.id);assert.deepEqual(reversed.legs.map(x=>x.mode),['portage']);
 const route=n.expeditionRoute(g,a,z);assert.equal(route.status,'ok');assert.deepEqual(route.legs.map(x=>x.mode),['portage']);assert.equal(route.legs[0].officialPortageId,p.id);
});

test('same-waterbody transition fails closed without the explicit flag or distinct official access areas',async()=>{
 const n=await net,f=fixture();f.portages[0].sameWaterBodyTransition=false;assert.throws(()=>n.compilePaddleNetwork(f,official));
 const g=fixture();g.portages[0].exit.areaId='Duncan Bay';assert.throws(()=>n.compilePaddleNetwork(g,official));
 const h=fixture();h.portages[0].officialPortageId=official.portages.find(x=>x.number===14).id;assert.throws(()=>n.compilePaddleNetwork(h,official));
});

test('same-waterbody named bays do not become a direct paddle route across an intervening land carry',async()=>{
 const n=await net,g=n.compilePaddleNetwork(fixture(),official),p=g.ports.values().next().value;
 const direct=n.paddleBetween(g,p.entry,p.exit,{shoreWeight:0});
 assert.notEqual(direct.status,'ok');
 assert.equal(n.expeditionRoute(g,p.entry,p.exit,{waterOptions:{shoreWeight:0}}).status,'ok');
});

const utmRing=(west,south,east,north)=>[[west,south],[east,south],[east,north],[west,north],[west,south]];
const coastalFixture=()=>{
 const p=official.portages.find(x=>x.number===6);
 const superior=(id,regionId,ring)=>({schemaVersion:1,revision:'coastal-mixed-fixture',id,name:'Lake Superior',waterBodyId:'lake-superior',regionId,coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[ring]}],artificialEdges:[[0,0,0]],source:'synthetic-coastal-source',...review});
 const richie={schemaVersion:1,revision:'coastal-mixed-fixture',id:'lake-richie',name:'Lake Richie',waterBodyId:'lake-richie',regionId:'interior',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(371500,5317700,373400,5324400)]}],artificialEdges:[],source:'synthetic-interior-source',...review};
 const entry=point('chippewa-entry','superior-east','Chippewa Harbor',48.04,-88.75),exit=point('richie-exit','lake-richie','Lake Richie',48.03,-88.71);
 const seamReview={...review,evidenceId:'synthetic-superior-seam'};
 return {schemaVersion:1,revision:'coastal-mixed-fixture',requirePortageAccessAreas:true,...review,water:[superior('superior-west','western',utmRing(364238.543,5317902.873,367222.211,5324571.307)),superior('superior-east','north-shore',utmRing(365730.376,5317867.839,370205.885,5324536.28)),richie],portages:[{officialPortageId:p.id,sameWaterBodyTransition:false,entry,exit,geometry:[entry.point,exit.point],...review}],places:[],seams:[{id:'west-east-overlap',from:{id:'west-seam',waterId:'superior-west',point:[48.03,-88.79],...seamReview},to:{id:'east-seam',waterId:'superior-east',point:[48.03,-88.79],...seamReview},...seamReview}]};
};

test('same physical Lake Superior routes across overlapping regions and then through a named portage to Lake Richie',async()=>{
 const n=await net,f=coastalFixture(),g=n.compilePaddleNetwork(f,official),p=official.portages.find(x=>x.number===6);
 const start=n.clickWaypoint(g,{id:'west-start',waterId:'superior-west',point:[48.03,-88.81]});
 const east=n.clickWaypoint(g,{id:'east-target',waterId:'superior-east',point:[48.03,-88.76]});
 const regional=n.paddleBetween(g,start,east,{shoreWeight:0});
 assert.equal(regional.status,'ok');assert.ok(regional.legs.length>=2);assert.ok(regional.legs.every(x=>x.mode==='paddle'));for(let i=1;i<regional.legs.length;i++){assert.equal(regional.legs[i-1].to,regional.legs[i].from);assert.deepEqual(regional.legs[i-1].geometry.at(-1),regional.legs[i].geometry[0]);}
 const mixed=n.crossPortage(g,start,p.id,{entryId:g.ports.get(p.id).entry.id,shoreWeight:0});
 assert.equal(mixed.status,'ok');assert.equal(mixed.destination.id,'richie-exit');assert.ok(mixed.legs.some(x=>x.mode==='paddle'));assert.ok(mixed.legs.some(x=>x.mode==='portage'));
 const target=n.clickWaypoint(g,{id:'richie-target',waterId:'lake-richie',point:[48.04,-88.705]});
 const itinerary=n.expeditionRoute(g,start,target,{waterOptions:{shoreWeight:0}});
 assert.equal(itinerary.status,'ok');assert.ok(itinerary.legs.some(x=>x.mode==='paddle'));assert.ok(itinerary.legs.some(x=>x.mode==='portage'));
});

test('unified coastal portages fail closed without explicit named access areas or exact shared seam coordinates',async()=>{
 const n=await net,f=coastalFixture();delete f.portages[0].entry.areaId;assert.throws(()=>n.compilePaddleNetwork(f,official),/explicit named access-area identities/);
 const mismatch=coastalFixture();mismatch.seams[0].to.point=[48.03,-88.789999];assert.throws(()=>n.compilePaddleNetwork(mismatch,official),/Water-region seam identity or coordinate mismatch/);
});
