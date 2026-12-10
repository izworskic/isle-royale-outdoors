#!/usr/bin/env python3
"""Phase 7 source-bound hazard and four-region diagnostic audit; never acceptance."""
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
prior=pathlib.Path(sys.argv[4])
assert mode in {"prepare","audit"}
regions=["north-shore","western","south-shore","northeastern"]
def tr(i):return byid[i][0][1]
def dist(a,b):return round(a.distance(b),3)
def ll(p):return list(reversed(inv(p.x,p.y)))
def line(coords):return transform(fw,LineString([list(reversed(p)) for p in coords]))
def partlist(g):return [] if g.is_empty else ([g] if g.geom_type=="Polygon" else [p for p in getattr(g,"geoms",[]) if p.geom_type=="Polygon" and not p.is_empty])
with tempfile.TemporaryDirectory() as td:
    temp=pathlib.Path(td)
    with zipfile.ZipFile(root/"noaa-cusp-great-lakes.zip") as z:
        for n in z.namelist():
            if pathlib.Path(n).suffix.lower() in {".shp",".shx",".dbf",".prj"}:(temp/pathlib.Path(n).name).write_bytes(z.read(n))
    df=pyogrio.read_dataframe(temp/"Great_Lakes.shp",where="SOURCE_ID = 'GC10840'").to_crs(32616);assert len(df)==495
    coast=unary_union(list(df.geometry))
bundle=read(prior/"mixed-candidate-network.json")
assert bundle["purpose"]=="geographic-rehearsal-not-release" and len(bundle["portages"])==7
old_plan=read(prior/"mixed-itinerary.json")
coastal_ids={w["evidenceId"] for w in bundle["water"] if w["id"] in {"mccargoe-cove","superior-north-shore"}}
p16=tr(7703);p16ends=[Point(p16.coords[0]),Point(p16.coords[-1])]
# Exact returned trace geometries, unique by mode/evidence and unoriented coordinates.
def collect(folder,pattern,ids):
    found={};counts={}
    for width in [360,390,768,1440]:
        f=folder/pattern.replace("*",str(width))
        data=read(f);assert data["width"]==width and isinstance(data["legs"],list),f
        counts[str(width)]=len(data["legs"])
        for l in data["legs"]:
            if l["mode"]!="paddle" or l.get("evidenceId") not in ids:continue
            co=tuple(tuple(p) for p in l["geometry"])
            g=line(co)
            if g.length<=0:continue
            k=(l["evidenceId"],min(co,tuple(reversed(co))))
            if k not in found:found[k]=g
    assert set(counts)=={"360","390","768","1440"},counts
    return list(found.values()),counts
priorlegs,priorcounts=collect(prior,"mixed-trace-*.json",coastal_ids)
assert len(priorlegs)==8,len(priorlegs)
# Continuous candidate trail linework and water buffers. Preserve source segments,
# not imaginary straight joins; missing named landing evidence remains HOLD.
p6a=tr(10391);p6m=tr(8061);a,b=nearest_points(p6a,p6m);c,d=nearest_points(p6a,named.get("Lake Richie",named.get("Richie Lake")));e,f=nearest_points(p6m,zones["Chippewa Harbor"])
p6=unary_union([substring(p6a,p6a.project(c),p6a.project(a)),substring(p6m,p6m.project(b),p6m.project(e))])
rt=tr(10148);a,b=nearest_points(rt,p6m);off=p6m.project(b);local=substring(p6m,max(0,off-400),min(p6m.length,off+400));c,d=nearest_points(local,named.get("Lake Richie",named.get("Richie Lake")))
p7=unary_union([rt,tr(8795),substring(p6m,off,p6m.project(c))])
lines={"P1":tr(9010),"P5":tr(10198),"P6-excluded":p6,"P7":p7,"P13":tr(8900),"P14":tr(9897),"P15":tr(9345),"P16":p16}
lines.update({f"phase6-coastal-leg-{i+1}":g for i,g in enumerate(priorlegs)})
if mode=="audit":
    bundle=read(out/"four-region-candidate.json")
    ids={w["evidenceId"] for w in bundle["water"] if w.get("waterBodyId")=="lake-superior"}
    newlegs,counts=collect(out,"four-region-trace-*.json",ids)
    assert newlegs
    lines.update({f"phase7-coastal-leg-{i+1}":g for i,g in enumerate(newlegs)})
