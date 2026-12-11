import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {compilePaddleNetwork,paddleBetween} from '../public/assets/isle-royale-paddle-network.mjs';
import {openControl,openDisclosure,choosePlace,connectCarry,waitExtended} from './isle-royale-browser-flow.mjs';
const root=path.resolve('public'),out='expedition-browser-evidence';await mkdir(out,{recursive:true});
const dir=root+'/isle-royale-map/expedition-preview/';
const bundle=JSON.parse(await readFile(dir+'coastal-preview-network.json','utf8')),official=JSON.parse(await readFile(root+'/isle-royale-map/data/official-portages-2026.json','utf8'));
const net=compilePaddleNetwork(bundle,official,{sketch:true}),place=net.places.get('richie-canoe'),water=net.waters.get(place.waterId);
// Archived source-mask overlap regression: same coordinates, different partition labels.
const detourFrom={id:'fixed-source',waterId:'superior-north-shore',point:[48.12,-88.5]},detourTo={id:'fixed-destination',waterId:'superior-northeastern',point:[48.14,-88.46]};
const routeOpts={step:20,shoreWeight:0,maxChecks:100000000,maxExpanded:20000};
const forced=paddleBetween(net,detourFrom,detourTo,routeOpts),corrected=paddleBetween(net,{...detourFrom,id:'waypoint-overlap-a'},{...detourTo,id:'waypoint-overlap-b'},routeOpts);
assert.equal(corrected.status,'ok');const sum=r=>r.legs.reduce((n,l)=>n+l.miles,0);assert.ok(sum(corrected)<2.5);assert.equal(forced.status,'no-water-region-connection');console.log(JSON.stringify({case:'source-water-overlap-disconnected',forcedStatus:forced.status,correctedMiles:sum(corrected)}));
const center=water.projection.forward([place.point[1],place.point[0]]),pts=[];
for(const r of [120,200,280,400,600])for(let angle=0;angle<Math.PI*2;angle+=Math.PI/6){
 const p=[center[0]+r*Math.cos(angle),center[1]+r*Math.sin(angle)];if(!water.compiled.inside(p)||!water.compiled.clear(center,p)||pts.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<80))continue;pts.push(p);
}
assert.ok(pts.length>=5,'Need distinct source-water click targets');
const clickPts=pts.slice(0,5).map(p=>{const q=water.projection.inverse(p);return [q[1],q[0]];});
const server=createServer(async(req,res)=>{try{const f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep))throw Error('bad path');const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css'};res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream'});res.end(await readFile(f));}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true}),results=[];
const base='http://127.0.0.1:'+server.address().port+'/isle-royale-map/expedition-preview/planner.html';
const notice='Planning estimate, not a navigation route',key='isle-royale-live-sketch-v1';
async function setup(page){
 page.on('dialog',d=>d.accept());
 await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{
  const name=route.request().url().split('/').at(-1);
  if(name==='leaflet.js'){const js=await readFile('node_modules/leaflet/dist/leaflet.js','utf8');await route.fulfill({body:js+'\nL.Map.addInitHook(function(){window.__diagnosticMap=this;});\n',contentType:'text/javascript'});}
  else if(name==='leaflet.css')await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:'text/css'});else await route.abort();
 });
 await page.route(/^https:\/\/(?:tile\.openstreetmap\.org|basemap\.nationalmap\.gov)\//,r=>r.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));
}
async function waitStatus(page,word,timeout=90000){await page.waitForFunction(s=>document.querySelector('#status')?.textContent.includes(s),word,{timeout});}
async function clickWater(page,point){
 await page.locator('#map').scrollIntoViewIfNeeded();
 await page.evaluate(p=>window.__diagnosticMap.setView(p,16,{animate:false}),point);
 const xy=await page.evaluate(p=>{const map=window.__diagnosticMap,q=map.latLngToContainerPoint(p),r=map.getContainer().getBoundingClientRect();return {x:r.left+q.x,y:r.top+q.y};},point);
 await page.mouse.click(xy.x,xy.y);
}
const saved=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
async function countSteps(page,day,n){await page.waitForFunction(({key,day,n})=>{const d=JSON.parse(localStorage.getItem(key));return d?.days?.[day]?.steps?.length===n;},{key,day,n},{timeout:90000});}
async function download(page,id){await openControl(page,'#'+id);const pending=page.waitForEvent('download');await page.locator('#'+id).click();const d=await pending;return await readFile(await d.path(),'utf8');}
try{
 for(const width of [360,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:width===1440?900:844},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await setup(page);await page.goto(base+'?sketch=1');await waitStatus(page,'set your start');assert.match(await page.locator('#suggested-controls').innerText(),/No independently verified landing records/);
   assert.match(await page.locator('#summary').innerText(),/^0\.00 mi/);await page.locator('#imagery-evidence summary').click();assert.match(await page.locator('#imagery-evidence').innerText(),/73\.03073% opaque/);assert.match(await page.locator('#imagery-evidence').innerText(),/do not verify imagery or landings/);await page.locator('#imagery-evidence summary').click();if(width<=800){const logistics=page.locator('#mobile-logistics'),box=await logistics.boundingBox();assert.ok(box&&box.height>=44&&box.y>=0&&box.y+box.height<=844,'mobile boat/arrival/pickup shortcut must be visible and at least 44px tall');await logistics.click();assert.equal(await page.locator('#transport-panel').evaluate(el=>el.open),true,'mobile logistics shortcut must open the transport panel');assert.equal(await page.locator('#trip-boat').evaluate(el=>document.activeElement===el),true,'mobile logistics shortcut must focus the first transport field');}else{await page.locator('#transport-panel summary').click();}await page.locator('#pickup-service').selectOption('voyageur');await page.locator('#pickup-dock').selectOption('McCargoe Cove');await page.locator('#depart-date').fill('2027-09-12');assert.match(await page.locator('#booking-check').innerText(),/after September 11/);assert.match(await page.locator('#booking-check').innerText(),/not confirmed/);await page.locator('#pickup-reservation').selectOption('reserved');assert.match(await page.locator('#booking-check').innerText(),/not verified the booking/);await page.locator('#depart-date').fill('2027-09-11');assert.match(await page.locator('#booking-check').innerText(),/not confirmed/);assert.match(await page.locator('#booking-check').innerText(),/matches the published remote-stop pattern only/);await page.locator('#transport-panel summary').click();assert.ok(await page.locator('#open-live-sketch').isHidden());
   await page.waitForFunction(()=>document.querySelectorAll('[data-campground-id]').length===36);assert.equal(await page.locator('[data-campground-directory-id]').count(),36);
   const atlas=JSON.parse(await readFile(dir+'atlas-reference.json','utf8'));const campRecords=atlas.points.filter(p=>p.kind==='camp');
   // Every actual campground icon is a clickable information target. Use high
   // zoom to separate nearby reference / approach / gateway markers.
   for(const camp of campRecords){await page.locator('#map').scrollIntoViewIfNeeded();await page.evaluate(p=>window.__diagnosticMap.setView(p,18,{animate:false}),camp.point);const marker=page.locator('[data-campground-id="'+camp.id+'"]');await marker.click();const info=page.locator('.leaflet-popup-content .campground-info');assert.equal(await info.locator('.campground-info-title').innerText(),camp.name+' · Campground');assert.match(await info.innerText(),/Stay limit/);assert.match(await info.innerText(),/Food lockers/);assert.match(await info.innerText(),/NPS campground table/);assert.equal(await saved(page),null);await page.locator('.leaflet-popup-close-button').click();}
   await page.locator('#map').scrollIntoViewIfNeeded();await page.evaluate(p=>window.__diagnosticMap.setView(p,18,{animate:false}),campRecords.find(p=>p.name==='Rock Harbor').point);await page.locator('[data-campground-id="16723"]').click();await page.screenshot({path:out+'/campground-info-'+width+'.png'});await page.locator('.leaflet-popup-close-button').click();
   await clickWater(page,clickPts[0]);await waitStatus(page,'Start set');
   await page.locator('#map').scrollIntoViewIfNeeded();await page.evaluate(p=>window.__diagnosticMap.setView(p,16,{animate:false}),place.point);await page.locator('[data-place-id="richie-canoe"]').click();const campPopup=page.locator('.leaflet-popup-content .campground-info');assert.match(await campPopup.innerText(),/Lake Richie Canoe/);assert.match(await campPopup.innerText(),/Candidate water approach/);assert.equal((await saved(page)).days[0].steps.length,0);await campPopup.locator('[data-camp-route]').click();await waitExtended(page);await countSteps(page,0,1);const endpoint=page.locator('#days .endpoint-camp');await openDisclosure(page,'#days .endpoint-camp');assert.match(await endpoint.innerText(),/Lake Richie Canoe/);assert.match(await endpoint.innerText(),/Stay limit/);assert.match(await endpoint.innerText(),/Landing and overnight access unverified/);await page.locator('#days').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/campground-endpoint-'+width+'.png'});
   await clickWater(page,clickPts[1]);await countSteps(page,0,2);
   await clickWater(page,clickPts[2]);await countSteps(page,0,3);
   const first=await saved(page),before=await page.locator('#summary').innerText();
   await openDisclosure(page,'#days .day-edit-disclosure');await page.getByRole('button',{name:'Up stop 2 day 1',exact:true}).click();await waitStatus(page,'Itinerary updated');
   let d=await saved(page);assert.equal(d.days[0].steps[0].to.id,first.days[0].steps[1].to.id);assert.equal(d.days[0].steps[1].to.id,first.days[0].steps[0].to.id);
   await openDisclosure(page,'#days .day-edit-disclosure');await page.getByRole('button',{name:'Remove stop 3 day 1',exact:true}).click();await countSteps(page,0,2);
   await page.locator('#end').click();await page.locator('#next').click();await clickWater(page,clickPts[3]);await countSteps(page,1,1);
   const prev=await saved(page);const secondEdit=page.locator('#days .day').nth(1).locator('.day-edit-disclosure');if(!await secondEdit.evaluate(el=>el.open))await secondEdit.locator('summary').click();await page.locator('#days .day').nth(1).getByRole('button',{name:'Day up',exact:true}).click();await waitStatus(page,'Itinerary updated');
   d=await saved(page);assert.equal(d.days[0].steps[0].to.id,prev.days[1].steps[0].to.id);
   assert.equal(await page.locator('#days .day-edit-disclosure').count(),2,'Two-day itinerary should expose one edit disclosure per day.');const firstDayDisclosure=page.locator('#days .day').nth(0).locator('.day-edit-disclosure');await openDisclosure(page,firstDayDisclosure);await page.locator('#days .day').nth(0).getByRole('button',{name:'Remove day',exact:true}).click();await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.days?.length===1,key);
   await connectCarry(page,'lake-richie-lake-lesage');await countSteps(page,0,3);
   d=await saved(page);assert.equal(d.mode,'live-sketch');assert.equal(d.notice,notice);assert.equal(d.days[0].steps.at(-1).portageId,'lake-richie-lake-lesage');
   assert.notEqual(await page.locator('#summary').innerText(),before);await openDisclosure(page,'#days .carry-disclosure');
   const geo=JSON.parse(await download(page,'export-geojson')),gpx=await download(page,'export-gpx'),json=JSON.parse(await download(page,'export-trip'));
   assert.equal(geo.properties.notice,notice);assert.equal(geo.properties.navigationGrade,false);assert.ok(geo.features.every(x=>x.properties.geography==='candidate-only'&&x.properties.notice===notice));
   const carry=geo.features.find(x=>x.properties.mode==='portage');assert.equal(carry.properties.miles,.6);assert.ok(carry.properties.accessGapsMeters.length===2);assert.match(gpx,/Planning estimate, not a navigation route/);assert.match(gpx,/candidate-only/);assert.equal(json.notice,notice);
   const summary=await page.locator('#summary').innerText();if(width===390){await openControl(page,'#copy-plan-b');await page.locator('#copy-plan-b').click();const aBefore=await saved(page);await page.locator('#switch-plan').click();await waitStatus(page,'Plan B opened');assert.match(await page.locator('#active-plan').innerText(),/Plan B/);assert.ok(await page.locator('#undo').isDisabled());assert.ok(await page.locator('#redo').isDisabled());assert.equal(await page.locator('#days .day').count(),1,'Plan B should contain the copied single day.');assert.equal(await page.locator('#days .day-edit-disclosure').count(),1,'Plan B should retain its day edit disclosure.');await openDisclosure(page,page.locator('#days .day').nth(0).locator('.day-edit-disclosure'));await page.getByRole('button',{name:'Remove stop 3 day 1',exact:true}).click();await waitStatus(page,'Itinerary updated');assert.deepEqual(await saved(page),aBefore);await openControl(page,'#switch-plan');await page.locator('#switch-plan').click();await waitStatus(page,'Plan A opened');assert.equal(await page.locator('#summary').innerText(),summary);assert.match(await page.locator('#active-plan').innerText(),/Plan A/);assert.ok(await page.locator('#undo').isDisabled());assert.ok(await page.locator('#redo').isDisabled());}await page.reload();await waitStatus(page,'set your start');await openControl(page,'#restore');await page.locator('#restore').click();await waitStatus(page,'Saved planning sketch restored');assert.equal(await page.locator('#summary').innerText(),summary);
   await page.evaluate(()=>scrollTo(0,0));if(width<=768){const card=await page.locator('#mobile-day-status').boundingBox(),mapBox=await page.locator('#map').boundingBox();assert.ok(card&&card.y+card.height<=844);assert.ok(mapBox&&mapBox.y<=520&&mapBox.height>=300);assert.equal(await page.locator('#map-actions').evaluate(e=>e.open),false);await page.locator('#map-actions summary').click();assert.ok(await page.locator('#map-end').isVisible());await page.locator('#map-actions summary').click();}await page.screenshot({path:out+'/live-sketch-'+width+'.png',fullPage:true});await page.screenshot({path:out+'/live-sketch-viewport-'+width+'.png'});
   await page.locator('#load-suggested').click();await waitStatus(page,'Suggested circuit loaded',180000);
   const miles=parseFloat(await page.locator('#summary').innerText());assert.ok(Math.abs(miles-103.70)<.1,'suggested mileage '+miles);assert.equal((await saved(page)).days[0].steps.length,4);const suggestedGeo=JSON.parse(await download(page,'export-geojson'));assert.equal(suggestedGeo.features.length,9);assert.ok(suggestedGeo.features.every(f=>f.properties.mode==='paddle'&&f.properties.navigationGrade===false));
   await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/live-sketch-suggestion-'+width+'.png',fullPage:true});await page.screenshot({path:out+'/live-sketch-suggestion-viewport-'+width+'.png'});
   await page.locator('#sketch-start-over').click();await choosePlace(page,'arrival');await connectCarry(page,'chickenbone-lake-mccargoe-cove');await choosePlace(page,'west-chickenbone');await page.locator('#end').click();await page.locator('#next').click();await connectCarry(page,'lake-livermore-chickenbone-lake');await connectCarry(page,'lake-lesage-lake-livermore');await connectCarry(page,'lake-richie-lake-lesage');await choosePlace(page,'richie-canoe');const scoped=JSON.parse(await download(page,'export-geojson'));assert.equal(scoped.features.filter(f=>f.properties.mode==='portage').length,4);assert.ok(Math.abs(scoped.features.filter(f=>f.properties.mode==='portage').reduce((a,f)=>a+f.properties.miles,0)-2.4)<.001);assert.ok(scoped.features.every(f=>f.properties.navigationGrade===false));await writeFile(out+'/scoped-interior-'+width+'.geojson',JSON.stringify(scoped,null,2));await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/scoped-interior-'+width+'.png',fullPage:true});await page.emulateMedia({media:'print'});assert.ok(await page.locator('.print-notice').isVisible());assert.equal(await page.locator('#days .day').count(),2);await page.emulateMedia({media:'screen'});assert.deepEqual(errors,[]);results.push({width,status:'pass',scopedInterior:true,printNotice:true,start:'water click',place:'candidate map marker',campgrounds:36,allCampgroundIconsClicked:true,informationClickDoesNotRoute:true,candidateCampEndpointInfo:true,waypoints:true,reorder:true,remove:true,dayReorder:true,dayRemove:true,portage:'P8',saveRestore:true,gpx:true,geojson:true,suggestedMiles:miles,exportFeatures:geo.features.length});
  }catch(e){results.push({width,status:'fail',error:String(e.stack??e),plannerStatus:await page.locator('#status').innerText().catch(()=>null),errors});await page.screenshot({path:out+'/live-sketch-fail-'+width+'.png',fullPage:true}).catch(()=>{});}
  finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
 }

 // Independent itinerary from a blank live sketch, not the Load suggestion action.
 // P11 ends inland; crossing it twice is necessary to return to Superior by the same carry.
 const loopPage=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 try{
  await setup(loopPage);await loopPage.goto(base+'?sketch=1');await waitStatus(loopPage,'set your start');
  const rock=[48.144,-88.485];await clickWater(loopPage,rock);await waitStatus(loopPage,'Start set');
  await clickWater(loopPage,[48.16657620488947,-88.40913061564602]);await waitExtended(loopPage);await countSteps(loopPage,0,1);
  await clickWater(loopPage,[48.16537958647343,-88.60816387773606]);await waitExtended(loopPage);await countSteps(loopPage,0,2);
  await clickWater(loopPage,[48.09131792433391,-88.75087272465926]);await waitExtended(loopPage);await countSteps(loopPage,0,3);
  await choosePlace(loopPage,'arrival');await waitExtended(loopPage);await countSteps(loopPage,0,4);
  const beforeCarry=await loopPage.locator('#summary').innerText();
  await connectCarry(loopPage,'chickenbone-lake-mccargoe-cove');await countSteps(loopPage,0,5);
  await connectCarry(loopPage,'chickenbone-lake-mccargoe-cove');await countSteps(loopPage,0,6);
  const afterCarry=await loopPage.locator('#summary').innerText();
  await clickWater(loopPage,[47.87535992368036,-89.26863345331049]);await waitExtended(loopPage);await countSteps(loopPage,0,7);
  await clickWater(loopPage,[47.952754289099005,-88.80777612047429]);await waitExtended(loopPage);await countSteps(loopPage,0,8);
  await clickWater(loopPage,[48.12,-88.5]);await waitExtended(loopPage);await countSteps(loopPage,0,9);
  await openControl(loopPage,'#map-loop');await loopPage.locator('#map-loop').click();await waitExtended(loopPage);await countSteps(loopPage,0,10);
  const doc=await saved(loopPage);assert.deepEqual(doc.days[0].steps.at(-1).to.point,doc.start.point);
  const gpx=await download(loopPage,'export-gpx'),geo=JSON.parse(await download(loopPage,'export-geojson'));
  assert.match(gpx,/Planning estimate, not a navigation route/);assert.equal(geo.features.filter(f=>f.properties.mode==='portage').length,2);
  const paddle=geo.features.filter(f=>f.properties.mode==='paddle').reduce((s,f)=>s+f.properties.miles,0),carry=geo.features.filter(f=>f.properties.mode==='portage').reduce((s,f)=>s+f.properties.miles,0);
  const total=await loopPage.locator('#summary').innerText();assert.ok(Math.abs(parseFloat(total)-paddle-carry)<.02);
  await clickWater(loopPage,[48.33,-88.9]);await waitStatus(loopPage,'Outside the modeled nearshore corridor');assert.equal((await saved(loopPage)).days[0].steps.length,10);
  await loopPage.locator('#fit-route').click();await loopPage.screenshot({path:out+'/custom-rock-harbor-loop.png',fullPage:true});await writeFile(out+'/custom-rock-harbor-loop.geojson',JSON.stringify(geo,null,2));await writeFile(out+'/custom-rock-harbor-loop.gpx',gpx);
  results.push({mode:'custom-rock-harbor-loop',status:'pass',paddleMiles:paddle,carryMiles:carry,total,beforeCarry,afterCarry,suggestedReferenceMiles:103.70,closed:true,save:true,gpx:true,offshoreRejected:true});
 }catch(e){results.push({mode:'custom-rock-harbor-loop',status:'fail',error:String(e.stack??e),plannerStatus:await loopPage.locator('#status').innerText().catch(()=>null)});await loopPage.screenshot({path:out+'/custom-rock-harbor-loop-failure.png',fullPage:true}).catch(()=>{});}
 finally{await loopPage.close();console.log(JSON.stringify(results.at(-1)));}

 const page=await browser.newPage({viewport:{width:390,height:844}});try{await setup(page);await page.goto(base+'?rehearsal=1&demo=1');await waitStatus(page,'set your start');await page.locator('#load-suggested').click();await waitStatus(page,'Suggested circuit loaded',180000);assert.ok(Math.abs(parseFloat(await page.locator('#summary').innerText())-103.7)<.1);for(const id of ['export-trip','export-gpx','export-geojson','export-field'])assert.ok(await page.locator('#'+id).isDisabled());assert.equal(await page.evaluate(()=>localStorage.getItem('isle-royale-expedition-v1')),null);results.push({mode:'owner-rehearsal',status:'pass',suggestion:true,exportsDisabled:true});}catch(e){results.push({mode:'owner-rehearsal',status:'fail',error:String(e.stack??e),plannerStatus:await page.locator('#status').innerText().catch(()=>null)});}finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
}finally{await browser.close();await new Promise(r=>server.close(r));await writeFile(out+'/live-sketch-results.json',JSON.stringify(results,null,2));}
if(results.length!==6||results.some(r=>r.status!=='pass'))process.exitCode=1;
