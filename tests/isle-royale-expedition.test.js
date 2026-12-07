const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const engine=import('../public/assets/isle-royale-expedition-engine.mjs');
const data=(name)=>JSON.parse(fs.readFileSync(path.join(__dirname,'../public/isle-royale-map/data',name),'utf8'));
test('official inventory and inferred endpoint exclusion',async()=>{
 const e=await engine,p=e.publishedPortages(data('official-portages-2026.json'));
 assert.equal(p.length,16);assert.equal(e.portageOptions(p,'Lake Superior').length,0);
 const r=e.portageSequence(p,'McCargoe Cove','Chippewa Harbor');
 assert.equal(r.status,'portages-only');assert.deepEqual(r.legs.filter(l=>l.mode==='portage').map(l=>l.number),[11,10,9,8,6]);
 const m=e.metrics(r.legs);assert.ok(Math.abs(m.portage-3.6)<1e-9);assert.equal(m.unknownPaddle,6);
 assert.equal(e.portageSequence(p,'Rock Harbor','Malone Bay').status,'no-verified-connection');
 assert.equal(e.portageSequence(p,'Lake Richie','Lake Richie').status,'same-waterbody');
});
test('carry accounting separates walking distance, handling and unknown water',async()=>{
 const e=await engine,legs=[{mode:'portage',miles:1},{mode:'paddle',miles:5},{mode:'paddle',miles:null}];
 const m=e.metrics(legs,{paddle:2.5,walk:2,carries:2,handling:30});
 assert.equal(m.walking,3);assert.equal(m.hours,4);assert.equal(m.unknownPaddle,1);
 assert.throws(()=>e.metrics(legs,{walk:0}));assert.throws(()=>e.metrics([{mode:'paddle',miles:-1}]));
});
test('all 210 official hiking pairs, directional discrepancy retained',async()=>{
 const e=await engine,m=e.hikingMatrix(data('isle-royale-trail-mileage-2026.json'));
 assert.equal(m.camps.length,21);assert.equal(m.distance('Desor N.','Washington Creek'),12.6);assert.equal(m.distance('Washington Creek','Desor N.'),12);
 assert.equal(m.distance('Rock Harbor','Daisy Farm'),7.1);assert.equal(m.distance('Unknown','Daisy Farm'),null);
 assert.equal(e.hikingLeg(m,'Rock Harbor','Daisy Farm').geometry,null);
});
const n=(id,x)=>({id,point:[0,x],evidenceId:'synthetic-only'});
const edge=(id,from,to,mode,miles,x,y,extra={})=>({id,from,to,mode,miles,geometry:[[0,x],[0,y]],verified:true,evidenceId:'synthetic-only',bidirectional:true,...extra});
const fixture=()=>({schemaVersion:1,revision:'synthetic-test-not-real-geography',nodes:[n('a',0),n('b',1),n('c',2),n('d',3)],edges:[edge('w','a','b','paddle',2,0,1),edge('p','b','c','portage',1,1,2,{officialPortageId:'test'}),edge('h','a','c','hike',1,0,2)]});
test('graph route continuity, mode isolation, reverse geometry, explicit no-path and search budget',async()=>{
 const e=await engine,g=e.compileGraph(fixture()),r=e.route(g,'a','c');
 assert.equal(r.status,'ok');assert.deepEqual(r.legs.map(x=>x.mode),['paddle','portage']);
 assert.deepEqual(e.route(g,'c','a').legs[0].geometry,[[0,2],[0,1]]);
 assert.deepEqual(e.route(g,'a','c',{mode:'hike'}).legs.map(x=>x.id),['h']);
 assert.equal(e.route(g,'a','d').status,'no-verified-connection');assert.equal(e.route(g,'a','c',{maxExpanded:1}).status,'budget-exceeded');
});
test('unaccepted graph edges and malformed coordinates are rejected',async()=>{
 const e=await engine,f=fixture();f.edges[0].verified=false;assert.throws(()=>e.compileGraph(f));
 const g=fixture();g.edges[0].geometry[0]=[1,1];assert.throws(()=>e.compileGraph(g));
 const h=fixture();delete h.edges[1].officialPortageId;assert.throws(()=>e.compileGraph(h));
});
test('itinerary preserves continuity and rest days',async()=>{
 const e=await engine,leg={mode:'hike',from:'a',to:'b',miles:3};
 const d={from:'a',to:'b',legs:[leg]},rest={from:'b',to:'b',legs:[]};
 assert.equal(e.itinerary([d,rest])[1].metrics.hours,0);
 assert.throws(()=>e.itinerary([d,{from:'c',to:'c',legs:[]}]));
 assert.throws(()=>e.itinerary([{from:'a',to:'c',legs:[leg]}]));
});