else:counts={}
# Full 50 m continuous water-side buffer; retain centerline and endpoint distances
# separately because a buffer intersection does not prove direct collision.
chart_targets={k:g.buffer(50).intersection(superior) for k,g in lines.items()}
chart_targets={k:g for k,g in chart_targets.items() if not g.is_empty}
cells=["US2GRLBB","US2GRLCB","US4MI2UE","US4MI2UF","US4MI2UG","US4MI2VE","US4MI2VF","US4MI2VG","US4MI2VH","US4MI2WH"]
layers=["OBSTRN","UWTROC","WRECKS","SOUNDG","DEPARE","DEPCNT","RESARE","RECTRC","NAVLNE","FAIRWY","CTNARE"]
coverage=[];detail=[];enc={l:[] for l in layers};cell_report=[]
attrs=["LNAM","RCID","CATOBS","CATWRK","WATLEV","VALSOU","QUASOU","SOUACC","EXPSOU","TECSOU","STATUS","OBJNAM","INFORM","SORDAT","SORIND","SCAMIN","DRVAL1","DRVAL2","VALDCO","RESTRN","CATREA","QUAPOS","POSACC"]
def clean(v):
    if isinstance(v,np.generic):v=v.item()
    if v is None or isinstance(v,float) and not math.isfinite(v):return None
    if isinstance(v,(list,tuple,np.ndarray)):return [clean(x) for x in v]
    if isinstance(v,(int,float,str,bool)):return v
    return str(v)

def has_code(value,code):
    if isinstance(value,(list,tuple,np.ndarray)):return any(str(x)==str(code) for x in value)
    return str(value)==str(code)
with tempfile.TemporaryDirectory() as td:
    temp=pathlib.Path(td)
    with zipfile.ZipFile(root/"noaa-enc-mi.zip") as z:
        for n in z.namelist():
            if any(n.startswith("ENC_ROOT/"+c+"/") for c in cells) and not n.endswith("/"):(temp/pathlib.Path(n).name).write_bytes(z.read(n))
    for cell in cells:
        base=temp/(cell+".000");assert base.exists()
        ds=pyogrio.read_dataframe(base,layer="DSID",UPDATES="APPLY").iloc[0]
        scale=int(ds.get("DSPM_CSCL") or ds.get("DSID_CSCL"))
        meta={"cell":cell,"scale":scale,"edition":clean(ds.get("DSID_EDTN")),"update":clean(ds.get("DSID_UPDN")),"updateDate":clean(ds.get("DSID_UADT")),"issueDate":clean(ds.get("DSID_ISDT"))}
        cell_report.append(meta)
        cov=pyogrio.read_dataframe(base,layer="M_COVR",UPDATES="APPLY").to_crs(32616)
        g=unary_union([valid(x) for x in cov.loc[cov.CATCOV==1,"geometry"]]).difference(unary_union([valid(x) for x in cov.loc[cov.CATCOV==2,"geometry"]]))
        coverage.append(g)
        if scale<=90000:detail.append(g)
        available={l for l,_ in pyogrio.list_layers(base)}
        for l in layers:
            if l not in available:continue
            frame=pyogrio.read_dataframe(base,layer=l,UPDATES="APPLY").to_crs(32616)
            for i,row in frame.iterrows():
                if row.geometry is None or row.geometry.is_empty:continue
                values={k:clean(row.get(k)) for k in attrs if clean(row.get(k)) is not None}
                enc[l].append((valid(row.geometry),{**meta,"layer":l,"row":int(i),"attributes":values}))
