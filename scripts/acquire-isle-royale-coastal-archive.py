"""Stage original provider bytes, never imply geographic acceptance from download success."""
import argparse, concurrent.futures, datetime, hashlib, json, pathlib, re, urllib.error, urllib.parse, urllib.request, zipfile, xml.etree.ElementTree as ET

BOX=(-89.4062884,47.7334319,-88.2428202,48.3130427)
THREE="https://3dhp.nationalmap.gov/arcgis/rest/services/usgs_3dhp_all/FeatureServer"
NPS="https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0"
def now(): return datetime.datetime.now(datetime.timezone.utc).isoformat()
def query(base, **extra):
    return base+"/query?"+urllib.parse.urlencode(dict(where="1=1",geometry=",".join(map(str,BOX)),geometryType="esriGeometryEnvelope",inSR=4326,spatialRel="esriSpatialRelIntersects",f="json",**extra))
def source(id,url,publisher,vintage,kind,cap,role):
    return dict(id=id,url=url,publisher=publisher,sourceVintage=vintage,kind=kind,maxBytes=cap,role=role)
MB=1024*1024
SOURCES=[
 source("noaa-survey-metadata","https://www.fisheries.noaa.gov/inport/item/60936","NOAA NGS","2009-06-14 through 2009-08-06","html",3*MB,"metadata-only"),
 source("noaa-survey-report","https://www.ngs.noaa.gov/desc_reports/MN0904A.PDF","NOAA NGS","MN0904A / GC10840","pdf",15*MB,"metadata-only"),
 source("noaa-national-shoreline-project-metadata","https://www.fisheries.noaa.gov/inportserve/waf/noaa/nos/ngs/iso19115/xml/60936.xml","NOAA NGS","catalog at acquisition","xml",12*MB,"metadata-only"),
 source("noaa-national-shoreline-project-vector","https://nsde.ngs.noaa.gov/downloads/MN0904A.zip","NOAA NGS NSDE","MN0904A / GC10840 2009 Isle Royale survey project vector","zip",25*MB,"survey-vector"),
 source("noaa-cusp-great-lakes","https://geodesy.noaa.gov/dist_shoreline/Great_Lakes.zip","NOAA NGS","per feature attributes, inspect after download","zip",100*MB,"coastal-vector"),
 source("noaa-imagery-metadata","https://www.fisheries.noaa.gov/inport/item/69587","NOAA NGS","2022","html",3*MB,"metadata-only"),
 source("noaa-imagery-index","https://coastalimagery.blob.core.windows.net/digitalcoast/IsleRoyaleMI_RGBN_2022_9789/index.html","NOAA NGS","2022 dataset 9789","html",20*MB,"metadata-only"),
 source("noaa-imagery-tile-index","https://coastalimagery.blob.core.windows.net/digitalcoast/IsleRoyaleMI_RGBN_2022_9789/tileindex_IsleRoyaleMI_RGBN_2022.zip","NOAA NGS","2022 dataset 9789","zip",30*MB,"imagery-tile-coverage"),
 source("noaa-imagery-vrt","https://coastalimagery.blob.core.windows.net/digitalcoast/IsleRoyaleMI_RGBN_2022_9789/IsleRoyaleMI_RGBN_2022_EPSG-6345.vrt","NOAA NGS","2022 dataset 9789 / EPSG:6345","xml",50*MB,"imagery-mosaic-index"),
 source("noaa-enc-mi","https://www.charts.noaa.gov/ENCs/MI_ENCs.zip","NOAA OCS","edition/update per cell","zip",100*MB,"chart-vector"),
 source("noaa-enc-mi-catalog","https://www.charts.noaa.gov/ENCs/MI_ENCProdCat_19115.xml","NOAA OCS","catalog at acquisition","xml",30*MB,"metadata-only"),
 source("usgs-3dhp-metadata",THREE+"?f=pjson","USGS","service version at acquisition","json",5*MB,"metadata-only"),
 source("usgs-3dhp-edh-workunits",query(THREE+"/90",returnGeometry="true",outFields="*",outSR=4326),"USGS","service version at acquisition","features",20*MB,"coverage-check"),
 source("usgs-3dhp-edh-workunit-count",query(THREE+"/90",returnCountOnly="true"),"USGS","service version at acquisition","count",1*MB,"coverage-check"),
 source("usgs-3dhp-water-count",query(THREE+"/60",returnCountOnly="true"),"USGS","service version at acquisition","count",1*MB,"coverage-check"),
 source("usgs-3dhp-water-features",query(THREE+"/60",returnGeometry="true",outFields="*",outSR=4326,resultRecordCount=2500),"USGS","service version at acquisition","features",100*MB,"candidate-waterbody-vector"),
 source("usgs-3dhp-flow-count",query(THREE+"/50",returnCountOnly="true"),"USGS","service version at acquisition","count",1*MB,"coverage-check"),
 source("usgs-3dhp-flow-features",query(THREE+"/50",returnGeometry="true",outFields="*",outSR=4326,resultRecordCount=2500),"USGS","service version at acquisition","features",100*MB,"candidate-flowline-vector"),
 source("nps-national-trails",query(NPS,returnGeometry="true",outFields="*",outSR=4326,resultRecordCount=2000),"NPS","per record attributes","features",45*MB,"trail-vector"),
 source("nps-superior-camps","https://www.nps.gov/isro/planyourvisit/lake-superior-accessible-campgrounds.htm","NPS","page at acquisition","html",5*MB,"access-reference"),
 source("nps-voyageur-ii","https://www.nps.gov/isro/planyourvisit/voyageur-ii.htm","NPS","page at acquisition","html",5*MB,"access-reference"),
 source("nps-sea-kayaking","https://www.nps.gov/isro/planyourvisit/kayaking-lake-superior.htm","NPS","page at acquisition","html",5*MB,"safety-reference"),
 source("nps-greenstone-2026","https://www.nps.gov/isro/upload/Web-Accessible_Optimized_2026-Greenstone.pdf","NPS","2026","pdf",40*MB,"portage-reference"),
 source("nws-marine-zones","https://www.weather.gov/marine/greatlakestext","NWS","page at acquisition","html",5*MB,"weather-reference"),
 source("nws-isle-royale-forecast","https://forecast.weather.gov/MapClick.php?lat=48.1333&lon=-88.6559","NWS","forecast at retrieval; not durable current conditions","html",5*MB,"weather-sample"),
]
def inspect(path,kind):
    if kind=="zip":
        with zipfile.ZipFile(path) as z:
            members=z.infolist()
            if not members or sum(x.file_size for x in members)>2_000_000_000: raise ValueError("archive empty or exceeds expanded budget")
            names=[x.filename for x in members]
            if not any(x.lower().endswith((".shp",".000")) for x in names): raise ValueError("no expected vector members")
            return {"members":len(names),"vectorMembers":[x for x in names if x.lower().endswith((".shp",".000"))]}
    b=path.read_bytes()
    if kind in ("json","features","count"):
        d=json.loads(b)
        if "error" in d or d.get("exceededTransferLimit"): raise ValueError("provider error or truncated response")
        if kind=="features":
            if not isinstance(d.get("features"),list): raise ValueError("missing feature array")
            return {"featureCount":len(d["features"]),"empty":not d["features"],"spatialReference":d.get("spatialReference")}
        if kind=="count":
            if not isinstance(d.get("count"),int) or d["count"]<0: raise ValueError("missing valid count")
            return {"featureCount":d["count"]}
        return {"keys":sorted(d)}
    if kind=="xml":
        d=ET.fromstring(b)
        if "exception" in d.tag.lower(): raise ValueError("provider XML exception")
        return {"root":d.tag}
    if kind=="pdf" and not b.startswith(b"%PDF-"): raise ValueError("not PDF")
    if kind=="html" and not re.search(br"<(?:html|!doctype html)\b",b[:10000],re.I): raise ValueError("not HTML")
    return {}
