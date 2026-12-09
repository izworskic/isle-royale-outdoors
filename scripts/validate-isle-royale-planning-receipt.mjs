import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const hash=b=>createHash('sha256').update(b).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const norm=x=>String(x??'').trim().toLowerCase();
const unique=x=>new Set(x).size===x.length;
const evidence=x=>Array.isArray(x)&&x.length>0&&x.every(nonempty);
const sourceSha256='7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a';
const anchorIds=['p11-a','p11-b','p10-a','p10-b','p9-a','p9-b','p8-a','p8-b','p2-a','p2-b','p3-a','p3-b','p4-a','p4-b','p5-a','p5-b','west-chickenbone','richie-canoe','intermediate','wood','chippewa-area','arrival'];
const requiredExcludedIds=new Set(['p5-a','p5-b','p6-a','p6-b','chippewa-area','chippewa-harbor','lake-whittlesey-chippewa-harbor','chippewa-harbor-lake-richie']);
const allowedFeatureIds=new Set([
 'chickenbone-lake','intermediate-lake','lake-lesage','lake-livermore','lake-richie','lake-whittlesey','mccargoe-cove','siskiwit-lake',
 'siskiwit-lake-intermediate-lake','intermediate-lake-lake-richie','wood-lake-lake-whittlesey',
 'lake-richie-lake-lesage','lake-lesage-lake-livermore','lake-livermore-chickenbone-lake','chickenbone-lake-mccargoe-cove',
 'p11-a','p11-b','p10-a','p10-b','p9-a','p9-b','p8-a','p8-b','p2-a','p2-b','p3-a','p3-b','p4-a','p4-b',
 'arrival','west-chickenbone','richie-canoe','intermediate','wood'
]);
/**
 * Validate one independent corridor-level review receipt against the exact
 * source snapshot and implementation head. The 22 source anchors remain a
 * diagnostic inventory; they do not require 22 individually signed decisions.
 * This is structural preflight only and never publishes or promotes data.
 */
export function assessPlanningReceipt(receipt,{reportBytes,networkBytes,expectedHead,implementer,authenticatedReviewer,authenticatedSession}={}){
 const errors=[],need=(v,m)=>{if(!v)errors.push(m)};
 let report,network;
 try{report=JSON.parse(reportBytes);network=JSON.parse(networkBytes);}catch{return {status:'HOLD',errors:['Missing or unreadable source evidence']};}
 need(report.status==='candidate-five-day-rehearsal'&&report.acceptedLandings===0,'expected candidate report');
 need(network.purpose==='geographic-rehearsal-not-release'&&network.review==='candidate-only','expected isolated candidate network');
 need(sha(expectedHead)&&receipt?.implementationHead===expectedHead,'exact implementation head required');
 need(receipt?.schemaVersion===2&&receipt?.scope==='planning-estimates-not-navigation','planning receipt scope mismatch');
 need(receipt?.decision==='accept-planning-estimate'&&receipt.navigationGrade===false,'receipt must accept planning estimates only, never navigation-grade geography');
 need(receipt?.reportSha256===hash(reportBytes)&&receipt?.networkSha256===hash(networkBytes)&&receipt?.networkRevision===network.revision&&receipt?.sourceSha256===hash(networkBytes)&&receipt?.sourceSha256===sourceSha256,'source identity mismatch');
 const anchors=Array.isArray(report.anchors)?report.anchors:[];
 need(anchors.length===anchorIds.length&&unique(anchors.map(a=>a.id))&&anchorIds.every(id=>anchors.some(a=>a.id===id)),'source anchor inventory is incomplete or duplicated');
 const reviewer=receipt?.reviewer;
 need(nonempty(implementer)&&nonempty(authenticatedReviewer)&&nonempty(authenticatedSession)&&nonempty(reviewer?.name)&&norm(reviewer?.name)===norm(authenticatedReviewer)&&norm(reviewer?.name)!==norm(implementer)&&reviewer?.session===authenticatedSession&&reviewer?.independence==='INDEPENDENT'&&nonempty(reviewer?.role),'externally authenticated independent reviewer/session required');
 let validReviewUrl=false;
 try{const u=new URL(receipt?.reviewUrl);validReviewUrl=u.protocol==='https:'&&!u.username&&!u.password;}catch{}
 need(validReviewUrl,'independent review permalink must be HTTPS');
 need(evidence(receipt?.evidence)&&nonempty(receipt?.summary)&&nonempty(receipt?.limitations),'missing corridor evidence, summary or limitations');
 const acceptedIds=Array.isArray(receipt?.acceptedIds)?receipt.acceptedIds:[];
 const excludedIds=Array.isArray(receipt?.excludedIds)?receipt.excludedIds:[];
 need(Array.isArray(receipt?.acceptedIds)&&acceptedIds.length>0&&unique(acceptedIds)&&acceptedIds.every(id=>allowedFeatureIds.has(id)),'accepted feature IDs must be unique members of the approved interior allowlist');
 need(Array.isArray(receipt?.excludedIds)&&unique(excludedIds)&&[...requiredExcludedIds].every(id=>excludedIds.includes(id)),'explicit exclusions must include Chippewa Harbor and portage 5');
 need(acceptedIds.every(id=>!excludedIds.includes(id)),'a feature cannot be both accepted and excluded');
 return {status:errors.length?'HOLD':'STRUCTURALLY_COMPLETE',acceptedFeatureCount:acceptedIds.length,excludedFeatureIds:excludedIds,sourceAnchorInventory:anchors.length,errors,limitation:'One corridor-level independent review record; source anchors are retained for audit, not individually authenticated. Structural preflight only: verify cited evidence, connected route and owner experience acceptance separately. Never publishes or promotes geographic data.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [receiptPath,reportPath,networkPath,expectedHead,implementer,authenticatedReviewer,authenticatedSession]=process.argv.slice(2);
 if(!receiptPath||!reportPath||!networkPath||!expectedHead||!implementer||!authenticatedReviewer||!authenticatedSession){
  console.error('Usage: node scripts/validate-isle-royale-planning-receipt.mjs RECEIPT REPORT NETWORK EXPECTED_HEAD IMPLEMENTER AUTHENTICATED_REVIEWER AUTHENTICATED_SESSION');process.exitCode=1;
 }else{
  const [receiptBytes,reportBytes,networkBytes]=await Promise.all([receiptPath,reportPath,networkPath].map(p=>readFile(p)));
  const result=assessPlanningReceipt(JSON.parse(receiptBytes),{reportBytes,networkBytes,expectedHead,implementer,authenticatedReviewer,authenticatedSession});
  console.log(JSON.stringify(result,null,2));if(result.status!=='STRUCTURALLY_COMPLETE')process.exitCode=1;
 }
}
