const test=require('node:test'),assert=require('node:assert/strict');
const mod=import('../public/assets/isle-royale-water-source.mjs'),shore=import('../public/assets/isle-royale-shore-routing.mjs');
const ring=[[-88.72,48.04],[-88.70,48.04],[-88.70,48.05],[-88.72,48.05],[-88.72,48.04]];
const hole=[[-88.713,48.043],[-88.707,48.043],[-88.707,48.047],[-88.713,48.047],[-88.713,48.043]];
const feature={type:'Feature',properties:{OBJECTID:3,GNIS_NAME:'Synthetic lake',FCODE:39000},geometry:{type:'Polygon',coordinates:[ring,hole]}};
test('query is bounded, uses known waterbody layer and retains source geometry',async()=>{const m=await mod,u=new URL(m.queryURL(m.NHD,{water:true}));assert.equal(u.searchParams.get('where'),'FTYPE = 390');assert.equal(u.searchParams.get('outSR'),'4326');assert.equal(u.searchParams.get('geometry'),m.corridor.join(','));});
test('candidate masks preserve holes and are explicitly unreviewed',async()=>{const m=await mod,s=await shore,[c]=m.candidates({type:'FeatureCollection',features:[feature]});assert.equal(c.review,'candidate-not-reviewed');assert.equal(c.rings.length,2);const {mask,projection}=m.maskFor(c),compiled=s.compileWaterMask(mask);assert.equal(compiled.inside(projection.forward([-88.71,48.045])),false);assert.ok(compiled.inside(projection.forward([-88.719,48.041])));assert.ok(m.distanceMiles(ring[0],ring[1])>0);});
test('empty, incomplete and malformed candidates fail closed',async()=>{const m=await mod;assert.throws(()=>m.candidates({type:'FeatureCollection',features:[]}));assert.throws(()=>m.candidates({type:'FeatureCollection',features:[feature],exceededTransferLimit:true}));const f=structuredClone(feature);f.geometry.coordinates[0][0]=[0,0];assert.throws(()=>m.candidates({type:'FeatureCollection',features:[f]}));});

test('EPSG:32616 coastal masks project and invert geographic points accurately',async()=>{
 const m=await mod,s=await shore,n=await import('../public/assets/isle-royale-paddle-network.mjs'),p=m.projection({coordinateSystem:'EPSG:32616'});
 const xy=p.forward([-89,48]);assert.ok(Math.abs(xy[0]-350812.12504)<.02);assert.ok(Math.abs(xy[1]-5318235.61388)<.02);
 const ll=p.inverse(xy);assert.ok(Math.abs(ll[0]+89)<1e-8);assert.ok(Math.abs(ll[1]-48)<1e-8);
 const ring=[[xy[0]-500,xy[1]-500],[xy[0]+500,xy[1]-500],[xy[0]+500,xy[1]+500],[xy[0]-500,xy[1]+500],[xy[0]-500,xy[1]-500]];
 const candidate={id:'superior-west',name:'Lake Superior',waterBodyId:'lake-superior',regionId:'western',source:'USGS 3DHP',coordinateSystem:'EPSG:32616',revision:'candidate-v1',evidenceId:'3dhp:KYLWH',polygons:[{rings:[ring]}],artificialEdges:[[0,0,0]]};
 const {mask,projection}=m.maskFor(candidate),compiled=s.compileWaterMask(mask);assert.ok(compiled.inside(projection.forward([-89,48])));assert.equal(compiled.artificialEdgeCount,1);
 const review={review:'accepted',evidenceId:'synthetic-utm',reviewReceipt:'synthetic-utm-review'};
 const g=n.compilePaddleNetwork({schemaVersion:1,revision:'utm-fixture',...review,water:[{...candidate,...review}],portages:[],places:[],seams:[]},JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'../public/isle-royale-map/data/official-portages-2026.json'),'utf8')));
 const a=n.clickWaypoint(g,{id:'a',waterId:'superior-west',point:[48,-89]}),b=n.clickWaypoint(g,{id:'b',waterId:'superior-west',point:[48.001,-88.999]});
 assert.equal(n.paddleBetween(g,a,b,{shoreWeight:0}).status,'ok');
});

test('compiled water masks identify disconnected source polygon components',async()=>{
 const s=await shore;
 const ring=(x)=>[[x,0],[x+1,0],[x+1,1],[x,1],[x,0]];
 const mask=s.compileWaterMask({schemaVersion:1,units:'meters',revision:'two-components',evidenceId:'synthetic',polygons:[{rings:[ring(0)]},{rings:[ring(3)]}]});
 assert.equal(mask.componentAt([.5,.5]),0);assert.equal(mask.componentAt([3.5,.5]),1);assert.equal(mask.componentAt([2,.5]),-1);
});
