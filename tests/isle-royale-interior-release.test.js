const test=require('node:test'),assert=require('node:assert/strict');
const load=import('../public/isle-royale-map/expedition-preview/interior-release.mjs');

test('release scope permits the connected interior corridor without excluded features',async()=>{
 const {interiorReleaseScopeError}=await load;
 const bundle={
  water:[{id:'chickenbone-lake',name:'Chickenbone Lake'},{id:'lake-richie',name:'Lake Richie'}],
  portages:[{officialPortageId:'intermediate-lake-lake-richie',entry:{id:'p3-a'},exit:{id:'p3-b'}}],
  places:[{id:'west-chickenbone',name:'West Chickenbone'}]
 };
 assert.equal(interiorReleaseScopeError(bundle),null);
});

test('release scope rejects portage 5 by official identity even when endpoints are renamed',async()=>{
 const {interiorReleaseScopeError}=await load;
 const bundle={water:[],places:[],portages:[{
  officialPortageId:'lake-whittlesey-chippewa-harbor',
  entry:{id:'renamed-entry'},exit:{id:'renamed-exit'}
 }]};
 assert.match(interiorReleaseScopeError(bundle),/portage 5/);
});

test('release scope rejects excluded portage 5 anchors and Chippewa water or pickup aliases',async()=>{
 const {interiorReleaseScopeError}=await load;
 for(const bundle of [
  {water:[],places:[],portages:[{officialPortageId:'some-other-portage',entry:{id:'p5-a'},exit:{id:'other'}}]},
  {water:[],places:[],portages:[{officialPortageId:'some-other-portage',entry:{id:'other'},exit:{id:'p5-b'}}]},
  {water:[{id:'chippewa-coastal',name:'Chippewa Harbor'}],places:[],portages:[]},
  {water:[],places:[{id:'pickup-x',name:'Chippewa Harbor pickup'}],portages:[]}
 ]) assert.match(interiorReleaseScopeError(bundle),/Chippewa Harbor or portage 5/);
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
  acceptedIds:['p11-a','p11-b']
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
  r=>{r.acceptedIds.push('p5-a')}
 ]){
  const invalid=structuredClone(receipt);mutate(invalid);
  assert.ok(interiorReceiptError(invalid,pin));
 }
});