allcov=unary_union(coverage);detailed=unary_union(detail);rows={k:{} for k in chart_targets};hazards=[]
for l,features in enc.items():
    geoms=[g for g,_ in features];tree=STRtree(geoms)
    for k,target in chart_targets.items():
        ix=set(map(int,tree.query(target,predicate="intersects")))
        brute={i for i,g in enumerate(geoms) if g.intersects(target)}
        assert ix==brute,(k,l,ix^brute)
        entries=[]
        for i in sorted(brute):
            g,meta=features[i];record={**meta,"geometryType":g.geom_type,"centerlineDistanceM":dist(g,lines[k]),"intersectsCenterline":g.intersects(lines[k]),"waterBufferIntersectionSqM":round(g.intersection(target).area,3)}
            if l in {"OBSTRN","UWTROC","WRECKS"}:
                record["nearestFeaturePointLonLat"]=list(inv(*nearest_points(g,lines[k])[0].coords[0]))
                record["sourceGeometryWktEPSG32616"]=g.wkt
                if k=="P16":
                    record["endpointDistancesM"]=[dist(g,p) for p in p16ends]
                    record["endpointWaterBoundaryDistancesM"]=[dist(g,nearest_points(p,superior.boundary)[1]) for p in p16ends]
                    record["endpoint50mWaterBufferIntersections"]=[g.intersects(p.buffer(50).intersection(superior)) for p in p16ends]
                hazards.append({"target":k,**record})
            entries.append(record)
        rows[k][l]={"intersectingRecords":len(entries),"agreement":True,"records":entries}
for k,t in chart_targets.items():
    rows[k]["coverage"]={"waterSqM":round(t.area,3),"allChartSqM":round(t.intersection(allcov).area,3),"detailedChartSqM":round(t.intersection(detailed).area,3),"centerlineM":round(lines[k].length,2),"outsideFullSourceWaterM":round(lines[k].difference(local_source_tolerance(lines[k])).length,3)}
blocking_hazards=[]
for h in hazards:
    if not h["target"].startswith("phase7-coastal-leg-"):continue
    a=h["attributes"];q=a.get("QUASOU",[])
    if h["layer"]=="UWTROC" and has_code(q,2):blocking_hazards.append(h)
    elif h["layer"]=="WRECKS" and has_code(q,2) and a.get("CATWRK")==2:blocking_hazards.append(h)
    elif h["layer"]=="OBSTRN" and a.get("CATOBS")==6:blocking_hazards.append(h)
if mode=="audit":
    assert not blocking_hazards,{"unresolved_charted_hazards":blocking_hazards}
    for k,v in rows.items():
        if k.startswith("phase7-coastal-leg-"):
            assert abs(v["coverage"]["allChartSqM"]-v["coverage"]["waterSqM"])<1.0,(k,v["coverage"])
