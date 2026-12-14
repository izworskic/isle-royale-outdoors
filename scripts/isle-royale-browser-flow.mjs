import assert from 'node:assert/strict';

// Each carry requires two distinct human-facing endpoint actions.
export const interiorDays=[
 ['west-chickenbone',['chickenbone-lake-mccargoe-cove']],
 ['richie-canoe',['lake-livermore-chickenbone-lake','lake-lesage-lake-livermore','lake-richie-lake-lesage']],
 ['intermediate',['intermediate-lake-lake-richie']],
 ['wood',['siskiwit-lake-intermediate-lake']],
 ['richie-canoe',['siskiwit-lake-intermediate-lake','intermediate-lake-lake-richie']],
 ['west-chickenbone',['lake-richie-lake-lesage','lake-lesage-lake-livermore','lake-livermore-chickenbone-lake']],
 ['arrival',['chickenbone-lake-mccargoe-cove']]
];
export async function openDisclosure(page,target){
 const details=typeof target==='string'?page.locator(target):target;
 assert.equal(await details.count(),1,'Expected exactly one disclosure target; scope repeated disclosures to their owning day.');
 if(!await details.evaluate(el=>el.open))await details.locator(':scope > summary').click();
 return details;
}
export async function openControl(page,selector){
 const control=page.locator(selector);
 // An input may be nested inside several closed disclosures. Open the
 // outermost one first, then its child; never select descendant summaries.
 for(let depth=0;depth<8;depth++){
  const closed=page.locator('details:not([open])').filter({has:control});
  if(!await closed.count())return control;
  await closed.first().locator(':scope > summary').click();
 }
 assert.equal(await page.locator('details:not([open])').filter({has:control}).count(),0,'All enclosing disclosures should be open');
 return control;
}
export async function choosePlace(page,id){
 const choice=await openControl(page,'#place-choice');
 await choice.selectOption(id);await page.locator('#go-place').click();
}
export async function waitExtended(page){
 await page.waitForFunction(()=>{const s=document.querySelector('#status').textContent;return /Route extended|Route not added|Route rejected|Routing worker unavailable/.test(s);},{},{timeout:60000});
 assert.match(await page.locator('#status').innerText(),/Route extended/);
}
export async function connectCarry(page,id){
 const picker=await openControl(page,'#portage');await picker.selectOption(id);
 await page.locator('#cross').click();
 assert.match(await page.locator('#status').innerText(),/opposite end of this same carry/);
 const opposite=page.locator('#confirm-portage-end');
 assert.match(await opposite.innerText(),/Select opposite end · /);
 await opposite.click();await waitExtended(page);
}
export async function extendDay(page,[place,carries]){
 for(const id of carries)await connectCarry(page,id);
 await choosePlace(page,place);await waitExtended(page);
}
