#!/usr/bin/env python3
"""Exact-implementation evidence, never independent clearance. Preserve every gap."""
import concurrent.futures, datetime, hashlib, json, math, os, pathlib, subprocess, sys, urllib.parse, urllib.request, zipfile
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from shapely.geometry import Point, LineString, Polygon, box, shape
from shapely.ops import transform, unary_union
from shapely import make_valid
from pyproj import Transformer

root,out=map(pathlib.Path,sys.argv[1:3])
dest=out/"landing-review";dest.mkdir(exist_ok=True)
read=lambda p:json.loads(p.read_text())
def write(p,value):p.write_text(json.dumps(value,indent=2,default=str)+"\n")
def sha(p):return hashlib.file_digest(p.open("rb"),"sha256").hexdigest()
def get(url,p,cap=12_000_000,timeout=25):
    req=urllib.request.Request(url,headers={"User-Agent":"IsleRoyalePlanningEvidence/1.0"})
    with urllib.request.urlopen(req,timeout=timeout) as response:
        data=response.read(cap+1)
        if len(data)>cap:raise ValueError("response exceeds bounded acquisition")
        final=response.geturl()
    p.write_bytes(data)
    return {"url":url,"returnedUrl":final,"sha256":sha(p),"bytes":len(data),"retrievedUTC":datetime.datetime.now(datetime.timezone.utc).isoformat()}
def url(base,params):return base+"?"+urllib.parse.urlencode(params)
fw=Transformer.from_crs(4326,32616,always_xy=True).transform
back=Transformer.from_crs(32616,4326,always_xy=True).transform
def pt(ll):return Point(*fw(ll[1],ll[0]))
def line(ll):return LineString([tuple(pt(p).coords[0]) for p in ll])
def poly(rings):
    polys=[Polygon(r) for r in rings]
    outer=[p for p in polys if not p.exterior.is_ccw]
    holes=[p for p in polys if p.exterior.is_ccw]
    if not outer:outer,holes=polys[:1],polys[1:]
    g=unary_union([make_valid(p) for p in outer])
    if holes:g=g.difference(unary_union([make_valid(p) for p in holes]))
    return transform(fw,g)
preview=pathlib.Path("public/isle-royale-map/expedition-preview")
network_path=preview/"coastal-preview-network.json"
bundle=read(network_path)
original=read(preview/"interactive-rehearsal-network.json")
official_path=pathlib.Path("public/isle-royale-map/data/official-portages-2026.json")
official={p["number"]:p for p in read(official_path)["portages"]}
orig_masks={w["id"]:transform(fw,make_valid(Polygon(w["rings"][0],w["rings"][1:]))) for w in original["water"]}
source=read(root/"usgs-3dhp-water-features.json")
named={}
for f in source["features"]:
    name=f["attributes"].get("gnisidlabel")
    rings=f["geometry"].get("rings",[])
    if name and rings:named.setdefault(name.lower(),[]).append(poly(rings))
named={k:unary_union(v) for k,v in named.items()}
aliases={"lake-richie":["lake richie","richie lake"],"lake-lesage":["lake lesage","lesage lake"],"lake-livermore":["lake livermore","livermore lake"],"chickenbone-lake":["chickenbone lake"],"mccargoe-cove":["lake superior"]}
trails=[]
for f in read(root/"nps-national-trails.json")["features"]:
    for i,p in enumerate(f["geometry"].get("paths",[])):
        if len(p)>1:trails.append((f["attributes"],i,transform(fw,LineString(p))))
