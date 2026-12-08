// Accepted-planning runtime only. No dependency on the development rehearsal.
// A reviewed release pins a single same-origin byte asset. Never trust marker
// fields in unpinned JSON, and never turn an unresolved gap into a drawn leg.
const PURPOSE='accepted-planning-not-navigation';
const PILOT='isle-royale-chippewa-harbor-pilot';
const SECTION='chippewa-harbor-out-and-back';
const CAMPGROUND='chippewa-harbor-campground';
const CAMP_NAME='Chippewa Harbor Campground';
const CAMP_NPS='https://www.nps.gov/isro/planyourvisit/blind-low-vision.htm';
const CAMP_RECREATION='https://www.recreation.gov/camping/poi/258896';
const DATA_PATH='/isle-royale-map/data/chippewa-harbor-pilot-v2.json';
const MAX_BYTES=1_500_000, MAX_VERTICES=12000;
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,95}$/.test(x);
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=600;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=47.8&&p[0]<=48.35&&p[1]>=-89.35&&p[1]<=-88.25;
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const denied=reason=>({status:'unavailable',reason});
const allowedTop=['schemaVersion','pilot','purpose','revision','navigationExport','landingConfirmed','scope','campground','days','sections'];
const sectionKeys=['id','name','start','end','source','limitations','steps'];
const stepKeys=['kind','id','source','geometry','mappedMiles'];
const campKeys=['id','name','kind','planOnly','routeable','npsSource','recreationSource','recreationPoiId'];
const dayKeys=['day','nights','overnightPoi','paddleOption'];
const keys=(obj,shape)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===shape.length&&shape.every(k=>Object.hasOwn(obj,k));
const source=x=>{if(!text(x))return false;try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.endsWith('.gov');}catch{return false;}};
function itineraryValid(c,days){
 if(!keys(c,campKeys)||c.id!==CAMPGROUND||c.name!==CAMP_NAME||c.kind!=='overnight-poi'||c.planOnly!==true||c.routeable!==false||
   c.recreationPoiId!==258896||c.npsSource!==CAMP_NPS||c.recreationSource!==CAMP_RECREATION)return false;
 const at=(i,night,poi,option)=>{
  const d=days[i];return keys(d,dayKeys)&&d.day===i+1&&d.nights===night&&d.overnightPoi===poi&&d.paddleOption===option;
 };
 return Array.isArray(days)&&days.length===2&&at(0,1,CAMPGROUND,null)&&at(1,0,null,SECTION);
}
function miles(g){
 let n=0;for(let i=1;i<g.length;i++){
  const [a,b]=g[i-1],[c,d]=g[i], rad=Math.PI/180;
  const h=Math.sin((c-a)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((d-b)*rad/2)**2;
  n+=2*3958.76*Math.asin(Math.sqrt(Math.min(h,1)));
 }
 return n;
}
const evidenceMatch=(pin,d)=>pin?.pilot===PILOT&&hash(pin.sha256)&&id(pin.revision)&&
 hash(pin.geographyReceiptSha256)&&Array.isArray(pin.sections)&&pin.sections.length===1&&pin.sections[0]===SECTION&&d.revision===pin.revision;
export async function verifyAcceptedPlanningBytes(bytes,pin,{crypto=globalThis.crypto}={}){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<1||bytes.byteLength>MAX_BYTES||!hash(pin?.sha256)||!crypto?.subtle) return denied('No valid pinned pilot asset');
 try {
  // Snapshot the bytes; asynchronous digest must not allow mutable data to race.
  const exact=Uint8Array.from(bytes), digest=await crypto.subtle.digest('SHA-256',exact);
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==pin.sha256)return denied('Pilot asset integrity check failed');
  const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(exact));
  if(!keys(d,allowedTop)||!evidenceMatch(pin,d)||d.schemaVersion!==2||d.pilot!==PILOT||
    d.purpose!==PURPOSE||d.navigationExport!==false||d.landingConfirmed!==false||!text(d.scope)||!Array.isArray(d.sections)||
    d.sections.length!==pin.sections.length||d.sections.some((x,i)=>x?.id!==pin.sections[i]))return denied('Release does not authorize this planning scope');
  if(!itineraryValid(d.campground,d.days))return denied('Missing fixed two-day planning itinerary or unsupported campground claim');
  const s=d.sections[0];
  if(!keys(s,sectionKeys)||!text(s.name)||!text(s.start)||s.start!==s.end||!source(s.source)||!text(s.limitations)||
    !Array.isArray(s.steps)||s.steps.length!==2)return denied('The accepted pilot must start and finish in the same harbor planning area');
  const [outbound,inbound]=s.steps;
  for(const [n,step] of s.steps.entries()){
   if(!keys(step,stepKeys)||step.kind!=='paddle'||step.id!==(n?'return':'outbound')||!source(step.source))return denied('Only the two reviewed paddle legs are supported');
   const g=step.geometry;
   if(!Array.isArray(g)||g.length<2||g.length>MAX_VERTICES/2||!g.every(point)||g.some((p,i)=>i>0&&same(p,g[i-1])))return denied('Invalid mapped water leg');
   const milesRead=miles(g);
   if(!Number.isFinite(step.mappedMiles)||step.mappedMiles<=0||Math.abs(milesRead-step.mappedMiles)>Math.max(.003,milesRead*.002))return denied('Mapped water mileage does not reconcile');
  }
  if(outbound.geometry.length!==inbound.geometry.length||
    !outbound.geometry.every((p,i)=>same(p,inbound.geometry[inbound.geometry.length-1-i])))return denied('The return must retrace the reviewed harbor water line');
  if(same(outbound.geometry[0],outbound.geometry.at(-1)))return denied('Turnaround is not distinct from the planned start');
  return {status:'accepted-planning',pilot:PILOT,revision:d.revision,scope:d.scope,navigationExport:false,landingConfirmed:false,walkingRouteProvided:false,ferryTimingProvided:false,campsiteAvailabilityProvided:false,
   campground:d.campground,
   days:[{...d.days[0],title:'Arrive and plan an overnight',notice:'Confirm transportation, overnight rules and access separately. This planner does not route travel to the campground.'},{...d.days[1],title:'Optional Chippewa Harbor paddle',optional:true,notice:'If conditions allow, return on the same reviewed water trace. Confirm pickup arrangements separately.'}],
   sections:[{...s,waterMiles:outbound.mappedMiles+inbound.mappedMiles}]};
 } catch{return denied('Cannot verify the accepted planning asset');}
}
export async function loadAcceptedPlanning(pin,{base=globalThis.location?.origin,fetcher=globalThis.fetch,crypto=globalThis.crypto}={}){
 if(!hash(pin?.sha256)||!base||typeof fetcher!=='function')return denied('No approved pilot release is configured');
 try{
  const url=new URL(DATA_PATH,base);
  if(url.protocol!=='https:'||url.origin!==new URL(base).origin)return denied('Pilot asset must be same-origin HTTPS');
  const res=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!res.ok||res.redirected||res.url!==url.href||!res.body)return denied('Accepted planning dataset unavailable');
  const reader=res.body.getReader(),chunks=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();return denied('Accepted planning dataset oversized');}
   chunks.push(value);
  }
  const bytes=new Uint8Array(size);let i=0;for(const chunk of chunks){bytes.set(chunk,i);i+=chunk.length;}
  return verifyAcceptedPlanningBytes(bytes,pin,{crypto});
 }catch{return denied('Accepted planning dataset unavailable');}
}
