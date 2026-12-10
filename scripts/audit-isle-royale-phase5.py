#!/usr/bin/env python3
"""Phase 5: archive-pinned diagnostic geography, not landing or navigation approval."""
import concurrent.futures as cf
import json, math, pathlib, sys, tempfile, zipfile
import numpy as np
import pyogrio
import rasterio
from rasterio.enums import Resampling
from pyproj import Transformer
from shapely.geometry import Point, LineString, Polygon, shape
from shapely.ops import transform, unary_union, nearest_points
from shapely.strtree import STRtree
from shapely import make_valid

root=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
def read(p): return json.loads(p.read_text())
def write(p,v): p.write_text(json.dumps(v,indent=2,default=str)+"\n")
fw=Transformer.from_crs(4326,32616,always_xy=True).transform
inv=Transformer.from_crs(32616,4326,always_xy=True).transform
image_transform=Transformer.from_crs(32616,6345,always_xy=True).transform
def latlon(p): return list(reversed(inv(p.x,p.y)))
def valid(g): return g if g.is_valid else make_valid(g)
def point(v): return Point(*fw(*v[:2]))
source=read(root/"usgs-3dhp-water-features.json")
named={}
for f in source["features"]:
    name=f["attributes"].get("gnisidlabel")
    rings=f["geometry"].get("rings",[])
    if not rings or not name: continue
    # Esri outer rings clockwise; inland feature may have multiple exterior rings.
    if name=="Lake Superior":
        superior=transform(fw,shape({"type":"Polygon","coordinates":rings}))
        assert superior.is_valid
        continue
    outer=[Polygon(r) for r in rings if not Polygon(r).exterior.is_ccw]
    holes=[Polygon(r) for r in rings if Polygon(r).exterior.is_ccw]
    if not outer: outer=[Polygon(rings[0])]; holes=[Polygon(r) for r in rings[1:]]
    g=unary_union([valid(p) for p in outer])
    if holes: g=g.difference(unary_union([valid(p) for p in holes]))
    if not g.is_empty: named.setdefault(name,[]).append(transform(fw,g))
named={k:unary_union(v) for k,v in named.items()}
assert "Lake Richie" in named or "Richie Lake" in named, list(named)
named["Lake Superior"]=superior
trails=read(root/"nps-national-trails.json")
byid={}
for f in trails["features"]:
    oid=f["attributes"]["OBJECTID"]
    for i,coords in enumerate(f["geometry"].get("paths",[])):
        if len(coords)>1: byid.setdefault(oid,[]).append((i,transform(fw,LineString(coords))))
audit=read(root/"coastal-evidence-audit.json")
rows=[];targets={}
for port in audit["portages"]["requestedPortages"]:
    n=port["number"]; rows_for_port=[]
    for oid in port["candidateTrailObjectIds"]:
        for part,line in byid.get(oid,[]):
            rec={"objectId":oid,"part":part,"mappedMiles":round(line.length/1609.344,4),"endpoints":[]}
            for side,c in [("start",line.coords[0]),("end",line.coords[-1])]:
                p=Point(c); key=f"portage-{n}-trail-{oid}-{part}-{side}"
                near=sorted((g.distance(p),name) for name,g in named.items())[:4]
                rec["endpoints"].append({"id":key,"lonLat":list(inv(*c)),"nearestNamedWater":[{"name":name,"distanceM":round(d,2)} for d,name in near]})
                targets[key]=p.buffer(50)
            if n==6:
                lake=named.get("Lake Richie",named.get("Richie Lake"))
                # Compare closest points on complete retained trail to both named water masks.
                a,b=nearest_points(line,lake); c,d=nearest_points(line,superior)
                offsets=[line.project(a),line.project(c)]
                rec["closestWaterSubsegment"]={"richieGapM":round(a.distance(b),2),"superiorGapM":round(c.distance(d),2),"mappedAlongTrailMiles":round(abs(offsets[1]-offsets[0])/1609.344,4),"richieTrailLonLat":list(inv(a.x,a.y)),"superiorTrailLonLat":list(inv(c.x,c.y)),"limitation":"Nearest Superior point does not establish Chippewa Harbor or a navigable creek; not a landing assignment."}
                for side,p in [("richie-nearest",a),("superior-nearest",c)]: targets[f"portage-6-{oid}-{part}-{side}"]=p.buffer(50)
            rows_for_port.append(rec)
    rows.append({"number":n,"from":port["from"],"to":port["to"],"officialMiles":port["publishedMiles"],"status":"unverified-landing-pair","sourceTrailParts":rows_for_port})
