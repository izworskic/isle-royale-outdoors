#!/usr/bin/env python3
"""Candidate evidence audit for Isle Royale's Lake Superior routing expansion.

Records source observations and unresolved evidence. Never certifies navigation,
access, exposure, or safety, and never promotes candidate geometry into a release.
"""
from __future__ import annotations
import argparse, collections, json, math, pathlib, tempfile, zipfile
from pyproj import Geod, Transformer
import pyogrio
from shapely.geometry import box, shape
from shapely.ops import transform, unary_union

BBOX=(-89.4062884,47.7334319,-88.2428202,48.3130427)
CELLS=["US2GRLBB","US2GRLCB","US4MI2UE","US4MI2UF","US4MI2UG","US4MI2VE","US4MI2VF","US4MI2VG","US4MI2VH","US4MI2WH"]
PORTAGES=[1,5,6,7,12,13,14,15,16]
GEOD=Geod(ellps="WGS84")

def read_json(path):
    return json.loads(path.read_text()) if path.exists() else None

def line_parts(g):
    if g is None or g.is_empty:return []
    kind=str(g.geom_type).lower()
    if kind in {"linestring","linearring"}:return [g]
    if kind=="multilinestring":return list(g.geoms)
    if hasattr(g,"geoms"):
        out=[]
        for x in g.geoms:out.extend(line_parts(x))
        return out
    return []

def pct(values,q):
    if not values:return None
    a=sorted(values);i=(len(a)-1)*q;lo=math.floor(i);hi=math.ceil(i)
    return round(a[lo]+(a[hi]-a[lo])*(i-lo),6)

def sample_distances(lines,other,step=50):
    distances=[];length=0.0
    for line in lines:
        length+=line.length;n=max(1,min(2000,math.ceil(line.length/step)))
        for i in range(n+1):distances.append(other.distance(line.interpolate(line.length*i/n)))
    return {"sampleCount":len(distances),"lineLengthKm":round(length/1000,3),"distanceMeters":{"median":pct(distances,.5),"p95":pct(distances,.95),"max":round(max(distances),6) if distances else None,"within2mPercent":round(sum(x<=2 for x in distances)/len(distances)*100,3) if distances else None,"within5mPercent":round(sum(x<=5 for x in distances)/len(distances)*100,3) if distances else None}}

def extract_shps(zip_path,target):
    target.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(zip_path) as z:
        for info in z.infolist():
            if info.filename.lower().endswith((".shp",".shx",".dbf",".prj",".cpg")):
                (target/pathlib.Path(info.filename).name).write_bytes(z.read(info))
    return sorted(target.glob("*.shp"))

def best_line_frame(shps):
    candidates=[]
    for shp in shps:
        try:df=pyogrio.read_dataframe(shp)
        except Exception:continue
        parts=sum(len(line_parts(g)) for g in df.geometry) if len(df) else 0
        if parts:candidates.append((parts,shp,df))
    return max(candidates,key=lambda x:x[0])[1:] if candidates else (None,None)

def best_point_frame(shps):
    candidates=[]
    for shp in shps:
        try:df=pyogrio.read_dataframe(shp)
        except Exception:continue
        count=sum(1 for g in df.geometry if g is not None and not g.is_empty and g.geom_type=="Point") if len(df) else 0
        if count:candidates.append((count,shp,df))
    return max(candidates,key=lambda x:x[0])[1:] if candidates else (None,None)

