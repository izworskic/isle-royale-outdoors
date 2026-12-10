#!/usr/bin/env python3
"""Phase 6 continuous native-pixel and ENC diagnostics; never geographic acceptance."""
import concurrent.futures as cf
from contextlib import ExitStack
from rasterio.features import rasterize
from rasterio.windows import Window
from rasterio.transform import from_origin
from shapely.geometry import box
from shapely.ops import substring
import urllib.request, urllib.parse
import hashlib, json, math, pathlib, sys, tempfile, zipfile
import numpy as np
import pyogrio
import rasterio
from rasterio.enums import Resampling
from pyproj import Transformer
from shapely.geometry import Point, LineString, Polygon, shape
from shapely.ops import transform, unary_union, nearest_points
from shapely.strtree import STRtree
from shapely import make_valid, constrained_delaunay_triangles
from shapely.prepared import prep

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
# NPS official regulatory zone geometry is a named-area corroborator, not a landing survey.
# This retained normalized web layer has a pinned source manifest, including per-zone IRMA files.
zone_path=pathlib.Path("public/isle-royale-map/data/quiet-no-wake-zones.geojson")
zone_manifest=read(zone_path.with_name("context-layer-manifest.json"))["layers"]["quiet_no_wake"]
assert hashlib.sha256(zone_path.read_bytes()).hexdigest()==zone_manifest["sha256"]
zones={f["properties"]["name"]:transform(fw,valid(shape(f["geometry"]))) for f in read(zone_path)["features"]}
assert len(zones)==22 and "Chippewa Harbor" in zones
trails=read(root/"nps-national-trails.json")
byid={}
for f in trails["features"]:
    oid=f["attributes"]["OBJECTID"]
    for i,coords in enumerate(f["geometry"].get("paths",[])):
        if len(coords)>1: byid.setdefault(oid,[]).append((i,transform(fw,LineString(coords))))
# Restrict only the expensive tolerance-buffer operation to a padded local
# envelope. The target is >=100 m from artificial clip edges, much farther
# than the unchanged 0.05 m tolerance. All source geometry inside the relevant
# neighborhood is preserved; no mask simplification or tolerance expansion.
def local_source_tolerance(target):
    x,y,X,Y=target.bounds
    return superior.intersection(box(x-100,y-100,X+100,Y+100)).buffer(.05)
mode=sys.argv[3]
assert mode in {"prepare","audit"}
review={"review":"candidate-only","evidenceId":"phase6-archive-diagnostic:00581b664b05"}
def tr(i):
    assert len(byid[i])==1,i
    return byid[i][0][1]
def endpoints(g):return [Point(g.coords[0]),Point(g.coords[-1])]
def m(g):return round(g.length/1609.344,4)
def d(a,b):return round(a.distance(b),2)
def enddist(g,area):return [d(p,area) for p in endpoints(g)]
richie=named.get("Lake Richie",named.get("Richie Lake"))
main=tr(8061);south=tr(10391)
sj,mj=nearest_points(south,main);sw,rw=nearest_points(south,richie)
cz,zp=nearest_points(main,zones["Chippewa Harbor"])
p6main=substring(main,main.project(mj),main.project(cz))
p6access=substring(south,south.project(sw),south.project(sj))
rt=tr(10148);moskey=tr(8795)
rj,ij=nearest_points(rt,main);off=main.project(ij)
local=substring(main,max(0,off-400),min(main.length,off+400))
rland,lakept=nearest_points(local,richie)
rmain=substring(main,off,main.project(rland))
p7parts=[rt,moskey,rmain] if rmain.geom_type=="LineString" else [rt,moskey]
interior_path=pathlib.Path("public/isle-royale-map/expedition-preview/interactive-rehearsal-network.json")
raw=interior_path.read_bytes();assert hashlib.sha256(raw).hexdigest()=="7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a"
old=json.loads(raw)
p2=next(p for p in old["portages"] if p["officialPortageId"]=="siskiwit-lake-intermediate-lake")
p2line=transform(fw,LineString([list(reversed(p)) for p in p2["geometry"]]))
atlas=read(interior_path.with_name("atlas-reference.json"))
pickerel=next(p for p in atlas["points"] if p["name"]=="Pickerel Cove")
pickerelpoint=point(list(reversed(pickerel["point"])))
pickerel_zone=zones["Robinson Bay"]
inventory=[]
for f in trails["features"]:
    at=f["attributes"]
    for i,g in byid.get(at["OBJECTID"],[]):
        inventory.append({"objectId":at["OBJECTID"],"part":i,"label":at.get("MAPLABEL") or at.get("TRLNAME"),"lengthMi":m(g),"distanceToPoiM":d(g,pickerelpoint),"distanceToCombinedZoneM":d(g,pickerel_zone)})
