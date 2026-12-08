"""Evidence-only map layer. Never marks a portage or landing accepted."""
import json,sys
from pathlib import Path
from shapely.geometry import shape
root=Path(sys.argv[1] if len(sys.argv)>1 else "routing-evidence")
def read(name):return json.loads((root/name).read_text())
queue=read("island-review-queue.json")
names={"Chickenbone Lake","Lake Livermore","Lake LeSage","Lake Richie","Intermediate Lake","Siskiwit Lake","Lake Whittlesey","McCargoe Cove","Chippewa Harbor"}
features=[]
for row in queue["water"]:
 if row["name"] not in names or row["status"]!="candidate-water":continue
 f=read("island-review-queue/"+row["file"])
 g=shape(f["geometry"])
 if not g.is_valid or g.is_empty:raise ValueError("Invalid source water geometry")
 features.append({"type":"Feature","properties":{"kind":"water","name":row["name"],"artificialClip":bool(f["properties"].get("clipBounds") or f["properties"].get("artificialClip")),"review":"candidate-only"},"geometry":f["geometry"]})
for f in read("pilot-margin-routes.geojson")["features"]:
 features.append({"type":"Feature","properties":{"kind":"paddle","name":f["properties"]["water"],"miles":f["properties"]["miles"],"review":"candidate-only"},"geometry":f["geometry"]})
for p in read("portage-candidates.json")["portages"]:
 if p["number"] not in (8,9,10,11) or not p["candidates"]:continue
 c=p["candidates"][0]
 features.append({"type":"Feature","properties":{"kind":"carry","number":p["number"],"miles":p["officialMiles"],"review":"candidate-only"},"geometry":{"type":"LineString","coordinates":c["geometry"]}})
 for side in ("from","to"):
  features.append({"type":"Feature","properties":{"kind":"trail-endpoint","name":"P"+str(p["number"])+" "+side,"review":"unresolved"},"geometry":{"type":"Point","coordinates":c[side]["point"]}})
for p in read("pilot-geographic-audit.json")["additionalPortages"]:
 if "geometry" not in p:continue
 features.append({"type":"Feature","properties":{"kind":"carry","number":p["number"],"miles":p["officialMiles"],"review":"candidate-only"},"geometry":p["geometry"]})
 for i,point in enumerate(p["endpoints"]):
  features.append({"type":"Feature","properties":{"kind":"trail-endpoint","name":"P"+str(p["number"])+" endpoint "+str(i+1),"review":"unresolved"},"geometry":{"type":"Point","coordinates":point}})
for f in read("nps-national-pois.json")["features"]:
 p=f["properties"]
 if p.get("POITYPE")!="Campground" or p.get("MAPLABEL") not in ("W. Chickenbone Lake","Lake Richie Canoe","Intermediate Lake","Wood Lake","Lake Whittlesey","McCargoe Cove","Chippewa Harbor"):continue
 features.append({"type":"Feature","properties":{"kind":"camp-reference","name":p["MAPLABEL"],"review":"reference-not-landing"},"geometry":f["geometry"]})
# Water approach endpoints are intentionally distinct from mapped trail endpoints.
for f in list(features):
 if f["properties"]["kind"]!="paddle":continue
 for p in (f["geometry"]["coordinates"][0],f["geometry"]["coordinates"][-1]):
  features.append({"type":"Feature","properties":{"kind":"water-approach","name":f["properties"]["name"],"review":"unresolved"},"geometry":{"type":"Point","coordinates":p}})
out={"type":"FeatureCollection","properties":{"status":"candidate-only","notice":"Unconnected evidence geometry; no accepted routing or campground access."},"features":features}
(root/"pilot-review-map.geojson").write_text(json.dumps(out,separators=(",",":")))
print(json.dumps({"features":len(features),"counts":{kind:sum(f["properties"]["kind"]==kind for f in features) for kind in sorted({f["properties"]["kind"] for f in features})}},indent=2))
