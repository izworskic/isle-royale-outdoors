"""Audit actual source snapshots independently of the browser routing predicates.
This creates review evidence, never accepted geography or an invented landing connector.
Run against the retained Actions artifact directory.
"""
import json,sys,math
from pathlib import Path
from shapely.geometry import shape,Point,Polygon
from shapely.ops import transform
from pyproj import Transformer
root=Path(sys.argv[1] if len(sys.argv)>1 else "routing-evidence")
def read(name):return json.loads((root/name).read_text())
project=Transformer.from_crs("EPSG:4326","EPSG:32616",always_xy=True).transform
def metric(g):return transform(project,g)
queue=read("island-review-queue.json")
water={}
for row in queue["water"]:
 if row["status"]!="candidate-water":continue
 f=read("island-review-queue/"+row["file"])
 g=metric(shape(f["geometry"]))
 if not g.is_valid or g.is_empty:continue
 water[row["name"]]=(g,f["properties"])
aliases={"LeSage Lake":"Lake LeSage"}
paddles=[]
for f in read("candidate-chain.geojson")["features"]:
 p=f["properties"]
 if p["mode"]!="paddle":continue
 name=aliases.get(p["name"],p["name"]);g=metric(shape(f["geometry"]));w=water[name][0]
 clearance=g.distance(w.boundary)
 paddles.append({"water":name,"fullyContained":w.contains(g),"outsideMeters":round(g.difference(w).length,3),"minimumMappedBoundaryMeters":round(clearance,3),"lengthMiles":round(g.length/1609.344,4),"status":"clearance-review-required" if clearance<5 else "candidate-review-required"})
sources={}
for filename in ["nps-trails.json","west-trails.json","central-trails.json","east-trails.json"]:
 try:raw=read(filename)
 except FileNotFoundError:continue
 for f in raw["features"]:
  p=f["properties"];id=p.get("FEATUREID")
  if id:sources[id]=f
# These specific NPS source identifiers were inspected against original water polygons.
# Keep the Wood Lake semantic label distinct from the physical Siskiwit water polygon.
targets=[
 (2,"{b7160342-3313-4cc6-bd04-73b511874cf2}","Siskiwit Lake","Intermediate Lake",.4),
 (3,"{35057f6e-293a-4360-ba18-82a6e5fcc5ef}","Intermediate Lake","Lake Richie",.6),
 (4,"{eb09fd31-baba-4d04-adf7-87b2b9c7bb31}","Siskiwit Lake","Lake Whittlesey",.6),
 (5,"{1c7a7a40-8baa-41c5-805e-37e94ea20c95}","Lake Whittlesey","Chippewa Harbor",.6)]
portages=[]
for number,id,a,b,miles in targets:
 if id not in sources or a not in water or b not in water:
  portages.append({"number":number,"status":"source-missing"});continue
 f=sources[id];g=shape(f["geometry"])
 if g.geom_type!="LineString":raise ValueError("Unexpected mapped trail geometry")
 ends=[Point(g.coords[0]),Point(g.coords[-1])]
 if metric(ends[0]).distance(water[a][0].boundary)+metric(ends[1]).distance(water[b][0].boundary)>metric(ends[1]).distance(water[a][0].boundary)+metric(ends[0]).distance(water[b][0].boundary):ends.reverse()
 gaps=[round(metric(q).distance(water[n][0].boundary),2) for q,n in zip(ends,[a,b])]
 length=metric(g).length/1609.344
 portages.append({"number":number,"sourceFeatureId":id,"sourceLabel":f["properties"].get("MAPLABEL"),"officialMiles":miles,"mappedMiles":round(length,4),"endpointWaterMasks":[a,b],"endpoints":[list(q.coords[0]) for q in ends],"shoreGapsMeters":gaps,"status":"alias-and-channel-review-required" if number==4 else "candidate-review-required","geometry":f["geometry"]})
camps=[]
expected={"McCargoe Cove":"McCargoe Cove","W. Chickenbone Lake":"Chickenbone Lake","E. Chickenbone Lake":"Chickenbone Lake","Lake Richie Canoe":"Lake Richie","Lake Richie":"Lake Richie","Intermediate Lake":"Intermediate Lake","Lake Whittlesey":"Lake Whittlesey","Wood Lake":"Siskiwit Lake","Chippewa Harbor":"Chippewa Harbor","Malone Bay":"Malone Bay","Moskey Basin":"Moskey Basin"}
for row in queue["campgrounds"]:
 name=row["name"]
 if name not in expected or expected[name] not in water:continue
 q=metric(Point(row["reference"]));w=water[expected[name]][0]
 camps.append({"name":name,"waterMask":expected[name],"reference":row["reference"],"distanceToMappedWaterMeters":round(q.distance(w),1),"distanceToBoundaryMeters":round(q.distance(w.boundary),1),"referenceInWater":w.covers(q),"status":"reference-not-landing"})
# Read the national POI snapshot as comparison evidence, never snap a facility centroid.
poi=[]
try:
 for f in read("nps-national-pois.json")["features"]:
  p=f.get("properties",{});g=f.get("geometry") or {}
  if g.get("type")!="Point":continue
  fields={k:v for k,v in p.items() if isinstance(v,str) and ("name" in k.lower() or "label" in k.lower() or k=="POINTTYPE")}
  label=" ".join(fields.values()).lower()
  if any(s in label for s in ["chickenbone","richie","mccarg","chippewa","intermediate","whittlesey","wood lake","malone","moskey"]):
   poi.append({"fields":fields,"sourceFeatureId":p.get("FEATUREID"),"point":g["coordinates"],"status":"facility-candidate-not-landing"})
except FileNotFoundError:pass
result={"status":"candidate-only-no-navigation","crs":"EPSG:32616","paddles":paddles,"additionalPortages":portages,"campgroundReferenceAudit":camps,"nationalPoiCandidates":poi,"blocked":["portage 6 official versus mapped distance discrepancy","all endpoint gaps require reviewed access geometry","Wood Lake label versus Siskiwit physical polygon","campground references not landing positions","Chickenbone near-boundary route clearance"],"acceptedPortages":0}
(root/"pilot-geographic-audit.json").write_text(json.dumps(result,indent=2))
print(json.dumps({**result,"additionalPortages":[{k:v for k,v in x.items() if k!="geometry"} for x in portages]},indent=2))