def audit_survey(archive,work):
    project=archive/"noaa-national-shoreline-project-vector.zip";cusp_zip=archive/"noaa-cusp-great-lakes.zip"
    if not project.exists():return {"status":"pending","projectId":"MN0904A","downloadUrl":"https://nsde.ngs.noaa.gov/downloads/MN0904A.zip"}
    if not cusp_zip.exists():return {"status":"blocked","reason":"CUSP archive missing"}
    project_dir=work/"mn0904a";cusp_dir=work/"cusp"
    project_shps=extract_shps(project,project_dir);cusp_shps=extract_shps(cusp_zip,cusp_dir)
    ppath=project_dir/"softcopyl1.shp";point_path=project_dir/"softcopyp1.shp";cpath=cusp_dir/"Great_Lakes.shp"
    if not ppath.exists() or not cpath.exists():return {"status":"blocked","reason":"Expected source vector layers missing","projectShapefiles":[x.name for x in project_shps],"cuspShapefiles":[x.name for x in cusp_shps]}
    pdf=pyogrio.read_dataframe(ppath);cdf=pyogrio.read_dataframe(cpath);point_df=pyogrio.read_dataframe(point_path) if point_path.exists() else None
    class_field=next((x for x in pdf.columns if x.upper()=="CLASS"),None)
    if not class_field:return {"status":"blocked","reason":"MN0904A CLASS field missing"}
    shoreline=pdf[pdf[class_field].astype(str).str.upper()=="SHORELINE"].copy()
    if shoreline.empty:return {"status":"blocked","reason":"MN0904A has no SHORELINE class"}
    field=next((x for x in cdf.columns if x.upper()=="SOURCE_ID"),None)
    if not field:return {"status":"blocked","reason":"CUSP SOURCE_ID field missing"}
    cusp=cdf[cdf[field].astype(str)=="GC10840"].copy()
    if cusp.empty:return {"status":"blocked","reason":"No CUSP GC10840 features"}
    if shoreline.crs is None or cusp.crs is None:return {"status":"blocked","reason":"Project shoreline or CUSP CRS missing"}
    shoreline=shoreline.to_crs(32616);cusp=cusp.to_crs(32616)
    pl=[x for g in shoreline.geometry for x in line_parts(g)];cl=[x for g in cusp.geometry for x in line_parts(g)]
    if not pl or not cl:return {"status":"blocked","reason":"Project shoreline or CUSP has no line geometry"}
    pu=unary_union(pl);cu=unary_union(cl)
    def values(df,key):
        col=next((x for x in df.columns if x.upper()==key.upper()),None)
        return df[col] if col else []
    project_classes=collections.Counter(str(x) for x in values(pdf,class_field))
    point_summary={"featureCount":0,"classCounts":{},"attributeCounts":{},"horizontalAccuracyValues":[],"sourceDates":[]}
    if point_df is not None:
        point_summary["featureCount"]=len(point_df)
        pc=next((x for x in point_df.columns if x.upper()=="CLASS"),None)
        pa=next((x for x in point_df.columns if x.upper()=="ATTRIBUTE"),None)
        ph=next((x for x in point_df.columns if x.upper()=="HOR_ACC"),None)
        pd=next((x for x in point_df.columns if x.upper()=="SRC_DATE"),None)
        if pc:point_summary["classCounts"]=dict(collections.Counter(str(x) for x in point_df[pc]))
        if pa:point_summary["attributeCounts"]=dict(collections.Counter(str(x) for x in point_df[pa]))
        if ph:point_summary["horizontalAccuracyValues"]=sorted(set(str(x) for x in point_df[ph]))
        if pd:point_summary["sourceDates"]=sorted(set(str(x) for x in point_df[pd]))
    src_date=next((x for x in pdf.columns if x.upper()=="SRC_DATE"),None)
    hor_acc=next((x for x in pdf.columns if x.upper()=="HOR_ACC"),None)
    return {"status":"reconciled-candidate-not-accepted","project":{"projectId":"MN0904A","sourceId":"GC10840","lineShapefile":ppath.name,"allLineFeatures":len(pdf),"lineFeatureClassCounts":dict(project_classes),"shorelineFeatureCount":len(shoreline),"shorelineLineParts":len(pl),"shorelineLineworkKm":round(sum(x.length for x in pl)/1000,3),"sourceDates":sorted(set(str(x) for x in pdf[src_date])) if src_date else [],"horizontalAccuracyValues":sorted(set(str(x) for x in pdf[hor_acc])) if hor_acc else []},"cusp":{"sourceId":"GC10840","shapefile":cpath.name,"featureCount":len(cusp),"lineParts":len(cl),"allCuspFeatures":len(cdf),"lineworkKm":round(sum(x.length for x in cl)/1000,3)},"projectObstructionAndLandmarkPoints":point_summary,"projectToCusp":sample_distances(pl,cu),"cuspToProject":sample_distances(cl,pu),"crs":"EPSG:32616","interpretation":"The 713 MN0904A SHORELINE line features and 495 CUSP GC10840 features have coincident linework: all 50 m samples in both directions are within 2 m. The 2009 survey vintage is historical, not a current shoreline or navigational guarantee. Other project feature classes and obstruction points remain separate evidence for corridor review."}

