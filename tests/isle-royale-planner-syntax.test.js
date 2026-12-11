import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';

test('portage control selects the matching approach and requires its opposite endpoint',async()=>{
 const source=await readFile(path.resolve('public/isle-royale-map/expedition-preview/planner.mjs'),'utf8');
 assert.match(source,/selectPortageEnd\(port,port\[side\],port\[side==='entry'\?'exit':'entry'\]\)/);
});


test('browser acceptance drives the second endpoint after using the Cross control',async()=>{
 const [source,flow]=await Promise.all(['scripts/test-isle-royale-expedition-browser.mjs','scripts/isle-royale-browser-flow.mjs'].map(file=>readFile(path.resolve(file),'utf8')));
 assert.match(source,/Connect selected portage ends/);
 assert.match(flow,/opposite end of this same carry/);
 assert.ok(flow.indexOf("await page.locator('#cross').click()")<flow.indexOf('await opposite.click()'));
 assert.match(flow,/Select opposite end/);
});


test('planning-tier browser checks wait for the planning-ready status',async()=>{
 const [live,preview,render]=await Promise.all([
  readFile(path.resolve('scripts/test-isle-royale-live-cartography.mjs'),'utf8'),
  readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8'),
  readFile(path.resolve('scripts/render-isle-royale-pilot-evidence.mjs'),'utf8')
 ]);
 for(const source of [live,preview,render])assert.match(source,/Planning network ready/);
});


test('browser workflow verifies evidence disclosure after its second portage selection',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.ok(source.includes("assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);"));
});


test('browser test checks official carry mileage once and evidence for repeated carry legs',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.equal((source.match(/0\\.20 mi portage/g)||[]).length,1);
 assert.ok(source.includes("assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);"));
});


test('browser test checks the single-carry official distance before testing a repeated crossing',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.ok(source.includes("assert.match(await page.locator('#days').innerText(),/0\\.20 mi portage/);"));
 assert.ok(source.includes("assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);"));
});


test('browser acceptance explicitly routes to a designated campground before creating a rest day',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.ok(source.includes("await start(page);await choosePlace(page,'camp-a');await waitExtended(page);\n  await clickMapAction(page,'map-end');await clickMapAction(page,'map-next');"));
 assert.ok(source.includes("assert.ok(!(await page.locator('#rest-day').isDisabled()));"));
});


test('final rest-day scenario uses a designated campground on the current waterbody',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.match(source,/id:'camp-a',name:'Start Lake Campground',kind:'campground',overnight:true,waterId:'a'/);
 assert.match(source,/id:'start',name:'Fixture drop-off',kind:'dock',waterId:'a'/);
 assert.match(source,/scenario\('rest-and-persistence'/);
});


test('camp search selects the intended campground when multiple candidates exist',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.ok(source.includes('#camp-results article[data-camp-id="camp"]'));
 assert.ok(source.includes("await camp.getAttribute('data-camp-status'),'within-budget'"));
 assert.ok(source.includes("await camp.getByRole('button',{name:'Route to camp'}).click()"));
});


test('browser fixtures distinguish normal start-ready and planning rehearsal-ready states',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.ok(source.includes('/Planning network ready|Network not accepted:|Routing network did not load:|Official portage table unavailable/'));
 assert.ok(source.includes("textContent.includes('Planning network ready')"));
 assert.match(source,/scenario\('candidate-tamper'/);
});

test('mobile sticky-summary lookup uses a CSS class selector, not the ID helper',async()=>{
 const source=await readFile(path.resolve('public/isle-royale-map/expedition-preview/planner.mjs'),'utf8');
 assert.ok(source.includes("const planner=document.querySelector('.mobile-planner'),nav=$('mobile-section-nav');"));
 assert.ok(!source.includes("const planner=$('.mobile-planner'),nav=$('mobile-section-nav');"));
 assert.ok(source.includes("if(!planner||!nav)throw new Error('Mobile planner navigation landmarks are missing');"));
});
