import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const out=process.argv[2],root=path.resolve('public');
const bundle=await readFile(out+'/candidate-network.json'),probes=JSON.parse(await readFile(out+'/route-probes.json','utf8'));
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+path.sep))throw Error('bad path');const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css'};const bytes=await readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream'});res.end(bytes);}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true}),results=[];
try {
 for(const [i,width] of [360,390,768,1440].entries()){
  const probe=probes[i],page=await browser.newPage({viewport:{width,height:width===1440?900:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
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
   await page.locator('#map').scrollIntoViewIfNeeded();
   await page.evaluate(p=>window.__diagnosticMap.fitBounds([p.from,p.to],{padding:[45,45],maxZoom:16,animate:false}),probe);
   async function clickPoint(p){const pt=await page.evaluate(p=>{const map=window.__diagnosticMap,q=map.latLngToContainerPoint(p),r=map.getContainer().getBoundingClientRect();return {x:r.left+q.x,y:r.top+q.y};},p);await page.mouse.click(pt.x,pt.y);}
   await clickPoint(probe.from);await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Start set'),null,{timeout:15000});
   await clickPoint(probe.to);await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Route extended'),null,{timeout:90000});
   for(const id of ['export-trip','export-gpx','export-geojson','export-field'])assert.ok(await page.locator('#'+id).isDisabled(),id);
   assert.equal(await page.locator('[data-portage-id]').count(),0);
   assert.deepEqual(errors,[]);
   await page.screenshot({path:out+'/real-source-'+width+'.png',fullPage:true});
   results.push({width,region:probe.region,status:'pass',scope:'real-source local water diagnostic only'});
  }catch(e){results.push({width,region:probe.region,status:'fail',error:String(e.stack??e),pageErrors:errors,plannerStatus:await page.locator('#status').innerText().catch(()=>null),mapHook:await page.evaluate(()=>!!window.__diagnosticMap).catch(()=>false)});await page.screenshot({path:out+'/real-source-'+width+'-failure.png',fullPage:true}).catch(()=>{});}
  finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
 }
}finally{await browser.close();await new Promise(r=>server.close(r));await writeFile(out+'/real-source-browser-results.json',JSON.stringify(results,null,2));}
if(results.some(r=>r.status!=='pass')||results.length!==4)process.exitCode=1;
