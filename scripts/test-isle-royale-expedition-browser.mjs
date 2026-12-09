import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('public'),out='expedition-browser-evidence';await mkdir(out,{recursive:true});
const official=JSON.parse(await readFile(root+'/isle-royale-map/data/official-portages-2026.json','utf8'));
const atlasReference=await readFile(root+'/isle-royale-map/expedition-preview/atlas-reference.json');
const officialPortages=await readFile(root+'/isle-royale-map/data/official-portages-2026.json');
const p=official.portages.find(p=>p.number===10),review={review:'accepted-planning',evidenceId:'synthetic-only',reviewReceipt:'browser-fixture-not-geographic-review'};
const ring=x=>[[x,48],[x+.01,48],[x+.01,48.01],[x,48.01],[x,48]];
const bundle={schemaVersion:1,revision:'synthetic-browser-fixture',purpose:'accepted-planning-not-navigation',...review,water:[{id:'a',name:p.from,rings:[ring(-88.8)],source:'synthetic',...review},{id:'b',name:p.to,rings:[ring(-88.79)],source:'synthetic',...review}],portages:[{officialPortageId:p.id,...review,evidenceId:'synthetic-portage-fixture:10',entry:{id:'in',waterId:'a',point:[48.005,-88.792],...review},exit:{id:'out',waterId:'b',point:[48.005,-88.788],...review},geometry:[[48.005,-88.792],[48.005,-88.788]]}],places:[{id:'start',name:'Fixture drop-off',kind:'dock',waterId:'a',point:[48.004,-88.798],...review},{id:'camp',name:'Fixture camp',kind:'campground',overnight:true,waterId:'b',point:[48.006,-88.785],...review},{id:'camp-a',name:'Start Lake Campground',kind:'campground',overnight:true,waterId:'a',point:[48.006,-88.795],...review},{id:'pickup',name:'Fixture pickup',kind:'pickup',waterId:'b',point:[48.008,-88.782],...review}]};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep))throw Error('Invalid path');const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css'};const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
async function routeReferenceData(page){
 await page.route('**/atlas-reference.json',route=>route.fulfill({status:200,contentType:'application/json',body:atlasReference}));
 await page.route('**/official-portages-2026.json',route=>route.fulfill({status:200,contentType:'application/json',body:officialPortages}));
}