inventory.sort(key=lambda r:r["distanceToPoiM"])
portages={
 "1":{"status":"HOLD","rejectedObjectId":7552,"rejectedDistanceToRetainedP2M":d(tr(7552),p2line),"rejectedEndpointDistancesToIntermediateM":enddist(tr(7552),named["Intermediate Lake"]),"candidateObjectId":9010,"candidateMiles":m(tr(9010)),"candidateMaloneDistancesM":enddist(tr(9010),zones["Malone Bay"]),"candidateSiskiwitDistancesM":enddist(tr(9010),named["Siskiwit Lake"]),"reason":"7552 is consistent with P2, not P1; 9010 exceeds published 0.3 mi; no verified carry endpoints."},
 "5":{"status":"HOLD","candidateObjectId":10198,"miles":m(tr(10198)),"reason":"Named-area proximity only; exact landing pair and water approach unresolved."},
 "6":{"status":"EXCLUDE-unresolved-mileage-and-access","officialMiles":1.2,"mainlineMiles":m(p6main),"accessMiles":m(p6access),"combinedMiles":round((p6main.length+p6access.length)/1609.344,4),"reason":"Keep official 1.2 mi as published information only. Neither mapped hiking alignment nor unmapped creek is approved."},
 "7":{"status":"HOLD","objectIds":[10148,8795,8061],"mainTrailMiles":m(rt),"moskeyAccessMiles":m(moskey),"richieMainlineMiles":m(rmain),"combinedMiles":round(sum(g.length for g in p7parts)/1609.344,4),"moskeyJunctionGapM":d(rt,moskey),"richieJunctionGapM":d(rj,ij),"richieNearestWaterGapM":d(rland,lakept),"moskeyEndpointDistancesM":enddist(moskey,zones["Moskey Basin"]),"reason":"NPS hiking guide corroborates junctions; nearest water is not an identified carry landing."},
 "12":{"status":"EXCLUDE-no-defensible-trail","officialMiles":0.1,"historicalOppositeArea":"Herring Bay","poiId":pickerel["id"],"enumeratedTrailParts":len(inventory),"nearestToPoi":inventory[:8],"nearestToCombinedZone":sorted(inventory,key=lambda r:r["distanceToCombinedZoneM"])[:8],"reason":"NPS campground description confirms carry exists; NPS history names Herring Bay. National trail archive has no source-linked numbered trail with two corroborated landings."},
 "13":{"status":"HOLD","candidateObjectId":8900,"miles":m(tr(8900)),"excludedFromCarryObjectId":7780,"unrelatedTrailMiles":m(tr(7780)),"reason":"7780 is Lane Cove hiking trail, not the short 8900 candidate. Its inland end is not a proposed portage landing; retain gap in imagery ledger."},
 "14":{"status":"HOLD","candidateObjectId":9897,"miles":m(tr(9897)),"officialElevationFt":8,"reason":"Both named zones corroborated; landing access unreviewed."},
 "15":{"status":"HOLD","candidateObjectId":9345,"miles":m(tr(9345)),"reason":"Both named zones corroborated; landing access unreviewed."},
 "16":{"status":"HOLD","candidateObjectId":7703,"miles":m(tr(7703)),"tobinDistancesM":enddist(tr(7703),zones["Tobin Harbor"]),"superiorDistancesM":enddist(tr(7703),superior),"reason":"Greenstone p7 places #16 near Suzy's Cave; Rock Harbor area guide p2 depicts the 0.2-mile connector there rather than at marina. NPS place page confirms connecting spur; broad named-area corroboration only."}}
