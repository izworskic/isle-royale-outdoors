"""Cross-check retained coastal access hypotheses against NOAA CUSP linework.

CUSP is not the same as the 2009 MN0904A survey. It may share source lineage
with other mapped data and omits some structures. No line or accepted landing
is generated. Report differences, not inferred navigability.
"""
import json, hashlib, math, urllib.request, urllib.parse
from pathlib import Path
from datetime import datetime, timezone
from shapely.geometry import shape, Point, box
from shapely.ops import transform, unary_union
from pyproj import Transformer
root=Path("routing-evidence")
out=Path("coastal-corroboration-evidence")
out.mkdir(exist_ok=True)
base="https://services2.arcgis.com/okXm0pb6aWH6XOGI/arcgis/rest/services/NOAA_CUSP/FeatureServer/0"
project=Transformer.from_crs("EPSG:4326","EPSG:32616",always_xy=True).transform
def metric(g):return transform(project,g)
def fetch(url):
 req=urllib.request.Request(url,headers={"User-Agent":"IsleRoyaleGeographicEvidence/1.0 (bounded public data review)"})
 with urllib.request.urlopen(req,timeout=35) as r:
  data=r.read(8_000_001)
 if len(data)>8_000_000:raise ValueError("Source response exceeds bounded size")
 d=json.loads(data)
 if "error" in d:raise ValueError(str(d["error"]))
 return d,data
def query(bounds,**kwargs):
 p={"where":"1=1","geometry":",".join(map(str,bounds)),"geometryType":"esriGeometryEnvelope","inSR":"4326","spatialRel":"esriSpatialRelIntersects",**kwargs}
 return base+"/query?"+urllib.parse.urlencode(p)
doc=json.loads((root/"five-day-rehearsal.json").read_text())
assert doc["status"]=="candidate-five-day-rehearsal" and doc["acceptedLandings"]==0
anchors={a["id"]:a for a in doc["anchors"]}
records=[]
for name,ids in [("McCargoe Cove",["p11-a"]),("Chippewa Harbor",["p5-b","chippewa-area"])]:
 for id in ids:
  a=anchors[id];lon,lat=a["reference"];dy=350/111195;dx=dy/math.cos(math.radians(lat));bounds=[lon-dx,lat-dy,lon+dx,lat+dy]
  record={"anchor":id,"water":name,"reference":a["reference"],"candidateWaterPoint":a["point"],"modeledGapMeters":a["gapMeters"],"status":"unavailable"}
  try:
   count,_=fetch(query(bounds,returnCountOnly="true",f="json"))
   n=count.get("count")
   if not isinstance(n,int) or not 0<n<1000:raise ValueError("Missing or oversized shoreline result")
   url=query(bounds,outFields="*",returnGeometry="true",outSR="4326",resultRecordCount="1000",f="geojson")
   geo,raw=fetch(url);fs=geo.get("features",[])
   if geo.get("type")!="FeatureCollection" or len(fs)!=n:raise ValueError("Incomplete shoreline feature response")
   lines=[shape(f["geometry"]) for f in fs]
   if any(not l.is_valid or l.is_empty or l.geom_type not in ("LineString","MultiLineString") for l in lines):raise ValueError("Invalid shoreline geometry")
   # Clip only for bounded comparison; never count clipping edges as shoreline.
   coast=metric(unary_union(lines).intersection(box(*bounds)))
   if coast.is_empty:raise ValueError("No shoreline in local bounds")
   water=json.loads((root/"island-review-queue"/(name.lower().replace(" ","-")+".geojson")).read_text())
   nhd=metric(shape(water["geometry"]))
   file=id+"-cusp.geojson";(out/file).write_bytes(raw)
   record.update({"status":"comparison-only","url":url,"sha256":hashlib.sha256(raw).hexdigest(),"features":n,"file":file,"referenceToCuspMeters":round(metric(Point(a["reference"])).distance(coast),2),"candidateToCuspMeters":round(metric(Point(a["point"])).distance(coast),2),"referenceToNhdBoundaryMeters":round(metric(Point(a["reference"])).distance(nhd.boundary),2),"sourceAttributes":[f.get("properties",{}) for f in fs]})
  except Exception as e:record["error"]=str(e)
  records.append(record)
receipt={"status":"comparison-only-not-access-acceptance","retrievedAt":datetime.now(timezone.utc).isoformat(),"source":base,"metadata":"https://www.fisheries.noaa.gov/inport/item/60812","separateSurvey":"https://www.fisheries.noaa.gov/inport/item/60936","acceptedLandings":0,"notice":"CUSP may omit docks/piers and share source lineage; no field verification, present-day access, or navigational safety inferred.","records":records}
(out/"receipt.json").write_text(json.dumps(receipt,indent=2))
print(json.dumps({**receipt,"records":[{k:v for k,v in r.items() if k!="sourceAttributes"} for r in records]},indent=2))
if any(r["status"]!="comparison-only" for r in records):raise SystemExit(1)