with tempfile.TemporaryDirectory() as td:
    tmp=pathlib.Path(td)
    with zipfile.ZipFile(root/"noaa-cusp-great-lakes.zip") as z:
        for n in z.namelist():
            if pathlib.Path(n).suffix.lower() in {".shp",".shx",".dbf",".prj"}: (tmp/pathlib.Path(n).name).write_bytes(z.read(n))
    df=pyogrio.read_dataframe(tmp/"Great_Lakes.shp",where="SOURCE_ID = 'GC10840'").to_crs(32616)
    assert len(df)==495
    coast=unary_union(list(df.geometry))
# Real archived candidate masks; no fabricated dock, campground, or portage.
revision="phase5-archived-coastal-diagnostic"
bundle={"schemaVersion":1,"revision":revision,"purpose":"geographic-rehearsal-not-release","review":"candidate-only","evidenceId":"archive:00581b664b05","water":[],"portages":[],"places":[],"seams":[]}
probes=[]
for region in ["western","north-shore","northeastern","south-shore"]:
    w=read(root/"superior-regions"/(region+".json"))
    w.update(id="superior-"+region,name="Lake Superior",source="archived USGS NHD-lineage water geometry",review="candidate-only",revision=revision)
    bundle["water"].append(w)
    mask=unary_union([Polygon(p["rings"][0],p["rings"][1:]) for p in w["polygons"]])
    eligible=mask.buffer(-40).intersection(coast.buffer(400))
    parts=list(eligible.geoms) if hasattr(eligible,"geoms") else [eligible]
    probe=None
    for poly in sorted(parts,key=lambda x:-x.area):
        if poly.is_empty or poly.area<1000: continue
        p=poly.representative_point()
        for r in [250,150,100,75]:
            for angle in range(0,360,15):
                t=math.radians(angle)
                q=Point(p.x+r*math.cos(t),p.y+r*math.sin(t))
                l=LineString([p,q])
                if eligible.covers(l) and superior.covers(l):
                    probe=l; break
            if probe is not None: break
        if probe is not None: break
    if probe is None: raise RuntimeError("No defensible diagnostic chord in "+region)
    key="route-"+region
    targets[key]=probe.buffer(50)
    probes.append({"id":key,"region":region,"waterId":w["id"],"from":latlon(Point(probe.coords[0])),"to":latlon(Point(probe.coords[-1])),"lengthM":round(probe.length,2),"status":"diagnostic-chord-not-cleared"})
write(out/"candidate-network.json",bundle); write(out/"route-probes.json",probes)
# Sample original alpha channel with overlap union at 10 m points in each target.
records=read(root/"imagery-review"/"imagery-inspection.json")["tiles"]
assets={a["name"]:a for pg in read(pathlib.Path("coastal-release-assets.json")) for a in pg}
assert len(records)==132
for r in records:
    a=assets[r["filename"]]; assert a["size"]==r["sizeBytes"] and a["digest"]=="sha256:"+r["sha256"]
samples={}
for key,g in targets.items():
    g=transform(image_transform,g); x0,y0,x1,y1=g.bounds
    pts=[(x,y) for x in np.arange(math.floor(x0/10)*10+5,x1,10) for y in np.arange(math.floor(y0/10)*10+5,y1,10) if g.covers(Point(x,y))]
    samples[key]={"points":np.asarray(pts,dtype=float),"opaque":np.zeros(len(pts),bool),"seen":np.zeros(len(pts),bool)}
def tile(r):
    b=r["bounds"]; jobs=[]
    for k,s in samples.items():
        p=s["points"]
        ix=np.flatnonzero((p[:,0]>=b["left"])&(p[:,0]<b["right"])&(p[:,1]>=b["bottom"])&(p[:,1]<b["top"]))
        if len(ix): jobs.append((k,ix,p[ix]))
    if not jobs: return [],None
    try:
        url=assets[r["filename"]]["browser_download_url"]
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",GDAL_HTTP_TIMEOUT="25",GDAL_HTTP_MAX_RETRY="1",CPL_VSIL_CURL_USE_HEAD="NO"):
            with rasterio.open("/vsicurl/"+url) as ds:
                assert ds.crs.to_epsg()==6345 and ds.count==5 and ds.colorinterp[4].name=="alpha"
                ans=[]
                for k,ix,pts in jobs:
                    # Native-resolution pixels at each target sample (not downsampled thumbnail).
                    vals=np.array([v[0] for v in ds.sample(pts,indexes=5)])
                    ans.append((k,ix,vals==255))
                return ans,None
    except Exception as e: return [],{"tile":r["filename"],"error":str(e)[:300]}
