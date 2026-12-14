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
async function assertFullMap(page,width,stage){
 const dialog=page.locator('#full-map');
 await dialog.waitFor({state:'visible',timeout:10000});
 assert.ok(await dialog.evaluate(el=>el.open&&el.contains(document.querySelector('#map'))));
 const mapBox=await page.locator('#map').boundingBox(),dialogBox=await dialog.boundingBox();
 const height=page.viewportSize().height;
 assert.ok(mapBox&&dialogBox&&mapBox.width>=width-24&&mapBox.height>=height*.6,'expanded map fills the workspace: '+JSON.stringify({width,mapBox,dialogBox}));
 assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight),true);
 if(stage==='camp'){
  await page.waitForFunction(()=>{
   const title=document.querySelector('#full-map .campground-info-title');
   if(!title||document.querySelector('.leaflet-pan-anim')||getComputedStyle(title.closest('.leaflet-popup')).opacity!=='1')return false;
   const rect=title.getBoundingClientRect(),badge=document.querySelector('#imagery-evidence summary').getBoundingClientRect();
   return (rect.top>=badge.bottom||rect.left>=badge.right)&&title.contains(document.elementFromPoint(rect.left+4,rect.top+5));
  },null,{timeout:5000});
 }
 await page.screenshot({path:out+'/full-map-'+stage+'-'+width+'.png'});
}
async function backToPlan(page){
 await page.locator('#expand-on-tap').uncheck();
 await page.locator('#close-map').click();
 assert.ok(await page.locator('#full-map').isHidden());
 assert.ok(await page.locator('.map-wrap #map').isVisible());
}
async function assertMapLabelClearance(page,expectedCarries){
 await page.evaluate(async()=>{const map=window.__diagnosticMap;if(!map)throw Error('diagnostic map is not initialized');map.invalidateSize({pan:false});await new Promise(requestAnimationFrame);map.invalidateSize({pan:false});});
 try{await page.waitForFunction(names=>names.every(name=>[...document.querySelectorAll('#map .planning-carry')].some(el=>el.textContent.trim()===name))&&document.querySelectorAll('#map .planning-place-label').length>=2,expectedCarries,{timeout:30000});}
 catch(error){
  const diagnostic=await page.evaluate(expected=>{const root=document.querySelector('#map'),map=root.getBoundingClientRect(),rect=el=>{const r=el.getBoundingClientRect();return {left:+(r.left-map.left).toFixed(1),top:+(r.top-map.top).toFixed(1),right:+(r.right-map.left).toFixed(1),bottom:+(r.bottom-map.top).toFixed(1),width:+r.width.toFixed(1),height:+r.height.toFixed(1)};},items=selector=>[...root.querySelectorAll(selector)].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>map.left&&r.left<map.right&&r.bottom>map.top&&r.top<map.bottom&&getComputedStyle(el).visibility!=='hidden';}).map(el=>({name:el.className.toString(),text:el.textContent.trim(),id:el.getAttribute('data-portage-id')||el.getAttribute('data-place-id'),side:el.getAttribute('data-side'),aria:el.getAttribute('aria-label'),box:rect(el)})),carries=items('.planning-carry'),places=items('.planning-place'),labels=items('.planning-place-label,.leaflet-tooltip.atlas-name'),landmarks=items('.atlas-landmark'),overlaps=[],hit=(a,b)=>a.box.left<b.box.right&&a.box.right>b.box.left&&a.box.top<b.box.bottom&&a.box.bottom>b.box.top;for(let i=0;i<carries.length;i++){for(let j=i+1;j<carries.length;j++)if(hit(carries[i],carries[j]))overlaps.push({kind:'carry/carry',a:carries[i],b:carries[j]});for(const other of [...places,...landmarks])if(hit(carries[i],other))overlaps.push({kind:'carry/marker',a:carries[i],b:other});}for(const label of labels)for(const other of [...carries,...places,...landmarks])if(hit(label,other))overlaps.push({kind:'place-label/marker',a:label,b:other});const bounds=window.__diagnosticMap?.getBounds();return {stage:'waitForFunction portage and place labels',timeoutMs:30000,expected,actual:[...new Set(carries.map(x=>x.text))],missing:expected.filter(x=>!carries.some(y=>y.text===x)),mapBox:{width:+map.width.toFixed(1),height:+map.height.toFixed(1)},mapSize:{width:root.clientWidth,height:root.clientHeight},zoom:window.__diagnosticMap?.getZoom(),bounds:bounds?{north:bounds.getNorth(),south:bounds.getSouth(),east:bounds.getEast(),west:bounds.getWest()}:null,carryCount:carries.length,carryBoxes:carries,placeBoxes:places,placeLabelBoxes:labels,landmarkBoxes:landmarks,overlaps};},expectedCarries);
  console.error('MAP_LABEL_CLEARANCE_TIMEOUT '+JSON.stringify(diagnostic));
  throw error;
 }
 const result=await page.evaluate(()=>{const root=document.querySelector('#map'),map=root.getBoundingClientRect(),boxes=selector=>[...root.querySelectorAll(selector)].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>map.left&&r.left<map.right&&r.bottom>map.top&&r.top<map.bottom&&getComputedStyle(el).visibility!=='hidden';}).map(el=>{const r=el.getBoundingClientRect();return {name:el.className.toString(),text:el.textContent.trim(),aria:el.getAttribute('aria-label'),id:el.getAttribute('data-place-id')||el.getAttribute('data-portage-id')||el.getAttribute('data-campground-id'),left:r.left-map.left,top:r.top-map.top,right:r.right-map.left,bottom:r.bottom-map.top};}),labels=boxes('.planning-place-label,.leaflet-tooltip.atlas-name'),carries=boxes('.planning-carry'),blockers=boxes('.planning-place,.atlas-landmark'),overlaps=[],portageOverlaps=[],hit=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;for(let i=0;i<labels.length;i++){for(let j=i+1;j<labels.length;j++)if(hit(labels[i],labels[j]))overlaps.push({kind:'label/label',a:labels[i],b:labels[j]});for(const blocker of [...carries,...blockers])if(hit(labels[i],blocker))overlaps.push({kind:'label/marker',a:labels[i],b:blocker});}for(let i=0;i<carries.length;i++){for(let j=i+1;j<carries.length;j++)if(hit(carries[i],carries[j]))portageOverlaps.push([carries[i].text,carries[j].text]);for(const blocker of blockers)if(hit(carries[i],blocker))portageOverlaps.push([carries[i].text,blocker.name]);}return {labelCount:labels.length,labelBoxes:labels,tooltipCount:root.querySelectorAll('.leaflet-tooltip.atlas-name').length,carryLabels:[...new Set(carries.map(el=>el.text))],carryCount:carries.length,overlaps,portageOverlaps};});
 assert.ok(result.labelCount>=2,'default map fit should retain useful place labels: '+JSON.stringify(result));for(const carry of expectedCarries)assert.ok(result.carryLabels.includes(carry),'candidate portage label remains visible: '+carry);assert.equal(result.tooltipCount,0,'candidate mode keeps campground hover labels closed until requested');assert.deepEqual(result.overlaps,[],'visible place labels must not collide with portage markers, place markers or campground/reference markers: '+JSON.stringify(result));assert.deepEqual(result.portageOverlaps,[],'visible portage labels must not overlap each other, candidate places or campground/reference markers: '+JSON.stringify(result));
}
async function assertFirstScreenHierarchy(page,width){
 const viewportHeight=await page.evaluate(()=>innerHeight);
 const masthead=await page.locator('.masthead').boundingBox();assert.ok(masthead&&masthead.height<=70,'compact masthead at '+width+'px: '+JSON.stringify(masthead));if(width<=800){const title=page.locator('.masthead h1'),titleBox=await title.boundingBox(),headerBox=await page.locator('.masthead').boundingBox(),parentBox=await page.locator('.masthead>div').boundingBox(),backBox=await page.locator('.masthead .back').boundingBox(),titleMetrics=await title.evaluate(el=>({scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,offsetWidth:el.offsetWidth,whiteSpace:getComputedStyle(el).whiteSpace,fontSize:getComputedStyle(el).fontSize,overflow:getComputedStyle(el).overflow,parent:(()=>{const r=el.parentElement.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,flex:getComputedStyle(el.parentElement).flex,maxWidth:getComputedStyle(el.parentElement).maxWidth,minWidth:getComputedStyle(el.parentElement).minWidth};})()})),layout={viewport:width,masthead:headerBox,title:titleBox,parent:parentBox,back:backBox,titleMetrics},titleRight=titleBox?.x+titleBox?.width,headerRight=headerBox?.x+headerBox?.width;assert.equal(await title.evaluate(el=>getComputedStyle(el).whiteSpace),'nowrap','mobile title stays on one line');assert.ok(titleBox&&headerBox&&backBox&&titleBox.x>=headerBox.x&&titleRight<=headerRight&&titleRight<=backBox.x,'mobile title stays inside the compact masthead without colliding with Explore the island: '+JSON.stringify(layout));assert.ok(await title.evaluate(el=>el.scrollWidth<=el.clientWidth),'mobile title fits without clipping or overlap');}
 const status=(await page.locator('#status').innerText()).trim(),hint=(await page.locator('#route-hint').innerText()).trim();assert.match(status,/Planning network ready/i);assert.doesNotMatch(status,/start|click water/i);assert.match(hint,/Tap modeled water to start/);assert.equal((await page.locator('#map-prompt').innerText()).trim(),'Plan on the map');assert.equal((await page.locator('#trip-heading').innerText()).trim(),'Your expedition');assert.equal(await page.locator('#action-guidance').count(),0,'one map instruction only; no duplicate action-guidance panel');
 assert.equal(await page.locator('#transport-panel').evaluate(el=>el.open),true,'compact logistics summary must be visible on first render');assert.ok(await page.locator('#transport-summary').isVisible());assert.equal(await page.locator('#transport-edit').evaluate(el=>el.open),false,'full transport form remains behind its own disclosure');
 for(const id of ['end','next','finish','rest-day','return-start','undo','redo','cancel','sketch-start-over','edit-mode','find-camps','compare','fit-route','map-end','map-next','map-undo','map-loop','check-transport','restore','import-trip','export-trip','export-gpx','export-geojson','export-field','print-plan','clear','copy-plan-b','switch-plan']){const control=page.locator('#'+id);if(await control.count()&&await control.isDisabled())assert.equal(await control.isVisible(),false,id+' must not be a prominent unexplained disabled action');}
 assert.ok(await page.locator('#map-actions').isHidden(),'empty disabled day-actions menu must be hidden');const mobileAction=page.locator('#mobile-planner-action');if(width<=800){const actionBox=await mobileAction.boundingBox();assert.ok(actionBox&&actionBox.height>=44&&actionBox.y>=0&&actionBox.y+actionBox.height<=viewportHeight,'distinct choose-start action remains visible and reachable on mobile');assert.equal((await mobileAction.innerText()).trim(),'Choose starting place');}else assert.ok(await mobileAction.isHidden(),'mobile choose-start action is hidden on desktop');assert.ok(await page.locator('.legend').isVisible());
 const mapBox=await page.locator('#map').boundingBox(),hintBox=await page.locator('#route-hint').boundingBox();assert.ok(mapBox&&mapBox.y<viewportHeight&&mapBox.y+mapBox.height>0,'map-based route start must remain in the first screen at '+width+'px');assert.ok(hintBox&&hintBox.y>=0&&hintBox.y+hintBox.height<=viewportHeight,'the single route-start instruction must remain visible in the first screen at '+width+'px');
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.equal(overflow,0,'no horizontal overflow at '+width+'px');
}
async function assertPersistentMobileNavigation(page,width){
 const nav=page.locator('#mobile-section-nav');
 if(width>800){assert.ok(await nav.isHidden(),'section navigation is mobile-only');return;}
 assert.ok(await nav.isVisible(),'persistent section navigation is visible at '+width+'px');
 assert.equal(await nav.evaluate(el=>getComputedStyle(el).position),'fixed','section navigation remains fixed while scrolling');
 const navBox=await nav.boundingBox(),height=await page.evaluate(()=>innerHeight);
 assert.ok(navBox&&navBox.height>=54&&navBox.y+navBox.height<=height&&navBox.y>=height-navBox.height-12,'fixed section navigation stays inside the bottom safe area');
 for(const id of ['mobile-nav-boat','mobile-nav-route','mobile-nav-camps','mobile-nav-prepare']){
  const box=await page.locator('#'+id).boundingBox();assert.ok(box&&box.height>=44,'44px section action '+id);
 }
 const planner=page.locator('.mobile-planner');
 assert.equal(await planner.evaluate(el=>getComputedStyle(el).position),'sticky','compact trip/logistics summary is sticky');
 assert.equal(await planner.evaluate(el=>getComputedStyle(el).top),'0px','compact summary sticks to the viewport top');
 await page.evaluate(()=>window.scrollTo(0,320));
 await page.waitForFunction(()=>Math.abs(document.querySelector('.mobile-planner').getBoundingClientRect().top)<1);
 const stickyBox=await planner.boundingBox(),fixedNav=await nav.boundingBox();
 assert.ok(stickyBox&&stickyBox.y>=0&&stickyBox.y<2,'trip summary remains at the top after scrolling');
 assert.ok(fixedNav&&Math.abs(fixedNav.y-(height-fixedNav.height-8))<4,'section navigation remains at the bottom after scrolling');
 const assertTargetVisible=async(target,label)=>{
  const box=await target.boundingBox(),bar=await planner.boundingBox(),bottom=await nav.boundingBox(),gap=16;
  const visibleHeight=box?Math.min(box.height,44):0;
  assert.ok(box&&bar&&bottom&&box.y>=bar.y+bar.height+gap-1&&box.y+visibleHeight<=bottom.y-gap+1,label+' remains visible with '+gap+'px clearance between persistent controls: '+JSON.stringify({box,bar,bottom,gap,visibleHeight}));
 };
 await page.locator('#mobile-nav-boat').click();
 assert.equal(await page.locator('#transport-panel').evaluate(el=>el.open),true,'Boat jump opens the compact logistics summary');
 assert.equal(await page.locator('#mobile-nav-boat').getAttribute('aria-current'),'location');
 assert.ok(await page.locator('#transport-edit>summary').evaluate(el=>document.activeElement===el),'Boat jump focuses the nested edit disclosure without opening a form wall');
 await assertTargetVisible(page.locator('#transport-edit>summary'),'Boat destination');
 await page.locator('#mobile-nav-route').click();
 assert.ok(await page.locator('#route-toolbar').evaluate(el=>document.activeElement===el),'Route jump focuses map controls');
 assert.equal(await page.locator('#mobile-nav-route').getAttribute('aria-current'),'location');
 await assertTargetVisible(page.locator('#route-toolbar'),'Route destination');
 await page.locator('#mobile-nav-camps').click();
 assert.equal(await page.locator('#places-panel').evaluate(el=>el.open),true,'Camps jump opens the campground chooser');
 assert.ok(await page.locator('#places-panel>summary').evaluate(el=>document.activeElement===el),'Camps jump focuses its disclosure');
 await assertTargetVisible(page.locator('#places-panel>summary'),'Camps destination');
 await page.locator('#mobile-nav-prepare').click();
 assert.ok(await page.locator('#trip-tools').evaluate(el=>document.activeElement===el),'Prepare jump focuses expedition preparation');
 assert.equal(await page.locator('#mobile-nav-prepare').getAttribute('aria-current'),'location');
 await assertTargetVisible(page.locator('#trip-tools'),'Prepare destination');
 await page.locator('#places-panel').evaluate(el=>el.open=false);
 await page.locator('#mobile-nav-boat').click();
 await page.evaluate(()=>window.scrollTo(0,0));
}
async function assertDesktopMapWorkspace(page,width){
 if(width!==1440)return;
 const viewport=await page.evaluate(()=>innerHeight),workspace=page.locator('.map-wrap');
 const initial=await workspace.boundingBox(),stage=await page.locator('.map-stage').boundingBox(),map=await page.locator('#map').boundingBox();
 assert.equal(await workspace.evaluate(el=>getComputedStyle(el).position),'sticky','desktop map workspace remains sticky while the rail scrolls');
 assert.ok(initial&&initial.height>=viewport-30,'desktop map column fills the available viewport height: '+JSON.stringify({initial,viewport}));
 assert.ok(stage&&map&&stage.height>=320&&Math.abs(stage.height-map.height)<2,'map fills the flexible workspace rather than leaving a blank lower column: '+JSON.stringify({stage,map}));
 await page.evaluate(()=>window.scrollTo(0,400));
 await page.waitForFunction(()=>Math.abs(document.querySelector('.map-wrap').getBoundingClientRect().top-12)<2);
 const pinned=await workspace.boundingBox(),rail=await page.locator('.sidebar').boundingBox();
 assert.ok(pinned&&pinned.y>=10&&pinned.y<=14&&pinned.y+pinned.height<=viewport+1,'map workspace stays pinned within the viewport while the rail scrolls: '+JSON.stringify({pinned,viewport}));
 assert.ok(rail&&rail.y<viewport&&rail.y+rail.height>0,'trip rail remains independently scrollable beside the map');
 await page.evaluate(()=>window.scrollTo(0,0));
}
const saved=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
async function countSteps(page,day,n){await page.waitForFunction(({key,day,n})=>{const d=JSON.parse(localStorage.getItem(key));return d?.days?.[day]?.steps?.length===n;},{key,day,n},{timeout:90000});}
// Measure the real browser worker, including message transfer. These are
// warm, uncached interior extensions, not map paints or coastal search times.
async function measureWorker(page,width){
 const pairs=[];
 for(let i=0;i<60;i++){
  const fraction=(i+1)/61;
  const start=place.point.map((v,j)=>v+(clickPts[0][j]-v)*fraction);
  const end=place.point.map((v,j)=>v+(clickPts[1][j]-v)*(1-fraction/2));
  const point=(id,xy)=>({id:'waypoint-bench-'+id,waterId:place.waterId,point:xy});
  pairs.push([point(i+'-a',start),point(i+'-b',end)]);
 }
 const result=await page.evaluate(async({pairs,routeOpts})=>{
  const [bundle,official]=await Promise.all(['./coastal-preview-network.json','../data/official-portages-2026.json'].map(async path=>(await fetch(path)).json()));
  const worker=new Worker('../../assets/isle-royale-expedition-worker.mjs',{type:'module'});
  let sequence=0;
  const send=data=>new Promise((resolve,reject)=>{
   const id=String(++sequence);
   const timer=setTimeout(()=>reject(Error('Worker measurement timed out')),30000);
   worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message));};
   worker.onmessage=e=>{clearTimeout(timer);resolve(e.data);};
   worker.postMessage({id,...data});
  });
  try{
   const init=await send({type:'load-network',bundle,official,sketch:true,precomputed:bundle.precomputed});
   if(init.status!=='loaded-network')throw Error(init.message??init.status);
   const times=[];
   for(const [from,to] of pairs){
    const start=performance.now();
    const r=await send({type:'paddle-between',revision:bundle.revision,from,to,options:routeOpts});
    if(r.status!=='ok'||r.legs.length!==1||r.legs[0].mode!=='paddle')throw Error('Benchmark route failed: '+r.status);
    times.push(performance.now()-start);
   }
   times.sort((a,b)=>a-b);
   return {samples:times.length,p95ms:times[Math.ceil(.95*times.length)-1],maxMs:times.at(-1),times};
  }finally{worker.terminate();}
 },{pairs,routeOpts});
 await writeFile(out+'/warm-interior-'+width+'.json',JSON.stringify({width,...result}));
 console.log(JSON.stringify({width,case:'warm-interior',samples:result.samples,p95ms:result.p95ms,maxMs:result.maxMs}));
}
async function assertDayDecisions(page,width,original){
 if(width<=800){
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.locator('#fit-route').click();
  const button=page.locator('#mobile-effort');
  assert.match(await button.innerText(),/Day 2 effort · Longest day/);
  assert.match(await button.innerText(),/Paddle 56 min · Walk 1h 48m · Handling 30 min/);
  const box=await page.locator('#map').boundingBox(),nav=await page.locator('#mobile-section-nav').boundingBox();
  assert.ok(box&&nav&&box.height>=300&&box.y+box.height<=nav.y,'Fit trip keeps the last stop and map controls above the bottom bar');
  await page.screenshot({path:out+'/mobile-fitted-trip-'+width+'.png'});
 }
 await measureWorker(page,width);
 const bars=page.locator('#day-effort .effort-day');
 assert.equal(await bars.count(),2);
 assert.match(await page.locator('.effort-longest').innerText(),/Day 2/);
 assert.match(await page.locator('.effort-key').innerText(),/Walk 1h 48m/);
 for(const button of await bars.all())assert.ok((await button.boundingBox()).height>=44);
 await bars.first().press('Enter');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'map');
 assert.match(await page.locator('#route-focus').innerText(),/day 1/i);
 if(width<=800){
  assert.match(await page.locator('#mobile-effort').innerText(),/Day 1 effort/);
  assert.match(await page.locator('#mobile-day-title').innerText(),/Day 1 · Complete/);
  assert.match(await page.locator('#mobile-day-route').innerText(),/McCargoe.*West Chickenbone/);
 }
 const notes=page.locator('#days .day-notes').first();
 await openDisclosure(page,notes);
 await notes.locator('textarea').fill('Review landing at camp <A>');
 await page.locator('#finish').click();
 assert.equal((await saved(page)).finished,true);
 assert.equal(await page.locator('#brief-overnights').innerText(),'1 candidate · unverified');
 const notebook=await download(page,'export-field');
 assert.match(notebook,/Review landing at camp &lt;A&gt;/);
 assert.match(notebook,/Candidate-only planning sketch/);
 assert.equal((notebook.match(/Omitted approach gaps/g)??[]).length,4);
 await page.reload();await waitStatus(page,'Planning network ready');
 await openControl(page,'#restore');await page.locator('#restore').click();await waitStatus(page,'Saved planning sketch restored');
 assert.equal(await page.locator('#brief-overnights').innerText(),'1 candidate · unverified');
 assert.equal((await saved(page)).days[0].notes,'Review landing at camp <A>');
 await openDisclosure(page,page.locator('#days .day-edit-disclosure').last());
 await page.getByRole('button',{name:'End day here · stop 2 day 2',exact:true}).click();
 assert.equal(await bars.count(),3);
 assert.equal(await page.locator('#brief-overnights').innerText(),'1 candidate · unverified');
 await openDisclosure(page,page.locator('#days .day-edit-disclosure').nth(1));
 await page.getByRole('button',{name:'Join days 2 and 3',exact:true}).click();
 assert.equal(await bars.count(),2);
 assert.deepEqual(JSON.parse(await download(page,'export-geojson')),original);
 await page.locator('#brief-pace').click();
 await page.locator('#carries').selectOption('1');
 assert.deepEqual(JSON.parse(await download(page,'export-geojson')),original);
 assert.match(await page.locator('#days').innerText(),/1.20 mi walked/);
 await page.locator('#undo').click();
 assert.equal(await page.locator('#carries').inputValue(),'2');
 await page.locator('#day-effort').scrollIntoViewIfNeeded();
 await page.screenshot({path:out+'/effort-'+width+'.png'});
}
async function download(page,id){await openControl(page,'#'+id);const pending=page.waitForEvent('download');await page.locator('#'+id).click();const d=await pending;return await readFile(await d.path(),'utf8');}
try{
 for(const width of [360,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:width===1440?900:844},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await setup(page);await page.goto(base+'?sketch=1&controls=full');await waitStatus(page,'Planning network ready');assert.match(await page.locator('#suggested-controls').innerText(),/no independently verified landing records/i);
   assert.match(await page.locator('#summary').innerText(),/^0\.00 mi/);await assertFirstScreenHierarchy(page,width);await assertPersistentMobileNavigation(page,width);await assertDesktopMapWorkspace(page,width);await assertMapLabelClearance(page,[...net.ports.values()].map(port=>'P'+port.number));
   const mapBefore=await page.locator('#map').evaluate(el=>el.getBoundingClientRect().top);await page.locator('#imagery-evidence summary').click();assert.match(await page.locator('#imagery-evidence').innerText(),/73\.03073% opaque/);assert.match(await page.locator('#imagery-evidence').innerText(),/do not verify imagery or landings/);const mapAfter=await page.locator('#map').evaluate(el=>el.getBoundingClientRect().top);assert.ok(Math.abs(mapAfter-mapBefore)<1,'expanding imagery evidence must not shift the map');assert.ok(await page.locator('.legend').isVisible(),'compact legend must be visible over the map');const legendBox=await page.locator('.legend').boundingBox(),mapBox=await page.locator('#map').boundingBox(),viewportHeight=await page.evaluate(()=>innerHeight);assert.ok(legendBox&&mapBox&&legendBox.y+legendBox.height<=mapBox.y+1&&legendBox.y+legendBox.height<=viewportHeight,'compact legend must sit immediately above the map and within the first viewport');const zoomBox=await page.locator('.leaflet-control-zoom').boundingBox(),imageryBox=await page.locator('#imagery-evidence summary').boundingBox();assert.ok(zoomBox&&imageryBox&&!(zoomBox.x<imageryBox.x+imageryBox.width&&zoomBox.x+zoomBox.width>imageryBox.x&&zoomBox.y<imageryBox.y+imageryBox.height&&zoomBox.y+zoomBox.height>imageryBox.y),'map zoom controls must remain clear of the imagery disclosure');const contrast=await page.locator('#imagery-evidence summary').evaluate(el=>{const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number),lum=s=>{const c=rgb(s).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];},fg=lum(getComputedStyle(el).color),bg=lum(getComputedStyle(el).backgroundColor);return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);});assert.ok(contrast>=4.5,'imagery disclosure summary contrast must be at least 4.5:1');await page.locator('#imagery-evidence summary').click();
   if(width<=800){const logistics=page.locator('#mobile-logistics'),box=await logistics.boundingBox();assert.ok(box&&box.height>=44&&box.y>=0&&box.y+box.height<=844,'mobile boat/arrival/pickup shortcut must be visible and at least 44px tall');await logistics.click();assert.equal(await page.locator('#transport-panel').evaluate(el=>el.open),true,'mobile logistics shortcut must retain the compact summary');assert.equal(await page.locator('#transport-edit').evaluate(el=>el.open),false,'logistics shortcut must reveal the compact summary, not a form wall');assert.equal(await page.locator('#transport-edit summary').evaluate(el=>document.activeElement===el),true,'mobile logistics shortcut must focus the edit disclosure');}else{assert.equal(await page.locator('#transport-panel').evaluate(el=>el.open),true,'desktop compact logistics summary must already be open');}
   assert.ok(await page.locator('#transport-summary').isVisible());const summaryBox=await page.locator('#transport-summary').boundingBox(),maxSummaryHeight=width<=390?260:220;assert.ok(summaryBox&&summaryBox.height<=maxSummaryHeight,'compact logistics summary must stay concise at '+width+'px: '+JSON.stringify({height:summaryBox?.height,maxSummaryHeight}));assert.match(await page.locator('#transport-summary-main').innerText(),/Boat: Not selected/);assert.match(await page.locator('#booking-check').innerText(),/not confirmed/i);assert.equal(await page.locator('#trip-boat').isVisible(),false,'full logistics fields stay collapsed until requested');await page.locator('#transport-edit summary').click();assert.equal(await page.locator('#trip-boat').isVisible(),true);await page.locator('#trip-boat').selectOption('Sea kayak');await page.locator('#arrive-date').fill('2027-09-08');await page.locator('#arrive-time').fill('09:30');await page.locator('#depart-time').fill('14:00');assert.match(await page.locator('#transport-summary-main').innerText(),/Sea kayak/);assert.match(await page.locator('#transport-summary-time').innerText(),/Sep 8 09:30/);assert.match(await page.locator('#transport-summary-time').innerText(),/pickup not set/);
   await page.locator('#pickup-service').selectOption('voyageur');await page.locator('#pickup-dock').selectOption('McCargoe Cove');await page.locator('#depart-date').fill('2027-09-12');assert.match(await page.locator('#transport-summary-time').innerText(),/Sep 12 14:00/);assert.match(await page.locator('#booking-check').innerText(),/after September 11/);assert.match(await page.locator('#booking-check').innerText(),/not confirmed/);assert.match(await page.locator('#transport-summary-main').innerText(),/Voyageur II.*McCargoe Cove/);await page.locator('#pickup-reservation').selectOption('reserved');assert.match(await page.locator('#booking-check').innerText(),/not verified the booking/);assert.match(await page.locator('#transport-summary-main').innerText(),/Reserved/);await page.locator('#depart-date').fill('2027-09-11');assert.match(await page.locator('#booking-check').innerText(),/not confirmed/);assert.match(await page.locator('#booking-check').innerText(),/matches the published remote-stop pattern only/);assert.match(await page.locator('#transport-summary-main').innerText(),/Not confirmed/);await page.locator('#transport-panel > summary').click();assert.ok(await page.locator('#open-live-sketch').isHidden());
   await page.waitForFunction(()=>document.querySelectorAll('[data-campground-id]').length===36);assert.equal(await page.locator('[data-campground-directory-id]').count(),36);
   const atlas=JSON.parse(await readFile(dir+'atlas-reference.json','utf8'));const campRecords=atlas.points.filter(p=>p.kind==='camp');
   // Every actual campground icon is a clickable information target. Use high
   // zoom to separate nearby reference / approach / gateway markers.
   for(const [index,camp] of campRecords.entries()){
    await page.locator('#map').scrollIntoViewIfNeeded();
    await page.evaluate(p=>window.__diagnosticMap.setView(p,18,{animate:false}),camp.point);
    await page.locator('[data-campground-id="'+camp.id+'"]').click();
    if(!index)await assertFullMap(page,width,'camp');
    const info=page.locator('.leaflet-popup-content .campground-info');
    assert.equal(await info.locator('.campground-info-title').innerText(),camp.name+' · Campground');
    assert.equal(await info.locator('[data-camp-route]').innerText(),'Start trip here',camp.name);
    assert.ok(await info.locator('[data-camp-route]').isEnabled(),camp.name);
    assert.match(await info.innerText(),/Stay limit/);
    assert.match(await info.innerText(),/Food lockers/);
    assert.match(await info.innerText(),/NPS campground table/);
    assert.equal(await saved(page),null);
    await page.locator('.leaflet-popup-close-button').click();
   }
   await page.evaluate(p=>window.__diagnosticMap.setView(p,18,{animate:false}),campRecords.find(p=>p.name==='Rock Harbor').point);
   await page.locator('[data-campground-id="16723"]').click();
   await page.screenshot({path:out+'/campground-info-'+width+'.png'});
   await page.locator('.leaflet-popup-close-button').click();
   await page.keyboard.press('Escape');
   await page.locator('#full-map').waitFor({state:'hidden'});
   await clickWater(page,clickPts[0]);await waitStatus(page,'Start set');
   await assertFullMap(page,width,'water');
   assert.equal(await page.locator('#full-route').getAttribute('aria-pressed'),'true');
   const started=await saved(page);
   await page.locator('#full-explore').click();
   assert.equal(await page.locator('#full-explore').getAttribute('aria-pressed'),'true');
   await clickWater(page,clickPts[1]);
   assert.deepEqual(await saved(page),started,'Explore click cannot change the route');
   await page.locator('#full-route').click();
   assert.equal(await page.locator('#full-route').getAttribute('aria-pressed'),'true');
   await clickWater(page,clickPts[1]);await waitExtended(page);await countSteps(page,0,1);
   await page.locator('#full-undo').click();await countSteps(page,0,0);
   await page.locator('#full-fit').click();
   await backToPlan(page);
   await page.locator('#expand-map').click();
   await assertFullMap(page,width,'manual');
   await page.keyboard.press('Escape');
   await page.locator('#full-map').waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>document.activeElement.id),'expand-map');
   await page.locator('#map').scrollIntoViewIfNeeded();await page.evaluate(p=>window.__diagnosticMap.setView(p,16,{animate:false}),place.point);await page.locator('[data-place-id="richie-canoe"]').click();assert.ok(await page.locator('#full-map').isHidden(),'opting out keeps the map inline');const campPopup=page.locator('.leaflet-popup-content .campground-info');assert.match(await campPopup.innerText(),/Lake Richie Canoe/);assert.match(await campPopup.innerText(),/Candidate water approach/);assert.equal((await saved(page)).days[0].steps.length,0);await campPopup.locator('[data-camp-route]').click();await waitExtended(page);await countSteps(page,0,1);const endpoint=page.locator('#days .endpoint-camp');await openDisclosure(page,'#days .endpoint-camp');assert.match(await endpoint.innerText(),/Lake Richie Canoe/);assert.match(await endpoint.innerText(),/Stay limit/);assert.match(await endpoint.innerText(),/Landing and overnight access unverified/);await page.locator('#days').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/campground-endpoint-'+width+'.png'});
   if(width===390){
    await page.locator('#compare').click();
    await clickWater(page,clickPts[1]);
    await page.getByRole('button',{name:'Use shoreline preference'}).click();
    assert.equal((await saved(page)).days[0].steps.at(-1).preference,'shoreline');
    await page.locator('#undo').click();
    assert.equal((await saved(page)).days[0].steps.length,1);
   }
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
   const summary=await page.locator('#summary').innerText();if(width===390){await openControl(page,'#copy-plan-b');await page.locator('#copy-plan-b').click();const aBefore=await saved(page);await page.locator('#switch-plan').click();await waitStatus(page,'Plan B opened');assert.match(await page.locator('#active-plan').innerText(),/Plan B/);assert.ok(await page.locator('#undo').isDisabled());assert.ok(await page.locator('#redo').isDisabled());assert.equal(await page.locator('#days .day').count(),1,'Plan B should contain the copied single day.');assert.equal(await page.locator('#days .day-edit-disclosure').count(),1,'Plan B should retain its day edit disclosure.');await openDisclosure(page,page.locator('#days .day').nth(0).locator('.day-edit-disclosure'));await page.getByRole('button',{name:'Remove stop 3 day 1',exact:true}).click();await waitStatus(page,'Itinerary updated');assert.deepEqual(await saved(page),aBefore);await openControl(page,'#switch-plan');await page.locator('#switch-plan').click();await waitStatus(page,'Plan A opened');assert.equal(await page.locator('#summary').innerText(),summary);assert.match(await page.locator('#active-plan').innerText(),/Plan A/);assert.ok(await page.locator('#undo').isDisabled());assert.ok(await page.locator('#redo').isDisabled());}await page.reload();await waitStatus(page,'Planning network ready');await openControl(page,'#restore');await page.locator('#restore').click();await waitStatus(page,'Saved planning sketch restored');assert.equal(await page.locator('#summary').innerText(),summary);
   if(width<=768){
    await page.evaluate(()=>scrollTo(0,700));await page.waitForFunction(()=>Math.abs(document.querySelector('.mobile-planner').getBoundingClientRect().top)<1);
    const stickyPlanner=await page.locator('.mobile-planner').boundingBox(),activeCard=await page.locator('#mobile-day-status').boundingBox(),fixedNav=await page.locator('#mobile-section-nav').boundingBox();
    assert.ok(stickyPlanner&&stickyPlanner.y>=0&&stickyPlanner.y<2,'active trip summary remains pinned during a long itinerary');
    assert.ok(activeCard&&activeCard.y>=stickyPlanner.y&&activeCard.y+activeCard.height<=stickyPlanner.y+stickyPlanner.height,'current-day route and effort summary stays inside the sticky bar');
    assert.match(await page.locator('#mobile-day-title').innerText(),/Day \d+ · /);
    assert.ok(fixedNav&&fixedNav.y+fixedNav.height<=844,'section navigation remains available beside the active trip summary');
    await page.evaluate(()=>scrollTo(0,0));
    const card=await page.locator('#mobile-day-status').boundingBox(),mapBox=await page.locator('#map').boundingBox();
    assert.ok(card&&card.y+card.height<=844);assert.ok(mapBox&&mapBox.y<=520&&mapBox.height>=300);
    assert.equal(await page.locator('#map-actions').evaluate(e=>e.open),false);await page.locator('#map-actions summary').click();assert.ok(await page.locator('#map-end').isVisible());await page.locator('#map-actions summary').click();
   }
   await page.screenshot({path:out+'/live-sketch-'+width+'.png',fullPage:true});await page.screenshot({path:out+'/live-sketch-viewport-'+width+'.png'});
   await page.locator('#load-suggested').click();await waitStatus(page,'Suggested circuit loaded',180000);
   const miles=parseFloat(await page.locator('#summary').innerText());assert.ok(Math.abs(miles-103.70)<.1,'suggested mileage '+miles);assert.equal((await saved(page)).days[0].steps.length,4);const suggestedGeo=JSON.parse(await download(page,'export-geojson'));assert.equal(suggestedGeo.features.length,9);assert.ok(suggestedGeo.features.every(f=>f.properties.mode==='paddle'&&f.properties.navigationGrade===false));
   await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/live-sketch-suggestion-'+width+'.png',fullPage:true});await page.screenshot({path:out+'/live-sketch-suggestion-viewport-'+width+'.png'});
   await page.locator('#sketch-start-over').click();await choosePlace(page,'arrival');
   await page.locator('#find-camps').click();await waitStatus(page,'Camp travel estimates ready');
   assert.equal(await page.locator('#camp-results article').count(),8);
   assert.match(await page.locator('#camp-results').innerText(),/East Chickenbone/);
   assert.match(await page.locator('#camp-results').innerText(),/Lake Whittlesey/);
   const wood=page.locator('[data-camp-id="wood"]');
   assert.equal(await wood.getAttribute('data-camp-status'),'outside-estimated-budget');
   assert.match(await wood.innerText(),/P11 → P10 → P9 → P8 → P3 → P2/);
   await wood.getByRole('button',{name:'Review P11 entrance'}).click();
   assert.equal((await saved(page)).days[0].steps.length,0);
   await connectCarry(page,'chickenbone-lake-mccargoe-cove');await choosePlace(page,'west-chickenbone');await page.locator('#end').click();await page.locator('#next').click();await connectCarry(page,'lake-livermore-chickenbone-lake');await connectCarry(page,'lake-lesage-lake-livermore');await connectCarry(page,'lake-richie-lake-lesage');await choosePlace(page,'richie-canoe');const scoped=JSON.parse(await download(page,'export-geojson'));assert.equal(scoped.features.filter(f=>f.properties.mode==='portage').length,4);assert.ok(Math.abs(scoped.features.filter(f=>f.properties.mode==='portage').reduce((a,f)=>a+f.properties.miles,0)-2.4)<.001);assert.ok(scoped.features.every(f=>f.properties.navigationGrade===false));await writeFile(out+'/scoped-interior-'+width+'.geojson',JSON.stringify(scoped,null,2));await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/scoped-interior-'+width+'.png',fullPage:true});await page.emulateMedia({media:'print'});assert.ok(await page.locator('.print-notice').isVisible());assert.equal(await page.locator('#days .day').count(),2);await page.emulateMedia({media:'screen'});await assertDayDecisions(page,width,scoped);assert.deepEqual(errors,[]);results.push({width,status:'pass',dayDecisions:true,scopedInterior:true,printNotice:true,start:'water click',place:'candidate map marker',campgrounds:36,allCampgroundIconsClicked:true,informationClickDoesNotRoute:true,candidateCampEndpointInfo:true,waypoints:true,reorder:true,remove:true,dayReorder:true,dayRemove:true,portage:'P8',saveRestore:true,gpx:true,geojson:true,suggestedMiles:miles,exportFeatures:geo.features.length});
  }catch(e){results.push({width,status:'fail',error:String(e.stack??e),plannerStatus:await page.locator('#status').innerText().catch(()=>null),errors});await page.screenshot({path:out+'/live-sketch-fail-'+width+'.png',fullPage:true}).catch(()=>{});}
  finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
 }

 // Independent itinerary from a blank live sketch, not the Load suggestion action.
 // P11 ends inland; crossing it twice is necessary to return to Superior by the same carry.
 const loopPage=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 try{
  await setup(loopPage);await loopPage.goto(base+'?sketch=1');await waitStatus(loopPage,'Planning network ready');
  const rock=[48.144,-88.485];await clickWater(loopPage,rock);await waitStatus(loopPage,'Start set');
  await clickWater(loopPage,[48.16657620488947,-88.40913061564602]);await waitExtended(loopPage);await countSteps(loopPage,0,1);
  await clickWater(loopPage,[48.16537958647343,-88.60816387773606]);await waitExtended(loopPage);await countSteps(loopPage,0,2);
  await clickWater(loopPage,[48.09131792433391,-88.75087272465926]);await waitExtended(loopPage);await countSteps(loopPage,0,3);
  await assertFullMap(loopPage,1440,'loop');await backToPlan(loopPage);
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

 const page=await browser.newPage({viewport:{width:390,height:844}});try{await setup(page);await page.goto(base+'?rehearsal=1&demo=1');await waitStatus(page,'Planning network ready');await page.locator('#load-suggested').click();await waitStatus(page,'Suggested circuit loaded',180000);assert.ok(Math.abs(parseFloat(await page.locator('#summary').innerText())-103.7)<.1);for(const id of ['export-trip','export-gpx','export-geojson','export-field'])assert.ok(await page.locator('#'+id).isDisabled());assert.equal(await page.evaluate(()=>localStorage.getItem('isle-royale-expedition-v1')),null);results.push({mode:'owner-rehearsal',status:'pass',suggestion:true,exportsDisabled:true});}catch(e){results.push({mode:'owner-rehearsal',status:'fail',error:String(e.stack??e),plannerStatus:await page.locator('#status').innerText().catch(()=>null)});}finally{await page.close();console.log(JSON.stringify(results.at(-1)));}
}finally{await browser.close();await new Promise(r=>server.close(r));await writeFile(out+'/live-sketch-results.json',JSON.stringify(results,null,2));}
if(results.length!==6||results.some(r=>r.status!=='pass'))process.exitCode=1;
