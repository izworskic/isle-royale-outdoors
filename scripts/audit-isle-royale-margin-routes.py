"""Generate independent water-only pilot route candidates with a mapped-boundary margin.
Neither the margin nor candidate approach points establish navigability or safe travel.
Trail-to-water gaps remain separate and are never drawn as route segments.
"""
import json, math, heapq, sys
from pathlib import Path
from shapely.geometry import shape, Point, LineString
from shapely.ops import transform, nearest_points
from shapely.prepared import prep
from shapely import constrained_delaunay_triangles
from shapely.strtree import STRtree
from pyproj import Transformer
root=Path(sys.argv[1] if len(sys.argv)>1 else "routing-evidence")
def read(name):return json.loads((root/name).read_text())
project=Transformer.from_crs(4326,32616,always_xy=True).transform
inverse=Transformer.from_crs(32616,4326,always_xy=True).transform
queue=read("island-review-queue.json")
water={row["name"]:transform(project,shape(read("island-review-queue/"+row["file"])["geometry"])) for row in queue["water"] if row["status"]=="candidate-water"}
audit=read("pilot-geographic-audit.json")
ports={}
for p in read("portage-candidates.json")["portages"]:
 if not p["candidates"]:continue
 c=p["candidates"][0]
 ports[p["number"]]={p["from"]:c["from"]["point"],p["to"]:c["to"]["point"]}
for p in audit["additionalPortages"]:
 if "endpoints" in p:ports[p["number"]]=dict(zip(p["endpointWaterMasks"],p["endpoints"]))
ports={n:{("Lake LeSage" if k=="LeSage Lake" else k):v for k,v in p.items()} for n,p in ports.items()}
def mesh_route(mask,x,y):
 # Preserve original eroded polygon, including islands and narrow channels.
 # Constrained triangles cannot bridge an exterior boundary or a hole.
 triangles=list(constrained_delaunay_triangles(mask).geoms)
 if not triangles or len(triangles)>25000:return None
 index=STRtree(triangles)
 starts={int(i) for i in index.query(x) if triangles[i].covers(x)}
 ends={int(i) for i in index.query(y) if triangles[i].covers(y)}
 if not starts or not ends:return None
 centers=[(t.centroid.x,t.centroid.y) for t in triangles]
 adj=[[] for _ in triangles];edges={}
 for i,t in enumerate(triangles):
  v=list(t.exterior.coords)[:3]
  for j in range(3):
   key=tuple(sorted((v[j],v[(j+1)%3])))
   if key in edges:
    k=edges[key];mid=tuple((p+q)/2 for p,q in zip(*key))
    adj[i].append((k,mid));adj[k].append((i,mid))
   else:edges[key]=i
 todo=[(0,i) for i in starts];heapq.heapify(todo)
 dist={i:0 for i in starts};prev={};goal=None
 while todo:
  cost,i=heapq.heappop(todo)
  if cost!=dist[i]:continue
  if i in ends:goal=i;break
  for j,mid in adj[i]:
   d=cost+math.dist(centers[i],mid)+math.dist(mid,centers[j])
   if d<dist.get(j,math.inf):dist[j]=d;prev[j]=(i,mid);heapq.heappush(todo,(d,j))
 if goal is None:return None
 coords=[(y.x,y.y)];i=goal
 while i not in starts:
  i,mid=prev[i];coords.append(mid)
 coords.append((x.x,x.y));coords.reverse()
 prepared=prep(mask)
 if not all(prepared.covers(LineString([a,b])) for a,b in zip(coords,coords[1:])):return None
 # Bound shortcut work; if exhausted retain already verified portal sequence.
 out=[coords[0]];i=0;checks=0
 while i<len(coords)-1:
  if checks>=100000:out.extend(coords[i+1:]);break
  for j in range(len(coords)-1,i,-1):
   checks+=1
   if prepared.covers(LineString([coords[i],coords[j]])):break
   if checks>=100000:j=i+1;break
  out.append(coords[j]);i=j
 return out,len(triangles)
