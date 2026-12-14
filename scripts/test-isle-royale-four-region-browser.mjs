import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {interiorDays,choosePlace,extendDay,waitExtended} from './isle-royale-browser-flow.mjs';
const out=process.argv[2],root=path.resolve('public');
const bundle=await readFile(out+'/four-region-candidate.json'),plan=JSON.parse(await readFile(out+'/four-region-plan.json','utf8'));
const network=JSON.parse(bundle);
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+path.sep))throw Error('bad path');const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css'};const bytes=await readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream'});res.end(bytes);}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true}),results=[];
try {
 for(const width of [360,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:width===1440?900:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
   await page.addInitScript(()=>{window.__mixedLegs=[];window.__routeEvents=[];const NativeWorker=window.Worker;window.Worker=class extends NativeWorker{constructor(...args){super(...args);this.addEventListener('message',e=>{const d=e.data;if(d?.type||d?.diagnostics||d?.status==='budget-exceeded')window.__routeEvents.push({id:d.id,status:d.status,diagnostics:d.diagnostics,legs:Array.isArray(d.legs)?d.legs.map(l=>({from:l.from,to:l.to,mode:l.mode,miles:l.miles,vertices:l.geometry?.length,evidenceId:l.evidenceId})):[]});if(d?.status==='ok'&&Array.isArray(d.legs))window.__mixedLegs.push(...structuredClone(d.legs));});}postMessage(data,...args){if(data?.type==='paddle-between')data={...data,options:{...data.options,diagnostics:true}};return super.postMessage(data,...args);}};});
   await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{
    const name=route.request().url().split('/').at(-1);
    if(name==='leaflet.js'){const js=await readFile('node_modules/leaflet/dist/leaflet.js','utf8');await route.fulfill({body:js+String.fromCharCode(10)+'L.Map.addInitHook(function(){window.__diagnosticMap=this;});'+String.fromCharCode(10),contentType:'text/javascript'});}
    else if(name==='leaflet.css')await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:'text/css'});else await route.abort();
   });
   await page.route(/^https:\/\/(?:tile\.openstreetmap\.org|basemap\.nationalmap\.gov)\//,r=>r.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));
   await page.goto('http://127.0.0.1:'+server.address().port+'/isle-royale-map/expedition-preview/planner.html?rehearsal=1');
   await page.waitForFunction(()=>window.__diagnosticMap&&document.querySelector('#network'),null,{timeout:30000});
   await page.waitForFunction(()=>{const el=document.querySelector('#basemap-state');return el&&(el.hidden||el.dataset.state!=='loading');},null,{timeout:30000});
   await page.locator('#network').setInputFiles({name:'archive-candidate.json',mimeType:'application/json',buffer:bundle});
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Planning network ready'),null,{timeout:90000});
   assert.match(await page.locator('#rehearsal-warning').innerText(),/No public route or export/);
   assert.equal(await page.locator('#place-choice option[value="chippewa-area"]').count(),0);
   assert.equal(await page.locator('#place-choice option[value=""]').count(),1,'Explicit blank prevents accidental first place selection');
    assert.equal(await page.locator('#place-choice option:not([value=""])').count(),5,'Keep exactly five modeled destinations');
   async function clickWater(point){
    await page.locator('#map').scrollIntoViewIfNeeded();
    await page.evaluate(p=>window.__diagnosticMap.setView(p,15,{animate:false}),point);
    const pt=await page.evaluate(p=>{const map=window.__diagnosticMap,q=map.latLngToContainerPoint(p),r=map.getContainer().getBoundingClientRect();return {x:r.left+q.x,y:r.top+q.y};},point);
    await page.mouse.click(pt.x,pt.y);
   }
   await clickWater(plan.start);await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Start set'),null,{timeout:15000});
   for(const stop of plan.stops){
    await clickWater(stop.point);await waitExtended(page);
   }
   await page.locator('#finish').click();assert.match(await page.locator('#status').innerText(),/Trip finished/);
   for(const id of ['export-trip','export-gpx','export-geojson','export-field'])assert.ok(await page.locator('#'+id).isDisabled(),id);
   assert.equal(await page.evaluate(()=>localStorage.getItem('isle-royale-expedition-v1')),null);
   const legs=await page.evaluate(()=>window.__mixedLegs);
   const expected=network.water.filter(w=>w.id.startsWith('superior-')).map(w=>w.evidenceId);
   assert.equal(expected.length,4);
   for(const id of expected)assert.ok(legs.some(l=>l.mode==='paddle'&&l.evidenceId===id),'Missing region '+id);
   assert.ok(legs.length>=8);
   const ordered=legs.map(l=>l.evidenceId.split(':').at(-1)).filter((v,i,a)=>!i||v!==a[i-1]);
   assert.deepEqual(ordered,['north-shore','western','south-shore','northeastern','north-shore'],'A connected out-and-back is not a circumnavigation');
   assert.ok(legs.reduce((n,l)=>n+l.miles,0)<=150,'Diagnostic circuit exceeds 150-mile engineering ceiling');
   assert.ok(legs.every(l=>l.mode==='paddle'));
   await writeFile(out+'/four-region-trace-'+width+'.json',JSON.stringify({width,legs}));
   const diagnostics=await page.evaluate(()=>({events:window.__routeEvents??[],summary:document.querySelector('#summary')?.textContent??null,status:document.querySelector('#status')?.innerText??null}));
   await writeFile(out+'/four-region-diagnostics-'+width+'.json',JSON.stringify(diagnostics,null,2));
   assert.deepEqual(errors,[]);
   await page.screenshot({path:out+'/four-region-'+width+'.png',fullPage:true});
   results.push({width,status:'pass',scope:'four-region source-water cycle; rehearsal only, no geographic clearance',routeLegCount:legs.length,paddleMiles:Number(legs.reduce((n,l)=>n+(l.miles??0),0).toFixed(3)),regionEvidenceIds:[...new Set(legs.map(l=>l.evidenceId))]});
  }catch(e){const partial=await page.evaluate(()=>({events:window.__routeEvents??[],legs:window.__mixedLegs??[],summary:document.querySelector('#summary')?.textContent??null,days:document.querySelector('#days')?.innerText??null,status:document.querySelector('#status')?.innerText??null})).catch(()=>null);if(partial)await writeFile(out+'/four-region-trace-partial-'+width+'.json',JSON.stringify(partial,null,2));results.push({width,status:'fail',error:String(e.stack??e),pageErrors:errors,plannerStatus:await page.locator('#status').innerText().catch(()=>null),mapHook:await page.evaluate(()=>!!window.__diagnosticMap).catch(()=>false)});await page.screenshot({path:out+'/four-region-'+width+'-failure.png',fullPage:true}).catch(()=>{});}
  finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
 }
}finally{await browser.close();await new Promise(r=>server.close(r));await writeFile(out+'/four-region-browser-results.json',JSON.stringify(results,null,2));}
if(results.some(r=>r.status!=='pass')||results.length!==4)process.exitCode=1;
