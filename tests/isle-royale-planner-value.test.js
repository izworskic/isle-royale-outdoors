const test=require('node:test');
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const {join}=require('node:path');

const load=async()=>JSON.parse(await readFile(join(__dirname,'../benchmarks/isle-royale-planner-value.json'),'utf8'));
const evaluate=async spec=>(await import('../scripts/evaluate-isle-royale-planner-value.mjs')).evaluatePlannerValue(spec);
const passAll=(track)=>{for(const check of track.checks){check.state='pass';check.evidence=['https://github.com/example/validated-exact-head'];}};
const clearVetoes=spec=>{for(const veto of spec.hardVetoes){veto.status='clear';veto.evidence=['https://github.com/example/validated-exact-head'];}};

test('baseline is explicitly BLOCKED, with campground selection ahead of mobile and all later work deferred',async()=>{
 const result=await evaluate(await load());
 assert.equal(result.phase1Ready,false);
 assert.equal(result.fullProductReady,false);
 assert.equal(result.scoreFloor,36.3);
 assert.equal(result.scoreCeiling,56.05);
 assert.deepEqual(result.priorityQueue.map(x=>x.key),[
  'campgroundSelection','mobilePlanningOrder','transportPersistence','dependencyIntegrity','imageryEvidence'
 ]);
 assert.ok(result.p0Failures.some(x=>x.includes('wood-lake-hit-target=fail')));
 assert.ok(result.p0Failures.some(x=>x.includes('planning-first-viewport=fail')));
});

test('campground completion alone cannot hide a broken mobile starting experience',async()=>{
 const spec=await load();passAll(spec.dimensions[0]);clearVetoes(spec);
 assert.equal((await evaluate(spec)).phase1Ready,false);
});
test('mobile completion alone cannot hide intercepted campground markers',async()=>{
 const spec=await load();passAll(spec.dimensions[1]);clearVetoes(spec);
 assert.equal((await evaluate(spec)).phase1Ready,false);
});
test('P0 can become ready independent of deferred P1/P2 work, but full product remains separate',async()=>{
 const spec=await load();passAll(spec.dimensions[0]);passAll(spec.dimensions[1]);clearVetoes(spec);
 const result=await evaluate(spec);
 assert.equal(result.phase1Ready,true);
 assert.equal(result.fullProductReady,false);
 assert.equal(result.scoreFloor,90.8);
 assert.equal(result.scoreCeiling,94.8);
});
test('hard veto still blocks P0 with both priority tracks nominally green',async()=>{
 const spec=await load();passAll(spec.dimensions[0]);passAll(spec.dimensions[1]);
 assert.equal((await evaluate(spec)).phase1Ready,false);
});
test('unmeasured scenarios and unlinked pass claims never count as acceptance',async()=>{
 const spec=await load();passAll(spec.dimensions[0]);passAll(spec.dimensions[1]);clearVetoes(spec);
 spec.dimensions[0].checks[0].state='unknown';
 assert.equal((await evaluate(spec)).phase1Ready,false);
 spec.dimensions[0].checks[0].state='pass';
 spec.dimensions[0].checks[0].evidence=[];
 await assert.rejects(()=>evaluate(spec),/passing check without linked evidence/);
});
test('the user-ordered priorities and all scenario weights cannot drift silently',async()=>{
 const spec=await load();
 spec.dimensions[1].order=1;
 await assert.rejects(()=>evaluate(spec),/ordered P0/);
 const next=await load();next.dimensions[0].checks[0].weight=16;
 await assert.rejects(()=>evaluate(next),/check weights sum to 100/);
 const last=await load();last.dimensions[0].weight=46;
 await assert.rejects(()=>evaluate(last),/track weights sum to 100/);
});
