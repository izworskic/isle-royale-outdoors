import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {interiorDays,openControl,choosePlace,connectCarry,extendDay,waitExtended} from './isle-royale-browser-flow.mjs';
const root=path.resolve('public'),out='expedition-browser-evidence';await mkdir(out,{recursive:true});
const official=JSON.parse(await readFile(root+'/isle-royale-map/data/official-portages-2026.json','utf8'));
const atlasReference=await readFile(root+'/isle-royale-map/expedition-preview/atlas-reference.json');
const officialPortages=await readFile(root+'/isle-royale-map/data/official-portages-2026.json');
const p=official.portages.find(p=>p.number===10),review={review:'accepted-planning',evidenceId:'synthetic-only',reviewReceipt:'browser-fixture-not-geographic-review'};
const ring=x=>[[x,48],[x+.01,48],[x+.01,48.01],[x,48.01],[x,48]];
const bundle={schemaVersion:1,revision:'synthetic-browser-fixture',purpose:'accepted-planning-not-navigation',...review,water:[{id:'a',name:p.from,rings:[ring(-88.8)],source:'synthetic',...review},{id:'b',name:p.to,rings:[ring(-88.79)],source:'synthetic',...review}],portages:[{officialPortageId:p.id,...review,evidenceId:'synthetic-portage-fixture:10',entry:{id:'in',waterId:'a',point:[48.005,-88.792],...review},exit:{id:'out',waterId:'b',point:[48.005,-88.788],...review},geometry:[[48.005,-88.792],[48.005,-88.788]]}],places:[{id:'start',name:'Fixture drop-off',kind:'dock',waterId:'a',point:[48.004,-88.798],...review},{id:'camp',name:'Fixture camp',kind:'campground',overnight:true,waterId:'b',point:[48.006,-88.785],...review},{id:'camp-a',name:'Start Lake Campground',kind:'campground',overnight:true,waterId:'a',point:[48.006,-88.795],...review},{id:'pickup',name:'Fixture pickup',kind:'pickup',waterId:'b',point:[48.008,-88.782],...review}]};
const coastalReview={review:'accepted-planning',evidenceId:'synthetic-coastal-ui-fixture',reviewReceipt:'synthetic-browser-fixture-not-geographic-review'};
const utmRing=(west,south,east,north)=>[[west,south],[east,south],[east,north],[west,north],[west,south]];
const p6=official.portages.find(p=>p.number===6);
const coastalEntry={id:'chippewa-entry',waterId:'superior-east',areaId:'Chippewa Harbor',point:[48.04,-88.75],...coastalReview};
const coastalExit={id:'richie-exit',waterId:'lake-richie',areaId:'Lake Richie',point:[48.03,-88.71],...coastalReview};
const coastalBundle={schemaVersion:1,revision:'synthetic-coastal-ui-fixture',purpose:'accepted-planning-not-navigation',requirePortageAccessAreas:true,...coastalReview,
 water:[
  {schemaVersion:1,revision:'synthetic-coastal-ui-fixture',id:'superior-west',name:'Lake Superior',waterBodyId:'lake-superior',regionId:'western',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(364238.543,5317902.873,367222.211,5324571.307)]}],artificialEdges:[[0,0,0]],source:'synthetic-coastal-source',...coastalReview},
  {schemaVersion:1,revision:'synthetic-coastal-ui-fixture',id:'superior-east',name:'Lake Superior',waterBodyId:'lake-superior',regionId:'north-shore',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(365730.376,5317867.839,370205.885,5324536.28)]}],artificialEdges:[[0,0,0]],source:'synthetic-coastal-source',...coastalReview},
  {schemaVersion:1,revision:'synthetic-coastal-ui-fixture',id:'lake-richie',name:'Lake Richie',waterBodyId:'lake-richie',regionId:'interior',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(371500,5317700,373400,5324400)]}],artificialEdges:[],source:'synthetic-interior-source',...coastalReview}
 ],
 portages:[{officialPortageId:p6.id,sameWaterBodyTransition:false,...coastalReview,evidenceId:'synthetic-portage-fixture:6',entry:coastalEntry,exit:coastalExit,geometry:[coastalEntry.point,coastalExit.point]}],
 places:[{id:'start-west',name:'Synthetic west shore start',kind:'dock',waterId:'superior-west',point:[48.03,-88.81],...coastalReview},{id:'camp-richie',name:'Synthetic Lake Richie campground',kind:'campground',overnight:true,waterId:'lake-richie',point:[48.04,-88.705],...coastalReview}],
 seams:[{id:'west-east-overlap',...coastalReview,evidenceId:'synthetic-superior-seam',from:{id:'west-seam',waterId:'superior-west',point:[48.03,-88.79],...coastalReview,evidenceId:'synthetic-superior-seam'},to:{id:'east-seam',waterId:'superior-east',point:[48.03,-88.79],...coastalReview,evidenceId:'synthetic-superior-seam'}}]
};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep))throw Error('Invalid path');const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css'};const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
async function routeReferenceData(page){
 await page.route('**/atlas-reference.json',route=>route.fulfill({status:200,contentType:'application/json',body:atlasReference}));
 await page.route('**/official-portages-2026.json',route=>route.fulfill({status:200,contentType:'application/json',body:officialPortages}));
}

