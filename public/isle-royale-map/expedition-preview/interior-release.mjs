import {interiorReleasePin} from './interior-release-pin.mjs';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
const EXCLUDED_PORTAGE_IDS=new Set(['lake-whittlesey-chippewa-harbor','chippewa-harbor-lake-richie']);
const ALLOWED_WATER_IDS=new Set(['chickenbone-lake','intermediate-lake','lake-lesage','lake-livermore','lake-richie','lake-whittlesey','mccargoe-cove','siskiwit-lake']);
const ALLOWED_PLACE_IDS=new Set(['arrival','west-chickenbone','richie-canoe','intermediate','wood']);
const ALLOWED_PORTAGE_IDS=new Set([
 'siskiwit-lake-intermediate-lake',
 'intermediate-lake-lake-richie',
 'wood-lake-lake-whittlesey',
 'lake-richie-lake-lesage',
 'lake-lesage-lake-livermore',
 'lake-livermore-chickenbone-lake',
 'chickenbone-lake-mccargoe-cove'
]);
const EXCLUDED_ANCHOR_IDS=new Set(['p5-a','p5-b','p6-a','p6-b']);
const EXCLUDED_FEATURE_IDS=new Set(['p5-a','p5-b','p6-a','p6-b','chippewa-area','chippewa-harbor','lake-whittlesey-chippewa-harbor','chippewa-harbor-lake-richie']);
const sha40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const SOURCE_SHA256='7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a';
export function interiorReceiptError(receipt,pin){
 const reviewer=receipt?.reviewer;
 let validReviewUrl=false;
 try{const u=new URL(receipt?.reviewUrl);validReviewUrl=u.protocol==='https:'&&!u.username&&!u.password;}catch{}
 if(!sha40(pin?.implementationHead)||receipt?.implementationHead!==pin.implementationHead)return 'Geographic receipt does not match the pinned implementation head';
 if(receipt?.decision!=='accept-planning-estimate'||receipt.navigationGrade!==false||receipt.sourceSha256!==SOURCE_SHA256)return 'Geographic receipt decision or source provenance is invalid';
 if(!nonempty(reviewer?.name)||!nonempty(reviewer?.role)||!nonempty(reviewer?.session)||reviewer?.independence!=='INDEPENDENT'||!validReviewUrl)return 'Geographic receipt lacks an independently identified reviewer and review record';
 if(!Array.isArray(receipt?.evidence)||!receipt.evidence.length||!receipt.evidence.every(nonempty)||!nonempty(receipt?.summary)||!nonempty(receipt?.limitations))return 'Geographic receipt lacks source evidence or review limitations';
 if(!Array.isArray(receipt?.acceptedIds)||!receipt.acceptedIds.length||new Set(receipt.acceptedIds).size!==receipt.acceptedIds.length||!receipt.acceptedIds.every(nonempty))return 'Geographic receipt accepted feature list is invalid';
 if(!Array.isArray(receipt?.excludedIds)||new Set(receipt.excludedIds).size!==receipt.excludedIds.length||![...EXCLUDED_FEATURE_IDS].every(id=>receipt.excludedIds.includes(id)))return 'Geographic receipt must explicitly exclude Chippewa Harbor and portage 5/6';
 if(receipt.acceptedIds.some(id=>EXCLUDED_FEATURE_IDS.has(id)||receipt.excludedIds.includes(id)))return 'Geographic receipt accepts a feature that it also excludes or that is excluded from this release';
 return null;
}
export function interiorApprovalRecordsError(bundle,receipt,pin){
 if(!bundle||!Array.isArray(bundle.water)||!Array.isArray(bundle.portages)||!Array.isArray(bundle.places))return 'Interior release feature inventory is incomplete';
 const approved=new Set(Array.isArray(receipt?.acceptedIds)?receipt.acceptedIds:[]);
 const records=[
  ...bundle.water.map(record=>({id:record?.id,record})),
  ...bundle.portages.flatMap(record=>[
   {id:record?.officialPortageId,record},
   {id:record?.entry?.id,record:record?.entry},
   {id:record?.exit?.id,record:record?.exit}
  ]),
  ...bundle.places.map(record=>({id:record?.id,record}))
 ];
 if(records.some(({id,record})=>!nonempty(id)||!approved.has(id)||record?.review!=='accepted-planning'||record?.reviewReceipt!==pin?.receiptSha256))return 'Release contains a feature or official portage connector not explicitly approved by the pinned receipt';
 return null;
}
export function interiorReleaseScopeError(bundle){
 if(!bundle||!Array.isArray(bundle.water)||!Array.isArray(bundle.portages)||!Array.isArray(bundle.places))return 'Interior release feature inventory is incomplete';
 const waterExcluded=bundle.water.some(w=>w?.id==='chippewa-harbor'||/chippewa harbor/i.test(w?.name??''));
 const placeExcluded=bundle.places.some(p=>p?.id==='chippewa-area'||/chippewa harbor/i.test(p?.name??''));
 const portageExcluded=bundle.portages.some(p=>EXCLUDED_PORTAGE_IDS.has(p?.officialPortageId)||[p?.id,p?.entry?.id,p?.exit?.id].some(id=>EXCLUDED_ANCHOR_IDS.has(id)));
 if(waterExcluded||placeExcluded||portageExcluded)return 'Release includes excluded Chippewa Harbor or its portage 5/6 connections';
 if(bundle.water.length<2||bundle.portages.length<1)return 'Interior release must contain a connected water-and-portage corridor';
 const waterIds=new Set(bundle.water.map(w=>w?.id));
 if(waterIds.size!==bundle.water.length||[...waterIds].some(id=>!nonempty(id)))return 'Interior release has missing or duplicate waterbody identities';
 if([...waterIds].some(id=>!ALLOWED_WATER_IDS.has(id)))return 'Interior release includes a waterbody outside the approved corridor allowlist';
 if(bundle.places.some(place=>!ALLOWED_PLACE_IDS.has(place?.id)))return 'Interior release includes a place outside the approved stop allowlist';
 const graph=new Map([...waterIds].map(id=>[id,new Set()]));
 for(const portage of bundle.portages){
  if(!ALLOWED_PORTAGE_IDS.has(portage?.officialPortageId))return 'Release includes an unsupported portage connector';
  const from=portage.entry?.waterId,to=portage.exit?.waterId;
  if(!graph.has(from)||!graph.has(to)||from===to)return 'Interior portage references an unsupported waterbody transition';
  graph.get(from).add(to);graph.get(to).add(from);
 }
 const pending=[waterIds.values().next().value],connected=new Set(pending);
 while(pending.length){for(const next of graph.get(pending.pop())??[])if(!connected.has(next)){connected.add(next);pending.push(next);}}
 if(connected.size!==waterIds.size)return 'Interior release contains disconnected waterbody components';
 if(bundle.places.some(place=>!waterIds.has(place?.waterId)))return 'Interior place is not attached to the accepted water network';
 if(!bundle.places.some(place=>place?.kind==='campground'&&place.overnight===true))return 'Interior release lacks an accepted overnight campground';
 return null;
}
export async function loadInteriorRelease(pin=interiorReleasePin,{fetcher=fetch}={}){
 if(!sha(pin?.networkSha256)||!sha(pin?.receiptSha256)||!sha40(pin?.implementationHead)||typeof pin.revision!=='string')throw Error('Interior planning geography is not independently accepted yet');
 const read=async(name,expected,max)=>{
  const res=await fetcher('./'+name,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!res.ok||res.redirected)throw Error('Accepted planning asset unavailable');
  const bytes=await res.arrayBuffer();
  if(!bytes.byteLength||bytes.byteLength>max||await digest(bytes)!==expected)throw Error('Accepted planning asset integrity mismatch');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 };
 const [bundle,receipt]=await Promise.all([read('interior-release-network.json',pin.networkSha256,1500000),read('interior-geography-receipt.json',pin.receiptSha256,200000)]);
 const receiptError=interiorReceiptError(receipt,pin);if(receiptError)throw Error(receiptError);
 if(bundle.purpose!=='accepted-planning-not-navigation'||bundle.review!=='accepted-planning'||bundle.revision!==pin.revision||bundle.reviewReceipt!==pin.receiptSha256)throw Error('Interior release tier or provenance mismatch');
 const approved=new Set(receipt.acceptedIds);
 const records=[...bundle.water,...bundle.portages.flatMap(p=>[p,p.entry,p.exit]),...bundle.places];
 if(records.some(r=>!approved.has(r.id??r.officialPortageId)||r.review!=='accepted-planning'||r.reviewReceipt!==pin.receiptSha256))throw Error('Unapproved geographic feature');
 const scopeError=interiorReleaseScopeError(bundle);if(scopeError)throw Error(scopeError);
 return bundle;
}
