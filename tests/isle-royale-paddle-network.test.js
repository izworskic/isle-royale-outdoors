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
