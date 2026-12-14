const assets={
 'coastal-preview-network.json':'35fe72d0509935dde86d197fd12e564e3f27cac02fd26c672ca3bb2115d7d0e5',
 'coastal-preview-plan.json':'cfe3352937668ca42146441afdb812b0d5fa69867d884ecdee98137361ed9b66'
};
export async function readCoastalPreview(fetcher=fetch){
 const load=async name=>{const r=await fetcher(new URL(name,import.meta.url),{cache:'no-store'});if(!r.ok)throw Error('Pinned candidate asset unavailable');const bytes=await r.arrayBuffer();if(bytes.byteLength>8000000)throw Error('Unexpected candidate asset size');const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==assets[name])throw Error('Candidate evidence integrity mismatch');return JSON.parse(new TextDecoder().decode(bytes));};
 const [bundle,plan]=await Promise.all(Object.keys(assets).map(load));if(bundle.review!=='candidate-only'||bundle.purpose!=='geographic-rehearsal-not-release'||bundle.revision!=='phase9-four-region-candidate'||plan.stops?.length!==4)throw Error('Unexpected candidate scope');return {bundle,plan};
}