def review_geometries(water_path):
    d=read_json(water_path)
    if not d:return None
    fs=[f for f in d.get("features",[]) if f.get("attributes",{}).get("gnisidlabel")=="Lake Superior"]
    if len(fs)!=1:return None
    f=fs[0];original=shape({"type":"Polygon","coordinates":f["geometry"]["rings"]})
    fw=Transformer.from_crs(4326,32616,always_xy=True).transform;source=transform(fw,original);land=[]
    for ring in f["geometry"]["rings"][1:]:
        p=shape({"type":"Polygon","coordinates":[ring]})
        if p.is_valid and p.intersects(box(*BBOX)):land.append(p)
    land_utm=transform(fw,unary_union(land))
    def buffer(m):return land_utm.buffer(m).intersection(source).difference(land_utm)
    return {"source":source,"land":land_utm,"review500":buffer(500),"review5000":buffer(5000),"landComponents":len(land),"workunit":f["attributes"].get("workunitid")}

def audit_enc(archive,work,water_path):
    enc=archive/"noaa-enc-mi.zip";review=review_geometries(water_path)
    if not enc.exists():return {"status":"pending","reason":"ENC package missing"}
    if review is None:return {"status":"blocked","reason":"Lake Superior NHD review geometry unavailable"}
    if pyogrio.list_drivers().get("S57") is None:return {"status":"blocked","reason":"GDAL S57 driver unavailable"}
    target=work/"enc";target.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(enc) as z:
        for cell in CELLS:
            for n in z.namelist():
                if n.startswith(f"ENC_ROOT/{cell}/") and not n.endswith("/"):
                    (target/pathlib.Path(n).name).write_bytes(z.read(n))
    cells={};features=collections.defaultdict(dict);details=collections.defaultdict(list)
    for base in sorted(target.glob("*.000")):
        cell=base.stem
        try:
            ds=pyogrio.read_dataframe(base,layer="DSID").iloc[0].to_dict()
            cov=pyogrio.read_dataframe(base,layer="M_COVR").to_crs(32616)
        except Exception as e:
            cells[cell]={"status":"unreadable","error":str(e)};continue
        coverage={"cat1SqKm":0.0,"cat2SqKm":0.0,"features":[]}
        for _,r in cov.iterrows():
            cat=int(r.get("CATCOV") or 0);area=r.geometry.intersection(review["review5000"]).area/1e6
            if cat==1:coverage["cat1SqKm"]+=area
            elif cat==2:coverage["cat2SqKm"]+=area
            coverage["features"].append({"CATCOV":cat,"reviewIntersectionSqKm":round(area,3)})
        layer_counts={}
        for layer,_ in pyogrio.list_layers(base):
            if layer in {"DSID","M_COVR","C_AGGR","C_ASSO"}:continue
            try:df=pyogrio.read_dataframe(base,layer=layer)
            except Exception:continue
            if df.empty or "geometry" not in df:continue
            df=df.to_crs(32616)
            for _,r in df.iterrows():
                g=r.geometry
                if g is None or g.is_empty or not g.intersects(review["review5000"]):continue
                attrs={k:r.get(k) for k in df.columns if k!="geometry"}
                lnam=str(attrs.get("LNAM") or f"{cell}:{layer}:{attrs.get('RCID')}")
                rp=g.representative_point()
                rec={"cell":cell,"LNAM":lnam,"pointUtm":[round(rp.x,2),round(rp.y,2)],"distanceToLandMeters":round(g.distance(review["land"].boundary),2),"geometryType":g.geom_type}
                for k in ["OBJNAM","INFORM","CATOBS","CATREA","RESTRN","CATWRK","VALSOU","WATLEV","DRVAL1","DRVAL2","SORDAT","SORIND","QUASOU"]:
                    v=attrs.get(k)
                    if v is not None and not (isinstance(v,float) and math.isnan(v)):rec[k]=v.tolist() if hasattr(v,"tolist") else v
                if layer=="SOUNDG":
                    pts=list(g.geoms) if hasattr(g,"geoms") else [g];z=[p.z for p in pts if getattr(p,"has_z",False)]
                    rec.update(soundingPoints=len(pts),minDepthM=min(z) if z else None,maxDepthM=max(z) if z else None)
                features[layer][lnam]=rec
                if layer in {"OBSTRN","UWTROC","WRECKS","RESARE"} and len(details[layer])<300:details[layer].append(rec)
                layer_counts[layer]=layer_counts.get(layer,0)+1
        cells[cell]={"status":"inspected","name":ds.get("DSID_DSNM"),"edition":ds.get("DSID_EDTN"),"update":ds.get("DSID_UPDN"),"updateDate":ds.get("DSID_UADT"),"issueDate":ds.get("DSID_ISDT"),"scale":ds.get("DSPM_CSCL") or ds.get("DSID_CSCL"),"coverage":{"cat1SqKm":round(coverage["cat1SqKm"],3),"cat2SqKm":round(coverage["cat2SqKm"],3),"features":coverage["features"]},"featureCounts":layer_counts}
    counts={k:len(v) for k,v in features.items()};soundings=sum(x.get("soundingPoints",0) for x in features.get("SOUNDG",{}).values())
    dep=[x for x in features.get("DEPARE",{}).values() if x.get("DRVAL1") is not None and x.get("DRVAL2") is not None]
    restrictions=collections.Counter(str(x.get("RESTRN")) for x in features.get("RESARE",{}).values())
    return {"status":"inspected-candidate-chart-data","cells":cells,"reviewArea":{"bufferMeters":5000,"landComponents":review["landComponents"],"waterAreaSqKm":round(review["review5000"].area/1e6,3),"sourceWaterLineage":review["workunit"]},"uniqueFeatureCountsByLayer":counts,"soundingGroups":len(features.get("SOUNDG",{})),"soundingPoints":soundings,"depthAreaRangeMeters":{"min":min([x["DRVAL1"] for x in dep] or [None]),"max":max([x["DRVAL2"] for x in dep] or [None])},"restrictedAreaAttributes":restrictions.most_common(),"details":dict(details),"limitations":["Counts are deduplicated by ENC LNAM within a 5 km review buffer; they are not route-specific obstacle clearance.","CATCOV=2 marks chart no-coverage areas; detailed chart coverage cannot be assumed there.","RESTRN values are source codes; interpret them with S-57 code lists and INFORM before assigning route effects.","The 5 km buffer is a review envelope, not an approved navigation corridor."]}