targets={"P1-9010":tr(9010).buffer(50),"P5-10198":tr(10198).buffer(50),"P6-main-and-access":unary_union([p6main,p6access]).buffer(50),"P7-connected-hiking-candidate":unary_union(p7parts).buffer(50),"P13-8900":tr(8900).buffer(50),"P13-7780-excluded-inland-end":endpoints(tr(7780))[-1].buffer(50),"P14-9897":tr(9897).buffer(50),"P15-9345":tr(9345).buffer(50),"P16-7703":tr(7703).buffer(50)}
if mode=="prepare":
    b=json.loads(raw);b["revision"]="phase6-mccargoe-mixed-rehearsal";b["water"]=[w for w in b["water"] if w["id"]!="chippewa-harbor"]
    keep={w["id"] for w in b["water"]}
    b["portages"]=[p for p in b["portages"] if p["entry"]["waterId"] in keep and p["exit"]["waterId"] in keep]
    b["places"]=[p for p in b["places"] if p["waterId"] in keep]
    ids={p["id"] for p in b["places"]}|{q["id"] for p in b["portages"] for q in [p["entry"],p["exit"]]}
    b["precomputed"]["routes"]=[r for r in b["precomputed"]["routes"] if r["from"] in ids and r["to"] in ids]
    b["precomputed"]["networkRevision"]=b["revision"]
    cove=next(w for w in b["water"] if w["id"]=="mccargoe-cove")
    cove["waterBodyId"]="lake-superior";cove["regionId"]="mccargoe-cove"
    cg=transform(fw,Polygon(cove["rings"][0],cove["rings"][1:]));assert cg.is_valid
    reg=read(root/"superior-regions/north-shore.json");reg.update(id="superior-north-shore",name="Lake Superior",source="archived USGS NHD-lineage water geometry",review="candidate-only",revision=b["revision"])
    rg=unary_union([Polygon(p["rings"][0],p["rings"][1:]) for p in reg["polygons"]])
    shared=cg.buffer(-15).intersection(rg.buffer(-40));outside=rg.buffer(-40).difference(cg.buffer(45))
    arrival=next(p for p in b["places"] if p["id"]=="arrival");ap=point(list(reversed(arrival["point"])))
    options=[]
    boundary=cg.boundary.intersection(rg.buffer(-80))
    for seg in getattr(boundary,"geoms",[boundary]):
        if seg.geom_type!="LineString" or seg.length<10:continue
        for off in np.arange(0,seg.length,60):
            p=seg.interpolate(off);q=nearest_points(p,shared)[1];z=nearest_points(p,outside)[1]
            if not 50<=q.distance(z)<=250:continue
            v=np.array([z.x-q.x,z.y-q.y]);v/=np.linalg.norm(v);z=Point(z.x+v[0]*20,z.y+v[1]*20)
            if not outside.covers(z) or not rg.covers(LineString([z,q])):continue
            options.append((q.distance(ap),q,z))
    if not options:raise RuntimeError("No real overlap portal and outside-water approach")
    _,q,z=min(options,key=lambda r:r[0])
    # Candidate-only acceleration; exact original water mask remains the validator.
    inner=cg.buffer(-1,quad_segs=1)
    parts=list(inner.geoms) if inner.geom_type=="MultiPolygon" else [inner]
    tris=[t for part in parts for t in constrained_delaunay_triangles(part).geoms]
    assert 0<len(tris)<=25000
    nodes=[(t.centroid.x,t.centroid.y) for t in tris];edges=[];portals={}
    for i,t in enumerate(tris):
        v=list(t.exterior.coords)[:3]
        for j in range(3):
            key=tuple(sorted((v[j],v[(j+1)%3])))
            if key in portals:
                k=portals[key];mid=tuple((a+b)/2 for a,b in zip(*key));n=len(nodes)
                nodes.append(mid);edges.extend([[i,n],[k,n]])
            else:portals[key]=i
    water=prep(cg)
    assert len(nodes)<=50000 and len(edges)<=150000
    assert all(water.contains(Point(p)) for p in nodes)
    assert all(water.contains(LineString([nodes[a],nodes[b]])) for a,b in edges)
    cove["mesh"]={"schemaVersion":1,"waterId":cove["id"],"review":"candidate-only","evidenceId":cove["evidenceId"],"modeledMarginMeters":0,"nodes":[list(inv(*p)) for p in nodes],"edges":edges}
    print("MESH "+json.dumps({"nodes":len(nodes),"edges":len(edges),"portalToArrivalM":d(q,ap)}),flush=True)
    ll=lambda p:list(reversed(inv(p.x,p.y)))
    seam={"id":"north-mccargoe-overlap",**review,"from":{"id":"north-mccargoe-source",**review,"waterId":reg["id"],"point":ll(q)},"to":{"id":"mccargoe-north-source",**review,"waterId":cove["id"],"point":ll(q)}}
    b["water"].append(reg);b["seams"]=[seam]
    assert len(b["portages"])==7 and len(b["places"])==5
    write(out/"mixed-candidate-network.json",b)
    write(out/"mixed-itinerary.json",{"coastPoint":ll(z),"seamPoint":ll(q),"arrivalPoint":arrival["point"],"scope":"seven-day retained interior itinerary with actual north-shore approach and return via McCargoe; no new portage or facility accepted","coastRegionId":reg["id"]})
    targets["mixed-overlap-approach"]=LineString([z,q]).buffer(50)
