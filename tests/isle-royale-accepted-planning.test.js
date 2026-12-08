const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {test}=require('node:test');
test('pinned same-dock pilot supports one optional outing and rejects unsupported scopes',async()=>{
const {verifyAcceptedPlanningBytes,loadAcceptedPlanning}=await import('../public/isle-royale-map/expedition-preview/accepted-planning.mjs');
const PILOT='isle-royale-chippewa-harbor-pilot',PURPOSE='accepted-planning-not-navigation';
const SECTION='chippewa-harbor-out-and-back',CAMPGROUND='chippewa-harbor-campground',CAMP_NAME='Chippewa Harbor Campground';
const CAMP_NPS='https://www.nps.gov/isro/planyourvisit/blind-low-vision.htm',CAMP_RECREATION='https://www.recreation.gov/camping/poi/258896';
const DATA_PATH='/isle-royale-map/data/chippewa-harbor-pilot-v2.json',MAX_BYTES=1_500_000;
// Fixture runs east-west at constant latitude, and verifies mileage independently.
const miles=g=>g.slice(1).reduce((sum,[lat,lon],i)=>{
 const rad=Math.PI/180;
 return sum+2*3958.76*Math.asin(Math.cos(lat*rad)*Math.abs(Math.sin((lon-g[i][1])*rad/2)));
},0);
const p=[48,-88.8],q=[48,-88.79],r=[48,-88.78];
const gov='https://www.nps.gov/isro/planyourvisit/portages.htm';
const fixture={schemaVersion:2,pilot:PILOT,purpose:PURPOSE,revision:'chippewa-fixture',navigationExport:false,
 landingConfirmed:false,
 campground:{id:CAMPGROUND,name:CAMP_NAME,kind:'overnight-poi',planOnly:true,routeable:false,npsSource:CAMP_NPS,recreationSource:CAMP_RECREATION,recreationPoiId:258896},
 days:[{day:1,nights:1,overnightPoi:CAMPGROUND,paddleOption:null},{day:2,nights:0,overnightPoi:null,paddleOption:SECTION}],
 scope:'Synthetic fixture only',sections:[{id:SECTION,name:'Synthetic route',start:'Dock vicinity',end:'Dock vicinity',
 source:gov,limitations:'No confirmed landing',steps:[
 {id:'outbound',kind:'paddle',geometry:[p,q,r],mappedMiles:miles([p,q,r]),source:gov},
 {id:'return',kind:'paddle',geometry:[r,q,p],mappedMiles:miles([r,q,p]),source:gov}]}]};
const pack=async f=>{
 const bytes=new TextEncoder().encode(JSON.stringify(f));
 const sha256=Buffer.from(await webcrypto.subtle.digest('SHA-256',bytes)).toString('hex');
 return {bytes,pin:{pilot:PILOT,revision:f.revision,sha256,sections:[SECTION],geographyReceiptSha256:'1'.repeat(64)}};
};
const current=await pack(fixture);
const trial=async f=>{const a=await pack(f);return verifyAcceptedPlanningBytes(a.bytes,a.pin)};
const mutate=fn=>{const f=structuredClone(fixture);fn(f.sections[0],f);return trial(f)};
const pass=await trial(fixture);
assert.equal(pass.status,'accepted-planning');
assert.equal(pass.landingConfirmed,false);
assert.equal(pass.navigationExport,false);
assert.equal(pass.campground.routeable,false);
assert.equal(pass.walkingRouteProvided,false);
assert.equal(pass.ferryTimingProvided,false);
assert.equal(pass.campsiteAvailabilityProvided,false);
assert.equal(pass.days[1].optional,true);
assert.equal(pass.days[0].overnightPoi,CAMPGROUND);
assert.equal(pass.days[0].paddleOption,null);
assert.equal(pass.sections[0].waterMiles,miles([p,q,r])+miles([r,q,p]));
for(const pin of [undefined,{...current.pin,sections:['P5-b']},{...current.pin,sha256:'0'.repeat(64)},{...current.pin,geographyReceiptSha256:null}])
 assert.equal((await verifyAcceptedPlanningBytes(current.bytes,pin)).status,'unavailable');
for(const f of [
 (s,d)=>{d.campground.routeable=true},(s,d)=>{d.campground.geometry=[p,q]},
 (s,d)=>{d.campground.npsSource='https://www.nps.gov/other.htm'},(s,d)=>{d.campground.recreationPoiId=1},
 (s,d)=>{d.days[0].ferryTime='08:30'},(s,d)=>{d.days[0].nights=2},(s,d)=>{d.days[1].paddleOption='other-trip'},(s,d)=>{d.days.reverse()},
 (s,d)=>{d.navigationExport=true},(s,d)=>{d.landingConfirmed=true},
 (s,d)=>{d.purpose='geographic-rehearsal-not-release'},(s,d)=>{d.sections.push(s)},
 s=>{s.steps[0].review='candidate-only'},s=>{s.end='Different dock'},s=>{s.steps[0].kind='carry'},
 s=>{s.steps[1].kind='gap'},s=>{s.steps[0].mappedMiles*=2},s=>{s.steps[0].source='https://example.org/place'},
 s=>{s.steps[1].geometry=[r,p]},s=>{s.steps[1].geometry=[r,p,q]},s=>{s.steps[1].geometry=[r,q,p,p]},
 s=>{s.steps[1].geometry=[r,[0,0],p]},
 s=>{for(const step of s.steps){step.geometry=[p,q,p];step.mappedMiles=miles(step.geometry)}}]){
 assert.equal((await mutate(f)).status,'unavailable');
}
const base='https://example.test',fetcher=async url=>{
 assert.equal(url.href,base+DATA_PATH);
 return {ok:true,redirected:false,url:url.href,body:new Response(current.bytes).body};
};
assert.equal((await loadAcceptedPlanning(current.pin,{base,fetcher})).status,'accepted-planning');
assert.equal((await loadAcceptedPlanning(current.pin,{base:'http://example.test',fetcher})).status,'unavailable');
assert.equal((await loadAcceptedPlanning(current.pin,{base,fetcher:async url=>({ok:true,redirected:true,url:url.href,body:new Response(current.bytes).body})})).status,'unavailable');
assert.equal((await loadAcceptedPlanning(current.pin,{base,fetcher:async url=>({ok:true,url:url.href,body:new Response(new Uint8Array(MAX_BYTES+10)).body})})).status,'unavailable');
});