trail_union=unary_union([g for _,_,g in trails])
refs={
 8:("portage-from-lake-lesage-to-lake-richie","South LeSage / north Richie; steep, wet low areas."),
 9:("portage-from-lake-livermore-to-lake-lesage","Southwest Livermore / northwest LeSage; Greenstone Ridge."),
 10:("portage-from-chickenbone-lake-to-lake-livermore","Northwest Livermore; beaver activity and washed-out appearance possible."),
 11:("portage-from-mccargoe-cove-to-chickenbone-lake","Northern tip of Chickenbone; no paddle connection from McCargoe Dock."),
 6:("portage-from-lake-richie-to-chippewa-harbor","Southern tip of Richie / northwest Chippewa; prior mapped length conflict.")
}
pairs=[];targets={}
for n,(slug,description) in refs.items():
    record=official[n];ref="https://www.nps.gov/thingstodo/"+slug+".htm"
    try:reference=get(ref,dest/f"p{n}-nps.html",4_000_000)
    except Exception as e:reference={"url":ref,"status":"unavailable","error":str(e)[:250]}
    p=next((p for p in bundle["portages"] if p["officialPortageId"]==record["id"]),None)
    row={"number":n,"officialId":record["id"],"officialMiles":record["distance_miles"],"NPS":reference,"publishedAccessArea":description,"status":"HOLD-independent-endpoint-review","accepted":False}
    if p is None:
        row.update(status="EXCLUDED-no-runtime-candidate",reason="No source-reconciled candidate connector; existing exclusions retained. P6 prior trail length 2.1864 mi versus published 1.2 mi; both endpoints unresolved.")
        pairs.append(row);continue
    geom=line(p["geometry"]);row["mappedTrailMiles"]=round(geom.length/1609.344,5)
    row["mappedVsPublishedMiles"]=round(row["mappedTrailMiles"]-record["distance_miles"],5)
    row["outsideNpsTrailWithin2mMeters"]=round(geom.difference(trail_union.buffer(2)).length,3)
    row["nearbyNpsTrailParts"]=[{"attributes":a,"part":i,"distanceM":round(g.distance(geom),3),"overlapWithin2mM":round(g.intersection(geom.buffer(2)).length,3)} for a,i,g in trails if g.distance(geom)<25]
    row["ends"]=[]
    for side,idx in [("entry",0),("exit",-1)]:
        end=p[side];a=pt(end["point"]);b=Point(geom.coords[idx]);mask=orig_masks[end["waterId"]]
        newer=next((named[k] for k in aliases.get(end["waterId"],[]) if k in named),None)
        candidates=sorted(trails,key=lambda t:t[2].distance(b))[:3]
        endpoint={"id":end["id"],"waterId":end["waterId"],"waterApproachLatLon":end["point"],"trailEndLatLon":p["geometry"][idx],"sourceEvidenceId":end.get("evidenceId"),"omittedGapM":round(a.distance(b),3),"originalNhdCoversApproach":bool(mask.covers(a)),"originalNhdBoundaryDistanceM":round(mask.boundary.distance(a),3),"originalNhdTrailEndDistanceM":round(mask.distance(b),3),"threeDhpWaterCoversApproach":bool(newer.covers(a)) if newer is not None else None,"threeDhpBoundaryDistanceM":round(newer.boundary.distance(a),3) if newer is not None else None,"nearestNpsTrailParts":[{"attributes":att,"part":i,"distanceM":round(g.distance(b),3)} for att,i,g in candidates],"status":"UNRESOLVED-physical-approach","missingEvidence":"Independent visual/semantic reconciliation of this specific approach, land-water transition and source gap. Numeric coincidence is not a landing survey."}
        row["ends"].append(endpoint)
        targets[end["id"]]=unary_union([a,b]).buffer(60)
    pairs.append(row)
for place in bundle["places"]:
    if place["id"] not in {"arrival","west-chickenbone","richie-canoe","intermediate","wood"}:continue
    targets["place-"+place["id"]]=pt(place["point"]).buffer(60)
    # A POI or modeled point is not an accepted shore access.
