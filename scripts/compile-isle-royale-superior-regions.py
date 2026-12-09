"""Offline candidate compiler for four Superior water regions; never release-pins output."""
import argparse,json,pathlib
from shapely.geometry import shape,box
from shapely.ops import transform,unary_union
from pyproj import Transformer
REGIONS={"western":(-89.50,47.72,-89.08,48.32),"north-shore":(-89.12,48.08,-88.55,48.32),"northeastern":(-88.59,47.72,-88.10,48.32),"south-shore":(-89.12,47.72,-88.55,48.12)}
LIMIT=50000
ISLE_ROYALE_BBOX=(-89.4062884,47.7334319,-88.2428202,48.3130427)
def polys(g):
 if g.geom_type=="Polygon":return [g]
 if g.geom_type=="MultiPolygon":return list(g.geoms)
 return []
def vertices(ps):return sum(len(p.exterior.coords)+sum(len(r.coords) for r in p.interiors) for p in ps)
def main():
 ap=argparse.ArgumentParser();ap.add_argument("--water",required=True);ap.add_argument("--out",required=True);a=ap.parse_args()
 d=json.loads(pathlib.Path(a.water).read_text());fs=[f for f in d.get("features",[]) if f.get("attributes",{}).get("gnisidlabel")=="Lake Superior"]
 if len(fs)!=1:raise ValueError(f"Expected one Lake Superior polygon, got {len(fs)}")
 f=fs[0];attrs=f["attributes"]
 if attrs.get("workunitid")!="NHD":raise ValueError("Unexpected source lineage; re-review before compiling")
 original=shape({"type":"Polygon","coordinates":f["geometry"]["rings"]})
 if not original.is_valid or original.is_empty:raise ValueError("Invalid original water polygon")
 fw=Transformer.from_crs(4326,32616,always_xy=True).transform;inv=Transformer.from_crs(32616,4326,always_xy=True).transform
 source=transform(fw,original);out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True);regions={};report={"status":"candidate-only","source":{"id3dhp":attrs.get("id3dhp"),"gnisid":attrs.get("gnisid"),"workunitid":attrs.get("workunitid"),"featureDate":attrs.get("featuredate"),"vertices":vertices(polys(source)),"crs":"EPSG:32616"},"limit":LIMIT,"regions":{},"seams":[],"limitations":["All source feature records are NHD workunit lineage, not EDH.","Artificial tile edges are not coastlines; routes must use overlap portals.","CUSP lineage and actual 2022 imagery coverage still require reconciliation.","The structural buffer/seam checks do not establish access, navigability, exposure or safety.","Candidate-only; no runtime mask or visitor route is accepted."]}
 region_geometries={}
 for name,b in REGIONS.items():
  pts=[fw(b[0],b[1]),fw(b[0],b[3]),fw(b[2],b[1]),fw(b[2],b[3])];bounds=(min(p[0] for p in pts),min(p[1] for p in pts),max(p[0] for p in pts),max(p[1] for p in pts))
  g=source.intersection(box(*bounds))
  if not g.is_valid or g.is_empty:raise ValueError("Invalid region "+name)
  ps=sorted(polys(g),key=lambda p:(-p.area,p.bounds));n=vertices(ps)
  if not ps or n>LIMIT:raise ValueError(f"{name} component/vertex gate failed: {len(ps)}/{n}")
  payload=[];artificial=[]
  for pi,p in enumerate(ps):
   rings=[list(map(list,p.exterior.coords))]+[list(map(list,r.coords)) for r in p.interiors];payload.append({"rings":rings})
   for ri,ring in enumerate(rings):
    for ei,(u,v) in enumerate(zip(ring[:-1],ring[1:])):
     edge=any(abs(u[0]-bounds[x])<.01 and abs(v[0]-bounds[x])<.01 for x in (0,2)) or any(abs(u[1]-bounds[y])<.01 and abs(v[1]-bounds[y])<.01 for y in (1,3))
     if edge:artificial.append([pi,ri,ei])
  candidate={"schemaVersion":1,"units":"meters","coordinateSystem":"EPSG:32616","revision":"superior-candidate-v1","evidenceId":f"3dhp:{attrs.get('id3dhp')}:{attrs.get('featuredate')}","regionId":name,"waterBodyId":"lake-superior","polygons":payload,"artificialEdges":artificial,"candidateOnly":True}
  (out/(name+".json")).write_text(json.dumps(candidate,separators=(",",":")));regions[name]=g;region_geometries[name]=g
  report["regions"][name]={"components":len(ps),"vertices":n,"artificialEdges":len(artificial),"boundsUtm":list(bounds),"boundsWgs84":list(b),"areaSqKm":round(g.area/1e6,3)}
 mask_union=unary_union(list(region_geometries.values()))
 land_box=box(*ISLE_ROYALE_BBOX);land=[]
 for ring in f["geometry"]["rings"][1:]:
  p=shape({"type":"Polygon","coordinates":[ring]})
  if p.is_valid and p.intersects(land_box):land.append(p)
 if not land:raise ValueError("No Isle Royale review land components found")
 land_utm=transform(fw,unary_union(land));coastal_buffer=land_utm.buffer(500).intersection(source).difference(land_utm)
 missing=coastal_buffer.difference(mask_union)
 coverage=100.0 if coastal_buffer.area==0 else mask_union.intersection(coastal_buffer).area/coastal_buffer.area*100
 if missing.area>1:raise ValueError(f"Regional masks leave {missing.area:.2f} square metres of the 500 m coastal review buffer uncovered")
 report["maskCoverage"]={"bufferMeters":500,"landComponents":len(land),"waterAreaSqKm":round(coastal_buffer.area/1e6,3),"missingSqM":round(missing.area,3),"coveragePercent":round(coverage,6),"regionUnionSqKm":round(mask_union.area/1e6,3)}
 graph={name:set() for name in REGIONS}
 names=list(REGIONS)
 for i,x in enumerate(names):
  for y in names[i+1:]:
   g=region_geometries[x].intersection(region_geometries[y])
   if g.is_empty or g.area<=0:continue
   ps=polys(g);portals=[]
   for p in ps:
    q=p.representative_point()
    if not region_geometries[x].covers(q) or not region_geometries[y].covers(q) or not source.covers(q):raise ValueError(f"Invalid physical overlap portal {x}/{y}")
    portals.append({"utm":[q.x,q.y],"wgs84":list(inv(q.x,q.y))})
   graph[x].add(y);graph[y].add(x)
   report["seams"].append({"from":x,"to":y,"overlapSqKm":round(g.area/1e6,3),"components":len(ps),"candidatePortals":portals})
 if len(report["seams"])!=5:raise ValueError(f"Expected five physical region overlaps, got {len(report['seams'])}")
 seen=set();stack=[names[0]]
 while stack:
  node=stack.pop()
  if node in seen:continue
  seen.add(node);stack.extend(graph[node]-seen)
 if len(seen)!=len(REGIONS):raise ValueError("Regional overlap graph is disconnected")
 (out/"superior-region-candidate-report.json").write_text(json.dumps(report,indent=2)+"\n")
 print(json.dumps({"status":report["status"],"source":report["source"],"regions":report["regions"],"maskCoverage":report["maskCoverage"],"seams":report["seams"]},indent=2))
if __name__=="__main__":main()
