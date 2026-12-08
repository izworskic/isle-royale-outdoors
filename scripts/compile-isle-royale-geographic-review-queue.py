"""Create candidate evidence and a review queue, not an accepted routing bundle.

Source polygons retain their topology. The lake Superior crop is a bounded search
region, never proof of navigability, and artificial edges are explicitly flagged.
All reference points are orientation/search anchors, not landings.
"""
import json,sys,math,re
from pathlib import Path
from shapely.geometry import shape, box, mapping, Point
from shapely.ops import unary_union
root=Path(sys.argv[1] if len(sys.argv)>1 else "routing-evidence")
official=json.loads(Path("public/isle-royale-map/data/official-portages-2026.json").read_text())
poi=json.loads(Path("public/isle-royale-map/data/poi-name-reference.json").read_text())
# Do not combine the 2012 state fallback with federal NHD regional geometry.
source_receipt=json.loads((root/"receipt.json").read_text())
source=next((s for s in source_receipt["sources"] if s["name"]=="nhd-water"),None)
if not source or not source["url"].startswith("https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/12/query?"):
 raise ValueError("Federal NHD corridor evidence unavailable; non-equivalent fallback cannot qualify")
raw=json.loads((root/"nhd-water.json").read_text())
coverage=[]
try:
 coverage=json.loads((root/"island-coverage-receipt.json").read_text())["regions"]
except FileNotFoundError: pass
for row in coverage:
 if row["kind"]=="water" and row["status"]=="acquired-candidate":
  raw["features"].extend(json.loads((root/row["file"]).read_text())["features"])
def norm(s): return " ".join(sorted(re.findall(r"[a-z0-9]+",s.lower())))
anchors={a["label"]:a for a in official["endpoint_anchors"].values()}
coastal={"Malone Bay","Chippewa Harbor","Moskey Basin","McCargoe Cove","Lake Superior","Pickerel Cove","Lane Cove","Stockly Bay","Five Finger Bay","Duncan Bay","Tobin Harbor","Rock Harbor"}
features=[]
seen=set()
for f in raw["features"]:
 p={k.upper():v for k,v in f.get("properties",{}).items()}
 name=p.get("GNIS_NAME")
 if not name: continue
 g=shape(f["geometry"])
 if g.is_empty or not g.is_valid or g.geom_type not in ("Polygon","MultiPolygon"): continue
 id=p.get("PERMANENT_IDENTIFIER") or p.get("OBJECTID")
 key=(name,str(id),g.wkb)
 if key in seen: continue
 seen.add(key)
 features.append((name,id,g))
def build(name):
 a=anchors.get(name)
 if name=="Lake Superior":return {"status":"exterior-endpoint-unresolved","name":name}
 if name in coastal:
  if not a:return {"status":"missing-search-anchor","name":name}
  lat,lon=a["lat"],a["lng"]
  radius=max(1.0,float(a.get("match_radius_miles",1)))*1609.344
  dy=radius/111195;dx=dy/math.cos(math.radians(lat))
  extent=box(lon-dx,lat-dy,lon+dx,lat+dy)
  # Preserve previously acquired wider harbor evidence; a centroid radius can cut
  # off the actual portage approach (observed at western Chippewa Harbor).
  wide={"Chippewa Harbor":(-88.70,48.005,-88.60,48.07),"McCargoe Cove":(-88.75,48.075,-88.65,48.15)}
  if name in wide:extent=box(*wide[name])
  selected=[(id,g.intersection(extent)) for n,id,g in features if n.lower()=="lake superior" and g.intersects(extent)]
 else:
  selected=[(id,g) for n,id,g in features if norm(n)==norm(name)]
 if not selected:return {"status":"not-in-acquired-source","name":name}
 g=unary_union([v for _,v in selected])
 if g.is_empty or not g.is_valid or g.geom_type not in ("Polygon","MultiPolygon"):return {"status":"unusable-polygon","name":name}
 polys=list(g.geoms) if g.geom_type=="MultiPolygon" else [g]
 ids=[id for id,_ in selected]
 filename=re.sub(r"[^a-z0-9]+","-",name.lower())+".geojson"
 props={"name":name,"review":"candidate-not-reviewed","sourceIds":ids,"source":"USGS NHD source harvest","artificialClip":name in coastal}
 if name in coastal:props["clipBounds"]=list(extent.bounds)
 (folder/filename).write_text(json.dumps({"type":"Feature","properties":props,"geometry":mapping(g)},separators=(",",":")))
 return {"name":name,"status":"candidate-water","file":filename,"components":len(polys),"holes":sum(len(x.interiors) for x in polys),"artificialClip":name in coastal}
folder=root/"island-review-queue";folder.mkdir(exist_ok=True)
names=sorted({p[k] for p in official["portages"] for k in ["from","to"]})
water={n:build(n) for n in names}
ports=[{"id":p["id"],"number":p["number"],"from":p["from"],"to":p["to"],"officialMiles":p["distance_miles"],"endpointBasis":p["endpoint_basis"],"waterCandidates":all(water[p[k]]["status"]=="candidate-water" for k in ["from","to"]),"review":"unresolved","requiredEvidence":["landing positions on both sides","actual mapped carry geometry","exact water-to-land transitions","independent acceptance"]} for p in official["portages"]]
camps=[{"name":p["name"],"reference":[p["lon"],p["lat"]],"review":"orientation-only","requiredEvidence":["official campground identity","canoe access","actual water approach and landing","overnight rules"]} for p in poi["points"] if p.get("layerTitle")=="Campground"]
receipt={"status":"candidate-only","sourceScope":"corridor plus available island region harvests; coastal clips derive from original Lake Superior polygons","regionalAcquisition":coverage,"water":list(water.values()),"portages":ports,"campgrounds":camps,"counts":{"officialPortages":len(ports),"waterCandidates":sum(x["status"]=="candidate-water" for x in water.values()),"waterbodyLabels":len(names),"campgroundReferences":len(camps),"acceptedPortages":0}}
(root/"island-review-queue.json").write_text(json.dumps(receipt,indent=2))
print(json.dumps({"status":receipt["status"],"counts":receipt["counts"],"water":receipt["water"],"missingWaterForPortages":[p["number"] for p in ports if not p["waterCandidates"]]},indent=2))