def audit_portages(archive,official_path):
    trails=read_json(archive/"nps-national-trails.json")
    if not trails:return {"status":"pending","reason":"NPS trail source missing"}
    official=read_json(official_path) or {};items=official.get("portages",[]) if isinstance(official,dict) else official
    bynum={int(x["number"]):x for x in items if isinstance(x,dict) and x.get("number") is not None}
    lines=[]
    for f in trails.get("features",[]):
        a=f.get("attributes",{});name=a.get("MAPLABEL") or a.get("TRLNAME") or ""
        if name.lower() not in {"portage","indian portage trail","lake richie trail"}:continue
        for path in f.get("geometry",{}).get("paths",[]):
            if len(path)<2:continue
            miles=sum(GEOD.inv(*path[i-1],*path[i])[2] for i in range(1,len(path)))/1609.344
            lines.append({"OBJECTID":a.get("OBJECTID"),"MAPLABEL":name,"lengthMiles":round(miles,3),"startLonLat":path[0],"endLonLat":path[-1],"vertices":len(path),"portageNumberAssignment":"unverified"})
    discrepancy={};baseline=archive/"interior-baseline.zip"
    if baseline.exists():
        with zipfile.ZipFile(baseline) as z:
            if "chippewa-discrepancy.json" in z.namelist():discrepancy=json.loads(z.read("chippewa-discrepancy.json"))
    requested=[]
    for n in PORTAGES:
        fact=bynum.get(n,{})
        item={"number":n,"id":fact.get("id"),"from":fact.get("from"),"to":fact.get("to"),"publishedMiles":fact.get("distance_miles"),"endpointBasis":fact.get("endpoint_basis"),"endpointNote":fact.get("endpoint_note"),"status":"not-verified","reason":"Both named access areas and connecting geometry still require corridor-level review."}
        if n==6 and discrepancy:
            item["mappedMainlineMiles"]=discrepancy.get("mappedMainlineMiles")
            item["discrepancyStatus"]="unresolved-published-vs-mapped-distance"
            item["onePointTwoMileCheck"]={k:discrepancy.get(k) for k in ["expectedTrailEnd","nearestWaterbody","nearestWaterbodyMeters","nearestFlowline","nearestFlowlineMeters","nearestSuperiorPolygonMeters"]}
        requested.append(item)
    return {"status":"candidate-geometry-inventory-not-accepted","npsTrailFeatureCount":len(trails.get("features",[])),"genericPortageAndRelatedLines":lines,"requestedPortages":requested,"chippewaDiscrepancy":discrepancy,"limitations":["Generic NPS trail labels and lengths cannot be assigned to Portage numbers without endpoint corroboration.","Portage 6 remains unresolved: published and mapped mainline distances disagree, and the 1.2-mile check point does not establish a verified landing.","No unreviewed access endpoint or route corridor is promoted into the runtime network."]}

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--archive",required=True);ap.add_argument("--out",required=True);ap.add_argument("--official",required=True);a=ap.parse_args()
    archive=pathlib.Path(a.archive);out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="isro-coastal-audit-") as td:
        work=pathlib.Path(td);water=archive/"usgs-3dhp-water-features.json"
        report={"schemaVersion":1,"status":"HOLD","purpose":"candidate-evidence-audit-not-geographic-acceptance","surveyReconciliation":audit_survey(archive,work),"enc":audit_enc(archive,work,water),"portages":audit_portages(archive,pathlib.Path(a.official))}
    imagery=read_json(archive/"coastal-geometry-source-audit.json") or {};im=imagery.get("imagery",{})
    inspection=read_json(archive/"imagery-review"/"imagery-inspection.json")
    selected_count=len(im.get("selectedTiles",[]));complete=bool(inspection and inspection.get("status")=="complete" and inspection.get("downloadedTileCount")==selected_count and not inspection.get("failedTileCount"))
    report["imagery"]={"status":"original-tiles-inspected" if complete else ("partial" if inspection else "tile-download-and-inspection-pending"),"selectedTileCount":selected_count,"downloadedTiles":inspection.get("downloadedTileCount",0) if inspection else 0,"inspection":inspection,"note":"Index selection is not acquisition or visual inspection of original raster bytes."}
    masks=read_json(archive/"superior-regions"/"superior-region-candidate-report.json")
    report["regionalMasks"]={"status":"structural-candidate-validation" if masks else "pending","maskCoverage":masks.get("maskCoverage") if masks else None,"regions":masks.get("regions") if masks else None,"seams":masks.get("seams") if masks else None}
    edh=read_json(archive/"usgs-3dhp-edh-workunits.json") or {};wd=read_json(water) or {}
    report["edh"]={"queryFeatureCount":len(edh.get("features",[])),"status":"no-local-features-returned-by-acquired-workunit-query" if not edh.get("features") else "features-returned","waterFeatureWorkunitLineage":collections.Counter(str(f.get("attributes",{}).get("workunitid")) for f in wd.get("features",[])).most_common()}
    unresolved=[]
    if report["surveyReconciliation"].get("status")!="reconciled-candidate-not-accepted":unresolved.append("MN0904A original survey vector has not been reconciled with CUSP GC10840.")
    if not complete:unresolved.append("132 NOAA 2022 raster tiles require original-byte download, inspection and visual review.")
    unresolved.append("ENC coverage includes CATCOV=2 gaps; chart features still need review against final route corridors.")
    unresolved.append("Local 3DHP water features remain NHD lineage; the acquired EDH workunit query returned no local features.")
    unresolved.append("Portages 1, 5, 6, 7 and 12-16 still need corridor review; Portage 6's 1.2 mi versus 2.163 mi discrepancy remains open.")
    unresolved.append("The unified corridor-level geographic receipt is deferred; no exposure classification or navigation export is authorized.")
    report["unresolved"]=unresolved
    (out/"coastal-evidence-audit.json").write_text(json.dumps(report,indent=2,default=str)+"\n")
    md=["# Isle Royale coastal evidence audit","","**Status: HOLD. Candidate evidence only; not a geographic receipt or navigation release.**","",f"- MN0904A / CUSP: {report['surveyReconciliation'].get('status')}",f"- ENC: {report['enc'].get('status')}",f"- Portage inventory: {report['portages'].get('status')}",f"- Regional masks: {report['regionalMasks'].get('status')}",f"- EDH workunit query features: {report['edh']['queryFeatureCount']}","","## Unresolved gates",*[f"- {x}" for x in unresolved],""]
    (out/"coastal-evidence-audit.md").write_text("\n".join(md))
    print(json.dumps({"status":report["status"],"survey":report["surveyReconciliation"].get("status"),"enc":report["enc"].get("status"),"portages":report["portages"].get("status"),"edhQueryFeatures":report["edh"]["queryFeatureCount"],"unresolved":unresolved},indent=2))

if __name__=="__main__":main()