def route(w,start,end,margin=5,step=15):
 if not w.is_valid:return {"status":"invalid-source-mask"},None
 inner=w.buffer(-margin)
 if inner.is_empty:return {"status":"no-margin-coverage"},None
 # Search only within a single eroded component. Approach points remain hypotheses.
 components=list(inner.geoms) if inner.geom_type=="MultiPolygon" else [inner]
 a,b=Point(*project(*start)),Point(*project(*end))
 best=min(components,key=lambda g:g.distance(a)+g.distance(b))
 core=best.buffer(-.05)
 if core.is_empty:return {"status":"no-margin-coverage"},None
 x,y=nearest_points(a,core)[1],nearest_points(b,core)[1]
 gaps=[a.distance(x),b.distance(y)]
 info={"approachGapsMeters":[round(v,2) for v in gaps],"sourceMarginMeters":margin}
 if max(gaps)>60:return {**info,"status":"approach-gap-exceeds-review-limit"},None
 if x.distance(y)<1:return {**info,"status":"coincident-approaches"},None
 prepared=prep(best)
 A=(x.x,x.y);B=(y.x,y.y)
 def clear(a,b):return prepared.covers(LineString([a,b]))
 method='direct';meshTriangles=0
 if clear(A,B):coords=[A,B];expanded=0
 else:
  method='grid'
  # Grid anchored to the start, exact segment predicates on every candidate edge.
  def pt(k):return (A[0]+k[0]*step,A[1]+k[1]*step)
  def h(k):return math.dist(pt(k),B)
  todo=[(h((0,0)),0,(0,0))];dist={(0,0):0};prev={};expanded=0;goal=None
  while todo and expanded<60000:
   _,cost,k=heapq.heappop(todo)
   if cost!=dist.get(k):continue
   expanded+=1;p=pt(k)
   if h(k)<=step*2 and clear(p,B):goal=k;break
   for dx,dy in [(1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)]:
    q=(k[0]+dx,k[1]+dy);v=pt(q);d=cost+math.dist(p,v)
    if d>=dist.get(q,math.inf) or not prepared.covers(Point(v)) or not clear(p,v):continue
    dist[q]=d;prev[q]=k;heapq.heappush(todo,(d+h(q),d,q))
  if goal is None:
   mesh=mesh_route(best,x,y)
   if mesh is None:return {**info,"status":"budget-exceeded" if expanded>=60000 else "no-margin-path","expanded":expanded},None
   coords,meshTriangles=mesh;method='constrained-mesh-fallback'
  else:
   keys=[goal]
   while keys[-1]!=(0,0):keys.append(prev[keys[-1]])
   coords=[pt(k) for k in reversed(keys)]+[B]
 line=LineString(coords)
 # Independent exact containment and distance in projected meters, not sample-only.
 clearance=line.distance(w.boundary)
 if not w.contains(line) or clearance<margin-.001:return {**info,"status":"independent-check-failed"},None
 return {**info,"status":"margin-candidate-pass","miles":round(line.length/1609.344,4),"minimumMappedBoundaryMeters":round(clearance,3),"expanded":expanded,"method":method,"meshTriangles":meshTriangles},transform(inverse,line)
scenarios=[("Chickenbone Lake",11,10),("Lake Livermore",10,9),("Lake LeSage",9,8),("Lake Richie",8,3),("Intermediate Lake",3,2),("Siskiwit Lake",2,4),("Lake Whittlesey",4,5)]
results=[];features=[]
for name,a,b in scenarios:
 if name not in water or name not in ports.get(a,{}) or name not in ports.get(b,{}):
  results.append({"water":name,"status":"missing-evidence"});continue
 info,g=route(water[name],ports[a][name],ports[b][name])
 row={"water":name,"fromPortage":a,"toPortage":b,**info};results.append(row)
 if g is not None:
  from shapely.geometry import mapping
  features.append({"type":"Feature","properties":row,"geometry":mapping(g)})
# Compare official facility records with source water. Preserve actual POI classification and accuracy.
places=[]
names={"W. Chickenbone Lake":"Chickenbone Lake","E. Chickenbone Lake":"Chickenbone Lake","Lake Richie Canoe":"Lake Richie","Lake Richie":"Lake Richie","Intermediate Lake":"Intermediate Lake","Wood Lake":"Siskiwit Lake","Lake Whittlesey":"Lake Whittlesey","McCargoe Cove":"McCargoe Cove","Chippewa Harbor":"Chippewa Harbor","Malone Bay":"Malone Bay"}
for f in read("nps-national-pois.json")["features"]:
 p=f["properties"];name=p.get("MAPLABEL");w=names.get(name)
 if w not in water or p.get("POITYPE") not in ("Campground","Boat Launch"):continue
 q=transform(project,shape(f["geometry"]));g=water[w]
 places.append({"name":name,"kind":p["POITYPE"],"objectId":p["OBJECTID"],"geometryId":p.get("GEOMETRYID"),"pointType":p.get("POINTTYPE"),"accuracy":p.get("XYACCURACY"),"water":w,"distanceToWaterMeters":round(q.distance(g),2),"boundaryDistanceMeters":round(q.distance(g.boundary),2),"inWater":g.covers(q),"status":"facility-reference-not-landing"})
receipt={"status":"candidate-only","routeTests":results,"facilityReferences":places,"acceptedLandings":0,"notice":"All approach gaps excluded; no automatic snapping of facility points. Margin is a source-geometry robustness test, not a real-world clearance or safety guarantee."}
(root/"pilot-margin-route-evidence.json").write_text(json.dumps(receipt,indent=2))
(root/"pilot-margin-routes.geojson").write_text(json.dumps({"type":"FeatureCollection","features":features}))
print(json.dumps(receipt,indent=2))
