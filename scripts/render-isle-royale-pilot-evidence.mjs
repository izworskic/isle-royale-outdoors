import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('public'),dir='pilot-visual-evidence';await mkdir(dir,{recursive:true});
const artifacts=new Map(await Promise.all(['pilot-review-map.geojson','five-day-rehearsal.json','five-day-rehearsal.geojson'].map(async n=>[n,await readFile('routing-evidence/'+n)])));
const server=createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
 if(!file.startsWith(root+path.sep))throw Error('Invalid path');
 const name=path.basename(url.pathname);if(artifacts.has(name)){res.writeHead(200,{'Content-Type':'application/json'});res.end(artifacts.get(name));return;}
 const data=await readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]??'application/octet-stream'});res.end(data);
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
try{
 for(const concept of ['atlas','daybook','gateway'])for(const width of [360,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:width<800?844:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(['leaflet.js','leaflet.css'].includes(name))await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:name.endsWith('.js')?'text/javascript':'text/css'});else await route.abort();});
  await page.route('https://tile.openstreetmap.org/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/isle-royale-map/expedition-preview/planner.html?concept='+concept+'&evidence=pilot');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('separate evidence'));
  assert.ok(await page.locator('.leaflet-overlay-pane svg path').count()>25);
  assert.equal(await page.locator('#end').isDisabled(),true);assert.equal(await page.locator('#network').isDisabled(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);await page.screenshot({path:dir+'/'+concept+'-'+width+'.png'});await page.close();
 }
 for(const width of [360,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:width<800?844:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(['leaflet.js','leaflet.css'].includes(name))await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:name.endsWith('.js')?'text/javascript':'text/css'});else await route.abort();});
  await page.route('https://tile.openstreetmap.org/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64')}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/isle-royale-map/expedition-preview/planner.html?concept=atlas&evidence=five-day');
  await page.waitForFunction(()=>document.querySelector('#trip-heading').textContent==='Five-day geographic rehearsal');
  assert.equal(await page.locator('#days .day').count(),5);assert.match(await page.locator('#days').innerText(),/Day 5.*Chippewa Harbor/);
  assert.equal(await page.locator('#end').isDisabled(),true);assert.equal(await page.locator('#export-gpx').isDisabled(),true);
  assert.ok(await page.locator('.leaflet-overlay-pane svg path').count()>50);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);await page.screenshot({path:dir+'/five-day-'+width+'.png',fullPage:true});await page.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
console.log('Twelve candidate-geography concept renders and four five-day rehearsal renders completed. External basemap tiles are stubbed; no routing acceptance claimed.');