def acquire(spec,out):
    r={k:v for k,v in spec.items() if k!="maxBytes"};r.update(status="unavailable",requestedBbox=BOX if "/query?" in spec["url"] else None)
    p=out/(spec["id"]+"."+{"features":"json","count":"json"}.get(spec["kind"],spec["kind"]))
    temp=p.with_suffix(p.suffix+".part")
    try:
        req=urllib.request.Request(spec["url"],headers={"User-Agent":"IsleRoyaleEvidenceArchive/1.0","Accept-Encoding":"identity"})
        start=now();h=hashlib.sha256();size=0
        with urllib.request.urlopen(req,timeout=75) as response, temp.open("wb") as f:
            final=response.geturl()
            if urllib.parse.urlparse(final).scheme!="https": raise ValueError("non-HTTPS response")
            headers={k:response.headers.get(k) for k in ("Content-Type","Last-Modified","ETag","Date","Content-Length")}
            while True:
                b=response.read(1024*1024)
                if not b:break
                size+=len(b)
                if size>spec["maxBytes"]:raise ValueError("download byte cap exceeded")
                h.update(b);f.write(b)
        if size==0 or (headers["Content-Length"] and int(headers["Content-Length"])!=size):raise ValueError("empty or incomplete download")
        temp.replace(p)
        r.update(file=p.name,sha256=h.hexdigest(),bytes=size,requestedAt=start,retrievedAt=now(),finalUrl=final,responseHeaders=headers)
        try:
            details=inspect(p,spec["kind"])
            r.update(status="acquired-candidate",inspection=details)
        except Exception as e:r.update(status="invalid-payload",error=str(e))
    except Exception as e:
        temp.unlink(missing_ok=True);r.update(error=str(e),retrievedAt=now())
    print(spec["id"],r["status"],r.get("error",r.get("bytes")),flush=True)
    return r
