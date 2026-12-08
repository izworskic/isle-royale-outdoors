// Independent of the retired interactive map routing implementation.
// Geographic edges must be precompiled and independently verified; this module never snaps or invents them.
const positive = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const nonnegative = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const label = (v) => typeof v === 'string' && v.trim().length > 0;
const MAX_NODES = 20000, MAX_EDGES = 100000;
export const defaults = Object.freeze({paddle:2.5, walk:2, hike:2, carries:2, handling:10});
export function settings(s={}) {
  const out={...defaults,...s};
  if(!['paddle','walk','hike'].every(k=>positive(out[k])&&out[k]<=10) ||
     ![1,2,3].includes(out.carries) || !nonnegative(out.handling)||out.handling>120) throw Error('Invalid travel settings');
  return out;
}
export function metrics(legs, prefs) {
  const s=settings(prefs);
  const total={paddle:0,portage:0,walking:0,hike:0,hours:0,unknownPaddle:0,manualPaddle:0};
  for(const leg of legs){
    if(leg.mode==='paddle' && leg.miles===null){total.unknownPaddle++;continue;}
    if(!nonnegative(leg.miles)) throw Error('Invalid distance');
    if(leg.mode==='paddle'){total.paddle+=leg.miles;total.hours+=leg.miles/s.paddle;if(leg.manual)total.manualPaddle++;}
    else if(leg.mode==='portage'){if(!positive(leg.miles))throw Error('Invalid portage');const walked=leg.miles*(2*s.carries-1);total.portage+=leg.miles;total.walking+=walked;total.hours+=walked/s.walk+s.handling/60;}
    else if(leg.mode==='hike'){total.hike+=leg.miles;total.hours+=leg.miles/s.hike;}
    else throw Error('Invalid travel mode');
  }
  return total;
}
export function publishedPortages(data){
  if(data?.schema_version!==1||!Array.isArray(data.portages)||data.portages.length!==16||new Set(data.portages.map(p=>p.number)).size!==16)throw Error('Incomplete portage inventory');
  const rows=data.portages.map(p=>{
    if(!label(p.id)||!label(p.from)||!label(p.to)||p.from===p.to||!positive(p.distance_miles)||!Number.isInteger(p.number)||p.number<1||p.number>16)throw Error('Invalid portage record');
    return Object.freeze({id:p.id,number:p.number,from:p.from,to:p.to,miles:p.distance_miles,terrain:p.terrain,endpointBasis:p.endpoint_basis,source:data.source_url});
  });
  if(new Set(rows.map(p=>p.id)).size!==16||Math.abs(rows.reduce((n,p)=>n+p.miles,0)-9.5)>1e-8)throw Error('Portage inventory mismatch');
  return rows;
}
// The waterbody graph represents published portage connectivity, NOT a complete traversable route.
// Internal paddling between separate landings is explicitly unknown until a measured or manual distance exists.
export function portageOptions(portages, from){
  return portages.filter(p=>p.endpointBasis==='official-label'&&(p.from===from||p.to===from)).map(p=>({...p,from,to:p.from===from?p.to:p.from,mode:'portage'}));
}
export function portageSequence(portages, start, finish, prefs){
  if(!label(start)||!label(finish))throw Error('Choose two waterbodies');
  if(start===finish)return {status:'same-waterbody',legs:[]};
  const s=settings(prefs), best=new Map([[start,0]]),prev=new Map(),done=new Set();
  for(let n=0;n<=portages.length*2;n++){
    let u=null,cost=Infinity;
    for(const [k,v] of best)if(!done.has(k)&&v<cost){u=k;cost=v;}
    if(u===null)break;
    if(u===finish){const carries=[];while(u!==start){const e=prev.get(u);carries.unshift(e);u=e.from;}const legs=[];for(const e of carries){legs.push({mode:'paddle',from:e.from,to:e.from,miles:null,reason:'distance between landings not verified'});legs.push(e);}legs.push({mode:'paddle',from:finish,to:finish,miles:null,reason:'distance to destination not verified'});return {status:'portages-only',legs};}
    done.add(u);
    for(const e of portageOptions(portages,u)){const v=cost+metrics([e],s).hours;if(v<(best.get(e.to)??Infinity)){best.set(e.to,v);prev.set(e.to,e);}}
  }
  return {status:'no-verified-connection',legs:[]};
}
export function hikingMatrix(data){
  if(data?.schema_version!==1||!Array.isArray(data.pairs)||data.pairs.length!==210||data.campground_count!==21)throw Error('Incomplete hiking matrix');
  const map=new Map(), camps=new Set();
  const put=(a,b,m)=>{const k=JSON.stringify([a,b]);if(map.has(k)||!positive(m))throw Error('Invalid hiking pair');map.set(k,m);};
  for(const p of data.pairs){if(!label(p.from)||!label(p.to)||p.from===p.to)throw Error('Invalid campground');camps.add(p.from);camps.add(p.to);put(p.from,p.to,p.miles);put(p.to,p.from,p.miles_reverse??p.miles);}
  if(camps.size!==21||map.size!==420)throw Error('Hiking coverage mismatch');
  return {camps:[...camps].sort(), distance:(a,b)=>camps.has(a)&&camps.has(b)?(a===b?0:map.get(JSON.stringify([a,b]))??null):null,source:data.source_url};
}
export function hikingLeg(matrix,from,to){
  const miles=matrix.distance(from,to);
  return miles===null?null:{mode:'hike',from,to,miles,source:matrix.source,geometry:null};
}
// Geometry validation is a separate upstream obligation: an evidence ID and a geometry array are necessary,
// not sufficient, to establish source truth. Only graph assets accepted by geographic QA may reach production.
export function compileGraph(input){
  if(input?.schemaVersion!==1||!label(input.revision)||!Array.isArray(input.nodes)||!Array.isArray(input.edges)||input.nodes.length>MAX_NODES||input.edges.length>MAX_EDGES)throw Error('Invalid graph contract');
  const nodes=new Map(),adj=new Map(),ids=new Set();
  const coordinate=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
  for(const n of input.nodes){if(!label(n.id)||nodes.has(n.id)||!coordinate(n.point)||!label(n.evidenceId))throw Error('Invalid node');nodes.set(n.id,n);adj.set(n.id,[]);}
  const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  for(const e of input.edges){
    if(!label(e.id)||ids.has(e.id)||!nodes.has(e.from)||!nodes.has(e.to)||e.from===e.to||!['paddle','portage','hike'].includes(e.mode)||!positive(e.miles)||!label(e.evidenceId)||e.verified!==true||!Array.isArray(e.geometry)||e.geometry.length<2||e.geometry.length>10000||!e.geometry.every(coordinate)||!same(e.geometry[0],nodes.get(e.from).point)||!same(e.geometry.at(-1),nodes.get(e.to).point))throw Error('Unaccepted graph edge');
    if(e.mode==='portage'&&!label(e.officialPortageId))throw Error('Portage identity missing');
    ids.add(e.id);adj.get(e.from).push({...e});
    if(e.bidirectional===true)adj.get(e.to).push({...e,from:e.to,to:e.from,geometry:[...e.geometry].reverse()});
  }
  return {revision:input.revision,nodes,adj};
}
class Heap{
  constructor(){this.a=[];}
  push(x){let i=this.a.length;this.a.push(x);while(i){const p=(i-1)>>1;if(this.a[p][0]<=x[0])break;this.a[i]=this.a[p];i=p;}this.a[i]=x;}
  pop(){const first=this.a[0],last=this.a.pop();if(this.a.length){let i=0;while(i*2+1<this.a.length){let c=i*2+1;if(c+1<this.a.length&&this.a[c+1][0]<this.a[c][0])c++;if(this.a[c][0]>=last[0])break;this.a[i]=this.a[c];i=c;}this.a[i]=last;}return first;}
}
export function route(graph,start,finish,{mode='canoe',prefs={},maxExpanded=MAX_NODES}={}){
  if(!graph.nodes.has(start)||!graph.nodes.has(finish)||!['canoe','hike'].includes(mode)||!Number.isInteger(maxExpanded)||maxExpanded<1||maxExpanded>MAX_NODES)throw Error('Invalid route request');
  const s=settings(prefs),allowed=mode==='canoe'?new Set(['paddle','portage']):new Set(['hike']);
  const q=new Heap(),dist=new Map([[start,0]]),prev=new Map(),settled=new Set();q.push([0,start]);
  while(q.a.length){
    const [cost,u]=q.pop();if(settled.has(u)||cost!==dist.get(u))continue;
    if(settled.size>=maxExpanded)return {status:'budget-exceeded',legs:[]};
    settled.add(u);
    if(u===finish){const legs=[];let cur=u;while(cur!==start){const e=prev.get(cur);legs.unshift(e);cur=e.from;}return {status:'ok',legs,metrics:metrics(legs,s),revision:graph.revision};}
    for(const e of graph.adj.get(u)){if(!allowed.has(e.mode)||settled.has(e.to))continue;const next=cost+metrics([e],s).hours;if(next<(dist.get(e.to)??Infinity)){dist.set(e.to,next);prev.set(e.to,e);q.push([next,e.to]);}}
  }
  return {status:'no-verified-connection',legs:[]};
}
export function itinerary(days,prefs){
  if(!Array.isArray(days)||days.length>60)throw Error('Invalid trip');
  let last=null;
  return days.map((d,i)=>{
    if(!label(d.from)||!label(d.to)||!Array.isArray(d.legs)||d.legs.length>1000||(last!==null&&d.from!==last))throw Error('Disconnected days');
    if(d.legs.length){let at=d.from;for(const e of d.legs){if(e.from!==at)throw Error('Disconnected legs');at=e.to;}if(at!==d.to)throw Error('Wrong destination');}else if(d.from!==d.to)throw Error('Missing travel legs');
    last=d.to;
    return {day:i+1,from:d.from,to:d.to,legs:d.legs,metrics:metrics(d.legs,prefs)};
  });
}
