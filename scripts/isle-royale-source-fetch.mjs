// Acquisition-only policy. Never substitutes stale data for a live source.
import {setTimeout as delay} from 'node:timers/promises';
const retryable=new Set([408,429,500,502,503,504]);
export function createSourceClient({fetcher=fetch,sleep=delay,now=Date.now,logger=console.warn,minimumInterval=750,maxRetryDelay=60000,baseDelay=2000}={}){
 const queues=new Map(),notBefore=new Map(),inflight=new Map(),completed=new Map();
 function enqueue(origin,task){
  const prior=queues.get(origin)??Promise.resolve();
  const next=prior.catch(()=>{}).then(task);
  queues.set(origin,next.catch(()=>{}));return next;
 }
 async function request(url,{timeout=30000,attempts=3,kind='json',maxBytes=15000000}={}){
  if(!Number.isInteger(attempts)||attempts<1||attempts>4)throw Error('Invalid source retry budget');
  const origin=new URL(url).origin;
  return enqueue(origin,async()=>{
   for(let attempt=0;attempt<attempts;attempt++){
    const wait=(notBefore.get(origin)??0)-now();
    if(wait>maxRetryDelay)throw Error('Source cooldown exceeds bounded acquisition budget');
    if(wait>0)await sleep(wait);
    let response,err;
    try{response=await fetcher(url,{signal:AbortSignal.timeout(timeout)});}
    catch(e){err=e;}
    if(response?.ok){
     notBefore.set(origin,now()+minimumInterval);
     try{
      const bytes=Buffer.from(await response.arrayBuffer());
      if(!bytes.length||bytes.length>maxBytes)throw Error('Source size limit exceeded');
      if(kind==='bytes')return bytes;
      const data=JSON.parse(bytes.toString('utf8'));
      if(data.error){const code=Number(data.error.code);if(retryable.has(code)){err=Object.assign(Error('Source error '+code),{status:code});}else throw Error('Source error '+String(data.error.code)+' '+String(data.error.message).slice(0,200));}
      else if(data.exceededTransferLimit||data.properties?.exceededTransferLimit)throw Error('Source query incomplete');
      else return data;
     }catch(e){if(!err&&e.name!=='TimeoutError'&&e.name!=='AbortError'&&!(e instanceof TypeError))throw e;err=err??e;}
    }
    const status=err?.status??response?.status;
    if(response&&!response.ok&&!retryable.has(status))throw Error('Source HTTP '+status);
    if(!err)err=Error('Source HTTP '+status);
    if(response?.body&&!response.bodyUsed)await response.body.cancel().catch(()=>{});
    const retryAfter=response?.headers?.get('retry-after');
    const specified=retryAfter==null?0:/^\d+(?:\.\d+)?$/.test(retryAfter)?Number(retryAfter)*1000:Math.max(0,Date.parse(retryAfter)-now());
    const backoff=Math.max(minimumInterval,baseDelay*2**attempt,Number.isFinite(specified)?specified:0);
    notBefore.set(origin,now()+backoff);
    if(attempt===attempts-1||backoff>maxRetryDelay)throw Error(err.message+(backoff>maxRetryDelay?' (Retry-After exceeds retry budget)':''));
    logger('Retrying '+origin+' after '+backoff+' ms: '+err.message);
   }
   throw Error('Source attempts exhausted');
  });
 }
 async function get(url,options={}){
  // Reuse only successfully acquired identical requests within this process.
  // Every workflow starts with an empty cache; no retained data can pass the live gate.
  const key=JSON.stringify([url,options.kind??'json',options.maxBytes??15000000]);
  if(completed.has(key))return options.kind==='bytes'?Buffer.from(completed.get(key)):structuredClone(completed.get(key));
  if(!inflight.has(key))inflight.set(key,request(url,options).then(v=>{completed.set(key,v);return v;}).finally(()=>inflight.delete(key)));
  const value=await inflight.get(key);
  return options.kind==='bytes'?Buffer.from(value):structuredClone(value);
 }
 return {getJSON:(url,options)=>get(url,options),getBytes:(url,options)=>get(url,{...options,kind:'bytes'})};
}
const client=createSourceClient();
export const getSourceJSON=client.getJSON;
export const getSourceBytes=client.getBytes;
