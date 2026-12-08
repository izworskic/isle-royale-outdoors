const test=require('node:test'),assert=require('node:assert/strict');
const env=import('../public/assets/isle-royale-environment.mjs'),rules=import('../public/assets/isle-royale-access-rules.mjs');
const now=Date.parse('2027-07-01T12:00:00Z'),start='2027-07-01T12:00:00Z';
const series=(uom,value)=>({uom,values:[{validTime:start+'/PT3H',value}]});
const fixture=()=>({properties:{updateTime:'2027-07-01T11:00:00Z',validTimes:start+'/PT3H',windSpeed:series('wmoUnit:km_h-1',20),windGust:series('wmoUnit:km_h-1',30),windDirection:series('wmoUnit:degree_(angle)',270),waveHeight:series('wmoUnit:m',null)}});
test('NWS gridded values retain unknown waves and real forecast horizon',async()=>{
 const e=await env,s=e.gridForecast(fixture(),{region:'interior',now,hours:48});assert.equal(s.status,'forecast');assert.equal(s.periods.length,3);assert.equal(s.periods[0].windMph,12.4);assert.equal(s.periods[0].gustMph,18.6);assert.equal(s.periods[0].windFromDegrees,270);assert.equal(s.periods[0].waveHeightFt,null);
 assert.equal(e.forecastAt(s,'2027-07-01T14:30:00Z',{now}).status,'forecast');
 assert.equal(e.forecastAt(s,'2027-07-01T15:00:00Z',{now}).status,'outside-forecast');
 assert.equal(e.forecastAt(s,'2027-07-01T14:30:00Z',{now:now+14*3600000}).status,'unavailable');
 const bad=fixture();bad.properties.windSpeed.uom='unknown';bad.properties.waveHeight.values[0].value=1;const m=e.gridForecast(bad,{region:'marine',now});assert.equal(m.periods[0].windMph,null);assert.equal(m.periods[0].waveHeightFt,3.3);
});
test('source discovery is fixed-location and rejects non-NWS grid URLs',async()=>{
 const e=await env;let calls=[];
 const fetcher=async url=>{calls.push(url);return {ok:true,text:async()=>JSON.stringify(calls.length===1?{properties:{forecastGridData:'https://api.weather.gov/gridpoints/MQT/5,6'}}:fixture())};};
 const result=await e.fetchRegionalForecast('interior',{fetcher,now});assert.equal(result.status,'forecast');assert.equal(calls.length,2);assert.match(calls[0],/48.0673,-88.7132/);
 await assert.rejects(()=>e.fetchRegionalForecast('interior',{fetcher:async()=>({ok:true,text:async()=>JSON.stringify({properties:{forecastGridData:'https://example.com/grid'}})})}));
 const stale=fixture();stale.properties.updateTime='2027-06-29T12:00:00Z';assert.equal(e.gridForecast(stale,{region:'west',now}).status,'stale-or-invalid');
});
test('seasonal closure handles year boundary and does not imply legal access in summer',async()=>{
 const r=await rules;assert.deepEqual(r.screenIslandDates('2027-10-31','2027-11-02').closedDates,['2027-11-01','2027-11-02']);assert.deepEqual(r.screenIslandDates('2027-04-15','2027-04-16').closedDates,['2027-04-15']);
 assert.equal(r.screenIslandDates('2027-07-01','2027-07-07').status,'no-seasonal-conflict-detected');assert.throws(()=>r.screenIslandDates('2027-02-30','2027-03-01'));
});
