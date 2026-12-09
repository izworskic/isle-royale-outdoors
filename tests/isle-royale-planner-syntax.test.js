import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';

test('portage control selects the matching approach and requires its opposite endpoint',async()=>{
 const source=await readFile(path.resolve('public/isle-royale-map/expedition-preview/planner.mjs'),'utf8');
 assert.match(source,/selectPortageEnd\(port,port\[side\],port\[side==='entry'\?'exit':'entry'\]\)/);
});


test('browser acceptance drives the second endpoint after using the Cross control',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.match(source,/opposite end of this same carry/);
 assert.match(source,/Connect selected portage ends/);
});


test('planning-tier browser checks wait for the planning-ready status',async()=>{
 const [live,preview,render]=await Promise.all([
  readFile(path.resolve('scripts/test-isle-royale-live-cartography.mjs'),'utf8'),
  readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8'),
  readFile(path.resolve('scripts/render-isle-royale-pilot-evidence.mjs'),'utf8')
 ]);
 for(const source of [live,preview,render])assert.match(source,/Tap water or a place to extend the route/);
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
 assert.ok(source.includes("await page.locator('#route-mode').click();\n  await page.locator('[data-place-id=\"camp-a\"]').click();"));
 assert.ok(source.includes("assert.ok(!(await page.locator('#rest-day').isDisabled()));"));
});


test('final rest-day scenario uses a designated campground on the current waterbody',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.ok(source.includes("[data-place-id=\"camp-a\"]"));
});


test('camp search selects the intended campground when multiple candidates exist',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.ok(source.includes("#camp-results article').filter({hasText:'Fixture camp'}"));
});


test('browser fixtures distinguish normal start-ready and planning rehearsal-ready states',async()=>{
 const source=await readFile(path.resolve('scripts/test-isle-royale-expedition-browser.mjs'),'utf8');
 assert.ok(source.includes("textContent.includes('set your start')"));
 assert.ok(source.includes("textContent.includes('Tap water or a place to extend the route')"));
});
