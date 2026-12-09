const test=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const mod=import('../scripts/validate-isle-royale-planning-receipt.mjs');
const ids=['p11-a','p11-b','p10-a','p10-b','p9-a','p9-b','p8-a','p8-b','p2-a','p2-b','p3-a','p3-b','p4-a','p4-b','p5-a','p5-b','west-chickenbone','richie-canoe','intermediate','wood','chippewa-area','arrival'];
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const anchors=ids.map(id=>({id,water:'Synthetic lake',reference:[-88.7,48],point:[-88.7,48.0001],gapMeters:11.12}));
 const reportBytes=Buffer.from(JSON.stringify({status:'candidate-five-day-rehearsal',acceptedLandings:0,anchors}));
 const networkBytes=Buffer.from(JSON.stringify({purpose:'geographic-rehearsal-not-release',review:'candidate-only',revision:'synthetic-only'}));
 const expectedHead='a'.repeat(40);
 const context={reportBytes,networkBytes,expectedHead,implementer:'synthetic author',authenticatedReviewer:'synthetic reviewer',authenticatedSession:'synthetic separate session'};
 const requiredExcluded=new Set(['p5-a','p5-b','chippewa-area']);
 const decisions=anchors.map(a=>({id:a.id,water:a.water,reference:a.reference,approach:a.point,gapMeters:a.gapMeters,decision:requiredExcluded.has(a.id)?'exclude':'accept-planning-estimate',gapBasis:'source-representation-offset',materialContradiction:false,gapTreatment:'omit-from-trace-and-distance',navigationGrade:false,accessAuthority:'synthetic',reason:'synthetic',limitations:'synthetic',evidence:['synthetic']}));
 const acceptedIds=decisions.filter(d=>d.decision==='accept-planning-estimate').map(d=>d.id);
 const receipt={schemaVersion:1,scope:'planning-estimates-not-navigation',implementationHead:expectedHead,reportSha256:hash(reportBytes),networkSha256:hash(networkBytes),networkRevision:'synthetic-only',reviewer:{name:context.authenticatedReviewer,session:context.authenticatedSession,role:'synthetic fixture',independence:'INDEPENDENT'},evidence:['synthetic fixture only'],acceptedIds,decisions};
 return {context,receipt};
}
test('complete synthetic receipt passes structural preflight only',async()=>{
 const {assessPlanningReceipt}=await mod,{context,receipt}=fixture();
 const r=assessPlanningReceipt(receipt,context);assert.equal(r.status,'STRUCTURALLY_COMPLETE');assert.equal(r.acceptedRows,19);assert.deepEqual(r.excludedIds.sort(),['chippewa-area','p5-a','p5-b']);assert.match(r.limitation,/Never publishes/);
});
test('required Chippewa and portage 5 exclusions remain outside the accepted runtime subset',async()=>{
 const {assessPlanningReceipt}=await mod,{context,receipt}=fixture();
 const r=assessPlanningReceipt(receipt,context);
 assert.equal(r.status,'STRUCTURALLY_COMPLETE');
 assert.equal(r.acceptedRows,19);
 assert.deepEqual(r.excludedIds.sort(),['chippewa-area','p5-a','p5-b']);
 for(const id of ['p5-a','p5-b','chippewa-area']){
  const {context:c,receipt:q}=fixture();
  q.decisions.find(d=>d.id===id).decision='accept-planning-estimate';
  q.acceptedIds.push(id);
  assert.equal(assessPlanningReceipt(q,c).status,'HOLD');
 }
});
test('pending, excluded, duplicate, changed and unsupported anchors hold release',async()=>{
 const {assessPlanningReceipt}=await mod;
 for(const mutate of [
  r=>r.decisions.pop(),r=>r.decisions[0].decision='return-for-correction',
  r=>r.decisions[0].decision='exclude',r=>r.decisions[0].id=r.decisions[1].id,
  r=>r.decisions[0].approach=[-88.7,48.0002],r=>r.decisions[0].gapMeters=0,
  r=>r.decisions[0].materialContradiction=true,r=>r.decisions[0].gapBasis='unknown',
  r=>r.decisions[0].gapTreatment='draw-line',r=>r.decisions[0].navigationGrade=true,
  r=>r.decisions[0].evidence=[],r=>r.decisions[0].reason=''
 ]){const {context,receipt}=fixture();mutate(receipt);assert.equal(assessPlanningReceipt(receipt,context).status,'HOLD');}
});
test('missing independent session, self-review, stale commit or changed source hash hold release',async()=>{
 const {assessPlanningReceipt}=await mod;
 for(const mutate of [
  (r,c)=>delete c.authenticatedReviewer,(r,c)=>c.authenticatedSession='other',
  (r,c)=>c.implementer=r.reviewer.name,(r,c)=>r.reviewer.independence='SAME_AGENT',
  (r,c)=>c.expectedHead='b'.repeat(40),(r,c)=>c.networkBytes=Buffer.from('{}'),
  (r,c)=>r.reportSha256='0'.repeat(64),(r,c)=>r.networkRevision='other'
 ]){const {context,receipt}=fixture();mutate(receipt,context);assert.equal(assessPlanningReceipt(receipt,context).status,'HOLD');}
});
