import {expeditionRoute} from './isle-royale-paddle-network.mjs';
import {distanceMiles} from './isle-royale-water-source.mjs';
const ll=p=>[p[1],p[0]], rad=Math.PI/180;
const bearing=(a,b)=>{const d=(b[1]-a[1])*rad,y=Math.sin(d)*Math.cos(b[0]*rad),x=Math.cos(a[0]*rad)*Math.sin(b[0]*rad)-Math.sin(a[0]*rad)*Math.cos(b[0]*rad)*Math.cos(d);return (Math.atan2(y,x)/rad+360)%360;};
export function exposureSummary(network,legs,{sampleMeters=75,maxSamples=4000,wind=null}={}){
 if(!Number.isFinite(sampleMeters)||sampleMeters<25||sampleMeters>250||!Number.isInteger(maxSamples)||maxSamples<1||maxSamples>10000)throw Error('Invalid sampling limits');
 if(wind!==null&&(!Number.isFinite(wind.speedMph)||wind.speedMph<0||wind.speedMph>100||!Number.isFinite(wind.fromDegrees)||wind.fromDegrees<0||wind.fromDegrees>=360))throw Error('Invalid wind scenario');
 let sampled=0,measuredMiles=0,unknownMiles=0,maxBoundaryMeters=0,over200Miles=0,head=0,cross=0,windMiles=0;
 for(const l of legs){
  if(l.mode!=='paddle')continue;
  const candidates=[...network.waters.values()].filter(w=>w.evidenceId===l.evidenceId&&!w.artificialClip&&!w.clipBounds);
  const w=candidates.find(w=>w.compiled.inside(w.projection.forward(ll(l.geometry[0])))&&w.compiled.inside(w.projection.forward(ll(l.geometry.at(-1)))));
  for(let i=1;i<l.geometry.length;i++){
   const a=l.geometry[i-1],b=l.geometry[i],miles=distanceMiles(ll(a),ll(b)),n=Math.max(1,Math.ceil(miles*1609.344/sampleMeters));
   if(wind&&miles>0){const angle=(bearing(a,b)-wind.fromDegrees)*rad;head+=Math.max(0,Math.cos(angle))*wind.speedMph*miles;cross+=Math.abs(Math.sin(angle))*wind.speedMph*miles;windMiles+=miles;}
   if(!w||sampled+n>maxSamples){unknownMiles+=miles;continue;}
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],d=w.compiled.shore(w.projection.forward(ll(p)));
    sampled++;maxBoundaryMeters=Math.max(maxBoundaryMeters,d);
    if(d>200)over200Miles+=miles/n;
   }
   measuredMiles+=miles;
  }
 }
 return {sampled,measuredMiles,unknownMiles,maxSampledBoundaryMeters:sampled?maxBoundaryMeters:null,milesBeyond200m:sampled?over200Miles:null,coverage:unknownMiles>1e-8?'partial':sampled?'sampled':'unavailable',wind:wind?{...wind,basis:'visitor-entered scenario, not forecast',meanHeadwindComponentMph:windMiles?head/windMiles:null,meanCrosswindComponentMph:windMiles?cross/windMiles:null}:null,notice:'Sampled distance to mapped water boundary, not a safety rating. No wave, fetch, landing, shelter or current-weather assessment.'};
}
export function compareExpeditionRoutes(network,from,to,{prefs={},waterOptions={},wind=null,maxTotalSearches=96,sameWaterOnly=false}={}){
 if(sameWaterOnly&&network.point(from).waterId!==network.point(to).waterId)return {status:'select-portage',revision:network.revision,results:[]};
 if(!Number.isInteger(maxTotalSearches)||maxTotalSearches<3||maxTotalSearches>128)throw Error('Invalid comparison search budget');
 const variants=[{id:'shoreline',label:'Shoreline preference',objective:'effort',shoreWeight:1.5},{id:'distance',label:'Distance priority',objective:'distance',shoreWeight:0},{id:'carry',label:'Carry effort priority',objective:'carry',shoreWeight:1.5}];
 // A live inland sketch compares only the two meaningful water strategies.
 if(network.sketch&&sameWaterOnly){
  const water=network.waters.get(from.waterId);
  if(water.waterBodyId==='lake-superior'||water.artificialClip||water.clipBounds)return {status:'inland-only',revision:network.revision,results:[]};
  variants.pop();
 }
 const results=[],seen=new Map();let searches=0;
 for(let i=0;i<variants.length;i++){
  const v=variants[i],budget=Math.floor((maxTotalSearches-searches)/(variants.length-i));
  if(budget<1){results.push({...v,status:'budget-exceeded'});continue;}
  const r=expeditionRoute(network,from,to,{prefs,objective:v.objective,waterOptions:{...waterOptions,shoreWeight:v.shoreWeight},maxSearches:Math.min(48,budget),avoidPortages:sameWaterOnly?[...network.ports.keys()]:[]});
  searches+=r.searches??0;
  if(r.status!=='ok'){results.push({...v,status:r.status});continue;}
  if(network.sketch&&v.id==='shoreline')for(const l of r.legs)l.preference='shoreline';
  const fingerprint=JSON.stringify(r.legs.map(l=>[l.mode,l.officialPortageId??null,l.geometry]));
  const duplicateOf=seen.get(fingerprint)??null;if(!duplicateOf)seen.set(fingerprint,v.id);
  results.push({...v,status:'ok',duplicateOf,coverage:r.coverage,route:r,exposure:exposureSummary(network,r.legs,{wind})});
 }
 return {status:'ok',revision:network.revision,results,searches,notice:'Comparison of evaluated route strategies; not proof of global optimality or safe travel.'};
}