else:
    legs={};viewport_counts={}
    compiled=read(out/"mixed-candidate-network.json")
    coastal_ids={w["evidenceId"] for w in compiled["water"] if w["id"] in {"mccargoe-cove","superior-north-shore"}}
    source_disagreement=[]
    for f in sorted(out.glob("mixed-trace-*.json")):
        t=read(f);viewport_counts[str(t["width"])]=len(t["legs"])
        for leg in t["legs"]:
            g=transform(fw,LineString([list(reversed(p)) for p in leg["geometry"]]))
            if g.length<=0:continue
            co=tuple(tuple(p) for p in leg["geometry"]);key=(leg["mode"],leg.get("evidenceId"),min(co,tuple(reversed(co))))
            if key not in legs:legs[key]=g
    groups={"mixed-coastal-water":[],"mixed-interior-water":[],"mixed-portage-traces":[],"mixed-landing-areas":[]}
    for (kind,evidence,co),g in legs.items():
        if kind=="portage":
            groups["mixed-portage-traces"].append(g);groups["mixed-landing-areas"].extend(endpoints(g))
        elif evidence in coastal_ids:
            groups["mixed-coastal-water"].append(g)
            tolerance=local_source_tolerance(g)
            if not tolerance.covers(g):source_disagreement.append({"evidenceId":evidence,"outsideSourceMeters":round(g.difference(tolerance).length,3)})
        else:groups["mixed-interior-water"].append(g)
    targets={k:unary_union(v).buffer(50) for k,v in groups.items() if v}
    coastlegs={f"coastal-leg-{i+1}":g.buffer(50) for i,g in enumerate(groups["mixed-coastal-water"])}
    write(out/"mixed-trace-inventory.json",{"viewports":viewport_counts,"uniqueLegs":len(legs),"coastalSourceDisagreement":source_disagreement,"groupCounts":{k:len(v) for k,v in groups.items()},"scope":"actual worker-returned routes, not synthetic fixtures or safety classification"})
    print("TRACE_INVENTORY "+json.dumps(read(out/"mixed-trace-inventory.json")))
write(out/"portage-dispositions.json",portages)
print("PORTAGE_DISPOSITIONS "+json.dumps(portages,default=str))
# Native pixel-centre alpha union in bounded aligned windows; every pixel of each buffer.
records=read(root/"imagery-review/imagery-inspection.json")["tiles"]
assets={a["name"]:a for pg in read(pathlib.Path("coastal-release-assets.json")) for a in pg}
assert len(records)==132
for r in records:
    a=assets[r["filename"]];assert a["size"]==r["sizeBytes"] and a["digest"]=="sha256:"+r["sha256"]
