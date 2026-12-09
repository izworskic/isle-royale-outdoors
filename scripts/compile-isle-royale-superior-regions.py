"""Offline candidate compiler for four Superior water regions; never release-pins output."""
import argparse,json,pathlib
from shapely.geometry import shape,box
from shapely.ops import transform
from pyproj import Transformer
REGIONS={"western":(-89.50,47.72,-89.08,48.32),"north-shore":(-89.12,48.08,-88.55,48.32),"northeastern":(-88.59,47.72,-88.10,48.32),"south-shore":(-89.12,47.72,-88.55,48.12)}
ADJ=[("western","north-shore"),("north-shore","northeastern"),("northeastern","south-shore"),("south-shore","western")]
LIMIT=50000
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
 source=transform(fw,original);out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True);regions={};report={"status":"candidate-only","source":{"id3dhp":attrs.get("id3dhp"),"gnisid":attrs.get("gnisid"),"workunitid":attrs.get("workunitid"),"featureDate":attrs.get("featuredate"),"vertices":vertices(polys(source)),"crs":"EPSG:32616"},"limit":LIMIT,"regions":{},"seams":[],"limitations":["All source feature records are NHD workunit lineage, not EDH.","Artificial tile edges are not coastlines; routes must use overlap portals.","CUSP lineage and actual 2022 imagery coverage still require reconciliation.","Candidate-only; no runtime mask or visitor route is accepted."]}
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
  (out/(name+".json")).write_text(json.dumps(candidate,separators=(",",":")));regions[name]=g
  report["regions"][name]={"components":len(ps),"vertices":n,"artificialEdges":len(artificial),"boundsUtm":list(bounds),"boundsWgs84":list(b),"areaSqKm":round(g.area/1e6,3)}
 for x,y in ADJ:
  g=regions[x].intersection(regions[y])
  if g.is_empty or g.area<=0:raise ValueError(f"Missing seam overlap {x}/{y}")
  ps=polys(g);report["seams"].append({"from":x,"to":y,"overlapSqKm":round(g.area/1e6,3),"components":len(ps),"candidatePortals":[{"utm":[p.representative_point().x,p.representative_point().y],"wgs84":list(inv(p.representative_point().x,p.representative_point().y))} for p in ps]})
 (out/"superior-region-candidate-report.json").write_text(json.dumps(report,indent=2)+"\n")
 print(json.dumps({"status":report["status"],"source":report["source"],"regions":report["regions"],"seams":report["seams"]},indent=2))
if __name__=="__main__":main()
