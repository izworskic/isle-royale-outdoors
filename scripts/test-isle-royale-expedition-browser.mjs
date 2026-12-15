import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {interiorDays,openControl,openDisclosure,choosePlace,connectCarry,extendDay,waitExtended} from './isle-royale-browser-flow.mjs';
const root=path.resolve('public'),out='expedition-browser-evidence';await mkdir(out,{recursive:true});
const official=JSON.parse(await readFile(root+'/isle-royale-map/data/official-portages-2026.json','utf8'));
const atlasReference=await readFile(root+'/isle-royale-map/expedition-preview/atlas-reference.json');
const officialPortages=await readFile(root+'/isle-royale-map/data/official-portages-2026.json');
const p=official.portages.find(p=>p.number===10),review={review:'accepted-planning',evidenceId:'synthetic-only',reviewReceipt:'browser-fixture-not-geographic-review'};
const ring=x=>[[x,48],[x+.01,48],[x+.01,48.01],[x,48.01],[x,48]];
const bundle={schemaVersion:1,revision:'synthetic-browser-fixture',purpose:'accepted-planning-not-navigation',...review,water:[{id:'a',name:p.from,rings:[ring(-88.8)],source:'synthetic',...review},{id:'b',name:p.to,rings:[ring(-88.79)],source:'synthetic',...review}],portages:[{officialPortageId:p.id,...review,evidenceId:'synthetic-portage-fixture:10',entry:{id:'in',waterId:'a',point:[48.005,-88.792],...review},exit:{id:'out',waterId:'b',point:[48.005,-88.788],...review},geometry:[[48.005,-88.792],[48.005,-88.788]]}],places:[{id:'start',name:'Fixture drop-off',kind:'dock',waterId:'a',point:[48.004,-88.798],...review},{id:'camp',name:'Fixture camp',kind:'campground',overnight:true,waterId:'b',point:[48.006,-88.785],...review},{id:'camp-a',name:'Start Lake Campground',kind:'campground',overnight:true,waterId:'a',point:[48.006,-88.795],...review},{id:'pickup',name:'Fixture pickup',kind:'pickup',waterId:'b',point:[48.008,-88.782],...review}]};
const coastalReview={review:'candidate-only',evidenceId:'synthetic-coastal-ui-fixture'};
const utmRing=(west,south,east,north)=>[[west,south],[east,south],[east,north],[west,north],[west,south]];
const p6=official.portages.find(p=>p.number===6),p7=official.portages.find(p=>p.number===7);
const coastalEntry={id:'chippewa-entry',waterId:'superior-northeastern',areaId:'Chippewa Harbor',point:[48.04,-88.75],...coastalReview};
const coastalExit={id:'richie-exit-6',waterId:'lake-richie',areaId:'Lake Richie',point:[48.03,-88.71],...coastalReview};
const moskeyEntry={id:'moskey-entry-7',waterId:'superior-south-shore',areaId:'Moskey Basin',point:[48.0184207,-88.7326522],...coastalReview};
const richie7Exit={id:'richie-exit-7',waterId:'lake-richie',areaId:'Lake Richie',point:[48.025,-88.71],...coastalReview};
const coastalBundle={schemaVersion:1,revision:'synthetic-coastal-ui-rehearsal',purpose:'geographic-rehearsal-not-release',requirePortageAccessAreas:true,...coastalReview,
 water:[
  {schemaVersion:1,revision:'synthetic-coastal-ui-rehearsal',id:'superior-west',name:'Lake Superior',waterBodyId:'lake-superior',regionId:'western',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(364900,5320500,366800,5321800)]}],artificialEdges:[[0,0,0]],source:'synthetic-coastal-source',...coastalReview},
  {schemaVersion:1,revision:'synthetic-coastal-ui-rehearsal',id:'superior-north-shore',name:'Lake Superior',waterBodyId:'lake-superior',regionId:'north-shore',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(366000,5321500,369500,5323500)]}],artificialEdges:[[0,0,0]],source:'synthetic-coastal-source',...coastalReview},
  {schemaVersion:1,revision:'synthetic-coastal-ui-rehearsal',id:'superior-northeastern',name:'Lake Superior',candidateAliases:['Chippewa Harbor'],waterBodyId:'lake-superior',regionId:'northeastern',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(369000,5320500,372000,5323500)]}],artificialEdges:[[0,0,0]],source:'synthetic-coastal-source',...coastalReview},
  {schemaVersion:1,revision:'synthetic-coastal-ui-rehearsal',id:'superior-south-shore',name:'Lake Superior',candidateAliases:['Moskey Basin'],waterBodyId:'lake-superior',regionId:'south-shore',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(365500,5318500,372000,5321000)]}],artificialEdges:[[0,0,0]],source:'synthetic-coastal-source',...coastalReview},
  {schemaVersion:1,revision:'synthetic-coastal-ui-rehearsal',id:'lake-richie',name:'Lake Richie',waterBodyId:'lake-richie',regionId:'interior',coordinateSystem:'EPSG:32616',units:'meters',polygons:[{rings:[utmRing(372200,5320000,373100,5323000)]}],artificialEdges:[],source:'synthetic-interior-source',...coastalReview}
 ],
 portages:[
  {officialPortageId:p6.id,sameWaterBodyTransition:false,...coastalReview,evidenceId:'synthetic-portage-fixture:6',entry:coastalEntry,exit:coastalExit,geometry:[coastalEntry.point,coastalExit.point]},
  {officialPortageId:p7.id,sameWaterBodyTransition:false,...coastalReview,evidenceId:'synthetic-portage-fixture:7',entry:moskeyEntry,exit:richie7Exit,geometry:[moskeyEntry.point,richie7Exit.point]}
 ],
 places:[
  {id:'start-west',name:'Synthetic west shore start',kind:'dock',waterId:'superior-west',point:[48.03,-88.81],...coastalReview},
  {id:'camp-richie',name:'Synthetic Lake Richie campground',kind:'campground',overnight:true,waterId:'lake-richie',point:[48.04,-88.705],...coastalReview},
  {id:'coast-return-west',name:'Synthetic west shore return',kind:'dock',waterId:'superior-west',point:[48.0282023,-88.7987069],...coastalReview},
  {id:'coast-return-ne',name:'Synthetic northeastern coast return',kind:'dock',waterId:'superior-northeastern',point:[48.0427423,-88.7307845],...coastalReview},
  {id:'northshore-route-point',name:'Synthetic north-shore route point',kind:'dock',waterId:'superior-north-shore',point:[48.0419214,-88.7844256],...coastalReview},
  {id:'coast-return-south',name:'Synthetic south shore return',kind:'dock',waterId:'superior-south-shore',point:[48.0189,-88.7300],...coastalReview}
 ],
 seams:[
  {id:'west-north-shore',...coastalReview,evidenceId:'synthetic-superior-seam:west-north',from:{id:'west-north-seam',waterId:'superior-west',point:[48.0341523,-88.7922064],...coastalReview,evidenceId:'synthetic-superior-seam:west-north'},to:{id:'north-west-seam',waterId:'superior-north-shore',point:[48.0341523,-88.7922064],...coastalReview,evidenceId:'synthetic-superior-seam:west-north'}},
  {id:'north-shore-northeastern',...coastalReview,evidenceId:'synthetic-superior-seam:north-ne',from:{id:'north-ne-seam',waterId:'superior-north-shore',point:[48.0423862,-88.7542528],...coastalReview,evidenceId:'synthetic-superior-seam:north-ne'},to:{id:'ne-north-seam',waterId:'superior-northeastern',point:[48.0423862,-88.7542528],...coastalReview,evidenceId:'synthetic-superior-seam:north-ne'}},
  {id:'northeastern-south-shore',...coastalReview,evidenceId:'synthetic-superior-seam:ne-south',from:{id:'ne-south-seam',waterId:'superior-northeastern',point:[48.0269033,-88.7369606],...coastalReview,evidenceId:'synthetic-superior-seam:ne-south'},to:{id:'south-ne-seam',waterId:'superior-south-shore',point:[48.0269033,-88.7369606],...coastalReview,evidenceId:'synthetic-superior-seam:ne-south'}},
  {id:'south-shore-western',...coastalReview,evidenceId:'synthetic-superior-seam:south-west',from:{id:'south-west-seam',waterId:'superior-south-shore',point:[48.0260065,-88.7952772],...coastalReview,evidenceId:'synthetic-superior-seam:south-west'},to:{id:'west-south-seam',waterId:'superior-west',point:[48.0260065,-88.7952772],...coastalReview,evidenceId:'synthetic-superior-seam:south-west'}}
 ]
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
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(name==='leaflet.js'){const js=await readFile('node_modules/leaflet/dist/leaflet.js','utf8');await route.fulfill({body:js+'\nL.Map.addInitHook(function(){window.__testMap=this;});\n',contentType:'text/javascript'});}else if(name==='leaflet.css')await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:'text/css'});else await route.abort();});
  await page.route(/^https:\/\/(?:tile\.openstreetmap\.org|basemap\.nationalmap\.gov)\//,route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));

}
async function loadFixture(page){
 await page.locator('#network').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
 await page.waitForFunction(()=>/Planning network ready|Network not accepted:|Routing network did not load:|Official portage table unavailable/.test(document.querySelector('#status').textContent));
 assert.match(await page.locator('#status').innerText(),/Planning network ready/);
}
async function loadCoastalFixture(page){
 await page.locator('#network').setInputFiles({name:'coastal-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(coastalBundle))});
 await page.waitForFunction(()=>/Planning network ready/.test(document.querySelector('#status').textContent));
 assert.match(await page.locator('#status').innerText(),/Planning network ready/);
}

async function scenario(name,viewport,run){
 const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 try{await configure(page);await run(page);assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);results.push({name,viewport,status:'pass'});}
 catch(e){results.push({name,viewport,status:'fail',error:String(e.stack??e),pageErrors:errors});await page.screenshot({path:out+'/'+name+'-'+viewport.width+'-failure.png',fullPage:true}).catch(()=>{});}
 finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
}
async function clickMapAction(page,id){await openControl(page,'#'+id);await page.locator('#'+id).click();}
async function start(page){await page.goto(url+'?controls=full');await loadFixture(page);await choosePlace(page,'start');assert.match(await page.locator('#status').innerText(),/Start set/);}
const desktop={width:1440,height:900},mobile={width:390,height:844};
const coastalViewports=[{width:360,height:844},mobile,{width:768,height:844},desktop];
try{
 for(const viewport of coastalViewports){
  await scenario('trip-details-default-map-expansion',viewport,async page=>{
   await page.goto(url);await loadFixture(page);
   assert.equal(await page.locator('body').getAttribute('data-layout'),'full','Trip planning details open by default');
   assert.ok(await page.locator('.sidebar').isVisible(),'Trip details visible initially');
   assert.ok(await page.locator('#transport-panel').isVisible(),'Boat/arrival/pickup planning available immediately');
    if(viewport.width<=800){const side=await page.locator('.sidebar').boundingBox(),map=await page.locator('.map-wrap').boundingBox(),summary=await page.locator('#transport-summary').boundingBox();assert.ok(side&&map&&summary&&side.y<map.y&&summary.y<viewport.height,'Plan and boat choices precede map on mobile');}
   assert.equal((await page.locator('#controls-toggle').innerText()).trim(),'Expand full map');
   assert.equal(await page.locator('#controls-toggle').getAttribute('aria-expanded'),'true');
   await page.locator('#controls-toggle').click();
   assert.equal(await page.locator('body').getAttribute('data-layout'),'map-first');
   assert.equal((await page.locator('#controls-toggle').innerText()).trim(),'Back to trip details');
   assert.ok(await page.locator('#tap-route-bar').isVisible());
   assert.equal(await page.locator('.sidebar').isVisible(),false);
   const mapBox=await page.locator('#map').boundingBox();
   assert.ok(mapBox&&mapBox.width>=viewport.width*.95,'Expanded map fills width: '+JSON.stringify(mapBox));
   await page.locator('#controls-toggle').click();
   assert.equal(await page.locator('body').getAttribute('data-layout'),'full');
   assert.ok(await page.locator('.sidebar').isVisible());
   await page.reload();
   assert.equal(await page.locator('body').getAttribute('data-layout'),'full','Reload must start in trip details again');
  });
 }
 for(const viewport of coastalViewports){
  await scenario('map-only-tap-route',viewport,async page=>{
   await page.goto(url+'?controls=map');await loadFixture(page);
   assert.equal(await page.locator('body').getAttribute('data-layout'),'map-first');
   assert.equal(await page.locator('.sidebar').isVisible(),false,'Editor controls stay out of the initial view');
   assert.equal(await page.locator('#route-toolbar').isVisible(),false,'Route/explore/edit toolbar must not surround the map');
   assert.ok(await page.locator('#tap-route-bar').isVisible());
   const original=await page.locator('#map').boundingBox();
   const marker=page.locator('[data-place-id="start"]');
   await marker.waitFor({state:'visible'});
   const markerBefore=await marker.boundingBox();
   await page.locator('#controls-toggle').click();
   assert.equal(await page.locator('.sidebar').isVisible(),true,'Advanced editor is available deliberately');
   const advanced=await page.locator('#map').boundingBox();
   await page.locator('#controls-toggle').click();
   assert.equal(await page.locator('body').getAttribute('data-layout'),'map-first');
   const restored=await page.locator('#map').boundingBox();
   const markerAfter=await marker.boundingBox();
   assert.ok(original&&advanced&&restored&&markerBefore&&markerAfter);
   assert.ok(original.width>=viewport.width*.95,'The tap map must occupy nearly the full screen width');
   assert.ok(original.height>=viewport.height*.62,'The tap map must occupy most of the screen height');
   assert.ok(advanced.width<=original.width,'Advanced controls cannot enlarge the map');
   assert.equal(Math.round(original.width),Math.round(restored.width),'Map-first width restores correctly');
   assert.equal(Math.round(original.height),Math.round(restored.height),'Map-first height restores correctly');
   assert.equal(Math.round(markerBefore.width),Math.round(markerAfter.width),'Map icon width stays unchanged');
   assert.equal(Math.round(markerBefore.height),Math.round(markerAfter.height),'Map icon height stays unchanged');
   await marker.click();assert.match(await page.locator('#status').innerText(),/Start set/);
   assert.match(await page.locator('#tap-route-title').innerText(),/Day 1/);
   await page.locator('[data-place-id="camp-a"]').click();
   await waitExtended(page);
   assert.match(await page.locator('#tap-route-note').innerText(),/Route extended|Next: tap/);
   assert.equal((await page.locator('#tap-route-next').innerText()).trim(),'End day here');
   await page.locator('#tap-route-next').click();
   assert.match(await page.locator('#tap-route-next').innerText(),/Next day/);
   await page.locator('#tap-route-next').click();
   assert.match(await page.locator('#status').innerText(),/New day starts at the previous endpoint/);
   assert.equal(await page.locator('#days .day').count(),2);
  });
 }
 for(const viewport of coastalViewports){
  await scenario('coastal-mixed-itinerary',viewport,async page=>{
   await page.goto(url+'?rehearsal=1');
   await page.waitForFunction(()=>{const el=document.querySelector('#basemap-state');return el&&(el.hidden||el.dataset.state!=='loading');},null,{timeout:20000});
   assert.notEqual(await page.locator('#basemap-state').getAttribute('data-state'),'loading');
   await loadCoastalFixture(page);
   assert.equal(coastalBundle.water.filter(w=>w.waterBodyId==='lake-superior').length,4);
   assert.equal(coastalBundle.seams.length,4);
   assert.ok(await page.locator('#map .leaflet-overlay-pane svg path[stroke-dasharray]').count()>=4);
   await choosePlace(page,'start-west');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Start set'));
   assert.match(await page.locator('#rehearsal-warning').innerText(),/rehearsal/i);
   assert.ok(await page.locator('#export-gpx').isDisabled());
   assert.ok(await page.locator('#export-geojson').isDisabled());
   await page.locator('#fit-island').click();
   await choosePlace(page,'northshore-route-point');await waitExtended(page);
   await page.locator('#fit-island').click();
   await page.waitForFunction(()=>document.querySelectorAll('#map [data-portage-id]').length>=4);
   const anchors=await page.evaluate(portages=>{
    const map=window.__testMap,root=map.getContainer(),box=root.getBoundingClientRect(),result=[];
    for(const p of portages)for(const side of ['entry','exit']){
     const point=p[side].point,el=root.querySelector('[data-portage-id="'+p.officialPortageId+'"][data-side="'+side+'"]');
     if(!el)continue;
     const rect=el.getBoundingClientRect(),xy=map.latLngToContainerPoint(point);
     result.push({id:p.officialPortageId,side,offset:Math.hypot(rect.left+rect.width/2-box.left-xy.x,rect.top+rect.height/2-box.top-xy.y)});
    }
    return result;
   },coastalBundle.portages);
   assert.ok(anchors.length>=4,'Published portage ends remain mapped');
   assert.ok(anchors.every(p=>p.offset<=3),'Every portage pin must sit on its modeled location: '+JSON.stringify(anchors));
   assert.equal(await page.locator('#map .planning-portage-leader,#map .planning-place-leader,#map .campground-reference-leader').count(),0,'No off-shore icon leader lines');
   const entry=page.locator('[data-portage-id="'+p6.id+'"][data-side="entry"]'),exit=page.locator('[data-portage-id="'+p6.id+'"][data-side="exit"]');
   // Synthetic P6/P7 source points overlap. Dispatch to the specific
   // Leaflet marker to verify the legacy route worker and metadata without
   // inventing new landing locations. The map-first browser checks separately
   // exercise genuine pointer taps on the in-place disambiguation chooser.
   await page.evaluate(p=>window.__testMap.setView(p,15,{animate:false}),coastalEntry.point);
   await entry.waitFor({state:'visible'});await entry.dispatchEvent('click');
   assert.match(await page.locator('.leaflet-popup-content:visible').last().innerText(),/Chippewa Harbor → Lake Richie/);
   assert.match(await page.locator('.leaflet-popup-content:visible').last().innerText(),/Portage 6 · 1\.2 mi/);
   assert.match(await page.locator('.leaflet-popup-content:visible').last().innerText(),/Evidence ID: synthetic-portage-fixture:6/);
   await page.getByRole('button',{name:'Select this portage end'}).click();
   await page.evaluate(p=>window.__testMap.setView(p,15,{animate:false}),coastalExit.point);
   await exit.waitFor({state:'visible'});await exit.dispatchEvent('click');
   await page.getByRole('button',{name:'Connect selected portage ends'}).click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
   await choosePlace(page,'camp-richie');await waitExtended(page);
   await page.locator('#fit-island').click();
   const p7exit=page.locator('[data-portage-id="'+p7.id+'"][data-side="exit"]'),p7entry=page.locator('[data-portage-id="'+p7.id+'"][data-side="entry"]');
   await p7exit.waitFor({state:'visible'});await p7exit.dispatchEvent('click');
   assert.match(await page.locator('.leaflet-popup-content:visible').last().innerText(),/Portage 7 · 2\.0 mi/);
   assert.match(await page.locator('.leaflet-popup-content:visible').last().innerText(),/Evidence ID: synthetic-portage-fixture:7/);
   await page.getByRole('button',{name:'Select this portage end'}).click();
   await p7entry.waitFor({state:'visible'});await p7entry.dispatchEvent('click');
   await page.getByRole('button',{name:'Connect selected portage ends'}).click();
   await waitExtended(page);
   await choosePlace(page,'coast-return-west');await waitExtended(page);
   await choosePlace(page,'coast-return-ne');await waitExtended(page);
   await choosePlace(page,'coast-return-south');await waitExtended(page);
   const itinerary=await page.locator('#days').innerText();
   assert.match(itinerary,/3\.20 mi portage/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  });
  await scenario('map-and-portage',viewport,async page=>{
   await page.goto(url+'?controls=full');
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
   await page.evaluate(()=>window.scrollTo(0,0));
   const card=page.locator('#mobile-day-status'),cardBox=await card.boundingBox(),mapBox=await page.locator('#map').boundingBox();
   assert.ok(cardBox&&cardBox.y>=0&&cardBox.y+cardBox.height<=viewport.height,'current-day decision is visible in first viewport');
   assert.match(await page.locator('#mobile-day-title').innerText(),/Day 1 · Planning/);
   assert.match(await page.locator('#mobile-day-route').innerText(),/Fixture drop-off/);
   assert.match(await page.locator('#mobile-day-metrics').innerText(),/mi paddle · .*mi carry/);
   const sideBox=await page.locator('.sidebar').boundingBox();assert.ok(mapBox&&sideBox&&mapBox.y>sideBox.y&&mapBox.height>=300,'map follows trip planning details and remains available');
   assert.equal(await page.locator('#map-actions').evaluate(el=>el.open),false,'secondary map actions start collapsed');
   assert.equal(await page.locator('#mobile-planner-action').isHidden(),true,'large Trip Days button is replaced by the compact day card');
   await page.locator('#mobile-day-details').click();
   assert.equal(await page.evaluate(()=>document.activeElement.id),'trip-days-title');
   await page.evaluate(()=>window.scrollTo(0,0));
  }
  const firstWater=page.locator('.leaflet-overlay-pane svg path').first();await firstWater.scrollIntoViewIfNeeded();const bounds=await firstWater.boundingBox();assert.ok(bounds);await page.mouse.click(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  // Cross-water map clicks do not auto-route; the paddler explicitly selects both portage ends.
  await page.locator('[data-place-id="camp"]').click();
  assert.match(await page.locator('.leaflet-popup-content').innerText(),/Fixture camp/);assert.match(await page.locator('.leaflet-popup-content').innerText(),/another waterbody/);assert.ok(await page.locator('[data-camp-route]').isDisabled());await page.locator('.leaflet-popup-close-button').click();
  assert.doesNotMatch(await page.locator('#days').innerText(),/0.20 mi portage/);
  // Explicit user-directed portage: choose the entry marker, then the opposite exit marker.
  // Fit the active route before testing the actual visible marker interaction.
  await page.locator('#fit-route').click();
  const entryMarker=page.locator('[data-portage-id="'+p.id+'"][data-side="entry"]');
  const exitMarker=page.locator('[data-portage-id="'+p.id+'"][data-side="exit"]');
  await entryMarker.waitFor({state:'visible'});await entryMarker.click();
  const portagePopup=await page.locator('.leaflet-popup-content:visible').last().innerText();
  assert.match(portagePopup,/synthetic-portage-fixture:10/);
  assert.match(portagePopup,/entry \d+\.\d m \+ exit \d+\.\d m/);
  await page.getByRole('button',{name:'Select this portage end'}).click();
  assert.match(await page.locator('#route-hint').innerText(),/opposite portage endpoint/);
  await exitMarker.waitFor({state:'visible'});await exitMarker.click();
  await page.getByRole('button',{name:'Connect selected portage ends'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  await openDisclosure(page,'#days .carry-disclosure');  assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
  await openDisclosure(page,'#days .carry-disclosure');  assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);
  assert.match(await page.locator('#days').innerText(),/0\.20 mi portage/);
  await openDisclosure(page,'#days .carry-disclosure');  assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
  await openDisclosure(page,'#days .carry-disclosure');  assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);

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
  await openDisclosure(page,'#days .day-edit-disclosure');await page.getByRole('button',{name:'Remove waypoint 2',exact:true}).click();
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
  await openDisclosure(page,'#days .carry-disclosure');   assert.match(await page.locator('#days').innerText(),/Evidence ID: synthetic-portage-fixture:10/);
   await page.locator('#undo').click();await connectCarry(page,p.id);
  await openDisclosure(page,'#days .carry-disclosure');   assert.match(await page.locator('#days').innerText(),/Omitted approach gaps: entry \d+\.\d m \+ exit \d+\.\d m/);
  });
  await scenario('rest-and-persistence',viewport,async page=>{
   await start(page);await choosePlace(page,'camp-a');await waitExtended(page);
  await clickMapAction(page,'map-end');await clickMapAction(page,'map-next');
  assert.match(await page.locator('#days').innerText(),/Day 2/);
  assert.ok(!(await page.locator('#rest-day').isDisabled()));
  await page.locator('#rest-day').click();
  assert.match(await page.locator('#days').innerText(),/Day 2 · Rest day/);
  await clickMapAction(page,'map-undo');
  assert.ok(!(await page.locator('#rest-day').isDisabled()));
  await page.locator('#redo').click();
  assert.match(await page.locator('#days').innerText(),/Day 2 · Rest day/);
  await clickMapAction(page,'map-undo');
  await clickMapAction(page,'map-loop');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'));
  await clickMapAction(page,'map-undo');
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
   const card=page.locator('#mobile-day-status'),bounds=await card.boundingBox(),mapBounds=await page.locator('#map').boundingBox();
   assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=844);
   assert.match(await page.locator('#mobile-day-title').innerText(),/Day \d+ · Planning/);
   const sidebarBounds=await page.locator('.sidebar').boundingBox();assert.ok(mapBounds&&sidebarBounds&&mapBounds.y>sidebarBounds.y,'mobile map follows planning details');
   if(width<=390){const hint=await page.locator('#route-hint').boundingBox(),scale=await page.locator('.leaflet-control-scale').boundingBox();assert.ok(hint&&scale,'map hint and scale control render');assert.ok(hint.y+hint.height<=scale.y||scale.y+scale.height<=hint.y,'map instruction does not overlap the scale control');}
   assert.ok(await page.locator('#mobile-planner-action').isHidden());
   await page.locator('#mobile-day-details').press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'trip-days-title');
   await page.getByRole('button',{name:'View day on map'}).first().press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'map');
  }

  });
 }
 const actual=await readFile(root+'/isle-royale-map/expedition-preview/interactive-rehearsal-network.json');
 await scenario('candidate-seven-day',mobile,async page=>{
  await page.goto(url+'?rehearsal=1&demo=1');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Planning network ready'),{},{timeout:60000});
  assert.equal(await page.locator('#place-choice option[value="chippewa-area"]').count(),0);
  assert.match(await page.locator('#rehearsal-warning').innerText(),/Chippewa connector and pickup excluded/);
  await choosePlace(page,'arrival');assert.match(await page.locator('#status').innerText(),/Start set/);
  for(const [i,day] of interiorDays.entries()){
   await extendDay(page,day);
   assert.ok(await page.locator('[data-route-day="'+(i+1)+'"]').count()>0);
   if(i<interiorDays.length-1){await clickMapAction(page,'map-end');await clickMapAction(page,'map-next');}else await page.locator('#finish').click();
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