res=.25;block=1024
anchor_x=records[0]["bounds"]["left"];anchor_y=records[0]["bounds"]["top"]
def native_target(key,g):
    g=transform(image_transform,g);gx0,gy0,gx1,gy1=g.bounds
    candidates=[r for r in records if g.intersects(box(r["bounds"]["left"],r["bounds"]["bottom"],r["bounds"]["right"],r["bounds"]["top"]))]
    x0=math.floor((gx0-anchor_x)/res);x1=math.ceil((gx1-anchor_x)/res)
    y0=math.floor((anchor_y-gy1)/res);y1=math.ceil((anchor_y-gy0)/res)
    totals={"targetPixels":0,"opaquePixels":0,"footprintPixels":0,"unconfirmedBlocks":0,"gapBlocks":[],"errors":[],"candidateTiles":len(candidates)}
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",GDAL_HTTP_TIMEOUT="30",GDAL_HTTP_MAX_RETRY="1",CPL_VSIL_CURL_USE_HEAD="NO"):
      with ExitStack() as stack:
        dslist=[]
        for r in candidates:
          try:
            ds=stack.enter_context(rasterio.open("/vsicurl/"+assets[r["filename"]]["browser_download_url"]))
            assert ds.crs.to_epsg()==6345 and ds.count==5 and ds.colorinterp[4].name=="alpha"
            assert abs(ds.transform.a-res)<1e-8 and abs(ds.transform.e+res)<1e-8 and abs(ds.transform.b)+abs(ds.transform.d)<1e-8
            cx=round((ds.bounds.left-anchor_x)/res);cy=round((anchor_y-ds.bounds.top)/res)
            assert abs(anchor_x+cx*res-ds.bounds.left)<1e-5 and abs(anchor_y-cy*res-ds.bounds.top)<1e-5
            dslist.append((r["filename"],ds,cx,cy))
          except Exception as e:totals["errors"].append({"tile":r["filename"],"error":str(e)[:250]})
        for row in range(y0,y1,block):
          for col in range(x0,x1,block):
            h=min(block,y1-row);w=min(block,x1-col);left=anchor_x+col*res;top=anchor_y-row*res
            if not g.intersects(box(left,top-h*res,left+w*res,top)):continue
            mask=rasterize([(g,1)],out_shape=(h,w),transform=from_origin(left,top,res,res),fill=0,dtype="uint8").astype(bool);n=int(mask.sum())
            if not n:continue
            opaque=np.zeros((h,w),bool);seen=np.zeros((h,w),bool)
            for name,ds,cx,cy in dslist:
                a0=max(col,cx);a1=min(col+w,cx+ds.width);b0=max(row,cy);b1=min(row+h,cy+ds.height)
                if a1<=a0 or b1<=b0:continue
                target=np.s_[b0-row:b1-row,a0-col:a1-col]
                if not mask[target].any():continue
                try:
                    ar=ds.read(5,window=Window(a0-cx,b0-cy,a1-a0,b1-b0))
                    seen[target]|=True;opaque[target]|=ar==255
                except Exception as e:totals["errors"].append({"tile":name,"error":str(e)[:250]})
            cov=int((mask&opaque).sum());foot=int((mask&seen).sum())
            totals["targetPixels"]+=n;totals["opaquePixels"]+=cov;totals["footprintPixels"]+=foot
            if cov<n:
                totals["unconfirmedBlocks"]+=1;totals["gapBlocks"].append({"bounds6345":[left,top-h*res,left+w*res,top],"unconfirmedPixels":n-cov})
    totals["notConfirmedOpaque"]=totals["targetPixels"]-totals["opaquePixels"]
    totals["outsideReadFootprintPixels"]=totals["targetPixels"]-totals["footprintPixels"]
    totals["maskedOrPartialPixels"]=totals["footprintPixels"]-totals["opaquePixels"]
    totals["opaquePercent"]=round(100*totals["opaquePixels"]/totals["targetPixels"],5) if totals["targetPixels"] else None
    totals["status"]="complete-native-pixel-opacity" if totals["targetPixels"] and not totals["notConfirmedOpaque"] and not totals["errors"] else "HOLD-unconfirmed-coverage"
    print("NATIVE_TARGET "+key+" "+json.dumps({k:v for k,v in totals.items() if k!="gapBlocks"}),flush=True)
    return key,totals
with cf.ThreadPoolExecutor(max_workers=3) as pool:
    imagery=dict(pool.map(lambda item:native_target(*item),targets.items()))
