"""Candidate-only coastal water clipping. Never fill missing land boundaries or invent water."""
import json
import sys
from pathlib import Path
from shapely.geometry import shape, box, mapping
from shapely.ops import unary_union

root = Path(sys.argv[1] if len(sys.argv)>1 else "routing-evidence")
source = json.loads((root/"nhd-water.json").read_text())
bounds = {"McCargoe Cove": [-88.75,48.075,-88.65,48.15],
          "Chippewa Harbor": [-88.70,48.005,-88.60,48.07]}
features = []
inventory = []
for f in source["features"]:
    p = {k.upper():v for k,v in f.get("properties",{}).items()}
    name = str(p.get("GNIS_NAME") or "")
    if "superior" not in name.lower(): continue
    g = shape(f["geometry"])
    record = {"name":name,"id":p.get("PERMANENT_IDENTIFIER") or p.get("OBJECTID"),"type":g.geom_type,"valid":g.is_valid,"bounds":list(g.bounds)}
    inventory.append(record)
    if g.is_valid and g.geom_type in ("Polygon","MultiPolygon"): features.append((record,g))
receipt = {"status":"candidate-only", "sourceInventory":inventory,"harbors":[]}
for name, coords in bounds.items():
    extent=box(*coords)
    selected=[(r,g.intersection(extent)) for r,g in features if g.intersects(extent)]
    if not selected:
        receipt["harbors"].append({"name":name,"status":"no-named-source-coverage"})
        continue
    merged=unary_union([g for _,g in selected])
    if not merged.is_valid or merged.geom_type not in ("Polygon","MultiPolygon") or merged.is_empty:
        receipt["harbors"].append({"name":name,"status":"invalid-clip"})
        continue
    polygons=list(merged.geoms) if merged.geom_type=="MultiPolygon" else [merged]
    ids=[r["id"] for r,_ in selected]
    feature={"type":"Feature","properties":{"name":name,"status":"candidate-not-reviewed","sourceIds":ids,"clipBounds":coords,"warning":"Clipping bounds are artificial search limits, not coastlines."},"geometry":mapping(merged)}
    (root/(name.lower().replace(" ","-")+"-water-candidate.geojson")).write_text(json.dumps(feature,separators=(",",":")))
    receipt["harbors"].append({"name":name,"status":"candidate-mask","polygons":len(polygons),"holes":sum(len(p.interiors) for p in polygons),"vertices":sum(len(p.exterior.coords)+sum(len(r.coords) for r in p.interiors) for p in polygons),"sourceIds":ids})
(root/"coastal-candidate-receipt.json").write_text(json.dumps(receipt,indent=2))
print(json.dumps(receipt,indent=2))