write(dest/"portage-pairs.json",pairs)
write(dest/"campground-approaches.json",[{"id":p["id"],"coordinatesLatLon":p["point"],"waterId":p["waterId"],"sourceEvidenceId":p.get("evidenceId"),"status":"UNRESOLVED-candidate-approach"} for p in bundle["places"] if "place-"+p["id"] in targets])
# Native NOAA 2022 audit is retained unchanged. Additional, independently
# sourced returned windows may help visually reconcile an endpoint, but are
# NOT unioned into the native 0.25m alpha denominator.
naip="https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer"
state="https://imagery.michigan.gov/server/rest/services/Michigan_NAIP_2022/ImageServer"
national="https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer"
index="https://coastalimagery.blob.core.windows.net/digitalcoast/MI_NAIP_2022_9869/index.html"
try:
    cat=get(index,dest/"noaa-mi-naip-index.html",8_000_000)
    cat["note"]="Statewide original imagery listing only; no coverage inferred."
except Exception as e:cat={"url":index,"status":"unavailable","error":str(e)[:250]}
write(dest/"noaa-mi-naip-index-receipt.json",cat)
# Prioritize actual landings; also sample the largest remaining historical gap
# block in each quarter of the route envelope (context only).
native=read(out/"native-imagery-phase9.json")["four-region-cycle-union"]
to_utm=Transformer.from_crs(6345,32616,always_xy=True).transform
groups={}
for g in native["gapBlocks"]:
    b=transform(to_utm,box(*g["bounds6345"]));c=b.centroid
    key=("north" if c.y>5320000 else "south")+"-"+("west" if c.x<360000 else "east")
    if key not in groups or g["unconfirmedPixels"]>groups[key][0]:groups[key]=(g["unconfirmedPixels"],b)
for key,(_,g) in groups.items():targets["gap-sample-"+key]=g.centroid.buffer(60)
def acquire(item):
    key,g=item;results=[];bbox=",".join(str(x) for x in g.bounds)
    c=g.centroid;lon,lat=back(c.x,c.y);chosen=None
    try:
        q=url(naip+"/query",{"where":"1=1","geometry":f"{lon},{lat}","geometryType":"esriGeometryPoint","inSR":4326,"spatialRel":"esriSpatialRelIntersects","outFields":"*","returnGeometry":"true","outSR":4326,"f":"json"})
        p=dest/(key+"-naip-catalog.json");receipt=get(q,p,3_000_000);data=read(p)
        if data.get("error"):raise ValueError(str(data["error"]))
        primary=[f["attributes"] for f in data.get("features",[]) if str(f["attributes"].get("Category"))=="1"]
        chosen=max(primary,key=lambda x:(int(x.get("Year") or 0),int(x["OBJECTID"]))) if primary else None
        results.append({"kind":"NAIP catalog","primaryCount":len(primary),"selected":chosen,**receipt})
    except Exception as e:results.append({"kind":"NAIP catalog","status":"unavailable","error":str(e)[:250]})
    base={"bbox":bbox,"bboxSR":"32616","imageSR":"32616","size":"300,300","format":"tiff","f":"image"}
    requests=[]
    if chosen:requests.append(("usgs-naip-locked",url(naip+"/exportImage",{**base,"mosaicRule":json.dumps({"mosaicMethod":"esriMosaicLockRaster","lockRasterIds":[chosen["OBJECTID"]],"mosaicOperation":"MT_FIRST"})})))
    requests.append(("mi-naip-2022",url(state+"/exportImage",base)))
    requests.append(("usgs-national-context",url(national+"/export",{**base,"format":"tiff","transparent":"true"})))
    for kind,req in requests:
        p=dest/(key+"-"+kind+".tif")
        try:
            receipt=get(req,p,8_000_000)
            with rasterio.open(p) as ds:
                if ds.crs is None or ds.count<3:raise ValueError("not georeferenced RGB")
                target=transform(Transformer.from_crs(32616,ds.crs,always_xy=True).transform,g)
                inside=rasterize([(target,1)],out_shape=(ds.height,ds.width),transform=ds.transform).astype(bool)
                valid=(ds.dataset_mask()==255)&np.any(ds.read([1,2,3])!=0,axis=0)
                results.append({"kind":kind,**receipt,"crs":str(ds.crs),"bounds":list(ds.bounds),"pixelSize":list(ds.res),"targetPixelsWithinReturnedRaster":int(inside.sum()),"validNonzeroPixels":int((inside&valid).sum()),"returnedFootprintContainsTarget":bool(box(*ds.bounds).covers(target)),"status":"returned-context-only-not-native-opacity-or-landing-proof"})
        except Exception as e:results.append({"kind":kind,"url":req,"status":"unavailable-or-unusable","error":str(e)[:250]})
    return key,results
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:imagery=dict(pool.map(acquire,targets.items()))
write(dest/"supplemental-imagery.json",imagery)
# Preserve original-scene download option responses instead of treating export
# windows as original native data. Only allow the documented official host.
original_options={}
for key,rows in imagery.items():
    for row in rows:
        if row.get("kind")!="NAIP catalog" or not row.get("selected"):continue
        a=row["selected"];u=a.get("download_url");name=a.get("raster_name") or str(a["OBJECTID"])
        if name in original_options:continue
        if not u or urllib.parse.urlparse(u).hostname!="earthexplorer.usgs.gov":
            original_options[name]={"status":"no verified public original-scene download option","url":u};continue
        try:
            receipt=get(u,dest/("original-option-"+str(a["OBJECTID"])+".html"),2_000_000,15)
            original_options[name]={"status":"download-option response only; original raster bytes not verified",**receipt}
        except Exception as e:original_options[name]={"status":"original download option unavailable or bounded response","url":u,"error":str(e)[:250]}