write(out/("native-imagery-"+mode+".json"),imagery)
if mode=="prepare":
    endpoint=endpoints(tr(7780))[-1];lon,lat=inv(endpoint.x,endpoint.y)
    server="https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer"
    query=server+"/query?"+urllib.parse.urlencode({"where":"1=1","geometry":f"{lon},{lat}","geometryType":"esriGeometryPoint","inSR":4326,"spatialRel":"esriSpatialRelIntersects","outFields":"*","returnGeometry":"false","f":"json"})
    try:
        with urllib.request.urlopen(query,timeout=25) as r:body=r.read(2_000_001)
        assert len(body)<=2_000_000
        (out/"lane-cove-naip-catalog.json").write_bytes(body);data=json.loads(body)
        naip={"url":query,"sha256":hashlib.sha256(body).hexdigest(),"featureCount":len(data.get("features",[])),"error":data.get("error"),"status":"catalog-probe-only-no-image-coverage-claim"}
    except Exception as e:naip={"url":query,"status":"unavailable","error":str(e)[:300]}
    print("LANE_COVE_NAIP "+json.dumps(naip));write(out/"lane-cove-naip-catalog-receipt.json",naip)
    # Request only a primary source raster, locked to its catalog ID. This is
    # a supplemental resampled image, not original NOAA native coverage.
    supplement={"status":"unavailable"}
    try:
        data=read(out/"lane-cove-naip-catalog.json")
        primary=[f["attributes"] for f in data["features"] if str(f["attributes"].get("Category"))=="1"]
        assert primary,"no primary source"
        chosen=max(primary,key=lambda a:(int(a.get("Year") or 0),int(a["OBJECTID"])))
        g=endpoint.buffer(50);bbox=",".join(str(x) for x in g.bounds)
        params={"bbox":bbox,"bboxSR":"32616","imageSR":"32616","size":"200,200","format":"tiff","mosaicRule":json.dumps({"mosaicMethod":"esriMosaicLockRaster","lockRasterIds":[chosen["OBJECTID"]],"mosaicOperation":"MT_FIRST"}),"f":"image"}
        url=server+"/exportImage?"+urllib.parse.urlencode(params)
        with urllib.request.urlopen(url,timeout=45) as r:body=r.read(8_000_001)
        assert len(body)<=8_000_000
        with rasterio.MemoryFile(body) as mf:
            with mf.open() as ds:
                assert ds.crs.to_epsg()==32616 and ds.count>=3
                assert box(*ds.bounds).buffer(.1).covers(g)
                mask=rasterize([(g,1)],out_shape=(ds.height,ds.width),transform=ds.transform).astype(bool)
                validmask=ds.dataset_mask()==255
                nonzero=np.any(ds.read(list(range(1,min(ds.count,3)+1)))!=0,axis=0)
                supplement={"status":"returned-locked-raster-context-not-native-acceptance","source":chosen,"url":url,"sha256":hashlib.sha256(body).hexdigest(),"pixelSize":list(ds.res),"targetPixels":int(mask.sum()),"validNonzeroPixels":int((mask&validmask&nonzero).sum()),"maskFlags":[[str(x) for x in fs] for fs in ds.mask_flag_enums]}
        (out/"lane-cove-naip-locked-window.tif").write_bytes(body)
    except Exception as e:supplement={"status":"unavailable","error":str(e)[:300]}
    print("LANE_COVE_SUPPLEMENT "+json.dumps(supplement,default=str));write(out/"lane-cove-naip-supplement.json",supplement)
chart_targets={k:g.intersection(superior) for k,g in targets.items() if not g.intersection(superior).is_empty}
if mode=="audit":chart_targets.update({k:g.intersection(superior) for k,g in coastlegs.items()})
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
    for k,g in chart_targets.items():
        # Independently enumerate full geometries by brute-force, not the index result.
        indexed=set(map(int,tree.query(g,predicate="intersects")))
        brute={i for i,x in enumerate(geoms) if x.intersects(g)}
        assert indexed==brute,(k,l,indexed^brute)
        ids={features[i][0] for i in brute}
        enc_rows.setdefault(k,{})[l]={"intersectingFeatures":len(ids),"sourceFeatureIds":sorted(ids),"indexBruteAgreement":True}
for k,g in chart_targets.items():
    # Portage endpoint buffers include land; use only water for coverage denominator.
    water=g.intersection(superior)
    enc_rows[k]["superiorWaterCoverage"]={"waterSqM":round(water.area,2),"allChartSqM":round(water.intersection(all_cov).area,2),"detailedChartSqM":round(water.intersection(detail_cov).area,2)}
write(out/("enc-continuous-"+mode+".json"),{"status":"HOLD-diagnostics-not-clearance","targets":enc_rows,"cells":cell_report})
print("CONTINUOUS_ENC "+json.dumps({k:{l:({a:b for a,b in v.items() if a!="sourceFeatureIds"}) for l,v in row.items()} for k,row in enc_rows.items()}))

if mode=="audit":
    assert set(viewport_counts)=={"360","390","768","1440"},"Missing completed mixed-route traces"
    assert not source_disagreement,"Actual coastal route differs from full source water"
