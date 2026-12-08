// Fixed public reference stations, not visitor route coordinates.
// NWS grid forecasts describe a grid cell, not a precise water crossing.
// https://www.weather.gov/documentation/services-web-api
export const regions=Object.freeze({west:{name:'Windigo area',lat:47.91,lon:-89.15},interior:{name:'Chickenbone Lake area',lat:48.0673,lon:-88.7132},east:{name:'Rock Harbor area',lat:48.1364,lon:-88.4959},marine:{name:'Lake Superior near Isle Royale',lat:48.14,lon:-88.62}});
const base='https://api.weather.gov';
const stamp=x=>typeof x==='string'&&/T.*(?:Z|[+-]\d\d:\d\d)$/.test(x)?Date.parse(x):NaN;
function interval(value){
 const [start,duration,...extra]=String(value??'').split('/');
 const m=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(duration??'');
 const t=stamp(start);
 if(extra.length||!m||!Number.isFinite(t))return null;
 const ms=(Number(m[1]??0)*86400+Number(m[2]??0)*3600+Number(m[3]??0)*60+Number(m[4]??0))*1000;
 return ms>0&&ms<=14*86400000?[t,t+ms]:null;
}
const units={windSpeed:{'wmoUnit:km_h-1':.621371,'wmoUnit:m_s-1':2.236936,'wmoUnit:kn':1.150779},windGust:{'wmoUnit:km_h-1':.621371,'wmoUnit:m_s-1':2.236936,'wmoUnit:kn':1.150779},windDirection:{'wmoUnit:degree_(angle)':1,'wmoUnit:degree':1},waveHeight:{'wmoUnit:m':3.28084}};
function readSeries(raw,key,time){
 const field=raw[key],factor=units[key][field?.uom];
 if(!factor||!Array.isArray(field.values)||field.values.length>1000)return null;
 const matches=field.values.filter(x=>{const r=interval(x.validTime);return r&&r[0]<=time&&time<r[1];});
 if(matches.length!==1||typeof matches[0].value!=='number'||!Number.isFinite(matches[0].value)||matches[0].value<0)return null;
 const v=matches[0].value*factor;if(key==='windDirection')return v<=360?v%360:null;
 return v<=(key==='waveHeight'?100:200)?Math.round(v*10)/10:null;
}
export function gridForecast(data,{region,gridURL,now=Date.now(),hours=48}={}){
 if(!regions[region]||!Number.isFinite(now)||!Number.isInteger(hours)||hours<1||hours>168)throw Error('Invalid forecast request');
 const p=data?.properties,issued=stamp(p?.updateTime),range=interval(p?.validTimes);
 const meta={region,location:regions[region],source:'NOAA/NWS grid forecast',sourceURL:gridURL,issuedAt:Number.isFinite(issued)?new Date(issued).toISOString():null,fetchedAt:new Date(now).toISOString(),forecastEnd:range?new Date(range[1]).toISOString():null};
 if(!range||!Number.isFinite(issued)||issued>now+300000||now-issued>12*3600000)return {...meta,status:'stale-or-invalid',periods:[]};
 const periods=[];
 const first=Math.ceil(Math.max(now,range[0])/3600000)*3600000;
 for(let i=0;i<hours&&first+i*3600000<range[1];i++){
  const t=first+i*3600000;
  periods.push({time:new Date(t).toISOString(),windMph:readSeries(p,'windSpeed',t),gustMph:readSeries(p,'windGust',t),windFromDegrees:readSeries(p,'windDirection',t),waveHeightFt:readSeries(p,'waveHeight',t)});
 }
 const usable=periods.some(x=>x.windMph!==null||x.waveHeightFt!==null);
 return {...meta,status:usable?'forecast':'unavailable',periods:usable?periods:[],notice:'Regional gridded forecasts only; missing values are unknown, not calm. Wave heights are not necessarily available for inland lakes. Check official marine forecasts and current conditions.'};
}
export async function fetchRegionalForecast(region,{fetcher=fetch,now=Date.now(),timeout=7000,hours=48}={}){
 const p=regions[region];if(!p)throw Error('Unknown forecast region');
 const signal=AbortSignal.timeout(timeout);
 async function json(url){
  const r=await fetcher(url,{signal,headers:{Accept:'application/geo+json','User-Agent':'IsleRoyaleExpeditionPlanner/1.0 (+https://chrisizworski.com/isle-royale-map/)'}});
  if(!r.ok)throw Error('NWS HTTP '+r.status);
  const s=await r.text();if(s.length>4000000)throw Error('NWS payload limit');
  return JSON.parse(s);
 }
 const point=await json(base+'/points/'+p.lat+','+p.lon),grid=point.properties?.forecastGridData;
 if(typeof grid!=='string'||!/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Z]{3}\/\d+,\d+$/.test(grid))throw Error('Invalid NWS grid location');
 return gridForecast(await json(grid),{region,gridURL:grid,now,hours});
}
export function forecastAt(snapshot,time,{now=Date.now()}={}){
 const t=typeof time==='number'?time:stamp(time),issued=stamp(snapshot?.issuedAt),end=stamp(snapshot?.forecastEnd);
 if(snapshot?.status!=='forecast'||!Number.isFinite(t)||!Number.isFinite(issued)||!Number.isFinite(end)||now-issued>12*3600000||issued>now+300000)return {status:'unavailable'};
 if(t<now||t>=end)return {status:'outside-forecast'};
 const period=snapshot.periods.find(p=>stamp(p.time)<=t&&t<stamp(p.time)+3600000);
 return period?{status:'forecast',period}:{status:'outside-forecast'};
}
