import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const hash=b=>createHash('sha256').update(b).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const norm=x=>String(x??'').trim().toLowerCase();
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a.every((v,i)=>Number.isFinite(v)&&v===b[i]);
const ids=['p11-a','p11-b','p10-a','p10-b','p9-a','p9-b','p8-a','p8-b','p2-a','p2-b','p3-a','p3-b','p4-a','p4-b','p5-a','p5-b','west-chickenbone','richie-canoe','intermediate','wood','chippewa-area','arrival'];
const unique=x=>new Set(x).size===x.length;
const evidence=x=>Array.isArray(x)&&x.length>0&&x.every(nonempty);
const allowedBasis=new Set(['source-representation-offset','mapped-access-area-confirmed']);
/**
 * Verify receipt structure and source identity only. Authentication of reviewer,
 * independent session, evidence, and owner authority is external. This never
 * promotes a candidate to accepted runtime data or permits publication.
 */
export function assessPlanningReceipt(receipt,{reportBytes,networkBytes,expectedHead,implementer,authenticatedReviewer,authenticatedSession}={}){
 const errors=[],need=(v,m)=>{if(!v)errors.push(m)};
 let report,network;
 try{report=JSON.parse(reportBytes);network=JSON.parse(networkBytes);}catch{return {status:'HOLD',errors:['Missing or unreadable source evidence']};}
 need(report.status==='candidate-five-day-rehearsal'&&report.acceptedLandings===0,'expected candidate report');
 need(network.purpose==='geographic-rehearsal-not-release'&&network.review==='candidate-only','expected isolated candidate network');
 need(sha(expectedHead)&&receipt?.implementationHead===expectedHead,'exact implementation head required');
 need(receipt?.schemaVersion===1&&receipt?.scope==='planning-estimates-not-navigation','planning receipt scope mismatch');
 need(receipt?.reportSha256===hash(reportBytes)&&receipt?.networkSha256===hash(networkBytes)&&receipt?.networkRevision===network.revision,'source identity mismatch');
 const reviewer=receipt?.reviewer;
 need(nonempty(implementer)&&nonempty(authenticatedReviewer)&&nonempty(authenticatedSession)&&nonempty(reviewer?.name)&&norm(reviewer?.name)===norm(authenticatedReviewer)&&norm(reviewer?.name)!==norm(implementer)&&reviewer?.session===authenticatedSession&&reviewer?.independence==='INDEPENDENT'&&nonempty(reviewer?.role),'externally authenticated independent reviewer/session required');
 need(evidence(receipt?.evidence),'missing geographic source evidence');
 const anchors=Array.isArray(report.anchors)?report.anchors:[];
 need(anchors.length===ids.length&&unique(anchors.map(a=>a.id))&&ids.every(id=>anchors.some(a=>a.id===id)),'incomplete or duplicate pilot anchors');
 const rows=Array.isArray(receipt?.decisions)?receipt.decisions:[];
 need(rows.length===ids.length&&unique(rows.map(a=>a.id))&&ids.every(id=>rows.some(a=>a.id===id)),'complete unique anchor decisions required');
 let accepted=0;
 for(const a of anchors){
  const d=rows.find(x=>x.id===a.id);
  if(!d){errors.push(a.id+': missing decision');continue;}
  const before=errors.length;
  need(d.water===a.water&&same(d.reference,a.reference)&&same(d.approach,a.point)&&d.gapMeters===a.gapMeters,a.id+': changed anchor coordinates or gap');
  need(Number.isFinite(a.gapMeters)&&a.gapMeters>=0&&a.gapMeters<=60,a.id+': invalid candidate gap');
  need(d.decision==='accept-planning-estimate',a.id+': not accepted; full pilot cannot be released');
  need(allowedBasis.has(d.gapBasis)&&d.materialContradiction===false,a.id+': unresolved material conflict');
  need(d.gapTreatment==='omit-from-trace-and-distance'&&d.navigationGrade===false,a.id+': unsupported gap or navigation claim');
  need(nonempty(d.accessAuthority)&&nonempty(d.reason)&&nonempty(d.limitations)&&evidence(d.evidence),a.id+': missing substantive access reasoning or evidence');
  if(errors.length===before)accepted++;
 }
 return {status:errors.length?'HOLD':'STRUCTURALLY_COMPLETE',acceptedRows:accepted,totalRows:ids.length,errors,limitation:'Structural preflight only. Authenticate the reviewer, inspect underlying sources, and complete independent creative/engineering and production gates separately. Never publishes or promotes geographic data.'};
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