summary={"mode":mode,"status":"PASS-charted-feature-screening" if mode=="audit" and not blocking_hazards else "HOLD-not-clearance","releaseAcceptance":"HOLD-independent-geographic-receipt-and-owner-confirmation","targets":len(chart_targets),"comparisons":len(chart_targets)*len(layers),"viewports":counts,"hazards":hazards,"blockingHazards":blocking_hazards,"coverage":{k:v["coverage"] for k,v in rows.items()}}
write(out/("enc-full-"+mode+".json"),{"summary":summary,"cells":cell_report,"targets":rows})
print("ENC_SUMMARY "+json.dumps(summary,default=str),flush=True)
if mode=="prepare":
    # Inspect the exact preserved interior archive without silently claiming its imagery
    # is continuous or independently accepted.
    with zipfile.ZipFile("interior-baseline.zip") as z:
        inventory=[{"name":i.filename,"bytes":i.file_size,"sha256":hashlib.sha256(z.read(i)).hexdigest()} for i in z.infolist() if not i.is_dir() and (i.filename.lower().endswith((".png",".jpg",".jpeg",".tif",".tiff")) or any(x in i.filename.lower() for x in ["manifest","imagery","receipt","report","rehearsal","nhd-water","trails"]))]
    ledger={"status":"HOLD-interior-source-review","inventory":inventory,"originalNetworkSha256":"7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a","phase6NativeOpacity":{"coastal":99.95727,"interior":70.08116,"portages":80.61092,"landings":66.66742},"disposition":"Existing interior evidence is eligible for planning-only independent reconciliation under the existing standard, not already accepted. NOAA 2022 shoreline imagery is not a universal inland coverage requirement. Material contradictions and uncorroborated access still require different attributed imagery or exclusion. Preserve prior gaps; no waiver or release."}
    write(out/"interior-evidence-inventory.json",ledger)
    print("INTERIOR_ARCHIVE "+json.dumps({"inventory":inventory,"disposition":ledger["disposition"]})[:18000],flush=True)
    # Build a candidate four-region cycle. The exact archived masks are untouched;
    # an inset simplified polygon is only connectivity scaffolding for the mesh.
    # Every graph edge and node is checked against the original full mask.
    b=bundle;b["revision"]="phase9-four-region-candidate";b["precomputed"]["networkRevision"]=b["revision"]
    by_region={};scaffold={};mesh_stats={}
    # Chart-derived conservative route exclusions. 55 m is the existing 50 m
    # corridor screen plus a 5 m numerical guard, not a safety clearance.
    def has_code(value,code):
        if isinstance(value,(list,tuple,np.ndarray)):return any(str(x)==str(code) for x in value)
        return str(value)==str(code)
    chart_obstacles=[]
    with tempfile.TemporaryDirectory() as obstacle_td:
        obstacle_dir=pathlib.Path(obstacle_td)
        with zipfile.ZipFile(root/"noaa-enc-mi.zip") as z:
            for name in z.namelist():
                if any(name.startswith("ENC_ROOT/"+cell+"/") for cell in cells) and not name.endswith("/"):
                    (obstacle_dir/pathlib.Path(name).name).write_bytes(z.read(name))
        for cell in cells:
            base=obstacle_dir/(cell+".000")
            for layer in ("UWTROC","WRECKS"):
                available={l for l,_ in pyogrio.list_layers(base)}
                if layer not in available:continue
                frame=pyogrio.read_dataframe(base,layer=layer,UPDATES="APPLY").to_crs(32616)
                for _,row in frame.iterrows():
                    values={k:clean(row.get(k)) for k in attrs if clean(row.get(k)) is not None}
                    unknown=has_code(values.get("QUASOU"),2)
                    dangerous_wreck=layer=="WRECKS" and values.get("CATWRK")==2 and unknown
                    blocking_rock=layer=="UWTROC" and unknown
                    geom=row.geometry
                    if not (blocking_rock or dangerous_wreck) or geom is None or geom.is_empty:continue
                    if geom.geom_type!="Point":raise RuntimeError("Blocking ENC feature needs non-point exclusion handling: "+str(values.get("LNAM")))
                    chart_obstacles.append({"id":str(values.get("LNAM") or f"{cell}:{layer}:{row.name}"),"center":[float(geom.x),float(geom.y)],"radiusMeters":55.0,"layer":layer,"cell":cell,"sourceDate":values.get("SORDAT"),"sourceReference":values.get("SORIND"),"attributes":values})
    chart_obstacles.sort(key=lambda o:(o["cell"],o["layer"],o["id"]))
    write(out/"chart-obstacle-inventory.json",chart_obstacles)

    # Phase 9: derive bounded, overlapping, island-oriented diagnostic partitions.
    # The old rectangular partitions sent the circuit around the same side twice.
    # Identify the main island by its source hole and the retained north start;
    # restrict the candidate coverage to a 4 km main-island search envelope.
    # This is an artificial computational boundary, NOT a safe offshore limit.
    from shapely.affinity import rotate
    from math import atan2, degrees
    start_point=Point(*fw(*reversed(old_plan["coastPoint"])))
    islands=[Polygon(r) for r in superior.interiors]
    main=max(islands,key=lambda p:p.area)
    assert main.distance(start_point)<4000 and main.area>500e6
    rect=list(main.minimum_rotated_rectangle.exterior.coords)
    u,v=max(zip(rect,rect[1:]),key=lambda pair:Point(pair[0]).distance(Point(pair[1])))
    angle=(degrees(atan2(v[1]-u[1],v[0]-u[0]))+90)%180-90
    origin=tuple(main.centroid.coords[0])
    def rotate_local(g):return rotate(g,-angle,origin=origin)
    def rotate_back(g):return rotate(g,angle,origin=origin)
    x,y,X,Y=rotate_local(main).bounds
    mid=(y+Y)/2; left=x+(X-x)*.18; right=x+(X-x)*.82; pad=4000; overlap=5000
    bounds={"north-shore":(left-overlap,mid-1500,right+overlap,Y+pad+500),
            "western":(x-pad-500,y-pad-500,left+overlap,Y+pad+500),
            "south-shore":(left-overlap,y-pad-500,right+overlap,mid+1500),
            "northeastern":(right-overlap,y-pad-500,X+pad+500,Y+pad+500)}
    envelope=main.buffer(pad,quad_segs=2).simplify(50,preserve_topology=True)
    primary={}
    source_partition_changes=[]
    b["water"]=[w for w in b["water"] if w["id"]!="superior-north-shore"]
    for region in regions:
        w=read(root/"superior-regions"/(region+".json"))
        w.update(id="superior-"+region,name="Lake Superior",source="archived USGS NHD-lineage water geometry; island-oriented diagnostic partition",review="candidate-only",revision="phase9-"+region,evidenceId=w["evidenceId"]+":"+region)
        original=unary_union([Polygon(p["rings"][0],p["rings"][1:]) for p in w["polygons"]])
        clip=envelope.intersection(rotate_back(box(*bounds[region])))
        g=superior.intersection(clip)
        assert g.is_valid and local_source_tolerance(g).covers(g)
        parts=sorted(partlist(g),key=lambda q:(-q.area,q.bounds))
        assert parts
        primary[region]=parts[0]
        payload=[];artificial=[]
        # Mark only edges coincident with the artificial clip; every source
        # shoreline segment remains intact. No source shoreline simplification.
        boundary=clip.boundary
        for pi,p in enumerate(parts):
            rings=[list(map(list,p.exterior.coords))]+[list(map(list,r.coords)) for r in p.interiors]
            payload.append({"rings":rings})
            for ri,ring in enumerate(rings):
                for ei,(a1,b1) in enumerate(zip(ring[:-1],ring[1:])):
                    edge=LineString([a1,b1])
                    if boundary.distance(Point(a1))<.001 and boundary.distance(Point(b1))<.001 and boundary.distance(edge.interpolate(.5,normalized=True))<.001:
                        artificial.append([pi,ri,ei])
        assert sum(len(r) for p in payload for r in p["rings"])<=50000
        w["polygons"]=payload;w["artificialEdges"]=artificial
        source_partition_changes.append({"region":region,"originalBounds":list(original.bounds),"candidateBounds":list(g.bounds),"primaryAreaSqKm":round(parts[0].area/1e6,6),"components":len(parts),"addedAreaSqKm":round(g.difference(original).area/1e6,6),"omittedAreaSqKm":round(original.difference(g).area/1e6,6),"reason":"Island-oriented bounded diagnostic search, not replacement of archived full-source masks or accepted geography"})
        # Inset/simplified triangles are never substituted for the original mask.
        inner=g.buffer(-30,quad_segs=1).simplify(12,preserve_topology=True)
        tris=[t for p in partlist(inner) for t in constrained_delaunay_triangles(p).geoms]
        assert 0<len(tris)<=25000,(region,len(tris))
        nodes=[(t.centroid.x,t.centroid.y) for t in tris];edges=[];portals={}
        for i,t in enumerate(tris):
            v=list(t.exterior.coords)[:3]
            for j in range(3):
                k=tuple(sorted((v[j],v[(j+1)%3])))
                if k in portals:
                    other=portals[k];mid=tuple((a+b)/2 for a,b in zip(*k));n=len(nodes);nodes.append(mid);edges.extend([[i,n],[other,n]])
                else:portals[k]=i
        water=prep(g)
        good=[water.contains(Point(p)) for p in nodes]
        edges=[(i,j) for i,j in edges if good[i] and good[j] and water.contains(LineString([nodes[i],nodes[j]]))]
        active=sorted({i for e in edges for i in e});remap={i:j for j,i in enumerate(active)}
        assert 2<=len(active)<=50000 and len(edges)<=150000
        region_obstacles=[o for o in chart_obstacles if g.distance(Point(o["center"]))<=500]
        w["mesh"]={"schemaVersion":1,"waterId":w["revision"],"review":"candidate-only","evidenceId":w["evidenceId"],"modeledMarginMeters":0,"nodes":[list(inv(*nodes[i])) for i in active],"edges":[[remap[i],remap[j]] for i,j in edges],"obstacles":[{k:o[k] for k in ("id","center","radiusMeters","layer","cell","sourceDate","sourceReference")} for o in region_obstacles]}
        b["water"].append(w);by_region[region]=g;scaffold[region]=inner
        mesh_stats[region]={"triangles":len(tris),"nodes":len(active),"edges":len(edges)}
    # Keep the proven McCargoe overlap; select only neighboring cycle seams.
    # Choose in the largest actual overlap component within 2 km of historical shore,
    # away from mask boundaries; no shoreline exposure or navigation inference.
    ev={"review":"candidate-only","evidenceId":"phase7-source-overlap:00581b664b05"}
    def seam(x,y,p):
        return {"id":x+"-"+y,**ev,"from":{"id":x+"-to-"+y,**ev,"waterId":"superior-"+x,"point":ll(p)},"to":{"id":y+"-to-"+x,**ev,"waterId":"superior-"+y,"point":ll(p)}}
    seams=[]
    def nearshore(g):
        if g.is_empty:return g
        x,y,X,Y=g.bounds
        return g.intersection(coast.intersection(box(x-2100,y-2100,X+2100,Y+2100)).buffer(2000))
    exclusion=unary_union([Point(o["center"]).buffer(100) for o in chart_obstacles])
    assert primary["north-shore"].contains(start_point)
    for x,y in zip(regions,regions[1:]+regions[:1]):
        overlap=primary[x].buffer(-80).intersection(primary[y].buffer(-80)).intersection(scaffold[x]).intersection(scaffold[y])
        near=nearshore(overlap).difference(exclusion)
        parts=partlist(near)
        if not parts:raise RuntimeError("No nearshore physical overlap "+x+"/"+y)
        p=max(parts,key=lambda q:q.area).representative_point()
        assert by_region[x].contains(p) and by_region[y].contains(p) and superior.contains(p)
        seams.append(seam(x,y,p))
    b["seams"].extend(seams)
    stops=[]
    for region in regions[1:]:
        others=unary_union([g.buffer(120) for k,g in by_region.items() if k!=region])
        eligible=nearshore(primary[region].buffer(-120).intersection(scaffold[region])).difference(others).difference(exclusion)
        parts=partlist(eligible);assert parts,region
        p=max(parts,key=lambda q:q.area).representative_point()
        stops.append({"region":region,"point":ll(p)})
    stops.append({"region":"north-shore","point":old_plan["coastPoint"]})
    assert len(b["seams"])==5
    assert all(primary["north-shore"].contains(Point(*fw(*reversed(side["point"])))) for seam0 in b["seams"] for side in [seam0["from"],seam0["to"]] if side["waterId"]=="superior-north-shore")
    write(out/"source-partition-changes.json",source_partition_changes)
    print("PARTITION_CHANGES "+json.dumps(source_partition_changes),flush=True)
    write(out/"four-region-candidate.json",b)
    assert (out/"four-region-candidate.json").stat().st_size<15000000
    write(out/"four-region-plan.json",{"start":old_plan["coastPoint"],"stops":stops,"mesh":mesh_stats,"scope":"source-water four-region diagnostic cycle, no claim of safe passage or coastal acceptance"})
    print("FOUR_REGION "+json.dumps({"mesh":mesh_stats,"seams":len(b["seams"]),"bytes":(out/"four-region-candidate.json").stat().st_size}),flush=True)
