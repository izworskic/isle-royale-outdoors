import {interiorReleasePin} from './interior-release-pin.mjs';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export async function loadInteriorRelease(pin=interiorReleasePin,{fetcher=fetch}={}){
 if(!sha(pin?.networkSha256)||!sha(pin?.receiptSha256)||typeof pin.revision!=='string')throw Error('Interior planning geography is not independently accepted yet');
 const read=async(name,expected,max)=>{
  const res=await fetcher('./'+name,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!res.ok||res.redirected)throw Error('Accepted planning asset unavailable');
  const bytes=await res.arrayBuffer();
  if(!bytes.byteLength||bytes.byteLength>max||await digest(bytes)!==expected)throw Error('Accepted planning asset integrity mismatch');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 };
 const [bundle,receipt]=await Promise.all([read('interior-release-network.json',pin.networkSha256,1500000),read('interior-geography-receipt.json',pin.receiptSha256,200000)]);
 if(bundle.purpose!=='accepted-planning-not-navigation'||bundle.review!=='accepted-planning'||bundle.revision!==pin.revision||bundle.reviewReceipt!==pin.receiptSha256||
    receipt.decision!=='accept-planning-estimate'||receipt.navigationGrade!==false||receipt.sourceSha256!=='7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a')throw Error('Interior release tier or provenance mismatch');
 const approved=new Set(receipt.acceptedIds);
 const records=[...bundle.water,...bundle.portages.flatMap(p=>[p,p.entry,p.exit]),...bundle.places];
 if(records.some(r=>!approved.has(r.id??r.officialPortageId)||r.review!=='accepted-planning'||r.reviewReceipt!==pin.receiptSha256))throw Error('Unapproved geographic feature');
 if(bundle.water.some(w=>w.id==='chippewa-harbor')||bundle.places.some(p=>p.id==='chippewa-area'))throw Error('Excluded Chippewa connection in release');
 return bundle;
}
