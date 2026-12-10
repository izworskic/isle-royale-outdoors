import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
const source='https://raw.githubusercontent.com/izworskic/isle-royale-outdoors/72f6036e806647d6ecd6f0c1b56b12983df5724a/phase10-review-package.zip';
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function stageCoastalPreview(root='public'){
 const dir=await mkdtemp(path.join(tmpdir(),'isro-coastal-preview-'));
 try{
  const response=await fetch(source,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error('Pinned review package unavailable: '+response.status);
  const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length!==13848409||hash(bytes)!=='f82c977ff63492e931ba9ac35e01ebf26653769c351a8bc934f1ef14db873fdc')throw Error('Pinned review package integrity mismatch');
  const archive=path.join(dir,'review.zip');await writeFile(archive,bytes);
  const dest=path.join(root,'isle-royale-map','expedition-preview');
  for(const [member,name,sha] of [['four-region-candidate.json','coastal-preview-network.json','35fe72d0509935dde86d197fd12e564e3f27cac02fd26c672ca3bb2115d7d0e5'],['four-region-plan.json','coastal-preview-plan.json','cfe3352937668ca42146441afdb812b0d5fa69867d884ecdee98137361ed9b66']]){
   const payload=execFileSync('unzip',['-p',archive,'package/evidence/phase7/'+member],{maxBuffer:8000000});if(hash(payload)!==sha)throw Error('Candidate member hash mismatch: '+member);await writeFile(path.join(dest,name),payload);
  }
  console.log('Pinned candidate coastal preview staged; no geographic promotion.');
 }finally{await rm(dir,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve('scripts/stage-coastal-preview.mjs'))await stageCoastalPreview();
