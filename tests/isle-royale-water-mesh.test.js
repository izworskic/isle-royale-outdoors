const test=require('node:test'),assert=require('node:assert/strict');
const shore=import('../public/assets/isle-royale-shore-routing.mjs'),mesh=import('../public/assets/isle-royale-water-mesh.mjs');
const ring=[[0,0],[200,0],[200,80],[380,80],[380,0],[580,0],[580,200],[380,200],[380,90],[200,90],[200,200],[0,200],[0,0]];
const fixture={schemaVersion:1,waterId:'channel',nodes:[[100,100],[190,85],[290,85],[390,85],[480,100]],edges:[[0,1],[1,2],[2,3],[3,4]]};
test('mesh routes through narrow mapped channel without a land shortcut',async()=>{
 const s=await shore,m=await mesh,w=s.compileWaterMask({schemaVersion:1,units:'meters',revision:'channel',evidenceId:'synthetic',rings:[ring]}),g=m.compileWaterMesh(w,fixture,p=>p);
 const r=m.meshWaterRoute(w,g,[100,150],[480,150],{shoreWeight:0});
 assert.equal(r.status,'ok');assert.deepEqual(r.geometry[0],[100,150]);assert.deepEqual(r.geometry.at(-1),[480,150]);assert.ok(r.geometry.every((p,i)=>!i||w.clear(r.geometry[i-1],p)));assert.equal(w.clear([100,150],[480,150]),false);
 assert.equal(m.meshWaterRoute(w,g,[100,150],[480,150],{maxChecks:1}).status,'budget-exceeded');
 const bad=structuredClone(fixture);bad.nodes.push([480,150],[100,150]);bad.edges.push([5,6]);assert.throws(()=>m.compileWaterMesh(w,bad,p=>p),/crosses/);
 assert.throws(()=>m.compileWaterMesh(w,{...fixture,waterId:'wrong'},p=>p));
});

test('modeled clearance prevents shortcuts grazing a mapped shoreline',async()=>{
 const s=await shore,m=await mesh,w=s.compileWaterMask({schemaVersion:1,units:'meters',revision:'channel',evidenceId:'synthetic',rings:[ring]});
 assert.equal(w.clear([205,81],[375,81]),true);
 assert.equal(w.clearWithMargin([205,81],[375,81],2),false);
 assert.equal(w.clearWithMargin([205,85],[375,85],4),true);
 const safe=m.compileWaterMesh(w,{...fixture,modeledMarginMeters:3},p=>p);
 const route=m.meshWaterRoute(w,safe,[100,150],[480,150],{shoreWeight:0});
 assert.equal(route.status,'ok');assert.ok(route.geometry.every((v,i)=>!i||w.clearWithMargin(route.geometry[i-1],v,3)));
 const bad=structuredClone(fixture);bad.nodes[2]=[290,81];assert.throws(()=>m.compileWaterMesh(w,{...bad,modeledMarginMeters:3},p=>p));
});


test('chart obstacle buffers block mesh shortcuts and preserve an alternate source-water path',async()=>{
 const s=await shore,m=await mesh,ring=[[0,0],[200,0],[200,200],[0,200],[0,0]],w=s.compileWaterMask({schemaVersion:1,units:'meters',revision:'obstacle-channel',evidenceId:'synthetic',rings:[ring]});
 const artifact={schemaVersion:1,waterId:'obstacle-channel',modeledMarginMeters:0,nodes:[[20,100],[100,100],[180,100],[100,20],[100,180]],edges:[[0,1],[1,2],[0,3],[3,2],[0,4],[4,2]],obstacles:[{id:'rock-1',center:[100,100],radiusMeters:30,layer:'UWTROC',cell:'TEST'}]};
 const g=m.compileWaterMesh(w,artifact,p=>p);assert.equal(g.blockedEdges,2);
 const route=m.meshWaterRoute(w,g,[20,100],[180,100],{shoreWeight:0});assert.equal(route.status,'ok');
 const pointSegmentDistance=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;if(!l)return Math.hypot(p[0]-a[0],p[1]-a[1]);const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);};
 assert.ok(route.geometry.every((p,i)=>!i||pointSegmentDistance([100,100],route.geometry[i-1],p)>30));
});


test('bounded mesh recovery connects visible fragments without bypassing a chart obstacle',async()=>{
 const s=await shore,m=await mesh,w=s.compileWaterMask({schemaVersion:1,units:'meters',revision:'fragmented',evidenceId:'synthetic',rings:[[[0,0],[2000,0],[2000,300],[0,300],[0,0]]]});
 const nodes=[...Array.from({length:81},(_,i)=>[100+i*10,250]),...Array.from({length:81},(_,i)=>[1100+i*10,250])],edges=[];
 for(let i=1;i<nodes.length;i++)if(i!==81)edges.push([i-1,i]);
 const artifact={schemaVersion:1,waterId:'fragmented',nodes,edges,obstacles:[{id:'rock',center:[1000,150],radiusMeters:80,layer:'UWTROC',cell:'TEST'}]};
 const g=m.compileWaterMesh(w,artifact,p=>p),a=[100,150],b=[1900,150];
 assert.equal(m.meshWaterRoute(w,g,a,b,{shoreWeight:0}).status,'no-mesh-path');
 const r=m.meshWaterRoute(w,g,a,b,{shoreWeight:0,repairDisconnected:true});
 assert.equal(r.status,'ok');assert.ok(r.geometry.every((p,i)=>!i||w.clear(r.geometry[i-1],p)));
 const blocked=m.compileWaterMesh(w,{...artifact,obstacles:[{...artifact.obstacles[0],radiusMeters:155}]},p=>p);
 assert.notEqual(m.meshWaterRoute(w,blocked,a,b,{shoreWeight:0,repairDisconnected:true}).status,'ok');
 assert.equal(m.meshWaterRoute(w,g,a,b,{shoreWeight:0,repairDisconnected:true,maxChecks:1}).status,'budget-exceeded');
});
