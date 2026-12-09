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
