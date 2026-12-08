"""Cross-check retained coastal access hypotheses against NOAA CUSP linework.

CUSP is not the same as the 2009 MN0904A survey. It may share source lineage
with other mapped data and omits some structures. No line or accepted landing
is generated. Report differences, not inferred navigability.
"""
import json, hashlib, math, urllib.request, urllib.parse, zipfile, io
import shapefile
from pyproj import CRS
from pathlib import Path
from datetime import datetime, timezone
from shapely.geometry import shape, Point, box
from shapely.ops import transform, unary_union
from pyproj import Transformer
root=Path("routing-evidence")
out=Path("coastal-corroboration-evidence")
out.mkdir(exist_ok=True)
base="https://services2.arcgis.com/okXm0pb6aWH6XOGI/arcgis/rest/services/NOAA_CUSP/FeatureServer/0"
bulk_url="https://geodesy.noaa.gov/dist_shoreline/Great_Lakes.zip"
bulk_cache=None
def bulk_lines(bounds):
 global bulk_cache
 if bulk_cache is None:
  req=urllib.request.Request(bulk_url,headers={"User-Agent":"IsleRoyaleGeographicEvidence/1.0"})
  with urllib.request.urlopen(req,timeout=60) as response:
   data=response.read(100_000_001)
  if len(data)>100_000_000:raise ValueError("NOAA Great Lakes archive exceeds 100 MB cap")
  archive=zipfile.ZipFile(io.BytesIO(data))
  if sum(i.file_size for i in archive.infolist())>500_000_000:raise ValueError("NOAA archive decompressed size exceeds cap")
  items=[]
  for name in archive.namelist():
   if not name.lower().endswith(".shp"):continue
   stem=name[:-4]
   files={n.lower():n for n in archive.namelist()}
   def member(ext):return archive.read(files[(stem+ext).lower()])
   crs=CRS.from_wkt(member(".prj").decode("utf-8-sig"))
   to_wgs=Transformer.from_crs(crs,4326,always_xy=True).transform
   from_wgs=Transformer.from_crs(4326,crs,always_xy=True).transform
   reader=shapefile.Reader(shp=io.BytesIO(member(".shp")),shx=io.BytesIO(member(".shx")),dbf=io.BytesIO(member(".dbf")),encodingErrors="replace")
   items.append((name,reader,to_wgs,from_wgs))
  if not items:raise ValueError("No documented shapefile/CRS in NOAA archive")
  bulk_cache=(hashlib.sha256(data).hexdigest(),items)
 digest,items=bulk_cache
 features=[]
 for name,reader,to_wgs,from_wgs in items:
  local=transform(from_wgs,box(*bounds)).bounds
  for item in reader.iterShapeRecords(bbox=local):
   g=transform(to_wgs,shape(item.shape.__geo_interface__))
   if g.geom_type not in ("LineString","MultiLineString") or not g.intersects(box(*bounds)):continue
   from shapely.geometry import mapping
   features.append({"type":"Feature","geometry":mapping(g),"properties":{"archiveMember":name,**item.record.as_dict()}})
 if not features:raise ValueError("No shoreline in NOAA Great Lakes archive near anchor")
 geo={"type":"FeatureCollection","features":features}
 return geo,json.dumps(geo,default=str).encode(),digest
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
   try:
    count,_=fetch(query(bounds,returnCountOnly="true",f="json"))
    n=count.get("count")
    if not isinstance(n,int) or not 0<n<1000:raise ValueError("Hosted shoreline count: "+str(n))
    url=query(bounds,outFields="*",returnGeometry="true",outSR="4326",resultRecordCount="1000",f="geojson")
    geo,raw=fetch(url);fs=geo.get("features",[])
    if geo.get("type")!="FeatureCollection" or len(fs)!=n:raise ValueError("Incomplete shoreline feature response")
   except Exception as e:
    record["hostedError"]=str(e)
    geo,raw,archive_hash=bulk_lines(bounds)
    fs=geo["features"];n=len(fs);url=bulk_url
    record["archiveSha256"]=archive_hash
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
(out/"receipt.json").write_text(json.dumps(receipt,indent=2,default=str))
print(json.dumps({**receipt,"records":[{k:v for k,v in r.items() if k!="sourceAttributes"} for r in records]},indent=2,default=str))
if any(r["status"]!="comparison-only" for r in records):raise SystemExit(1)
