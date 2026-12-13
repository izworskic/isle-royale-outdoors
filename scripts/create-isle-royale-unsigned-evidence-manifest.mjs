import {createHash} from 'node:crypto';
import {appendFile,readFile,readdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const out='expedition-browser-evidence';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function filesBelow(dir,base=dir){const entries=await readdir(dir,{withFileTypes:true}),items=[];for(const entry of entries){const full=path.join(dir,entry.name);if(entry.isDirectory())items.push(...await filesBelow(full,base));else if(entry.isFile())items.push(path.relative(base,full).split(path.sep).join('/'));}return items.sort();}
async function shaFile(file){return hash(await readFile(file));}
const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const branch=process.env.GITHUB_HEAD_REF||process.env.GITHUB_REF_NAME||'release/planner-acceptance-20261211';
const sourceFiles=[
 'public/assets/isle-royale-expedition-brief.mjs','public/assets/isle-royale-expedition-decisions.mjs',
 'public/assets/isle-royale-expedition-worker.mjs','public/assets/isle-royale-field-notebook.mjs',
 'public/assets/isle-royale-paddle-network.mjs','public/assets/isle-royale-sketch-edit.mjs',
 'public/assets/isle-royale-trip-editor.mjs','public/isle-royale-map/expedition-preview/campground-details.mjs',
 'scripts/activate-interior-planner.mjs','tests/isle-royale-day-decisions.test.js',
 'public/isle-royale-map/expedition-preview/planner.html','public/isle-royale-map/expedition-preview/planner.mjs','public/isle-royale-map/expedition-preview/workspace-design.css','public/isle-royale-map/expedition-preview/planning-symbols.mjs','public/isle-royale-map/expedition-preview/atlas-landmarks.mjs','scripts/test-isle-royale-live-sketch-browser.mjs','scripts/test-isle-royale-expedition-browser.mjs','scripts/test-isle-royale-live-cartography.mjs','scripts/test-isle-royale-mixed-source-browser.mjs','scripts/test-isle-royale-four-region-browser.mjs','scripts/test-isle-royale-real-source-browser.mjs','scripts/render-isle-royale-pilot-evidence.mjs','tests/isle-royale-planner-syntax.test.js','scripts/create-isle-royale-unsigned-evidence-manifest.mjs','.github/workflows/isle-royale-expedition-browser.yml','docs/isle-royale-phase10-review/visual-iteration-20261211.md'];
const sourceHashes=Object.fromEntries(await Promise.all(sourceFiles.map(async file=>[file,await shaFile(file)])));
const artifactFiles=(await filesBelow(out)).filter(file=>!['unsigned-evidence-manifest.json','unsigned-evidence-manifest.sha256','SHA256SUMS'].includes(file));
const artifactHashes=Object.fromEntries(await Promise.all(artifactFiles.map(async file=>[file,await shaFile(path.join(out,file))])));
const results=JSON.parse(await readFile(path.join(out,'live-sketch-results.json'),'utf8'));
const viewportWidths=[360,390,768,1440];
const viewportEvidence=Object.fromEntries(viewportWidths.map(width=>{const file='live-sketch-viewport-'+width+'.png';return [String(width),{file,sha256:artifactHashes[file]??null}];}));
const viewportComplete=viewportWidths.every(width=>viewportEvidence[String(width)].sha256);
const testComplete=Array.isArray(results)&&results.length===6&&results.every(result=>result.status==='pass')&&viewportComplete;
const manifest={schemaVersion:1,package:'PR #37 exact-head visual iteration evidence',status:testComplete?'UNSIGNED_EVIDENCE_READY_FOR_INDEPENDENT_REVIEW':'INCOMPLETE_EVIDENCE',implementationHead:head,branch,pullRequest:37,generatedAt:new Date().toISOString(),workflow:{runId:process.env.GITHUB_RUN_ID??null,runAttempt:process.env.GITHUB_RUN_ATTEMPT??null},visualIteration:{name:'Atlas expedition planning',scope:'camp estimates, day editing, effort, route preferences and offline notebook',geographyChanged:false,imagerySourceOrFallbackChanged:false},sourceHashes,artifactHashes,viewportEvidence,browserResults:results,imageryDisclosure:{historicalOpaquePercent:73.03073,coverageBasis:'earlier suggested circuit 50 m corridor',gapLegs:[1,2,3,4,5,6,7],customRouteCoverageClaim:false},geographicAcceptance:{status:'UNSIGNED_NOT_ACCEPTED',decision:null,acceptedPairs:[],acceptedPairCount:0,totalPairs:4,acceptedLandings:[],acceptedPortages:[],acceptedLandingCount:0,acceptedPortageCount:0},signer:{name:null,role:null,authenticatedSession:null,identityProof:null,signature:null,signedAt:null},reviewer:{name:null,role:null,authenticatedSession:null,identityProof:null,decision:null,permalink:null,signature:null,signedAt:null},decision:null,signature:null,ownerConfirmation:{name:null,confirmation:null,confirmedAt:null},requiredAfterThisGate:['independent P8/P9 signer review','Chris owner confirmation'],productionPin:null,navigationGrade:false};
if(manifest.signer.name!==null||manifest.signer.signature!==null||manifest.reviewer.name!==null||manifest.reviewer.decision!==null||manifest.reviewer.signature!==null||manifest.decision!==null||manifest.signature!==null||manifest.geographicAcceptance.decision!==null||manifest.geographicAcceptance.acceptedLandings.length!==0||manifest.geographicAcceptance.acceptedPortages.length!==0||manifest.geographicAcceptance.acceptedPairCount!==0||manifest.geographicAcceptance.totalPairs!==4)throw new Error('Unsigned manifest must keep all signer/reviewer/decision/signature fields null and all landing/portage acceptance empty (0/4).');
const json=JSON.stringify(manifest,null,2)+'\n';
await writeFile(path.join(out,'unsigned-evidence-manifest.json'),json);
const manifestHash=hash(Buffer.from(json));
await writeFile(path.join(out,'unsigned-evidence-manifest.sha256'),manifestHash+'  unsigned-evidence-manifest.json\n');
const summary='### Isle Royale PR #37 unsigned visual/geographic evidence\n- Exact implementation head: '+head+'\n- Manifest: '+out+'/unsigned-evidence-manifest.json\n- Manifest SHA-256: '+manifestHash+'\n- Evidence entries: '+artifactFiles.length+'; SHA-256 per entry recorded\n- Viewports: '+(testComplete?'360 / 390 / 768 / 1440 PASS':'INCOMPLETE')+'\n- Geographic receipt: unsigned; 0/4 pairs accepted; accepted landings/portages empty\n- Signer/reviewer/decision/signature fields: null\n';
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,summary);
console.log(JSON.stringify({head,manifestPath:out+'/unsigned-evidence-manifest.json',manifestSha256:manifestHash,viewportEvidence,artifactCount:artifactFiles.length,status:manifest.status},null,2));
if(!testComplete)process.exitCode=1;
