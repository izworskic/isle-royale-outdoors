"""Generate an unaccepted runtime mesh test artifact from the preserved source polygon.
Not a visitor network; no landing or overnight access claims."""
import json,sys,math
from pathlib import Path
from shapely import constrained_delaunay_triangles
from shapely.geometry import shape,Point,LineString
from shapely.ops import transform
from shapely.prepared import prep
from pyproj import Transformer
root=Path(sys.argv[1] if len(sys.argv)>1 else "routing-evidence")
def read(name):return json.loads((root/name).read_text())
f=read("island-review-queue/siskiwit-lake.geojson")
g=shape(f["geometry"])
if g.geom_type!="Polygon" or not g.is_valid:raise ValueError("Unexpected Siskiwit source geometry")
project=Transformer.from_crs(4326,32616,always_xy=True).transform
inverse=Transformer.from_crs(32616,4326,always_xy=True).transform
w=transform(project,g)
routes=read("pilot-margin-routes.geojson")["features"]
leg=next(x for x in routes if x["properties"]["water"]=="Siskiwit Lake")
start,end=[Point(*project(*p)) for p in (leg["geometry"]["coordinates"][0],leg["geometry"]["coordinates"][-1])]
inner=w.buffer(-5)
parts=list(inner.geoms) if inner.geom_type=="MultiPolygon" else [inner]
mask=next(p for p in parts if p.covers(start) and p.covers(end))
triangles=list(constrained_delaunay_triangles(mask).geoms)
if not triangles or len(triangles)>25000:raise ValueError("Mesh size limit")
nodes=[(t.centroid.x,t.centroid.y) for t in triangles]
edges=[];portals={}
for i,t in enumerate(triangles):
 v=list(t.exterior.coords)[:3]
 for j in range(3):
  key=tuple(sorted((v[j],v[(j+1)%3])))
  if key in portals:
   k=portals[key];mid=tuple((a+b)/2 for a,b in zip(*key));m=len(nodes);nodes.append(mid);edges.extend([[i,m],[k,m]])
  else:portals[key]=i
water=prep(w)
if not all(water.contains(Point(p)) for p in nodes):raise ValueError("Node outside original water")
if not all(water.contains(LineString([nodes[a],nodes[b]])) for a,b in edges):raise ValueError("Edge outside original water")
if len(nodes)>50000 or len(edges)>150000:raise ValueError("Mesh artifact exceeds runtime limits")
id="siskiwit-candidate"
artifact={"status":"candidate-only","water":{"id":id,"name":"Siskiwit Lake","source":"USGS NHD original waterbody","rings":f["geometry"]["coordinates"]},"mesh":{"schemaVersion":1,"waterId":id,"modeledMarginMeters":4.8,"nodes":[list(inverse(*p)) for p in nodes],"edges":edges},"start":list(inverse(start.x,start.y)),"end":list(inverse(end.x,end.y)),"sourceMarginMeters":5,"triangles":len(triangles)}
(root/"runtime-mesh-candidate.json").write_text(json.dumps(artifact,separators=(",",":")))
print(json.dumps({"status":"candidate-only","triangles":len(triangles),"nodes":len(nodes),"edges":len(edges)},indent=2))
