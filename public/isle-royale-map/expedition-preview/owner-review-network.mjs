// Owner inspection only. Original source bytes are hash checked before this derived scope is built.
// The conflicting Chippewa pickup/connector is deliberately unavailable in the interactive demo.
// No geometry is modified, no review status is promoted, and the production build excludes this directory.
export const sourceSha256='7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a';
export const sourceBytes=274731;
export function interiorReviewScope(source){
 if(source?.revision!=='rehearsal-2ed40ff057936d79458d'||source.review!=='candidate-only'||source.purpose!=='geographic-rehearsal-not-release')throw Error('Unexpected owner-review source revision');
 const b=structuredClone(source);
 b.revision=source.revision+'-interior-review-v1';
 b.water=b.water.filter(w=>w.id!=='chippewa-harbor');
 const water=new Set(b.water.map(w=>w.id));
 b.portages=b.portages.filter(p=>water.has(p.entry.waterId)&&water.has(p.exit.waterId));
 b.places=b.places.filter(p=>water.has(p.waterId));
 const anchors=new Set([...b.places.map(p=>p.id),...b.portages.flatMap(p=>[p.entry.id,p.exit.id])]);
 if(b.precomputed)b.precomputed={...b.precomputed,networkRevision:b.revision,routes:b.precomputed.routes.filter(r=>anchors.has(r.from)&&anchors.has(r.to))};
 return b;
}
export async function readOwnerReviewNetwork(fetcher=fetch){
 const res=await fetcher('./interactive-rehearsal-network.json',{cache:'no-store'});
 if(!res.ok)throw Error('Rehearsal asset unavailable');
 const bytes=await res.arrayBuffer();
 if(bytes.byteLength!==sourceBytes)throw Error('Unexpected rehearsal size');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==sourceSha256)throw Error('Rehearsal integrity mismatch');
 return interiorReviewScope(JSON.parse(new TextDecoder().decode(bytes)));
}
