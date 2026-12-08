import {fetchRegionalForecast,regions} from '../public/assets/isle-royale-environment.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const dir='environment-evidence';await mkdir(dir,{recursive:true});
const results=await Promise.all(Object.keys(regions).map(async region=>{
 try{const forecast=await fetchRegionalForecast(region,{timeout:20000});await writeFile(dir+'/'+region+'.json',JSON.stringify(forecast,null,2));return {region,status:forecast.status,issuedAt:forecast.issuedAt,periods:forecast.periods.length,windHours:forecast.periods.filter(p=>p.windMph!==null).length,waveHours:forecast.periods.filter(p=>p.waveHeightFt!==null).length};}catch(e){return {region,status:'unavailable',error:e.message};}
}));
await writeFile(dir+'/receipt.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));if(!results.some(r=>r.status==='forecast'))process.exitCode=1;