def verify_retained(path):
    expected={"interactive-rehearsal-network.json":"7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a","nhd-water.json":"4ad3d5461ebc6bdcff3d396b29893a268406b00b65841c5f58451c53a093fa70","nps-trails.json":"9d37c7caea1e180d3b14a5a621efe78f0a13d8491303cb4fa706b8324b9c28a6"}
    with zipfile.ZipFile(path) as z:
        for name,sha in expected.items():
            if hashlib.sha256(z.read(name)).hexdigest()!=sha:raise ValueError("retained source hash mismatch: "+name)
    return {"artifactId":16130263643,"file":path.name,"sha256":hashlib.file_digest(path.open("rb"),"sha256").hexdigest(),"bytes":path.stat().st_size,"memberHashes":expected,"status":"retained-candidate-not-fresh","limitation":"Previously serialized source records; not claimed to be untouched HTTP response bytes"}
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--out",required=True);ap.add_argument("--head",required=True);a=ap.parse_args()
    if not re.fullmatch("[a-f0-9]{40}",a.head):raise ValueError("exact head required")
    out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True)
    try:retained=verify_retained(out/"interior-baseline.zip")
    except Exception as e:retained={"status":"unavailable","error":str(e)}
    # Parallelize across providers only; one outstanding request per origin.
    groups={}
    for s in SOURCES:groups.setdefault(urllib.parse.urlparse(s["url"]).netloc,[]).append(s)
    def group(items):return [acquire(s,out) for s in items]
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        records=[r for batch in pool.map(group,groups.values()) for r in batch]
    records.sort(key=lambda r:r["id"])
    manifest={"schemaVersion":1,"status":"HOLD","purpose":"candidate-evidence-staging-not-release","implementationHead":a.head,"createdAt":now(),"requestedCoverage":BOX,"retainedInterior":retained,"sources":records,"unresolved":["MN0904A 2009 shoreline class is geometrically reconciled with CUSP GC10840; current shoreline, obstruction interpretation and access remain unaccepted; keep adjacent MN0904B/GC10841 lineage distinct","NOAA 2022 imagery tile index acquired; original TIFF tiles still require download and visual inspection","Phase 8 ENC charted-feature screening completed for 24 unique returned four-region route legs across 11 ENC layers: 440 indexed-versus-exhaustive comparisons, full all-chart coverage of the 50 m route corridors, no blocking unknown-depth UWTROC or CATWRK=2 dangerous wreck within the returned corridors; Portage 16 remains explicitly excluded and McCargoe UWTROC is non-blocking only for planning-level shallow-draft canoe screening; this is not safety certification; independent geographic receipt remains pending","3DHP water/flowline geometry acquired but all local water features retain NHD workunit lineage; EDH workunit query returned zero local features","Portages 1, 5, 6 and 7 and 12-15 remain unaccepted pending independent review; Portage 16 is excluded; geographic receipt and independent review are not completed","permanent versioned evidence release is not yet published; this is staging, not a release"]}
    (out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    print(json.dumps({"status":"HOLD","acquired":[r["id"] for r in records if r["status"]=="acquired-candidate"],"failed":[{"id":r["id"],"error":r.get("error")} for r in records if r["status"]!="acquired-candidate"]},indent=2))
    # Diagnostic staging is not a release gate. Missing sources remain HOLD in the manifest.
    return 0
if __name__=="__main__":main()
