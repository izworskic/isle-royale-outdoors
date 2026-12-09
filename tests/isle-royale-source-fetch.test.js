const test=require('node:test'),assert=require('node:assert/strict');
const mod=import('../scripts/isle-royale-source-fetch.mjs');
function response(status,body,headers={}){return new Response(JSON.stringify(body),{status,headers});}
test('429 honors Retry-After and does not re-fetch identical successful URL',async()=>{
 const {createSourceClient}=await mod;let clock=0,calls=0;const waits=[];
 const client=createSourceClient({fetcher:async()=>++calls===1?response(429,{}, {'Retry-After':'7'}):response(200,{features:[1]}),now:()=>clock,sleep:async ms=>{waits.push(ms);clock+=ms;},logger:()=>{}});
 assert.deepEqual(await client.getJSON('https://source.test/data'),{features:[1]});assert.deepEqual(waits,[7000]);
 assert.deepEqual(await client.getJSON('https://source.test/data'),{features:[1]});assert.equal(calls,2);
});
test('permanent errors fail closed and are not retried or cached',async()=>{
 const {createSourceClient}=await mod;let calls=0;
 const client=createSourceClient({fetcher:async()=>{calls++;return response(400,{});},logger:()=>{}});
 await assert.rejects(client.getJSON('https://source.test/data'),/HTTP 400/);assert.equal(calls,1);
});
test('timeouts and 504 retry, but exhaustion fails rather than using old data',async()=>{
 const {createSourceClient}=await mod;let clock=0,calls=0;const waits=[];
 const client=createSourceClient({fetcher:async()=>{calls++;if(calls===1)throw new DOMException('timeout','TimeoutError');return response(504,{});},now:()=>clock,sleep:async ms=>{waits.push(ms);clock+=ms;},logger:()=>{}});
 await assert.rejects(client.getJSON('https://source.test/data'),/HTTP 504/);assert.equal(calls,3);assert.deepEqual(waits,[2000,4000]);
});
test('over-budget Retry-After stops the source without sending another request',async()=>{
 const {createSourceClient}=await mod;let calls=0;
 const client=createSourceClient({fetcher:async()=>{calls++;return response(429,{}, {'Retry-After':'600'});},logger:()=>{}});
 await assert.rejects(client.getJSON('https://source.test/data'),/Retry-After exceeds/);await assert.rejects(client.getJSON('https://source.test/other'),/cooldown/);assert.equal(calls,1);
});
test('requests sharing an origin serialize; incomplete responses never succeed',async()=>{
 const {createSourceClient}=await mod;let active=0,max=0,clock=0;
 const client=createSourceClient({fetcher:async url=>{active++;max=Math.max(max,active);await Promise.resolve();active--;return response(200,url.endsWith('/bad')?{exceededTransferLimit:true}:{features:[]});},now:()=>clock,sleep:async ms=>{clock+=ms;},logger:()=>{}});
 await Promise.all([client.getJSON('https://source.test/one'),client.getJSON('https://source.test/two')]);assert.equal(max,1);
 await assert.rejects(client.getJSON('https://source.test/bad'),/incomplete/);
});