const url='http://127.0.0.1:'+server.address().port+'/isle-royale-map/expedition-preview/planner.html';
const browser=await chromium.launch({headless:true});
const results=[];
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push({message:e.message,stack:e.stack}));page.on('dialog',d=>d.accept());await routeReferenceData(page);
  // Deterministic synthetic browser workflow; do not claim external tile delivery or real geographic acceptance.
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(['leaflet.js','leaflet.css'].includes(name))await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:name.endsWith('.js')?'text/javascript':'text/css'});else await route.abort();});
  await page.route(/^https:\/\/(?:tile\.openstreetmap\.org|basemap\.nationalmap\.gov)\//,route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));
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
  await page.locator('#network').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
  await page.waitForFunction(()=>{const s=document.querySelector('#status').textContent;return s.includes('Tap water or a place to extend the route')||s.includes('Routing network did not load:')||s.includes('Network not accepted:')||s.includes('Official portage table unavailable');});
  const networkStatus=await page.locator('#status').innerText();assert.match(networkStatus,/Tap water or a place to extend the route/,'Preview network failed to load: '+networkStatus+'; page errors: '+errors.join(' | '));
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
  await page.locator('#fit-route').click();
  const entryMarker=page.locator('[data-portage-id="'+p.id+'"][data-side="entry"]');
  const exitMarker=page.locator('[data-portage-id="'+p.id+'"][data-side="exit"]');
  await entryMarker.waitFor({state:'visible'});await entryMarker.click({force:true});
  const portagePopup=await page.locator('.leaflet-popup-content').innerText();
  assert.match(portagePopup,/synthetic-portage-fixture:10/);
  assert.match(portagePopup,/entry \d+\.\d m \+ exit \d+\.\d m/);
  await page.getByRole('button',{name:'Select this portage end'}).click();
  assert.match(await page.locator('#route-hint').innerText(),/opposite endpoint marker/);
  await exitMarker.waitFor({state:'visible'});await exitMarker.click({force:true});
  await page.getByRole('button',{name:'Connect selected portage ends'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
  assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);
  assert.match(await page.locator('#days').innerText(),/0\.20 mi portage/);
  assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
  assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);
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
  await page.locator('#route-mode').click();
  await page.locator('#compare').click();
  await page.locator('[data-place-id="camp"]').click();
  await page.waitForFunction(()=>document.querySelector('#comparison').textContent.includes('Carry effort priority'));
  await page.getByRole('button',{name:'Use shoreline preference'}).click();
  await page.waitForFunction(()=>!document.querySelector('#end').disabled);
  await page.locator('#undo').click();
  await page.locator('#find-camps').click();
  await page.waitForFunction(()=>document.querySelector('#camp-results').textContent.includes('Fixture camp'));
  await page.locator('#camp-results article').filter({hasText:'Fixture camp'}).getByRole('button',{name:'Route to camp'}).click();
  await page.waitForFunction(()=>!document.querySelector('#end').disabled);
  assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
  await page.locator('#undo').click();
  await page.locator('details').filter({has:page.locator('#cross')}).locator('summary').click();
  await page.locator('#cross').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('opposite end of this same carry'));
  await entryMarker.waitFor({state:'visible'});await entryMarker.click({force:true});
  await page.getByRole('button',{name:'Connect selected portage ends'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
  assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);
  await page.locator('#route-mode').click();
  await page.locator('[data-place-id="camp-a"]').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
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
  await page.locator('#places-panel summary').click();await page.locator('#place-choice').selectOption('pickup');await page.locator('#go-place').click();
  await page.waitForFunction(()=>!document.querySelector('#finish').disabled);
  await page.locator('#finish').click();assert.match(await page.locator('#status').innerText(),/Trip finished/);
  await page.locator('details').filter({has:page.locator('#paddle')}).locator('summary').click();
  const before=await page.locator('#summary').innerText();await page.locator('#paddle').fill('3.5');await page.locator('#paddle').dispatchEvent('change');assert.notEqual(await page.locator('#summary').innerText(),before);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('isle-royale-expedition-v1')));
  assert.equal(saved.trip.finished,true);assert.equal(saved.trip.days.length,2);
  await page.locator('#transport-panel summary').click();
  await page.locator('#arrive-date').fill('2027-07-01');await page.locator('#depart-date').fill('2027-07-02');
  await page.locator('#arrive-time').fill('10:00');await page.locator('#depart-time').fill('16:00');
  await page.locator('#check-transport').click();assert.match(await page.locator('#transport-result').innerText(),/Fixture pickup/);
  await page.locator('details').filter({has:page.locator('#export-field')}).locator('summary').click();
  const fieldPromise=page.waitForEvent('download');await page.locator('#export-field').click();const field=await fieldPromise;assert.equal(field.suggestedFilename(),'isle-royale-field-notebook.html');
  assert.equal(await page.locator('#export-gpx').isDisabled(),true);assert.equal(await page.locator('#export-geojson').isDisabled(),true);
  await page.reload();await page.locator('#network').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
  await page.waitForFunction(()=>!document.querySelector('#restore').disabled);
  await page.locator('details').filter({has:page.locator('#restore')}).locator('summary').click();
  await page.locator('#restore').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('restored without rerouting'));
  assert.match(await page.locator('#days').innerText(),/Day 2/);
  await page.locator('#undo').click();await page.locator('#redo').click();assert.match(await page.locator('#days').innerText(),/Day 2/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);await page.locator('#workspace').scrollIntoViewIfNeeded();await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:out+'/'+viewport.width+'.png',fullPage:true});results.push({viewport,status:'synthetic-workflow-pass'});await page.close();
 }
 // Distinct layout concepts: render actual working UI at four target widths.
 for(const concept of ['atlas','daybook','gateway'])for(const width of [360,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:width<800?844:900}});const errors=[];page.on('pageerror',e=>errors.push({message:e.message,stack:e.stack}));page.on('dialog',d=>d.accept());
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(['leaflet.js','leaflet.css'].includes(name))await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:name.endsWith('.js')?'text/javascript':'text/css'});else await route.abort();});
  await page.route(/^https:\/\/(?:tile\.openstreetmap\.org|basemap\.nationalmap\.gov)\//,route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));
  await page.goto(url+'?concept='+concept);
  await page.locator('#network').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
  await page.waitForFunction(()=>{const s=document.querySelector('#status').textContent;return s.includes('Tap water or a place to extend the route')||s.includes('Network not accepted:')||s.includes('Routing network did not load:');});
  const loadedStatus=await page.locator('#status').innerText();assert.match(loadedStatus,/Tap water or a place to extend the route/i,'Concept fixture failed to load: '+loadedStatus);
  assert.equal(await page.locator('body').getAttribute('data-concept'),concept);
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:out+'/concept-'+concept+'-'+width+'-start.png'});
  await page.locator('[data-place-id="start"]').click();
  const entry=page.locator('[data-portage-id="'+p.id+'"][data-side="entry"]'),exit=page.locator('[data-portage-id="'+p.id+'"][data-side="exit"]');
  await entry.waitFor({state:'visible'});await entry.click({force:true});await page.getByRole('button',{name:'Select this portage end'}).click();
  await exit.waitFor({state:'visible'});await exit.click({force:true});await page.getByRole('button',{name:'Connect selected portage ends'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  await page.locator('[data-place-id="camp"]').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  await page.waitForFunction(()=>!document.querySelector('#end').disabled);
  if(concept==='atlas'&&width===390){await page.locator('[data-place-id="pickup"]').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));await page.locator('#end').click();assert.match(await page.locator('#days').innerText(),/Day endpoint only/);assert.ok(await page.locator('#rest-day').isDisabled());}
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
  assert.deepEqual(errors,[]);results.push({concept,width,status:'concept-rendered-with-synthetic-fixture'});await page.close();
 }
 // Exact recovered source data, not synthetic coordinates. Map tiles remain mocked here;
 // external tile delivery is measured in the separate live cartography workflow.
 const actual=await readFile(root+'/isle-royale-map/expedition-preview/interactive-rehearsal-network.json').catch(e=>{if(e.code==='ENOENT')return null;throw e;});
 if(actual){
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push({message:e.message,stack:e.stack}));page.on('dialog',d=>d.accept());
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(['leaflet.js','leaflet.css'].includes(name))await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:name.endsWith('.js')?'text/javascript':'text/css'});else await route.abort();});
  await page.route(/^https:\/\/(?:tile\.openstreetmap\.org|basemap\.nationalmap\.gov)\//,route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));
  await page.goto(url+'?rehearsal=1&demo=1');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Tap water or a place to extend the route'),{},{timeout:60000});
  assert.equal(await page.locator('#place-choice option[value="chippewa-area"]').count(),0);
  assert.match(await page.locator('#rehearsal-warning').innerText(),/Chippewa connector and pickup excluded/);
  await page.locator('[data-place-id="arrival"]').click();
  const itinerary=['west-chickenbone','richie-canoe','intermediate','wood','richie-canoe','west-chickenbone','arrival'];
  for(const [i,id] of itinerary.entries()){
   await page.locator('[data-place-id="'+id+'"]').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'),{},{timeout:60000});
   assert.ok(await page.locator('[data-route-day="'+(i+1)+'"]').count()>0);
   if(i<itinerary.length-1){await page.locator('#map-end').click();await page.locator('#map-next').click();}else await page.locator('#finish').click();
  }
  assert.equal(await page.locator('#days .day').count(),7);
  assert.match(await page.locator('#status').innerText(),/Trip finished/);
  assert.ok(await page.locator('#export-gpx').isDisabled());assert.ok(await page.locator('#export-geojson').isDisabled());
  assert.equal(await page.evaluate(()=>localStorage.getItem('isle-royale-expedition-v1')),null);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:out+'/owner-demo-seven-day-candidate.png',fullPage:true});
  results.push({status:'exact-candidate-geography-seven-day-rehearsal',width:390,days:7,chippewaExcluded:true,navigationExport:false});
  await page.close();
  const tampered=await browser.newPage();
  await tampered.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(['leaflet.js','leaflet.css'].includes(name))await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:name.endsWith('.js')?'text/javascript':'text/css'});else await route.abort();});
  const bad=Buffer.from(actual);bad[10]^=1;
  await tampered.route('**/interactive-rehearsal-network.json',r=>r.fulfill({status:200,contentType:'application/json',body:bad}));
  await tampered.goto(url+'?rehearsal=1&demo=1');
  await tampered.waitForFunction(()=>document.querySelector('#status').textContent.includes('Rehearsal integrity mismatch'));
  assert.equal(await tampered.locator('[data-place-id]').count(),0);
  await tampered.close();
 }
 console.log(JSON.stringify(results,null,2));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
