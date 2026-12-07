"""Research only: locate the mileage discrepancy without creating routable water."""
import json, math, sys
from pathlib import Path
from shapely.geometry import shape, Point, LineString, box
from shapely.ops import transform
root=Path(sys.argv[1] if len(sys.argv)>1 else "routing-evidence")
def read(name): return json.loads((root/name).read_text())
def xy(x,y,z=None): return ((x+88.68)*111195*math.cos(math.radians(48.03)),(y-48.03)*111195)
def ll(p): return [p.x/(111195*math.cos(math.radians(48.03)))-88.68,p.y/111195+48.03]
match=read("portage-candidates.json")
diagnostics=[d for d in match["finalDiagnostics"] if d["mappedMiles"] is not None]
if not diagnostics: raise SystemExit("No mapped trail hypotheses")
hyp=min(diagnostics,key=lambda d:(d["fromShoreMeters"],d["toShoreMeters"],d["mappedMiles"]))
start=Point(*map(float,hyp["from"].split(",")))
end=Point(*map(float,hyp["to"].split(",")))
trails=read("nps-trails.json")["features"]
lines=[]
for f in trails:
 p=f.get("properties",{})
 if "indian portage" in str(p.get("MAPLABEL","")).lower():
  g=shape(f["geometry"])
  lines.extend(g.geoms if g.geom_type=="MultiLineString" else [g])
startm=transform(xy,start);endm=transform(xy,end)
line=min((transform(xy,g) for g in lines),key=lambda g:g.distance(startm)+g.distance(endm))
a=line.project(startm);b=line.project(endm)
direction=1 if b>a else -1
expected=1.2*1609.344
target=line.interpolate(a+direction*expected)
extent=box(-88.71,48.015,-88.64,48.055)
evidence=[]
for filename in ["chippewa-areas.json","chippewa-flowlines.json","chippewa-waterbodies.json"]:
 try: raw=read(filename)
 except FileNotFoundError: continue
 for f in raw["features"]:
  p={k.upper():v for k,v in f.get("properties",{}).items()}
  g=shape(f["geometry"]).intersection(extent)
  if g.is_empty or not g.is_valid: continue
  g=transform(xy,g)
  nearest=g.boundary if g.geom_type in ("Polygon","MultiPolygon") else g
  if nearest.is_empty: continue
  d=nearest.distance(target)
  if d>600: continue
  evidence.append({"source":filename,"name":p.get("GNIS_NAME"),"fcode":p.get("FCODE"),"id":p.get("PERMANENT_IDENTIFIER") or p.get("OBJECTID"),"geometry":g.geom_type,"distanceFromExpectedTrailEndMeters":round(d,1)})
result={"status":"diagnostic-only","officialMiles":1.2,"mappedMainlineMiles":round(abs(b-a)/1609.344,3),"expectedTrailEnd":ll(target),"startAccessOffsetMeters":round(line.distance(startm),1),"endAccessOffsetMeters":round(line.distance(endm),1),"nearbyHydrography":sorted(evidence,key=lambda e:e["distanceFromExpectedTrailEndMeters"])[:25],"warning":"A flowline is not a navigable corridor; no polygon is inferred from its width. Mile-based point is a search hypothesis, not a verified landing."}
(root/"chippewa-discrepancy.json").write_text(json.dumps(result,indent=2))
print(json.dumps(result,indent=2))
