// Planning geometry only. Inputs are independently reviewed, projected metre polygons
// (outer ring, then island/land holes); never use a basemap screenshot or centroid as a mask.
// Every returned segment is checked against the original polygon boundaries.
const EPS=1e-8, distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const on=(a,b,p)=>Math.abs(cross(a,b,p))<EPS&&p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS;
function intersects(a,b,c,d){
 if(on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b))return true;
 return (cross(a,b,c)>0)!==(cross(a,b,d)>0)&&(cross(c,d,a)>0)!==(cross(c,d,b)>0);
}
function pointInRing(p,r){
 let inside=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const a=r[j],b=r[i];if(on(a,b,p))return false;
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
function pointSegment(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
 const t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;
 return distance(p,[a[0]+t*dx,a[1]+t*dy]);
}
// Bounding-volume hierarchy over the ORIGINAL edges. No coastline simplification or
// coarse occupancy grid is allowed to certify a route. Query cost counts tree visits
// and exact edge predicates, not the total number of edges in a large coastal mask.
function edgeTree(edges){
 const bounds=edges.reduce((v,e)=>[Math.min(v[0],e.box[0]),Math.min(v[1],e.box[1]),Math.max(v[2],e.box[2]),Math.max(v[3],e.box[3])],[Infinity,Infinity,-Infinity,-Infinity]);
 if(edges.length<=12)return {bounds,edges};
 const axis=bounds[2]-bounds[0]>=bounds[3]-bounds[1]?0:1;
 edges.sort((a,b)=>(a.box[axis]+a.box[axis+2])-(b.box[axis]+b.box[axis+2]));
 const half=edges.length>>1;
 return {bounds,left:edgeTree(edges.slice(0,half)),right:edgeTree(edges.slice(half))};
}
const overlaps=(a,b)=>a[0]<=b[2]+EPS&&a[2]>=b[0]-EPS&&a[1]<=b[3]+EPS&&a[3]>=b[1]-EPS;
const boxDistance=(p,b)=>Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));
function visit(tree,box,fn,spend){
 spend();if(!overlaps(tree.bounds,box))return false;
 if(tree.edges){for(const e of tree.edges){spend();if(overlaps(e.box,box)&&fn(e))return true;}return false;}
 return visit(tree.left,box,fn,spend)||visit(tree.right,box,fn,spend);
}
function nearest(tree,p,best,spend){
 spend();if(boxDistance(p,tree.bounds)>best)return best;
 if(tree.edges){for(const e of tree.edges){spend();if(boxDistance(p,e.box)<=best)best=Math.min(best,pointSegment(p,e.a,e.b));}return best;}
 const a=boxDistance(p,tree.left.bounds),b=boxDistance(p,tree.right.bounds);
 const first=a<=b?tree.left:tree.right,second=a<=b?tree.right:tree.left;
 return nearest(second,p,nearest(first,p,best,spend),spend);
}
const noop=()=>{};
export function compileWaterMask(input){
 if(Array.isArray(input?.polygons)&&input.rings!==undefined)throw Error('Ambiguous water-mask geometry');
 const source=Array.isArray(input?.polygons)?input.polygons:[{rings:input?.rings}];
 if(input?.schemaVersion!==1||input.units!=='meters'||typeof input.revision!=='string'||!input.revision||typeof input.evidenceId!=='string'||!input.evidenceId||!source.length||source.length>100)throw Error('Invalid water-mask contract');
 let count=0;
 const polygons=source.map((poly,index)=>{
  const rings=poly?.rings;
  if(!Array.isArray(rings)||rings.length<1||rings.length>400)throw Error('Invalid water polygon');
  return rings.map(r=>{
   if(!Array.isArray(r)||r.length<4||!r.every(valid)||distance(r[0],r.at(-1))!==0)throw Error('Invalid closed water ring');
   count+=r.length;if(count>50000)throw Error('Water-mask vertex budget exceeded');
   return r.slice(0,-1).map(p=>[...p]);
  });
 });
 const artificial=new Set();
 if(input.artificialEdges!==undefined){
  if(!Array.isArray(input.artificialEdges)||input.artificialEdges.length>50000)throw Error('Invalid artificial edge index');
  for(const ref of input.artificialEdges){
   if(!Array.isArray(ref)||ref.length!==3||!ref.every(Number.isInteger))throw Error('Invalid artificial edge reference');
   const [polygon,ring,edge]=ref;
   if(!polygons[polygon]||!polygons[polygon][ring]||edge<0||edge>=polygons[polygon][ring].length)throw Error('Artificial edge reference outside mask');
   const key=ref.join(':');if(artificial.has(key))throw Error('Duplicate artificial edge reference');artificial.add(key);
  }
 }
 const edges=polygons.flatMap((rings,polygon)=>rings.flatMap((r,ring)=>r.map((a,i)=>{
  const b=r[(i+1)%r.length],isArtificial=artificial.has([polygon,ring,i].join(':'));
  return {a,b,polygon,ring,artificial:isArtificial,box:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]};
 })));
 const outers=polygons.map(r=>r[0]),all=outers.flat();
 const bounds=[Math.min(...all.map(p=>p[0])),Math.min(...all.map(p=>p[1])),Math.max(...all.map(p=>p[0])),Math.max(...all.map(p=>p[1]))];
 const tree=edgeTree([...edges]),shoreEdges=edges.filter(e=>!e.artificial);
 if(!shoreEdges.length)throw Error('Water mask has no physical shoreline edges');
 const shoreTree=edgeTree([...shoreEdges]);
 const componentAt=(p,spend=noop)=>{
  if(!valid(p)||p[0]<bounds[0]||p[0]>bounds[2]||p[1]<bounds[1]||p[1]>bounds[3])return -1;
  const parity=new Map();
  const boundary=visit(tree,[p[0],p[1],bounds[2],p[1]],e=>{
   const {a,b,polygon,ring}=e;
   if(on(a,b,p))return true;
   if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]){
    let set=parity.get(polygon);if(!set){set=new Set();parity.set(polygon,set);}
    if(set.has(ring))set.delete(ring);else set.add(ring);
   }
   return false;
  },spend);
  if(boundary)return -1;
  for(const [polygon,set] of parity)if(set.has(0)&&set.size===1)return polygon;
  return -1;
 };
 const inside=(p,spend=noop)=>componentAt(p,spend)>=0;
 const clear=(a,b,spend=noop)=>inside(a,spend)&&inside(b,spend)&&!visit(tree,[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])],e=>intersects(a,b,e.a,e.b),spend);
 const shore=(p,spend=noop)=>nearest(shoreTree,p,Infinity,spend);
 const clearWithMargin=(a,b,margin,spend=noop)=>{
  if(!Number.isFinite(margin)||margin<0||margin>100)throw Error('Invalid modeled margin');
  if(!clear(a,b,spend))return false;
  if(!margin)return true;
  const box=[Math.min(a[0],b[0])-margin,Math.min(a[1],b[1])-margin,Math.max(a[0],b[0])+margin,Math.max(a[1],b[1])+margin];
  return !visit(shoreTree,box,e=>Math.min(pointSegment(a,e.a,e.b),pointSegment(b,e.a,e.b),pointSegment(e.a,a,b),pointSegment(e.b,a,b))<margin,spend);
 };
 return {revision:input.revision,evidenceId:input.evidenceId,bounds,inside,componentAt,clear,clearWithMargin,shore,edgeCount:edges.length,indexed:true,polygonCount:polygons.length,shoreEdgeCount:shoreEdges.length,artificialEdgeCount:artificial.size};
}
class Queue{
 constructor(){this.a=[];}
 push(item){let i=this.a.length;this.a.push(item);while(i){const p=(i-1)>>1;if(this.a[p].f<=item.f)break;this.a[i]=this.a[p];i=p;}this.a[i]=item;}
 pop(){const first=this.a[0],last=this.a.pop();if(this.a.length){let i=0;while(i*2+1<this.a.length){let c=i*2+1;if(c+1<this.a.length&&this.a[c+1].f<this.a[c].f)c++;if(this.a[c].f>=last.f)break;this.a[i]=this.a[c];i=c;}this.a[i]=last;}return first;}
}
// Grid search is bounded, runs in a worker, and validates continuous segments (not just cell centers).
// Shore preference is a soft planning cost, not a claim of safe navigation. No land-crossing fallback.
// Large coverage should be compiled into a spatially indexed multi-resolution graph offline.
export function shoreRoute(mask,start,end,{step=40,shoreWeight=1.5,preferredShore=80,maxExpanded=20000,maxChecks=20000000}={}){
 if(!valid(start)||!valid(end)||!Number.isFinite(step)||step<5||step>200||!Number.isFinite(shoreWeight)||shoreWeight<0||shoreWeight>10||!Number.isFinite(preferredShore)||preferredShore<0||preferredShore>1000||!Number.isInteger(maxExpanded)||maxExpanded<1||maxExpanded>100000||!Number.isInteger(maxChecks)||maxChecks<1||maxChecks>100000000)throw Error('Invalid shoreline route request');
 let checks=0;const spend=()=>{if(++checks>maxChecks)throw Error('budget');};
 const empty=status=>({status,geometry:[],meters:null,checks});
 try{
  const inside=p=>mask.inside(p,spend), clear=(a,b)=>mask.clear(a,b,spend), shore=p=>mask.shore(p,spend);
  if(!inside(start)||!inside(end))return empty('outside-water');
  if(distance(start,end)<EPS)return {status:'ok',geometry:[[...start]],meters:0,revision:mask.revision,checks};
  if(shoreWeight===0&&clear(start,end))return {status:'ok',geometry:[[...start],[...end]],meters:distance(start,end),revision:mask.revision,checks};
  const q=new Queue(),best=new Map(),prev=new Map(),points=new Map([['start',start],['end',end]]),settled=new Set(),cache=new Map();
  const [ox,oy]=mask.bounds;
  const grid=(i,j)=>[ox+i*step,oy+j*step],id=(i,j)=>i+','+j;
  function nearby(p){const x=Math.round((p[0]-ox)/step),y=Math.round((p[1]-oy)/step),out=[];for(let i=x-2;i<=x+2;i++)for(let j=y-2;j<=y+2;j++){const v=grid(i,j);if(distance(v,p)<=step*2.2)out.push([id(i,j),v]);}return out;}
  const startNeighbors=nearby(start),endNeighbors=new Set(nearby(end).map(([k])=>k));
  function isWater(k,p){if(!cache.has(k))cache.set(k,inside(p));return cache.get(k);}
  function push(k,p,from,base){
   if(settled.has(k)||!isWater(k,p)||!clear(points.get(from),p))return;
   const a=points.get(from),d=distance(a,p);if(d<EPS&&k!=='end')return;
   const midpoint=[(a[0]+p[0])/2,(a[1]+p[1])/2];
   const offshore=shoreWeight===0?0:Math.max(0,shore(midpoint)-preferredShore)/Math.max(1,preferredShore,step);
   const cost=base+d*(1+shoreWeight*Math.min(8,offshore));
   if(cost>=(best.get(k)??Infinity))return;
   points.set(k,p);best.set(k,cost);prev.set(k,from);q.push({k,g:cost,f:cost+distance(p,end)});
  }
  best.set('start',0);q.push({k:'start',g:0,f:distance(start,end)});
  while(q.a.length){
   const {k,g}=q.pop();if(settled.has(k)||best.get(k)!==g)continue;
   if(settled.size>=maxExpanded)return empty('budget-exceeded');settled.add(k);
   if(k==='end'){
    const geometry=[];let cursor=k;while(cursor){geometry.unshift([...points.get(cursor)]);cursor=prev.get(cursor);}
    let meters=0;for(let i=1;i<geometry.length;i++){if(!clear(geometry[i-1],geometry[i]))return empty('invalid-geometry');meters+=distance(geometry[i-1],geometry[i]);}
    return {status:'ok',geometry,meters,revision:mask.revision,expanded:settled.size,checks};
   }
   if(k==='start'){for(const [v,p] of startNeighbors)push(v,p,k,g);if(distance(start,end)<=step*2.2)push('end',end,k,g);}
   else{
    const [i,j]=k.split(',').map(Number);
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)if(x||y)push(id(i+x,j+y),grid(i+x,j+y),k,g);
    if(endNeighbors.has(k))push('end',end,k,g);
   }
  }
  return empty('no-water-path-at-resolution');
 }catch(e){if(e.message==='budget')return empty('budget-exceeded');throw e;}
}
