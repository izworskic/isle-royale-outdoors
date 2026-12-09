const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const mod=import('../scripts/validate-isle-royale-planning-receipt.mjs');
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const anchorIds=['p11-a','p11-b','p10-a','p10-b','p9-a','p9-b','p8-a','p8-b','p2-a','p2-b','p3-a','p3-b','p4-a','p4-b','p5-a','p5-b','west-chickenbone','richie-canoe','intermediate','wood','chippewa-area','arrival'];
 const reportBytes=Buffer.from(JSON.stringify({status:'candidate-five-day-rehearsal',acceptedLandings:0,anchors:anchorIds.map(id=>({id}))}));
 const networkBytes=fs.readFileSync(path.join(__dirname,'../public/isle-royale-map/expedition-preview/interactive-rehearsal-network.json'));
 const network=JSON.parse(networkBytes);
 const expectedHead='a'.repeat(40);
 const context={reportBytes,networkBytes,expectedHead,implementer:'synthetic author',authenticatedReviewer:'synthetic reviewer',authenticatedSession:'one separate corridor-review session'};
 const acceptedIds=['chickenbone-lake','intermediate-lake','siskiwit-lake-intermediate-lake','p2-a','p2-b','west-chickenbone'];
 const excludedIds=['p5-a','p5-b','p6-a','p6-b','chippewa-area','chippewa-harbor','lake-whittlesey-chippewa-harbor','chippewa-harbor-lake-richie'];
 const receipt={
  schemaVersion:2,scope:'planning-estimates-not-navigation',
  implementationHead:expectedHead,decision:'accept-planning-estimate',navigationGrade:false,
  reportSha256:hash(reportBytes),networkSha256:hash(networkBytes),sourceSha256:hash(networkBytes),networkRevision:network.revision,
  reviewer:{name:context.authenticatedReviewer,session:context.authenticatedSession,role:'independent GIS reviewer',independence:'INDEPENDENT'},
  reviewUrl:'https://example.org/corridor-review',
  evidence:['https://www.nps.gov/isro/','https://www.nps.gov/thingstodo/'],
  summary:'Reviewed the connected interior planning corridor, official carry identities and designated overnight references.',
  limitations:'Approximate mapped approaches only; not surveyed landing points or navigation-grade geometry.',
  acceptedIds,excludedIds
 };
 return {context,receipt};
}
test('one corridor-level receipt passes structural preflight without per-anchor signatures',async()=>{
 const {assessPlanningReceipt}=await mod,{context,receipt}=fixture();
 const r=assessPlanningReceipt(receipt,context);
 assert.equal(r.status,'STRUCTURALLY_COMPLETE');
 assert.equal(r.acceptedFeatureCount,receipt.acceptedIds.length);
 assert.equal(r.sourceAnchorInventory,22);
 assert.deepEqual(r.excludedFeatureIds.sort(),receipt.excludedIds.slice().sort());
 assert.match(r.limitation,/not individually authenticated/);
});
test('Chippewa Harbor and portage 5 must be explicitly excluded from the accepted corridor',async()=>{
 const {assessPlanningReceipt}=await mod;
 for(const mutate of [
  r=>r.acceptedIds.push('p5-a'),
  r=>r.acceptedIds.push('chippewa-harbor'),
  r=>r.excludedIds=r.excludedIds.filter(id=>id!=='p5-b'),
  r=>r.excludedIds=r.excludedIds.filter(id=>id!=='lake-whittlesey-chippewa-harbor'),
  r=>r.excludedIds=r.excludedIds.filter(id=>id!=='chippewa-harbor-lake-richie'),
  r=>r.acceptedIds.push('p5-a')
 ]){
  const {context,receipt}=fixture();mutate(receipt);
  assert.equal(assessPlanningReceipt(receipt,context).status,'HOLD');
 }
});
test('duplicate, unsupported, overlapping or empty feature decisions hold release',async()=>{
 const {assessPlanningReceipt}=await mod;
 for(const mutate of [
  r=>r.acceptedIds=['p2-a','p2-a'],
  r=>r.acceptedIds=['unsupported-water'],
  r=>r.acceptedIds=[],
  r=>r.acceptedIds.push('p5-a'),
  r=>r.excludedIds=['p5-a','p5-b','chippewa-area','chippewa-harbor','lake-whittlesey-chippewa-harbor','p2-a']
 ]){
  const {context,receipt}=fixture();mutate(receipt);
  assert.equal(assessPlanningReceipt(receipt,context).status,'HOLD');
 }
});
test('missing independent reviewer, stale head, changed source or unsupported claims hold release',async()=>{
 const {assessPlanningReceipt}=await mod;
 for(const mutate of [
  (r,c)=>delete c.authenticatedReviewer,
  (r,c)=>c.authenticatedSession='other',
  (r,c)=>c.implementer=r.reviewer.name,
  (r,c)=>r.reviewer.independence='SAME_AGENT',
  (r,c)=>r.implementationHead='b'.repeat(40),
  (r,c)=>r.reportSha256='0'.repeat(64),
  (r,c)=>r.networkSha256='0'.repeat(64),
  (r,c)=>r.sourceSha256='0'.repeat(64),
  (r,c)=>r.networkRevision='other',
  (r,c)=>r.reviewUrl='http://example.org/review',
  (r,c)=>r.evidence=[],
  (r,c)=>r.summary='',
  (r,c)=>r.limitations='',
  (r,c)=>r.navigationGrade=true,
  (r,c)=>r.decision='navigation-grade'
 ]){
  const {context,receipt}=fixture();mutate(receipt,context);
  assert.equal(assessPlanningReceipt(receipt,context).status,'HOLD');
 }
});
test('incomplete source inventory or unreadable evidence holds release',async()=>{
 const {assessPlanningReceipt}=await mod;
 const {context,receipt}=fixture();
 const report=JSON.parse(context.reportBytes);report.anchors.pop();context.reportBytes=Buffer.from(JSON.stringify(report));
 assert.equal(assessPlanningReceipt(receipt,context).status,'HOLD');
 assert.equal(assessPlanningReceipt(receipt,{...context,networkBytes:Buffer.from('{')}).status,'HOLD');
});