fail=[]
with cf.ThreadPoolExecutor(max_workers=6) as pool:
    for result,error in pool.map(tile,records):
        if error: fail.append(error)
        for k,ix,opaque in result:
            samples[k]["seen"][ix]=True; samples[k]["opaque"][ix]|=opaque
imagery={k:{"samples":len(s["points"]),"seen":int(s["seen"].sum()),"opaque":int(s["opaque"].sum()),"notConfirmedOpaque":int((~s["opaque"]).sum())} for k,s in samples.items()}
# Re-open source S-57 cells and updates. Full geometry (not representative points).
cells=["US2GRLBB","US2GRLCB","US4MI2UE","US4MI2UF","US4MI2UG","US4MI2VE","US4MI2VF","US4MI2VG","US4MI2VH","US4MI2WH"]
layers=["OBSTRN","UWTROC","WRECKS","SOUNDG","DEPARE","DEPCNT","RESARE","RECTRC","NAVLNE","FAIRWY","CTNARE"]
coverage=[]; detailed=[]; enc={l:[] for l in layers}; cell_report=[]
with tempfile.TemporaryDirectory() as td:
    tmp=pathlib.Path(td)
    with zipfile.ZipFile(root/"noaa-enc-mi.zip") as z:
        for n in z.namelist():
            if any(n.startswith("ENC_ROOT/"+c+"/") for c in cells) and not n.endswith("/"): (tmp/pathlib.Path(n).name).write_bytes(z.read(n))
    for c in cells:
        base=tmp/(c+".000"); assert base.exists(),c
        ds=pyogrio.read_dataframe(base,layer="DSID",UPDATES="APPLY").iloc[0]
        scale=int(ds.get("DSPM_CSCL") or ds.get("DSID_CSCL"))
        cov=pyogrio.read_dataframe(base,layer="M_COVR",UPDATES="APPLY").to_crs(32616)
        a=unary_union([valid(g) for g in cov.loc[cov.CATCOV==1,"geometry"]]); b=unary_union([valid(g) for g in cov.loc[cov.CATCOV==2,"geometry"]]); g=a.difference(b)
        coverage.append(g)
        if scale<=90000:detailed.append(g)
        available={l for l,_ in pyogrio.list_layers(base)}
        cell_report.append({"cell":c,"scale":scale,"update":str(ds.get("DSID_UPDN")),"layers":sorted(set(layers)&available)})
        for l in layers:
            if l not in available:continue
            frame=pyogrio.read_dataframe(base,layer=l,UPDATES="APPLY").to_crs(32616)
            for i,r in frame.iterrows():
                if r.geometry is not None and not r.geometry.is_empty:
                    enc[l].append((str(r.get("LNAM") or c+":"+l+":"+str(i)),valid(r.geometry)))
all_cov=unary_union(coverage); detail_cov=unary_union(detailed)
enc_rows={}
for l,features in enc.items():
    geoms=[g for _,g in features]; tree=STRtree(geoms)
    for k,g in targets.items():
        # Independently enumerate full geometries by brute-force, not the index result.
        indexed=set(map(int,tree.query(g,predicate="intersects")))
        brute={i for i,x in enumerate(geoms) if x.intersects(g)}
        assert indexed==brute,(k,l,indexed^brute)
        ids={features[i][0] for i in brute}
        enc_rows.setdefault(k,{})[l]={"intersectingFeatures":len(ids),"indexBruteAgreement":True}
for k,g in targets.items():
    # Portage endpoint buffers include land; use only water for coverage denominator.
    water=g.intersection(superior)
    enc_rows[k]["superiorWaterCoverage"]={"waterSqM":round(water.area,2),"allChartSqM":round(water.intersection(all_cov).area,2),"detailedChartSqM":round(water.intersection(detail_cov).area,2)}
report={"status":"HOLD","purpose":"diagnostic-only-not-geographic-clearance","portages":rows,"routeProbes":probes,"targetImagery":imagery,"imageryReadErrors":fail,"encCells":cell_report,"targetEnc":enc_rows,"limitations":["No actual landing pair accepted; closest-point diagnostics do not establish named access.","Target buffers and short source-water chords are diagnostic, not proposed visitor corridors.","Full ENC indexed versus exhaustive geometric intersection agreement is computational reproducibility, not independent reviewer acceptance.","Image alpha samples do not certify current shoreline, unobserved pixels, or safe access."]}
write(out/"phase5-diagnostic.json",report)
print(json.dumps(report,default=str))
