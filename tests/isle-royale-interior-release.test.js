const test=require('node:test'),assert=require('node:assert/strict');
const load=import('../public/isle-royale-map/expedition-preview/interior-release.mjs');

test('release scope permits the connected interior corridor without excluded features',async()=>{
 const {interiorReleaseScopeError}=await load;
 const bundle={
  water:[{id:'intermediate-lake',name:'Intermediate Lake'},{id:'lake-richie',name:'Lake Richie'}],
  portages:[{officialPortageId:'intermediate-lake-lake-richie',entry:{id:'p3-a',waterId:'intermediate-lake'},exit:{id:'p3-b',waterId:'lake-richie'}}],
  places:[{id:'richie-canoe',name:'Lake Richie Canoe',waterId:'lake-richie',kind:'campground',overnight:true}]
 };
 assert.equal(interiorReleaseScopeError(bundle),null);
});

test('release scope rejects portage 5 by official identity even when endpoints are renamed',async()=>{
 const {interiorReleaseScopeError}=await load;
 const bundle={water:[],places:[],portages:[{
  officialPortageId:'lake-whittlesey-chippewa-harbor',
  entry:{id:'renamed-entry'},exit:{id:'renamed-exit'}
 }]};
 assert.match(interiorReleaseScopeError(bundle),/portage 5\/6/);
 const chippewaSix={water:[],places:[],portages:[{officialPortageId:'chippewa-harbor-lake-richie',entry:{id:'renamed-entry'},exit:{id:'renamed-exit'}}]};
 assert.match(interiorReleaseScopeError(chippewaSix),/portage 5\/6/);
});

test('release scope rejects excluded portage 5 anchors and Chippewa water or pickup aliases',async()=>{
 const {interiorReleaseScopeError}=await load;
 for(const bundle of [
  {water:[],places:[],portages:[{officialPortageId:'some-other-portage',entry:{id:'p5-a'},exit:{id:'other'}}]},
  {water:[],places:[],portages:[{officialPortageId:'some-other-portage',entry:{id:'other'},exit:{id:'p5-b'}}]},
  {water:[{id:'chippewa-coastal',name:'Chippewa Harbor'}],places:[],portages:[]},
  {water:[],places:[{id:'pickup-x',name:'Chippewa Harbor pickup'}],portages:[]}
 ]) assert.match(interiorReleaseScopeError(bundle),/Chippewa Harbor or its portage 5\/6 connections/);
});

test('release scope rejects disconnected waterbodies and unsupported portages',async()=>{
 const {interiorReleaseScopeError}=await load;
 const disconnected={
  water:[{id:'intermediate-lake'},{id:'lake-richie'},{id:'lake-whittlesey'}],
  portages:[{officialPortageId:'intermediate-lake-lake-richie',entry:{waterId:'intermediate-lake'},exit:{waterId:'lake-richie'}}],
  places:[]
 };
 assert.match(interiorReleaseScopeError(disconnected),/disconnected waterbody components/);
 const unsupported={
  water:[{id:'lake-richie'},{id:'lake-lesage'}],
  portages:[{officialPortageId:'lake-richie-chippewa-harbor',entry:{waterId:'lake-richie'},exit:{waterId:'lake-lesage'}}],
  places:[]
 };
 assert.match(interiorReleaseScopeError(unsupported),/unsupported portage connector/);
 const unknownWater={water:[{id:'lake-richie'},{id:'other-interior-lake'}],portages:[{officialPortageId:'lake-richie-lake-lesage',entry:{waterId:'lake-richie'},exit:{waterId:'other-interior-lake'}}],places:[]};
 assert.match(interiorReleaseScopeError(unknownWater),/waterbody outside the approved corridor allowlist/);
 const unknownPlace={water:[{id:'lake-richie'},{id:'lake-lesage'}],portages:[{officialPortageId:'lake-richie-lake-lesage',entry:{waterId:'lake-richie'},exit:{waterId:'lake-lesage'}}],places:[{id:'east-chickenbone',waterId:'lake-richie'}]};
 assert.match(interiorReleaseScopeError(unknownPlace),/place outside the approved stop allowlist/);
 const noOvernight={water:[{id:'lake-richie'},{id:'lake-lesage'}],portages:[{officialPortageId:'lake-richie-lake-lesage',entry:{waterId:'lake-richie'},exit:{waterId:'lake-lesage'}}],places:[{id:'arrival',name:'McCargoe dock area',waterId:'lake-richie',kind:'dock'}]};
 assert.match(interiorReleaseScopeError(noOvernight),/accepted overnight campground/);
});

test('release scope fails closed when the feature inventory is missing',async()=>{
 const {interiorReleaseScopeError}=await load;
 assert.match(interiorReleaseScopeError({water:[],places:[]}),/inventory is incomplete/);
});

test('production receipt gate requires an independent reviewer, evidence and exact implementation pin',async()=>{
 const {interiorReceiptError}=await load;
 const pin={implementationHead:'a'.repeat(40)};
 const receipt={
  implementationHead:pin.implementationHead,
  decision:'accept-planning-estimate',navigationGrade:false,
  sourceSha256:'7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a',
  reviewer:{name:'Independent reviewer',role:'GIS reviewer',session:'separate-review-session',independence:'INDEPENDENT'},
  reviewUrl:'https://example.org/geographic-review',
  evidence:['https://www.nps.gov/isro/'],
  summary:'Reviewed the corridor and its material exclusions.',
  limitations:'Approximate planning geography, not surveyed or navigation-grade.',
  acceptedIds:['p11-a','p11-b'],
  excludedIds:['p5-a','p5-b','p6-a','p6-b','chippewa-area','chippewa-harbor','lake-whittlesey-chippewa-harbor','chippewa-harbor-lake-richie']
 };
 assert.equal(interiorReceiptError(receipt,pin),null);
 for(const mutate of [
  r=>{r.implementationHead='b'.repeat(40)},
  r=>{r.reviewer.independence='SAME_AGENT'},
  r=>{r.reviewer.session=''},
  r=>{r.reviewUrl='http://example.org/review'},
  r=>{r.sourceSha256='0'.repeat(64)},
  r=>{r.evidence=[]},
  r=>{r.acceptedIds=['p11-a','p11-a']},
  r=>{r.acceptedIds.push('p5-a')},
  r=>{r.acceptedIds.push('chippewa-harbor-lake-richie')},
  r=>{r.excludedIds=r.excludedIds.filter(id=>id!=='p5-b')}
 ]){
  const invalid=structuredClone(receipt);mutate(invalid);
  assert.ok(interiorReceiptError(invalid,pin));
 }
});

test('receipt approval uses officialPortageId and separately approves both approaches',async()=>{
 const {interiorApprovalRecordsError}=await load,pin={receiptSha256:'r'.repeat(64)};
 const accepted={review:'accepted-planning',reviewReceipt:pin.receiptSha256};
 const portage={...accepted,id:'lake-richie',officialPortageId:'intermediate-lake-lake-richie',entry:{...accepted,id:'p3-a'},exit:{...accepted,id:'p3-b'}};
 const bundle={water:[],portages:[portage],places:[]},receipt={acceptedIds:['lake-richie','p3-a','p3-b']};
 assert.match(interiorApprovalRecordsError(bundle,receipt,pin),/official portage connector/);
 receipt.acceptedIds.push('intermediate-lake-lake-richie');
 assert.equal(interiorApprovalRecordsError(bundle,receipt,pin),null);
 receipt.acceptedIds=receipt.acceptedIds.filter(id=>id!=='p3-b');
 assert.match(interiorApprovalRecordsError(bundle,receipt,pin),/official portage connector/);
});
