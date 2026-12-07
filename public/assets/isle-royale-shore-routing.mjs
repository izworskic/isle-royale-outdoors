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
export function compileWaterMask(input){
 if(input?.schemaVersion!==1||input.units!=='meters'||typeof input.revision!=='string'||!input.revision||typeof input.evidenceId!=='string'||!input.evidenceId||!Array.isArray(input.rings)||input.rings.length<1||input.rings.length>400)throw Error('Invalid water-mask contract');
 let count=0;const rings=input.rings.map(r=>{
  if(!Array.isArray(r)||r.length<4||!r.every(valid)||distance(r[0],r.at(-1))!==0)throw Error('Invalid closed water ring');
  count+=r.length;if(count>50000)throw Error('Water-mask vertex budget exceeded');
  return r.slice(0,-1).map(p=>[...p]);
 });
 const edges=rings.flatMap(r=>r.map((a,i)=>[a,r[(i+1)%r.length]]));
 const outer=rings[0], bounds=[Math.min(...outer.map(p=>p[0])),Math.min(...outer.map(p=>p[1])),Math.max(...outer.map(p=>p[0])),Math.max(...outer.map(p=>p[1]))];
 const inside=p=>valid(p)&&pointInRing(p,outer)&&!rings.slice(1).some(r=>pointInRing(p,r))&&!edges.some(([a,b])=>on(a,b,p));
 const clear=(a,b)=>inside(a)&&inside(b)&&!edges.some(([c,d])=>intersects(a,b,c,d));
 const shore=p=>edges.reduce((v,[a,b])=>Math.min(v,pointSegment(p,a,b)),Infinity);
 return {revision:input.revision,evidenceId:input.evidenceId,bounds,inside,clear,shore,edgeCount:edges.length};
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
 let checks=0;const spend=(factor=1)=>{checks+=mask.edgeCount*factor;if(checks>maxChecks)throw Error('budget');};
 const empty=status=>({status,geometry:[],meters:null});
 try{
  const inside=p=>{spend(3);return mask.inside(p);}, clear=(a,b)=>{spend(7);return mask.clear(a,b);}, shore=p=>{spend();return mask.shore(p);};
  if(!inside(start)||!inside(end))return empty('outside-water');
  if(distance(start,end)<EPS)return {status:'ok',geometry:[[...start]],meters:0,revision:mask.revision};
  if(shoreWeight===0&&clear(start,end))return {status:'ok',geometry:[[...start],[...end]],meters:distance(start,end),revision:mask.revision};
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
   const offshore=Math.max(0,shore(midpoint)-preferredShore)/Math.max(1,preferredShore,step);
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
    return {status:'ok',geometry,meters,revision:mask.revision,expanded:settled.size};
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