const url='http://127.0.0.1:'+server.address().port+'/isle-royale-map/expedition-preview/planner.html';
const browser=await chromium.launch({headless:true});
const results=[];
async function configure(page){
 await routeReferenceData(page);
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(['leaflet.js','leaflet.css'].includes(name))await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:name.endsWith('.js')?'text/javascript':'text/css'});else await route.abort();});
  await page.route(/^https:\/\/(?:tile\.openstreetmap\.org|basemap\.nationalmap\.gov)\//,route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));

}
async function loadFixture(page){
 await page.locator('#network').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
 await page.waitForFunction(()=>/set your start|Network not accepted:|Routing network did not load:|Official portage table unavailable/.test(document.querySelector('#status').textContent));
 assert.match(await page.locator('#status').innerText(),/set your start/);
}
async function loadCoastalFixture(page){
 await page.locator('#network').setInputFiles({name:'coastal-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(coastalBundle))});
 await page.waitForFunction(()=>/set your start/.test(document.querySelector('#status').textContent));
 assert.match(await page.locator('#status').innerText(),/set your start/);
}
async function clickOverlapCenter(page){
 const p=await page.evaluate(()=>{
  const paths=[...document.querySelectorAll('#map .leaflet-overlay-pane svg path')].slice(0,2);
  if(paths.length!==2)throw Error('Expected two regional mask paths');
  const bounds=paths.map(el=>{const b=el.getBBox(),m=el.getScreenCTM(),pts=[[b.x,b.y],[b.x+b.width,b.y],[b.x+b.width,b.y+b.height],[b.x,b.y+b.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));return {left:Math.min(...pts.map(p=>p.x)),right:Math.max(...pts.map(p=>p.x)),top:Math.min(...pts.map(p=>p.y)),bottom:Math.max(...pts.map(p=>p.y))};});
  const left=Math.max(bounds[0].left,bounds[1].left),right=Math.min(bounds[0].right,bounds[1].right),top=Math.max(bounds[0].top,bounds[1].top),bottom=Math.min(bounds[0].bottom,bounds[1].bottom);
  if(right<=left||bottom<=top)throw Error('Regional mask paths do not overlap on screen');
  return {x:(left+right)/2,y:(top+bottom)/2};
 });
 await page.mouse.click(p.x,p.y);
}
async function scenario(name,viewport,run){
 const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 try{await configure(page);await run(page);assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);results.push({name,viewport,status:'pass'});}
 catch(e){results.push({name,viewport,status:'fail',error:String(e.stack??e),pageErrors:errors});await page.screenshot({path:out+'/'+name+'-'+viewport.width+'-failure.png',fullPage:true}).catch(()=>{});}
 finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
}
async function start(page){await page.goto(url);await loadFixture(page);await choosePlace(page,'start');assert.match(await page.locator('#status').innerText(),/Start set/);}
const desktop={width:1440,height:900},mobile={width:390,height:844};
try{
 for(const viewport of [desktop,mobile]){
  await scenario('coastal-mixed-itinerary',viewport,async page=>{
   await page.goto(url);await loadCoastalFixture(page);await choosePlace(page,'start-west');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Start set'));
   await clickOverlapCenter(page);
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
   await page.locator('#fit-route').click();
   const entry=page.locator('[data-portage-id="'+p6.id+'"][data-side="entry"]'),exit=page.locator('[data-portage-id="'+p6.id+'"][data-side="exit"]');
   await entry.waitFor({state:'visible'});await entry.click();
   assert.match(await page.locator('.leaflet-popup-content').innerText(),/Chippewa Harbor → Lake Richie/);
   await page.getByRole('button',{name:'Select this portage end'}).click();
   await exit.waitFor({state:'visible'});await exit.click();
   await page.getByRole('button',{name:'Connect selected portage ends'}).click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
   await choosePlace(page,'camp-richie');await waitExtended(page);
   assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:6/);
   assert.match(await page.locator('#days').innerText(),/1\.20 mi portage/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  });
  await scenario('map-and-portage',viewport,async page=>{
   await page.goto(url);
  const small=viewport.width<=800,shortcut=page.locator('#mobile-planner-action');
  async function initialFold(label){
   await page.evaluate(()=>window.scrollTo(0,0));
   const box=await shortcut.boundingBox();
   assert.ok(box&&box.height>=44&&box.y>=0&&box.y+box.height<=viewport.height, 'mobile action is in first viewport and >=44px');
   assert.equal(await shortcut.innerText(),label);
   const note=await page.locator('#mobile-coverage').boundingBox();
   assert.ok(note&&note.y>=0&&note.y+note.height<=viewport.height,'coverage note is in first viewport');
  }
  if(small){
   await initialFold('Load preview network');
   await shortcut.press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'network');
  }else assert.ok(await shortcut.isHidden());
  await loadFixture(page);
  if(small){
   await initialFold('Choose starting place');
   await shortcut.press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'place-choice');
   await page.locator('#places-panel summary').click();
  }
  await page.locator('#explore-mode').click();
  await page.locator('[data-place-id="start"]').click();
  assert.equal(await page.locator('#days .day').count(),0);
  await page.locator('#route-mode').click();
  await page.locator('[data-place-id="start"]').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Start set'));
  if(small){
   await initialFold('Trip Days');
   await shortcut.press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'trip-days-title');
  }
  const firstWater=page.locator('.leaflet-overlay-pane svg path').first();await firstWater.scrollIntoViewIfNeeded();const bounds=await firstWater.boundingBox();assert.ok(bounds);await page.mouse.click(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  // Cross-water map clicks do not auto-route; the paddler explicitly selects both portage ends.
  await page.locator('[data-place-id="camp"]').click();
  assert.match(await page.locator('#status').innerText(),/To cross to another lake/);
  assert.doesNotMatch(await page.locator('#days').innerText(),/0.20 mi portage/);
  // Explicit user-directed portage: choose the entry marker, then the opposite exit marker.
  // Fit the active route before testing the actual visible marker interaction.
  await page.locator('#fit-route').click();
  const entryMarker=page.locator('[data-portage-id="'+p.id+'"][data-side="entry"]');
  const exitMarker=page.locator('[data-portage-id="'+p.id+'"][data-side="exit"]');
  await entryMarker.waitFor({state:'visible'});await entryMarker.click();
  const portagePopup=await page.locator('.leaflet-popup-content').innerText();
  assert.match(portagePopup,/synthetic-portage-fixture:10/);
  assert.match(portagePopup,/entry \d+\.\d m \+ exit \d+\.\d m/);
  await page.getByRole('button',{name:'Select this portage end'}).click();
  assert.match(await page.locator('#route-hint').innerText(),/opposite endpoint marker/);
  await exitMarker.waitFor({state:'visible'});await exitMarker.click();
  await page.getByRole('button',{name:'Connect selected portage ends'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
  assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);
  assert.match(await page.locator('#days').innerText(),/0\.20 mi portage/);
  assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
  assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);

  });
  await scenario('via-edit',viewport,async page=>{
   await start(page);await choosePlace(page,'camp-a');await waitExtended(page);
  await page.locator('#edit-mode').click();
  const routeLine=page.locator('path.route-editable').first();await routeLine.scrollIntoViewIfNeeded();
  const mid=await routeLine.evaluate(el=>{const p=el.getPointAtLength(el.getTotalLength()/2),q=new DOMPoint(p.x,p.y).matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};});
  await page.mouse.click(mid.x,mid.y);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Via point added'));
  const handle=page.locator('[data-via-day="1"][data-via-index="1"]');await handle.waitFor({state:'visible'});const hb=await handle.boundingBox();assert.ok(hb);
  await page.mouse.move(hb.x+hb.width/2,hb.y+hb.height/2);await page.mouse.down();await page.mouse.move(hb.x+hb.width/2+10,hb.y+hb.height/2+10,{steps:5});await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Via point moved'));
  await page.getByRole('button',{name:'Remove waypoint 2',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Via point removed'));

  });
  await scenario('camp-and-comparison',viewport,async page=>{
   await start(page);
   await page.locator('#compare').click();await choosePlace(page,'camp');assert.match(await page.locator('#status').innerText(),/To cross to another lake/);assert.equal(await page.locator('#comparison article').count(),0);
   await connectCarry(page,p.id);
   await page.locator('#compare').click();await choosePlace(page,'camp');
   await page.waitForFunction(()=>document.querySelector('#comparison').textContent.includes('Carry effort priority'));
   await page.getByRole('button',{name:'Use shoreline preference'}).click();assert.match(await page.locator('#status').innerText(),/Selected route added/);
   await page.locator('#undo').click();
   await openControl(page,'#remaining');await page.locator('#remaining').fill('24');
   await page.locator('#find-camps').click();await page.waitForFunction(()=>/Camp travel estimates ready|Camp search not available/.test(document.querySelector('#status').textContent));
   const camp=page.locator('#camp-results article[data-camp-id="camp"]');
   assert.equal(await camp.getAttribute('data-camp-status'),'within-budget');
   const other=page.locator('#camp-results article[data-camp-id="camp-a"]');assert.equal(await other.getAttribute('data-camp-status'),'within-budget');
   assert.match(await other.innerText(),/On another lake/);assert.equal(await other.getByRole('button',{name:'Route to camp'}).count(),0);
   await camp.getByRole('button',{name:'Route to camp'}).click();await waitExtended(page);
   assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
   await page.locator('#undo').click();await connectCarry(page,p.id);
   assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);
  });
  await scenario('rest-and-persistence',viewport,async page=>{
   await start(page);await choosePlace(page,'camp-a');await waitExtended(page);
  await page.locator('#map-end').click();await page.locator('#map-next').click();
  assert.match(await page.locator('#days').innerText(),/Day 2/);
  assert.ok(!(await page.locator('#rest-day').isDisabled()));
  await page.locator('#rest-day').click();
  assert.match(await page.locator('#days').innerText(),/Day 2 · Rest day/);
  await page.locator('#map-undo').click();
  assert.ok(!(await page.locator('#rest-day').isDisabled()));
  await page.locator('#redo').click();
  assert.match(await page.locator('#days').innerText(),/Day 2 · Rest day/);
  await page.locator('#map-undo').click();
  await page.locator('#map-loop').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  await page.locator('#map-undo').click();
  await connectCarry(page,p.id);
  await choosePlace(page,'pickup');await waitExtended(page);
  await page.waitForFunction(()=>!document.querySelector('#finish').disabled);
  await page.locator('#finish').click();assert.match(await page.locator('#status').innerText(),/Trip finished/);
  await openControl(page,'#paddle');
  const before=await page.locator('#summary').innerText();await page.locator('#paddle').fill('3.5');await page.locator('#paddle').dispatchEvent('change');assert.notEqual(await page.locator('#summary').innerText(),before);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('isle-royale-expedition-v1')));
  assert.equal(saved.trip.finished,true);assert.equal(saved.trip.days.length,2);
  await openControl(page,'#arrive-date');
  await page.locator('#arrive-date').fill('2027-07-01');await page.locator('#depart-date').fill('2027-07-02');
  await page.locator('#arrive-time').fill('10:00');await page.locator('#depart-time').fill('16:00');
  await page.locator('#check-transport').click();assert.match(await page.locator('#transport-result').innerText(),/Fixture pickup/);
  await openControl(page,'#export-field');
  const fieldPromise=page.waitForEvent('download');await page.locator('#export-field').click();const field=await fieldPromise;assert.equal(field.suggestedFilename(),'isle-royale-field-notebook.html');
  assert.equal(await page.locator('#export-gpx').isDisabled(),true);assert.equal(await page.locator('#export-geojson').isDisabled(),true);
  await page.reload();await page.locator('#network').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
  await page.waitForFunction(()=>!document.querySelector('#restore').disabled);
  await openControl(page,'#restore');
  await page.locator('#restore').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('restored without rerouting'));
  assert.match(await page.locator('#days').innerText(),/Day 2/);
  await page.locator('#undo').click();await page.locator('#redo').click();assert.match(await page.locator('#days').innerText(),/Day 2/);

   await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:out+'/rest-and-persistence-'+viewport.width+'.png',fullPage:true});
  });
 }
 for(const concept of ['atlas','daybook','gateway'])for(const width of [360,390,768,1440]){
  await scenario('concept-'+concept,{width,height:width<800?844:900},async page=>{
   await page.goto(url+'?concept='+concept);await loadFixture(page);
  assert.equal(await page.locator('body').getAttribute('data-concept'),concept);
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:out+'/concept-'+concept+'-'+width+'-start.png'});
  await choosePlace(page,'start');
  await connectCarry(page,p.id);
  await choosePlace(page,'camp');await waitExtended(page);
  await page.waitForFunction(()=>!document.querySelector('#end').disabled);
  if(concept==='atlas'&&width===390){await choosePlace(page,'pickup');await waitExtended(page);await page.locator('#end').click();assert.match(await page.locator('#days').innerText(),/Day endpoint only/);await page.locator('#next').click();assert.ok(await page.locator('#rest-day').isDisabled());}
  if(concept==='atlas'&&width===1440){await page.locator('#finish').click();assert.match(await page.locator('#days').innerText(),/Designated campground endpoint/);}
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:out+'/concept-'+concept+'-'+width+'-trip.png'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(concept==='atlas'&&width<=800){
   const action=page.locator('#mobile-planner-action');
   const bounds=await action.boundingBox();
   assert.ok(bounds&&bounds.height>=44&&bounds.y>=0&&bounds.y+bounds.height<=844);
   assert.equal(await action.innerText(),'Trip Days');
   await action.press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'trip-days-title');
   await page.getByRole('button',{name:'View day on map'}).first().press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'map');
  }

  });
 }
 const actual=await readFile(root+'/isle-royale-map/expedition-preview/interactive-rehearsal-network.json');
 await scenario('candidate-seven-day',mobile,async page=>{
  await page.goto(url+'?rehearsal=1&demo=1');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('set your start'),{},{timeout:60000});
  assert.equal(await page.locator('#place-choice option[value="chippewa-area"]').count(),0);
  assert.match(await page.locator('#rehearsal-warning').innerText(),/Chippewa connector and pickup excluded/);
  await choosePlace(page,'arrival');assert.match(await page.locator('#status').innerText(),/Start set/);
  for(const [i,day] of interiorDays.entries()){
   await extendDay(page,day);
   assert.ok(await page.locator('[data-route-day="'+(i+1)+'"]').count()>0);
   if(i<interiorDays.length-1){await page.locator('#map-end').click();await page.locator('#map-next').click();}else await page.locator('#finish').click();
  }
  assert.equal(await page.locator('#days .day').count(),7);
  assert.match(await page.locator('#status').innerText(),/Trip finished/);
  assert.ok(await page.locator('#export-gpx').isDisabled());assert.ok(await page.locator('#export-geojson').isDisabled());
  assert.equal(await page.evaluate(()=>localStorage.getItem('isle-royale-expedition-v1')),null);
  await page.screenshot({path:out+'/owner-demo-seven-day-candidate.png',fullPage:true});
 });
 await scenario('candidate-tamper',mobile,async page=>{
  const bad=Buffer.from(actual);bad[10]^=1;
  await page.route('**/interactive-rehearsal-network.json',r=>r.fulfill({status:200,contentType:'application/json',body:bad}));
  await page.goto(url+'?rehearsal=1&demo=1');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Rehearsal integrity mismatch'));
  assert.equal(await page.locator('[data-place-id]').count(),0);
 });
}finally{
 await writeFile(out+'/scenarios.json',JSON.stringify(results,null,2));
 await browser.close();await new Promise(resolve=>server.close(resolve));
}
if(results.some(r=>r.status!=='pass'))process.exitCode=1;