else:
    assert all(v["coverage"]["outsideFullSourceWaterM"]<.1 for k,v in rows.items() if k.startswith("phase7-coastal-leg-"))
    # Quantify geometry, not a safety class. NPS 52+57 mi benchmark is not a
    # kayak track. Enforce a full cycle rather than a retraced connected route.
    from itertools import groupby
    efficiency={}
    for width in (360,390,768,1440):
        legs=read(out/f"four-region-trace-{width}.json")["legs"]
        sequence=[key for key,_ in groupby(l["evidenceId"].rsplit(":",1)[-1] for l in legs)]
        miles=sum(l["miles"] for l in legs)
        lines0=[line(l["geometry"]) for l in legs]
        distances=[g.interpolate(min(float(d),g.length)).distance(coast) for g in lines0 for d in np.arange(0,g.length+250,250)]
        efficiency[str(width)]={"miles":miles,"regionSequence":sequence,"npsReferenceMiles":109,"ratio":miles/109,"maxSampledHistoricalShoreDistanceM":max(distances),"dailyPaddlingDaysAt8To15Miles":[math.ceil(miles/15),math.ceil(miles/8)],"portageMiles":0,"status":"diagnostic-not-expedition-acceptance"}
    write(out/"route-efficiency.json",efficiency)
    print("EFFICIENCY "+json.dumps(efficiency),flush=True)
    # A broad engineering ceiling, explicitly not a safety or experience standard.
    assert all(v["regionSequence"]==["north-shore","western","south-shore","northeastern","north-shore"] and v["miles"]<=150 for v in efficiency.values()),efficiency
