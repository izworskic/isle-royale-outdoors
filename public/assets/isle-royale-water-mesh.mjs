// A bounded graph of offline-generated interior nodes and shared triangle portals.
// Every graph edge is checked in the ORIGINAL runtime water mask. No mesh edge
// can authorize a land crossing. Input provenance and review remain separate.
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const pointSegmentDistance=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;if(!l)return d(p,a);const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l));return d(p,[a[0]+t*dx,a[1]+t*dy]);};
class Heap{
 constructor(){this.a=[];}
 push(x){let i=this.a.length;this.a.push(x);while(i){let p=(i-1)>>1;if(this.a[p].f<=x.f)break;this.a[i]=this.a[p];i=p;}this.a[i]=x;}
 pop(){let a=this.a,v=a[0],z=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].f<a[j].f)j++;if(a[j].f>=z.f)break;a[i]=a[j];i=j;}a[i]=z;}return v;}
}
export function compileWaterMesh(mask,artifact,project,{maxChecks=100000000}={}){
 if(artifact?.schemaVersion!==1||artifact.waterId!==mask.revision||!Array.isArray(artifact.nodes)||!Array.isArray(artifact.edges)||artifact.nodes.length<2||artifact.nodes.length>50000||artifact.edges.length>150000)throw Error('Invalid water mesh contract');
 const margin=artifact.modeledMarginMeters??0;if(!Number.isFinite(margin)||margin<0||margin>20)throw Error('Invalid mesh margin');
 const rawObstacles=artifact.obstacles??[];if(!Array.isArray(rawObstacles)||rawObstacles.length>5000)throw Error('Invalid mesh obstacle contract');
 const obstacles=rawObstacles.map(o=>{if(!o||!valid(o.center)||!Number.isFinite(o.radiusMeters)||o.radiusMeters<=0||o.radiusMeters>1000||typeof o.id!=='string'||!o.id||typeof o.layer!=='string'||!o.layer||typeof o.cell!=='string'||!o.cell)throw Error('Invalid chart obstacle');return {id:o.id,center:[...o.center],radiusMeters:o.radiusMeters,layer:o.layer,cell:o.cell,sourceDate:o.sourceDate??null,sourceReference:o.sourceReference??null};});
 let checks=0;const spend=()=>{if(++checks>maxChecks)throw Error('Mesh validation budget exceeded');};
 const nodes=artifact.nodes.map(p=>{if(!valid(p))throw Error('Invalid mesh point');const q=project(p);if(!mask.inside(q,spend))throw Error('Mesh point outside water');return q;});
 const blockedNode=nodes.map(p=>obstacles.some(o=>d(p,o.center)<=o.radiusMeters+margin));
 const adj=nodes.map(()=>[]),seen=new Set();let blockedEdges=0;
 for(const edge of artifact.edges){
  if(!Array.isArray(edge)||edge.length!==2||!edge.every(i=>Number.isInteger(i)&&i>=0&&i<nodes.length)||edge[0]===edge[1])throw Error('Invalid mesh edge');
  const [a,b]=edge,k=Math.min(a,b)+':'+Math.max(a,b);
  if(seen.has(k))throw Error('Duplicate mesh edge');seen.add(k);
  if(!mask.clearWithMargin(nodes[a],nodes[b],margin,spend))throw Error('Mesh edge crosses water boundary');
  if(blockedNode[a]||blockedNode[b]||obstacles.some(o=>pointSegmentDistance(o.center,nodes[a],nodes[b])<=o.radiusMeters+margin)){blockedEdges++;continue;}
  adj[a].push(b);adj[b].push(a);
 }
 return {nodes,adj,obstacles,blockedNode,blockedEdges,revision:mask.revision,checks,margin};
}
export function meshWaterRoute(mask,mesh,start,end,{shoreWeight=1.5,preferredShore=80,maxChecks=20000000,maxExpanded=20000,repairDisconnected=false}={}){
 if(mesh.revision!==mask.revision||!valid(start)||!valid(end)||!Number.isFinite(shoreWeight)||shoreWeight<0||shoreWeight>10||!Number.isFinite(preferredShore)||preferredShore<0||preferredShore>1000||!Number.isInteger(maxExpanded)||maxExpanded<1||maxExpanded>100000||!Number.isInteger(maxChecks)||maxChecks<1||maxChecks>100000000)throw Error('Invalid mesh route request');
 let checks=0;const spend=()=>{if(++checks>maxChecks)throw Error('budget');};
 const fail=status=>({status,geometry:[],meters:null,checks});
 try{
  if(!mask.inside(start,spend)||!mask.inside(end,spend))return fail('outside-water');
  const boundaryDistances=new Map();
  const shore=p=>{if(!boundaryDistances.has(p))boundaryDistances.set(p,mask.shore(p,spend));return boundaryDistances.get(p);};
  const clear=(a,b)=>mask.clearWithMargin(a,b,mesh.margin?Math.max(0,Math.min(mesh.margin,shore(a)-.01,shore(b)-.01)):0,spend)&&!(mesh.obstacles??[]).some(o=>pointSegmentDistance(o.center,a,b)<=o.radiusMeters+mesh.margin);
  const n=mesh.nodes.length,points=[...mesh.nodes,start,end],s=n,t=n+1;
  // The original mask must validate every arbitrary-click attachment. Limit
  // candidates and retain explicit incomplete-search status if none are visible.
  // Recovery is a bounded visibility search over existing nodes, not a new
  // water mask. A chart-blocked edge may only be replaced by an independently
  // checked line that avoids every retained obstacle and the original boundary.
  const components=new Int32Array(n).fill(-1),bins=new Map(),cell=400;
  const binKey=(x,y)=>x+':'+y;
  if(repairDisconnected){
   let group=0;
   for(let i=0;i<n;i++){
    if(mesh.blockedNode?.[i]||components[i]>=0)continue;
    const todo=[i];components[i]=group;
    while(todo.length){const k=todo.pop();for(const j of mesh.adj[k])if(components[j]<0){components[j]=group;todo.push(j);}}
    group++;
   }
   for(let i=0;i<n;i++)if(components[i]>=0){const p=mesh.nodes[i],key=binKey(Math.floor(p[0]/cell),Math.floor(p[1]/cell));if(!bins.has(key))bins.set(key,[]);bins.get(key).push(i);}
  }
  function recoveryNeighbors(i){
   if(!repairDisconnected||components[i]<0)return [];
   const p=points[i],x=Math.floor(p[0]/cell),y=Math.floor(p[1]/cell),near=[];
   for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const j of bins.get(binKey(x+dx,y+dy))??[]){
    spend();if(components[j]===components[i])continue;const dist=d(p,points[j]);if(dist<=cell)near.push({j,dist});
   }
   near.sort((a,b)=>a.dist-b.dist||a.j-b.j);
   const out=[],groups=new Set();
   for(const {j} of near.slice(0,32)){if(groups.has(components[j]))continue;if(clear(p,points[j])){out.push(j);groups.add(components[j]);if(out.length===4)break;}}
   return out;
  }
  function attach(p){
   const near=mesh.nodes.map((q,i)=>({i,d:d(p,q)})).sort((a,b)=>a.d-b.d||a.i-b.i).slice(0,repairDisconnected?512:128);
   const out=[],groups=new Map();
   for(const {i} of near){
    if(mesh.blockedNode?.[i])continue;
    const group=components[i];if(repairDisconnected&&(groups.get(group)??0)>=4)continue;
    if(clear(p,mesh.nodes[i])){out.push(i);groups.set(group,(groups.get(group)??0)+1);}
    if(out.length>=(repairDisconnected?48:12))break;
   }
   return out;
  }
  const a=attach(start),b=new Set(attach(end)),direct=clear(start,end);
  if(!direct&&(!a.length||!b.size))return fail('no-mesh-attachment');
  const q=new Heap(),best=new Map([[s,0]]),prev=new Map(),done=new Set();
  q.push({i:s,g:0,f:d(start,end)});
  const cost=(x,y)=>{const l=d(x,y);if(!shoreWeight)return l;const m=[(x[0]+y[0])/2,(x[1]+y[1])/2],off=Math.max(0,mask.shore(m,spend)-preferredShore)/Math.max(1,preferredShore);return l*(1+shoreWeight*Math.min(8,off));};
  while(q.a.length){
   const {i,g}=q.pop();if(done.has(i)||best.get(i)!==g)continue;
   if(done.size>=maxExpanded)return fail('budget-exceeded');done.add(i);
   if(i===t){
    const geometry=[];let k=t;while(k!==undefined){geometry.unshift([...points[k]]);k=prev.get(k);}
    // Triangle centroids/portals are connectivity scaffolding, not a paddle track.
    // Simplify through exact visibility, retaining the original path if the bounded
    // shortcut search is exhausted. For shoreline preference retain its estimated cost.
    const prefix=[0];for(let j=1;j<geometry.length;j++)prefix.push(prefix.at(-1)+cost(geometry[j-1],geometry[j]));
    const reduced=[geometry[0]];let cursor=0,attempts=0;
    while(cursor<geometry.length-1){
     if(attempts>=100000){reduced.push(...geometry.slice(cursor+1));break;}
     let chosen=cursor+1;
     for(let j=geometry.length-1;j>cursor+1;j--){
      if(++attempts>100000)break;
      if(shoreWeight&&cost(geometry[cursor],geometry[j])>prefix[j]-prefix[cursor]+1e-7)continue;
      if(clear(geometry[cursor],geometry[j])){chosen=j;break;}
     }
     reduced.push(geometry[chosen]);cursor=chosen;
    }
    let meters=0;for(let j=1;j<reduced.length;j++){if(!clear(reduced[j-1],reduced[j]))return fail('invalid-geometry');meters+=d(reduced[j-1],reduced[j]);}
    return {status:'ok',geometry:reduced,meters,revision:mask.revision,method:'mesh',checks,expanded:done.size,rawVertices:geometry.length,shortcutAttempts:attempts};
   }
   const next=i===s?[...a,...(direct?[t]:[])]:[...mesh.adj[i],...recoveryNeighbors(i),...(b.has(i)?[t]:[])];
   for(const j of next){if(done.has(j))continue;const v=g+cost(points[i],points[j]);if(v>=(best.get(j)??Infinity))continue;best.set(j,v);prev.set(j,i);q.push({i:j,g:v,f:v+d(points[j],end)});}
  }
  return fail('no-mesh-path');
 }catch(e){if(e.message==='budget')return fail('budget-exceeded');throw e;}
}
