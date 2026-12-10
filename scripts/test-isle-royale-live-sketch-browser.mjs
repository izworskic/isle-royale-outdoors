import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {compilePaddleNetwork} from '../public/assets/isle-royale-paddle-network.mjs';
import {openControl,choosePlace,connectCarry,waitExtended} from './isle-royale-browser-flow.mjs';
const root=path.resolve('public'),out='expedition-browser-evidence';await mkdir(out,{recursive:true});
const dir=root+'/isle-royale-map/expedition-preview/';
const bundle=JSON.parse(await readFile(dir+'coastal-preview-network.json','utf8')),official=JSON.parse(await readFile(root+'/isle-royale-map/data/official-portages-2026.json','utf8'));
const net=compilePaddleNetwork(bundle,official,{sketch:true}),place=net.places.get('richie-canoe'),water=net.waters.get(place.waterId);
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
   assert.match(await page.locator('#summary').innerText(),/^0\.00 mi/);assert.ok(await page.locator('#open-live-sketch').isHidden());
   await clickWater(page,clickPts[0]);await waitStatus(page,'Start set');
   await page.locator('#map').scrollIntoViewIfNeeded();await page.evaluate(p=>window.__diagnosticMap.setView(p,16,{animate:false}),place.point);await page.locator('[data-place-id="richie-canoe"]').click();await waitExtended(page);await countSteps(page,0,1);
   await clickWater(page,clickPts[1]);await countSteps(page,0,2);
   await clickWater(page,clickPts[2]);await countSteps(page,0,3);
   const first=await saved(page),before=await page.locator('#summary').innerText();
   await page.getByRole('button',{name:'Up stop 2 day 1',exact:true}).click();await waitStatus(page,'Itinerary updated');
   let d=await saved(page);assert.equal(d.days[0].steps[0].to.id,first.days[0].steps[1].to.id);assert.equal(d.days[0].steps[1].to.id,first.days[0].steps[0].to.id);
   await page.getByRole('button',{name:'Remove stop 3 day 1',exact:true}).click();await countSteps(page,0,2);
   await page.locator('#end').click();await page.locator('#next').click();await clickWater(page,clickPts[3]);await countSteps(page,1,1);
   const prev=await saved(page);await page.locator('#days .day').nth(1).getByRole('button',{name:'Day up',exact:true}).click();await waitStatus(page,'Itinerary updated');
   d=await saved(page);assert.equal(d.days[0].steps[0].to.id,prev.days[1].steps[0].to.id);
   await page.locator('#days .day').nth(0).getByRole('button',{name:'Remove day',exact:true}).click();await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.days?.length===1,key);
   await connectCarry(page,'lake-richie-lake-lesage');await countSteps(page,0,3);
   d=await saved(page);assert.equal(d.mode,'live-sketch');assert.equal(d.notice,notice);assert.equal(d.days[0].steps.at(-1).portageId,'lake-richie-lake-lesage');
   assert.notEqual(await page.locator('#summary').innerText(),before);
   const geo=JSON.parse(await download(page,'export-geojson')),gpx=await download(page,'export-gpx'),json=JSON.parse(await download(page,'export-trip'));
   assert.equal(geo.properties.notice,notice);assert.equal(geo.properties.navigationGrade,false);assert.ok(geo.features.every(x=>x.properties.geography==='candidate-only'&&x.properties.notice===notice));
   const carry=geo.features.find(x=>x.properties.mode==='portage');assert.equal(carry.properties.miles,.6);assert.ok(carry.properties.accessGapsMeters.length===2);assert.match(gpx,/Planning estimate, not a navigation route/);assert.match(gpx,/candidate-only/);assert.equal(json.notice,notice);
   const summary=await page.locator('#summary').innerText();await page.reload();await waitStatus(page,'set your start');await openControl(page,'#restore');await page.locator('#restore').click();await waitStatus(page,'Saved planning sketch restored');assert.equal(await page.locator('#summary').innerText(),summary);
   await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/live-sketch-'+width+'.png',fullPage:true});await page.screenshot({path:out+'/live-sketch-viewport-'+width+'.png'});
   await page.locator('#load-suggested').click();await waitStatus(page,'Suggested circuit loaded',180000);
   const miles=parseFloat(await page.locator('#summary').innerText());assert.ok(Math.abs(miles-103.70)<.1,'suggested mileage '+miles);assert.equal((await saved(page)).days[0].steps.length,4);const suggestedGeo=JSON.parse(await download(page,'export-geojson'));assert.equal(suggestedGeo.features.length,9);assert.ok(suggestedGeo.features.every(f=>f.properties.mode==='paddle'&&f.properties.navigationGrade===false));
   await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/live-sketch-suggestion-'+width+'.png',fullPage:true});await page.screenshot({path:out+'/live-sketch-suggestion-viewport-'+width+'.png'});
   assert.deepEqual(errors,[]);results.push({width,status:'pass',start:'water click',place:'candidate map marker',waypoints:true,reorder:true,remove:true,dayReorder:true,dayRemove:true,portage:'P8',saveRestore:true,gpx:true,geojson:true,suggestedMiles:miles,exportFeatures:geo.features.length});
  }catch(e){results.push({width,status:'fail',error:String(e.stack??e),plannerStatus:await page.locator('#status').innerText().catch(()=>null),errors});await page.screenshot({path:out+'/live-sketch-fail-'+width+'.png',fullPage:true}).catch(()=>{});}
  finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});try{await setup(page);await page.goto(base+'?rehearsal=1&demo=1');await waitStatus(page,'set your start');await page.locator('#load-suggested').click();await waitStatus(page,'Suggested circuit loaded',180000);assert.ok(Math.abs(parseFloat(await page.locator('#summary').innerText())-103.7)<.1);for(const id of ['export-trip','export-gpx','export-geojson','export-field'])assert.ok(await page.locator('#'+id).isDisabled());assert.equal(await page.evaluate(()=>localStorage.getItem('isle-royale-expedition-v1')),null);results.push({mode:'owner-rehearsal',status:'pass',suggestion:true,exportsDisabled:true});}catch(e){results.push({mode:'owner-rehearsal',status:'fail',error:String(e.stack??e),plannerStatus:await page.locator('#status').innerText().catch(()=>null)});}finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
}finally{await browser.close();await new Promise(r=>server.close(r));await writeFile(out+'/live-sketch-results.json',JSON.stringify(results,null,2));}
if(results.length!==5||results.some(r=>r.status!=='pass'))process.exitCode=1;