test('committed preview has no release pin or public entry point',()=>{
 const fs=require('node:fs');
 const html=fs.readFileSync('public/isle-royale-map/expedition-preview/chippewa-pilot.html','utf8');
 assert.match(html,/<meta name="robots" content="noindex,nofollow">/);
 assert.match(html,/<script type="application\/json" id="chippewa-release-pin">null<\/script>/);
 assert.doesNotMatch(fs.readFileSync('public/isle-royale-map/index.html','utf8'),/chippewa-pilot\.html/);
});

test('Chippewa itinerary degrades independently of its map, still requiring approved data',async()=>{
 const {mountChippewaPilot}=await import('../public/isle-royale-map/expedition-preview/chippewa-pilot.mjs');
 const run=async(pin,approved)=>{
  const nodes=new Map(), element=()=>({hidden:false,disabled:false,dataset:{},attributes:{},handlers:{},
   setAttribute(name,value){this.attributes[name]=value},removeAttribute(name){delete this.attributes[name]},
   addEventListener(name,handler){this.handlers[name]=handler}});
  const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},querySelectorAll(){return [element()]}};
  const get=id=>doc.getElementById(id);
  get('chippewa-release-pin').textContent=JSON.stringify(pin);
  let loadCount=0;
  const passed=await mountChippewaPilot({doc,L:null,load:async()=>{
   loadCount++;
   return approved?{status:'accepted-planning',scope:'Test only',campground:{name:'Chippewa Harbor Campground'},
    days:[{notice:'Confirm overnight access'},{notice:'Confirm pickup'}],sections:[{waterMiles:2.87,limitations:'The gap is omitted',source:'https://www.usgs.gov/'}]}:{status:'unavailable'};
  }});
  return {passed,loadCount,get};
 };
 const valid=await run({test:true},true);
 assert.equal(valid.passed,true);
 assert.equal(valid.loadCount,1);
 assert.equal(valid.get('approved-days').hidden,false);
 assert.equal(valid.get('basemap-state').dataset.state,'unavailable');
 assert.equal(valid.get('paddle-limits').textContent,'The gap is omitted');
 assert.equal(valid.get('paddle-source').href,'https://www.usgs.gov/');
 valid.get('toggle-outing').handlers.click();
 assert.equal(valid.get('toggle-outing').attributes['aria-pressed'],'true');
 assert.equal(valid.get('fit-trip').hidden,true);
 assert.match(valid.get('outing-state').textContent,/again to remove it/);
 for(const [pin,expectedHits] of [[null,0],[{test:true},1]]){
  const rejected=await run(pin,false);
  assert.equal(rejected.passed,false);
  assert.equal(rejected.loadCount,expectedHits);
  assert.equal(rejected.get('approved-days').hidden,true);
  assert.equal(rejected.get('trip-empty').hidden,false);
 }
});
