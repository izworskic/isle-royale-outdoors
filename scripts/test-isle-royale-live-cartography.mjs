import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {interiorDays,choosePlace,extendDay} from './isle-royale-browser-flow.mjs';
import {interiorReviewScope} from '../public/isle-royale-map/expedition-preview/owner-review-network.mjs';
import {execFileSync} from 'node:child_process';
const root=path.resolve('public'),out='live-cartography-evidence';
execFileSync(process.execPath,['--check',path.resolve(root,'isle-royale-map/expedition-preview/planner.mjs')],{stdio:'inherit'});
await mkdir(out,{recursive:true});
const atlasReference=await readFile(root+'/isle-royale-map/expedition-preview/atlas-reference.json');
const officialPortages=await readFile(root+'/isle-royale-map/data/official-portages-2026.json');
const pilot=process.argv.includes('--pilot');
let candidate=null;
if(pilot){
 const snapshot=JSON.parse(await readFile('routing-evidence/interactive-rehearsal-network.json','utf8'));
 if(snapshot.purpose!=='geographic-rehearsal-not-release'||snapshot.review!=='candidate-only')throw Error('Expected candidate-only evidence');
 // Retained visual regression uses the original snapshot, not fresh acquisition.
 candidate=Buffer.from(JSON.stringify(interiorReviewScope(snapshot)));
}
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(u.pathname));
 if(!file.startsWith(root+path.sep))throw Error('Invalid path');
 const data=await readFile(file);
 res.writeHead(200,{'Content-Type':({'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]??'application/octet-stream'});res.end(data);
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});

async function routeReferenceData(page){
 await page.route('**/atlas-reference.json',route=>route.fulfill({status:200,contentType:'application/json',body:atlasReference}));
 await page.route('**/official-portages-2026.json',route=>route.fulfill({status:200,contentType:'application/json',body:officialPortages}));
}
const url='http://127.0.0.1:'+server.address().port+'/isle-royale-map/expedition-preview/planner.html';
const receipts=[];
async function inspect(page,style,label,width,responses){
 const service=style==='topo'?'USGSTopo':'USGSImageryOnly';
 // Do not intercept, fulfill, replace, or synthesize any successful map response.
 const wait=()=>page.waitForFunction(({service,style})=>{
  const map=document.querySelector('#map'),state=document.querySelector('#basemap-state');
  if(map.dataset.basemap!==style||state.dataset.state!=='ready')return false;
  const b=map.getBoundingClientRect();
  const tiles=[...map.querySelectorAll('img.leaflet-tile-loaded')].filter(i=>i.src.includes('/'+service+'/')&&i.complete&&i.naturalWidth>=256&&i.naturalHeight>=256).map(i=>i.getBoundingClientRect()).filter(t=>t.right>b.left&&t.left<b.right&&t.bottom>b.top&&t.top<b.bottom);
  const covered=tiles.reduce((a,t)=>a+Math.max(0,Math.min(t.right,b.right)-Math.max(t.left,b.left))*Math.max(0,Math.min(t.bottom,b.bottom)-Math.max(t.top,b.top)),0);
  return tiles.length>=2&&covered>=b.width*b.height*.95;
 },{service,style},{timeout:35000});
 try{await wait();}catch(e){console.log('Live tile retry',label,width,await page.locator('#basemap-state').getAttribute('data-state'));await page.locator('button[data-basemap="'+style+'"]').click();await wait();}
 await page.locator('#map').scrollIntoViewIfNeeded();
 const png=await page.locator('#map').screenshot();
 const stats=await page.evaluate(async data=>{
  const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();
  const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0);
  const pixels=c.getImageData(0,0,im.width,im.height).data,hist=new Map();let samples=0;
  for(let y=20;y<im.height-35;y+=4)for(let x=40;x<im.width-20;x+=4){
   const k=(y*im.width+x)*4,v=(pixels[k]>>4)*256+(pixels[k+1]>>4)*16+(pixels[k+2]>>4);hist.set(v,(hist.get(v)??0)+1);samples++;
  }
  return {width:im.width,height:im.height,quantizedColors:hist.size,dominantFraction:Math.max(...hist.values())/samples};
 },png.toString('base64'));
 assert.ok(stats.quantizedColors>=12&&stats.dominantFraction<.97,'Map screenshot lacks geographic color variation: '+JSON.stringify(stats));
 const genuine=responses.filter(x=>x.status===200&&x.url.includes('/'+service+'/')&&x.image);
 assert.ok(genuine.length>=2,'No genuine provider image responses');
 const credit=await page.locator('.leaflet-control-attribution').innerText();assert.match(credit,/USGS The National Map/);
 if(style==='topo')assert.doesNotMatch(credit,/historical orthoimagery/,'Stale imagery attribution after layer transition');
 assert.equal(await page.locator('#map .leaflet-tile-pane > .leaflet-layer').count(),1,'Stale basemap layer');
 const overflow=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,innerWidth,offenders:[...document.querySelectorAll('body *')].map(el=>({tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',left:Math.round(el.getBoundingClientRect().left),right:Math.round(el.getBoundingClientRect().right),width:Math.round(el.getBoundingClientRect().width)})).filter(x=>x.right>innerWidth+1||x.left< -1).slice(0,16)}));assert.ok(overflow.scrollWidth<=overflow.innerWidth,'Horizontal overflow: '+JSON.stringify(overflow));
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:out+'/'+label+'-'+width+'.png'});
 await writeFile(out+'/'+label+'-'+width+'-map.png',png);
 receipts.push({label,width,style,service,stats,providerImages:genuine.length,providerURLs:[...new Set(genuine.map(x=>x.url))],status:'live-cartography-pass'});
}
try{
 for(const width of [360,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:width<800?844:900}});const errors=[],responses=[],requestFailures=[],consoleErrors=[],localResponses=[];
  page.on('pageerror',e=>errors.push({message:e.message,stack:e.stack}));page.on('dialog',d=>d.accept());page.on('requestfailed',r=>requestFailures.push({url:r.url(),errorText:r.failure()?.errorText}));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});page.on('response',r=>{if(r.url().startsWith('http://127.0.0.1:'))localResponses.push({url:r.url(),status:r.status(),type:r.headers()['content-type']});});
  page.on('response',r=>{if(r.url().startsWith('https://basemap.nationalmap.gov/'))responses.push({url:r.url(),status:r.status(),image:(r.headers()['content-type']??'').startsWith('image/')});});
  // Only the Leaflet library is supplied locally for deterministic JS version.
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/**',async route=>{const name=route.request().url().split('/').at(-1);if(['leaflet.js','leaflet.css'].includes(name))await route.fulfill({path:path.resolve('node_modules/leaflet/dist',name),contentType:name.endsWith('.js')?'text/javascript':'text/css'});else await route.abort();});
  try{
   await routeReferenceData(page);
   await page.goto(url+(pilot?'?rehearsal=1':'?controls=full'));
   await page.waitForFunction(()=>['ready','unavailable'].includes(document.querySelector('#landmark-state').dataset.state),{},{timeout:15000});
   const landmarkStatus=await page.locator('#landmark-state').getAttribute('data-state');assert.equal(landmarkStatus,'ready','Island reference load failed: '+JSON.stringify({landmarkStatus,errors,consoleErrors,requestFailures,localResponses}));
   assert.equal(await page.locator('#atlas-portage-directory li').count(),16);
   assert.ok(await page.locator('.atlas-landmark,.atlas-camp-cluster').count()>=1,'Campground symbols or source-anchored groups exist');
   await inspect(page,'topo','whole-island-topo',width,responses);
   await page.locator('#fit-interior').click();
   await inspect(page,'topo','interior-lakes-topo',width,responses);
   await page.locator('#landmark-toggle').click();assert.equal(await page.locator('.atlas-landmark,.atlas-camp-cluster').count(),0,'Landmarks toggle hides individual pins and grouped sites');
   await page.locator('#landmark-toggle').click();
   assert.ok(await page.locator('.atlas-landmark,.atlas-camp-cluster').count()>0,'Landmarks toggle restores source-anchored sites');
   await page.locator('#fit-island').click();
   if(pilot){
    await page.locator('#network').setInputFiles({name:'candidate-rehearsal.json',mimeType:'application/json',buffer:candidate});
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Planning network ready'),{},{timeout:60000});
    await inspect(page,'topo','pilot-topo',width,responses);
    await choosePlace(page,'arrival');assert.match(await page.locator('#status').innerText(),/Start set/);
    const days=interiorDays.slice(0,5);
    for(const [i,day] of days.entries()){
     await extendDay(page,day);
     assert.ok(await page.locator('[data-route-day="'+(i+1)+'"][data-route-emphasis="active"]').count()>0);
     if(i>0)assert.ok(await page.locator('[data-route-emphasis="muted"]').count()>0);
     if(i<4){await page.locator('#end').click();await page.locator('#next').click();}else{
      await page.locator('#fit-route').click();await inspect(page,'topo','active-day-topo',width,responses);await page.locator('#finish').click();
     }
    }
    assert.equal(await page.locator('#days .day').count(),5);assert.equal(await page.locator('#export-gpx').isDisabled(),true);
    await inspect(page,'topo','five-day-topo',width,responses);
    assert.equal(await page.locator('[data-route-emphasis="active"]').count(),0);
    await page.locator('#days .day-focus').nth(1).click();
    assert.ok(await page.locator('[data-route-day="2"][data-route-emphasis="active"]').count()>0);
    await inspect(page,'topo','focused-day-two',width,responses);
    await page.locator('#fit-island').click();
    await page.locator('#map').scrollIntoViewIfNeeded();
    // A published portage at its real coordinate can be overlapped by a
    // neighbor. Tap an actually unobstructed portage marker, rather than
    // forcing a click on an underlying synthetic label.
    const hit=await page.evaluate(()=>{
     const root=document.querySelector('#map'),bounds=root.getBoundingClientRect();
     for(const el of root.querySelectorAll('.planning-carry')){
      const rect=el.getBoundingClientRect(),x=(rect.left+rect.right)/2,y=(rect.top+rect.bottom)/2;
      if(x<bounds.left||x>bounds.right||y<bounds.top||y>bounds.bottom||x<0||x>=innerWidth||y<0||y>=innerHeight)continue;
      const top=document.elementFromPoint(x,y);
      if(top===el||el.contains(top))return {x,y,id:el.dataset.portageId};
     }
     return null;
    });
    assert.ok(hit,'A true-position portage must remain reachable by direct map tap');
    await page.mouse.click(hit.x,hit.y);
    await page.locator('.leaflet-popup-content').waitFor({state:'visible'});
    assert.match(await page.locator('.leaflet-popup-content').innerText(),/Portage \d+.*mi[\s\S]*Candidate approach; access not accepted/);
    assert.equal(await page.locator('.leaflet-popup-content button').isDisabled(),true);
    await page.locator('.leaflet-popup-close-button').click();
    await page.locator('#route-overview').click();
    assert.equal(await page.locator('[data-route-emphasis="muted"]').count(),0);
   }
   if(width===390||width===1440){
    await page.locator('button[data-basemap="imagery"]').click();
    await inspect(page,'imagery',pilot?'five-day-aerial':'whole-island-aerial',width,responses);
    await page.locator('button[data-basemap="topo"]').click();
    await page.locator('#fit-island').click();
    await inspect(page,'topo','returned-to-island',width,responses);
   }
   // Inspect the actual public map-first sketch with real USGS tiles, not
   // only synthetic fixture rectangles. Keep a visual receipt at phone and desktop.
   if(!pilot&&(width===390||width===1440)){
    await page.goto(url+'?sketch=1&controls=map');
    await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('Planning network ready'),null,{timeout:90000});
    await page.waitForFunction(()=>document.querySelectorAll('#map .leaflet-tile-loaded').length>=2,null,{timeout:20000});
    const metrics=await page.evaluate(()=>{
     const map=document.querySelector('#map'),r=map.getBoundingClientRect();
     return {width:r.width,height:r.height,viewportWidth:innerWidth,viewportHeight:innerHeight,
      portages:map.querySelectorAll('.planning-carry').length,
      clusters:map.querySelectorAll('.planning-portage-cluster').length,
      npsCamps:map.querySelectorAll('.atlas-landmark.camp').length,
       campClusters:map.querySelectorAll('[data-campground-cluster]').length,
       campRepresented:map.querySelectorAll('.atlas-landmark.camp').length+[...map.querySelectorAll('[data-campground-ids]')].reduce((n,e)=>n+e.dataset.campgroundIds.trim().split(/\s+/).length,0),
      displacements:map.querySelectorAll('.planning-portage-leader,.planning-place-leader,.campground-reference-leader').length,
      sidebarVisible:getComputedStyle(document.querySelector('.sidebar')).display!=='none'};
    });
    assert.ok(metrics.width>=width*.95&&metrics.height>=page.viewportSize().height*.62,'Map remains the primary viewport: '+JSON.stringify(metrics));
    assert.ok(metrics.clusters>0&&metrics.clusters<=10,'Overview must have only a few grouped portage locations: '+JSON.stringify(metrics));
    assert.equal(metrics.portages,0,'No overlapping individual portage badges at island overview');
    assert.ok(metrics.campRepresented>0&&metrics.campRepresented<=7,'Island overview shows a small set of actual NPS references; all 36 remain in the directory');
     assert.equal(await page.locator('[data-campground-directory-id]').count(),36,'Full campground inventory remains available');
     assert.ok(metrics.npsCamps+metrics.campClusters<=7,'Keep the island overview free of crowded campground choices: '+JSON.stringify(metrics));
    assert.equal(metrics.displacements,0,'No scattered marker leaders allowed in map-first view');
    assert.equal(metrics.sidebarVisible,false,'Extra controls do not cover the map');
    await page.screenshot({path:out+'/map-first-anchored-'+width+'.png'});
    await page.locator('.planning-portage-cluster').first().click();
    await page.waitForFunction(()=>document.querySelectorAll('#map .planning-carry').length>=1,null,{timeout:10000});
    const expanded=await page.evaluate(()=>({portages:document.querySelectorAll('#map .planning-carry').length,
     campgroundPins:document.querySelectorAll('#map .atlas-landmark.camp').length,
      campgroundClusters:document.querySelectorAll('#map [data-campground-cluster]').length,
      represented:document.querySelectorAll('#map .atlas-landmark.camp').length+[...document.querySelectorAll('#map [data-campground-ids]')].reduce((n,e)=>n+e.dataset.campgroundIds.trim().split(/\s+/).length,0),
     nearbyChoices:document.querySelectorAll('#map .planning-portage-cluster').length,
     leaderLines:document.querySelectorAll('#map .planning-portage-leader,#map .planning-place-leader,#map .campground-reference-leader').length}));
    assert.ok(expanded.portages+expanded.nearbyChoices>=1&&expanded.represented===36,'Zoom preserves portage approaches and selectable access to all 36 NPS camps: '+JSON.stringify(expanded));
    assert.equal(expanded.leaderLines,0,'No displaced marker leaders after zoom');
    await page.screenshot({path:out+'/map-first-zoomed-'+width+'.png'});
    let chooser=null;
    if(expanded.nearbyChoices){
     await page.locator('#map .planning-portage-cluster').first().click();
     const popup=page.locator('.portage-end-choice');
     await popup.waitFor({state:'visible'});
     chooser={options:await popup.locator('button').count(),title:await popup.locator('strong').innerText()};
     assert.ok(chooser.options>=2,'Overlapping mapped endpoints must open an explicit accessible choice');
     await popup.locator('button').first().click();
     assert.match(await page.locator('#tap-route-title').innerText(),/Day 1/);
     assert.match(await page.locator('#tap-route-note').innerText(),/P\d+|portage/i);
    }
    receipts.push({width,status:'map-first-visual-pass',metrics,expanded,chooser});
   }
   assert.deepEqual(errors,[]);
  }catch(e){
   await page.screenshot({path:out+'/failed-'+width+'.png',fullPage:true}).catch(()=>{});
   receipts.push({width,status:'failed',error:e.message,landmarkState:await page.locator('#landmark-state').getAttribute('data-state').catch(()=>null),basemapState:await page.locator('#basemap-state').getAttribute('data-state').catch(()=>null),coverage:await page.locator('#basemap-state').getAttribute('data-coverage').catch(()=>null),responses,errors,consoleErrors,requestFailures,localResponses});throw e;
  }finally{await page.close();}
 }
}finally{
 await writeFile(out+'/receipt.json',JSON.stringify({status:receipts.some(x=>x.status==='failed')?'failed':'observed',pilot,receipts},null,2));
 await browser.close();await new Promise(r=>server.close(r));
}
console.log(JSON.stringify(receipts.map(({providerURLs,...r})=>r),null,2));
