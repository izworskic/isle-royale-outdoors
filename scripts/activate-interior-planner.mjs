import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {interiorReleasePin} from '../public/isle-royale-map/expedition-preview/interior-release-pin.mjs';
import {interiorReleaseScopeError} from '../public/isle-royale-map/expedition-preview/interior-release.mjs';
import {compilePaddleNetwork} from '../public/assets/isle-royale-paddle-network.mjs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function activateInteriorPlanner(root){
 if(interiorReleasePin===null)return false;
 const preview=path.join(root,'isle-royale-map','expedition-preview'),dest=path.join(root,'isle-royale-map','expedition');
 const files=['interior-release-network.json','interior-geography-receipt.json'];
 const [data,receipt]=await Promise.all(files.map(f=>readFile(path.join(preview,f))));
 if(hash(data)!==interiorReleasePin.networkSha256||hash(receipt)!==interiorReleasePin.receiptSha256)throw Error('Interior activation data or geography receipt pin mismatch');
 const approval=JSON.parse(receipt),bundle=JSON.parse(data);
 if(approval.decision!=='accept-planning-estimate'||approval.navigationGrade!==false||!approval.reviewer||!approval.reviewUrl||approval.sourceSha256!=='7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a'||bundle.revision!==interiorReleasePin.revision||bundle.reviewReceipt!==interiorReleasePin.receiptSha256)throw Error('Incomplete independent geographic decision');
 const approved=new Set(approval.acceptedIds);
 if([...bundle.water,...bundle.portages.flatMap(p=>[p,p.entry,p.exit]),...bundle.places].some(r=>!approved.has(r.id??r.officialPortageId)||r.reviewReceipt!==interiorReleasePin.receiptSha256))throw Error('Release contains unapproved geography');
 const scopeError=interiorReleaseScopeError(bundle);if(scopeError)throw Error(scopeError);
 const official=JSON.parse(await readFile(path.join(root,'isle-royale-map','data','official-portages-2026.json'),'utf8'));
 compilePaddleNetwork(bundle,official,{planning:true});
 const allow=['planner.mjs','workspace-design.css','planning-symbols.mjs','access-symbols.mjs','atlas-landmarks.mjs','atlas-reference.json','cartography.mjs','interior-release.mjs','interior-release-pin.mjs',...files];
 for(const file of allow)await copyFile(path.join(preview,file),path.join(dest,file));
 let js=await readFile(path.join(dest,'planner.mjs'),'utf8');
 // Never ship the candidate loader dependency. Public mode is fixed, not selected by query parameters.
 js=js.replace("import {readOwnerReviewNetwork} from './owner-review-network.mjs';","").replace("const publicMode=location.pathname.includes('/expedition/')&&!location.pathname.includes('/expedition-preview/');","const publicMode=true;");
 await writeFile(path.join(dest,'planner.mjs'),js);
 let html=await readFile(path.join(preview,'planner.html'),'utf8');
 html=html.replace('Isle Royale | Canoe expedition planner preview','Isle Royale | Canoe expedition planner').replace('This development preview is not publicly released.','Interior coverage is limited. Confirm actual landings and park rules.').replace('id="network-panel" open','id="network-panel" hidden').replace('Load the reviewed geographic network to begin.','Loading independently accepted planning geography…');
 await writeFile(path.join(dest,'index.html'),html);
 return true;
}
