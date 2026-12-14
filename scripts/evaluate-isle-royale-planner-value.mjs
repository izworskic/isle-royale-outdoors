// Read-only priority/acceptance evaluator. This never modifies the UI or evidence.
// Usage: node scripts/evaluate-isle-royale-planner-value.mjs [--input path] [--check]
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const states=new Set(['pass','fail','unknown']);
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
function ensure(condition,message){if(!condition)throw Error('Invalid planner value specification: '+message);}
export function evaluatePlannerValue(spec){
 ensure(spec&&typeof spec==='object'&&spec.schemaVersion===1,'schemaVersion must be 1');
 ensure(Array.isArray(spec.dimensions)&&spec.dimensions.length===5,'five dimension tracks required');
 ensure(Array.isArray(spec.hardVetoes)&&spec.hardVetoes.length>0,'hard vetoes required');
 const keys=new Set(),checkIds=new Set();
 let totalWeight=0;
 const ranked=spec.dimensions.map(d=>{
  ensure(typeof d.key==='string'&&!keys.has(d.key),'unique track key');keys.add(d.key);
  ensure(Number.isInteger(d.weight)&&d.weight>0&&d.weight<=100,'integer track weight for '+d.key);
  ensure(['P0','P1','P2'].includes(d.tier)&&Number.isInteger(d.order),'priority tier/order for '+d.key);
  ensure(Array.isArray(d.checks)&&d.checks.length>0,'checks required for '+d.key);
  let checksWeight=0,passed=0,unknown=0,failed=0;
  for(const c of d.checks){
   ensure(typeof c.id==='string'&&!checkIds.has(c.id),'unique check ID '+c.id);checkIds.add(c.id);
   ensure(Number.isInteger(c.weight)&&c.weight>0,'integer check weight '+c.id);
   ensure(states.has(c.state),'unknown check status '+c.id);
   ensure(Array.isArray(c.evidence),'evidence list required for '+c.id);
   ensure(c.state!=='pass'||c.evidence.length>0,'passing check without linked evidence '+c.id);
   checksWeight+=c.weight;
   if(c.state==='pass')passed+=c.weight;
   if(c.state==='unknown')unknown+=c.weight;
   if(c.state==='fail')failed+=c.weight;
  }
  ensure(checksWeight===100,'check weights sum to 100 for '+d.key);
  totalWeight+=d.weight;
  return {key:d.key,name:d.name,tier:d.tier,order:d.order,weight:d.weight,
   scoreFloor:passed,scoreCeiling:passed+unknown,failedWeight:failed,unknownWeight:unknown,
   checkStates:d.checks.map(c=>({id:c.id,state:c.state,weight:c.weight}))};
 });
 ensure(totalWeight===100,'track weights sum to 100');
 const expected=spec.phase1?.required;
 ensure(Array.isArray(expected)&&expected.length===2&&expected[0]==='campgroundSelection'&&expected[1]==='mobilePlanningOrder','campground then mobile P0 must remain fixed');
 const p0=ranked.filter(x=>x.tier==='P0').sort((a,b)=>a.order-b.order);
 ensure(p0.length===2&&p0.map(x=>x.key).join(',')===expected.join(',')&&p0.every((x,i)=>x.order===i+1),'exact ordered P0 tracks required');
 for(const v of spec.hardVetoes){
  ensure(typeof v.id==='string'&&['clear','triggered','unknown'].includes(v.status),'hard veto status '+v.id);
  ensure(v.status!=='clear'||Array.isArray(v.evidence)&&v.evidence.length>0,'clear veto must have evidence '+v.id);
 }
 const hardVetoes=spec.hardVetoes.filter(v=>v.status!=='clear').map(v=>({id:v.id,status:v.status}));
 const scoreFloor=round(ranked.reduce((sum,x)=>sum+x.weight*x.scoreFloor/100,0));
 const scoreCeiling=round(ranked.reduce((sum,x)=>sum+x.weight*x.scoreCeiling/100,0));
 const p0Failures=p0.flatMap(x=>x.checkStates.filter(c=>c.state!=='pass').map(c=>x.key+':'+c.id+'='+c.state));
 const phase1Ready=p0.every(x=>x.checkStates.every(c=>c.state==='pass')&&x.scoreFloor>=spec.phase1.eachAtLeast)&&!hardVetoes.length;
 const allKnown=ranked.every(x=>x.unknownWeight===0);
 const fullProductReady=phase1Ready&&allKnown&&scoreFloor>=spec.fullProduct.minimumWeightedScore;
 const priorityQueue=ranked.slice().sort((a,b)=>a.tier.localeCompare(b.tier)||a.order-b.order)
  .map(x=>({key:x.key,tier:x.tier,order:x.order,scoreRange:[x.scoreFloor,x.scoreCeiling],
   status:x.checkStates.every(c=>c.state==='pass')?'complete':x.tier==='P0'?'priority-blocker':'deferred'}));
 return {sourceHead:spec.sourceHead,asOf:spec.asOf,formula:spec.formula,
  scoreFloor,scoreCeiling,scoreMeaning:'Evidence-weighted scenario coverage, NOT a subjective UX rating. Unknown checks contribute to the ceiling only.',
  phase1Ready,fullProductReady,p0Failures,hardVetoes,priorityQueue,tracks:ranked};
}

async function main(){
 const args=process.argv.slice(2),pos=args.indexOf('--input');
 ensure(pos<0||!!args[pos+1],'--input needs a JSON file');
 const file=pos<0?new URL('../benchmarks/isle-royale-planner-value.json',import.meta.url):resolve(args[pos+1]);
 const report=evaluatePlannerValue(JSON.parse(await readFile(file,'utf8')));
 console.log(JSON.stringify(report,null,2));
 if(args.includes('--check')&&!report.phase1Ready)process.exitCode=1;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().catch(error=>{console.error(error.message);process.exitCode=2;});
}