write(dest/"original-scene-options.json",original_options)
head=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
manifest={"schema":"isle-royale-exact-head-geographic-review/v1","implementationHead":head,"decision":"HOLD-review-required","sourceArchives":{"coastal":{"tag":"isle-royale-coastal-evidence-00581b664b05","sha256":sha(pathlib.Path("coastal-source-evidence.zip"))},"interior":{"tag":"isle-royale-unified-evidence-supplement-d784a7fa4674","sha256":sha(pathlib.Path("interior-baseline.zip"))},"phase6":{"artifactId":16354483546,"sha256":sha(pathlib.Path("phase6.zip"))}},"runtimePreviewNetworkSha256":sha(network_path),"officialPortagesSha256":sha(official_path),"evidenceFiles":{str(p.relative_to(out)):sha(p) for p in sorted(out.rglob("*")) if p.is_file()},"acceptedLandings":[],"acceptedPortages":[],"reviewerIdentity":None,"reviewerRole":None,"authenticatedSessionEvidence":None,"reviewedCommitConfirmation":None,"reviewerDecision":None,"reviewPermalink":None,"signedAt":None,"limitations":["Returned supplemental windows are not original native coverage or verified landings.","The phase7 regenerated diagnostic network and staged preview network are separately hashed; do not assume identical bytes.","No independent review performed; P6 remains excluded; no source gap bridged.","Owner confirmation and production activation are separate."]}
write(out/"exact-head-review-manifest.json",manifest)
print("LANDING_REVIEW "+json.dumps({"head":head,"pairs":[{"number":p["number"],"status":p["status"],"mappedTrailMiles":p.get("mappedTrailMiles"),"ends":[{k:e[k] for k in ["id","omittedGapM","originalNhdCoversApproach","threeDhpWaterCoversApproach","threeDhpBoundaryDistanceM"]} for e in p.get("ends",[])]} for p in pairs],"imageryTargets":len(targets),"returnedContextWindows":sum(x.get("status","").startswith("returned-context") for rows in imagery.values() for x in rows),"nativeOpaquePercent":native["opaquePercent"],"acceptedPairs":0,"status":"HOLD"}),flush=True)
