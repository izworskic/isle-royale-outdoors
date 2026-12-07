const test=require('node:test');
const assert=require('node:assert/strict');
test('island transportation symbols distinguish published ferry stops from ordinary docks',async()=>{
 const {accessType,accessNote,symbols}=await import('../public/isle-royale-map/expedition-preview/access-symbols.mjs');
 for(const name of ['Rock Harbor','Windigo','McCargoe Cove','Belle Isle','Daisy Farm','Chippewa Harbor','Malone Bay'])assert.equal(accessType(name,'camp'),'ferry');
 assert.equal(accessType('McCargoe Cove dock area (candidate)','dock'),'ferry');
 assert.equal(accessType('McCargoe dock area (candidate)','dock'),'ferry');
 assert.equal(accessType('Chippewa Harbor area (candidate)','pickup'),'ferry');
 assert.equal(accessType('Moskey Basin','camp'),'dock');
 assert.equal(accessType('Unlisted pickup','pickup'),'dock');
 assert.equal(accessType('Wood Lake','camp'),'camp');
 assert.notEqual(symbols.ferry,symbols.dock);
 assert.match(accessNote('ferry'),/Confirm seasonal schedule/);
 assert.match(accessNote('dock'),/not a confirmed passenger ferry stop/);
});
