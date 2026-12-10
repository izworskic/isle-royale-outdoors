"""Inspect candidate NOAA shoreline and ENC archives; never promote geometry."""
import argparse, io, json, pathlib, re, zipfile, xml.etree.ElementTree as ET
import shapefile
from pyproj import CRS,Transformer
from shapely.geometry import Polygon,shape as geometry_shape
from shapely.ops import transform,unary_union
BBOX=(-89.4062884,47.7334319,-88.2428202,48.3130427)
def audit_cusp(path):
    with zipfile.ZipFile(path) as z:
        names={n.rsplit("/",1)[-1].lower():n for n in z.namelist()}
        required=["great_lakes.shp","great_lakes.shx","great_lakes.dbf","great_lakes.prj"]
        if any(n not in names for n in required): raise ValueError("CUSP archive missing shapefile members")
        r=shapefile.Reader(shp=io.BytesIO(z.read(names["great_lakes.shp"])),shx=io.BytesIO(z.read(names["great_lakes.shx"])),dbf=io.BytesIO(z.read(names["great_lakes.dbf"])),encodingErrors="replace")
        rows={}
        for sr in r.iterShapeRecords():
            p=sr.record.as_dict();sid=str(p.get("SOURCE_ID") or "");b=sr.shape.bbox
            if sid not in ("GC10840","GC10841") or b[2]<BBOX[0] or b[0]>BBOX[2] or b[3]<BBOX[1] or b[1]>BBOX[3]: continue
            q=rows.setdefault(sid,{"features":0,"bounds":[float("inf"),float("inf"),float("-inf"),float("-inf")],"sourceDates":set(),"horizontalAccuracy":set(),"attributes":{}})
            q["features"]+=1;q["bounds"]=[min(q["bounds"][0],b[0]),min(q["bounds"][1],b[1]),max(q["bounds"][2],b[2]),max(q["bounds"][3],b[3])]
            q["sourceDates"].add(p.get("SRC_DATE"));q["horizontalAccuracy"].add(p.get("HOR_ACC"));k=p.get("ATTRIBUTE");q["attributes"][k]=q["attributes"].get(k,0)+1
        for q in rows.values():
            q["sourceDates"]=sorted(q["sourceDates"]);q["horizontalAccuracy"]=sorted(q["horizontalAccuracy"])
        return {"totalFeatures":len(r),"isleRoyaleSurveyFeatures":sum(q["features"] for q in rows.values()),"surveySources":rows,"status":"candidate-vector-coverage-found" if "GC10840" in rows else "hold-no-isle-royale-survey-features"}
def audit_enc(catalog_path,archive_path):
    with zipfile.ZipFile(archive_path) as z: members=set(z.namelist())
    root=ET.parse(catalog_path).getroot();cells={}
    for node in root.iter():
        if not node.tag.endswith("MD_Metadata"): continue
        vals=[" ".join((x.text or "").split()) for x in node.iter() if x.text and x.text.strip()]
        ids=[v for v in vals if re.fullmatch(r"US[2456][A-Z0-9]{5}",v)]
        if not ids or not any("lake superior" in v.lower() for v in vals): continue
        title=" | ".join(v for v in vals if "lake superior" in v.lower())[:400]
        for cell in ids: cells[cell]={"title":title,"inBulkZip":f"ENC_ROOT/{cell}/{cell}.000" in members}
    return {"catalogLakeSuperiorCells":list(cells.values()),"bulkCellMembers":sum(1 for v in cells.values() if v["inBulkZip"]),"status":"candidate-catalog-coverage-found" if cells else "hold-no-lake-superior-cells"}
def audit_imagery(tileindex_path,water_path):
    if not pathlib.Path(tileindex_path).is_file():
        return {"status":"hold-imagery-index-unavailable","tileIndexFeatures":0,"crs":None,"fieldNames":[],"islandLandComponents":0,"tilesIntersectingIslandPlus500m":0,"selectedTiles":[],"limitation":"The provider tile-index archive was not acquired. Metadata or catalog bounds are not proof of imagery coverage."}
    with zipfile.ZipFile(tileindex_path) as z:
        members=z.namelist();shp=next((n for n in members if n.lower().endswith(".shp")),None)
        if not shp: raise ValueError("NOAA imagery tile index has no shapefile")
        base=shp[:-4];lookup={n.lower():n for n in members}
        for ext in (".shx",".dbf",".prj"):
            if (base+ext).lower() not in lookup: raise ValueError("NOAA imagery tile index missing "+ext)
        r=shapefile.Reader(shp=io.BytesIO(z.read(shp)),shx=io.BytesIO(z.read(lookup[(base+".shx").lower()])),dbf=io.BytesIO(z.read(lookup[(base+".dbf").lower()])),encodingErrors="replace")
        prj=z.read(lookup[(base+".prj").lower()]).decode("utf-8","replace")
        crs=CRS.from_wkt(prj);epsg=crs.to_epsg()
        if epsg!=4269: raise ValueError("Unexpected NOAA imagery tile index CRS: "+str(epsg))
        to_metric=Transformer.from_crs(epsg,6345,always_xy=True).transform
        to_product=Transformer.from_crs(4326,6345,always_xy=True).transform
        water=json.loads(pathlib.Path(water_path).read_text())
        fs=[f for f in water.get("features",[]) if f.get("attributes",{}).get("gnisidlabel")=="Lake Superior"]
        if len(fs)!=1: raise ValueError("Expected one Lake Superior polygon for imagery coverage intersection")
        land=[]
        for ring in fs[0]["geometry"]["rings"][1:]:
            p=Polygon(ring);b=p.bounds
            if p.is_valid and p.area>1e-7 and b[2]>=BBOX[0] and b[0]<=BBOX[2] and b[3]>=BBOX[1] and b[1]<=BBOX[3]:land.append(p)
        if not land: raise ValueError("No island/shoreline land rings in Lake Superior water polygon")
        land_utm=transform(to_product,unary_union(land)).buffer(500)
        fields=[x[0] for x in r.fields[1:]];selected=[]
        for sr in r.iterShapeRecords():
            g=geometry_shape(sr.shape.__geo_interface__)
            g_metric=transform(to_metric,g)
            if g_metric.intersects(land_utm):
                selected.append({"attributes":sr.record.as_dict(),"bounds":list(sr.shape.bbox)})
        return {"status":"candidate-imagery-coverage-found" if selected else "hold-no-imagery-tiles","tileIndexFeatures":len(r),"tileIndexCrs":"EPSG:"+str(epsg),"analysisCrs":"EPSG:6345","fieldNames":fields,"islandLandComponents":len(land),"tilesIntersectingIslandPlus500m":len(selected),"selectedTiles":selected}
def main():
    p=argparse.ArgumentParser();p.add_argument("--archive",required=True);p.add_argument("--out",required=True);a=p.parse_args()
    root=pathlib.Path(a.archive);out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True)
    report={"status":"candidate-inspection-only","cusp":audit_cusp(root/"noaa-cusp-great-lakes.zip"),"enc":audit_enc(root/"noaa-enc-mi-catalog.xml",root/"noaa-enc-mi.zip"),"imagery":audit_imagery(root/"noaa-imagery-tile-index.zip",root/"usgs-3dhp-water-features.json")}
    (out/"coastal-geometry-source-audit.json").write_text(json.dumps(report,indent=2)+"\n")
    selected=report["imagery"].get("selectedTiles",[])
    (out/"selected-imagery-tiles.json").write_text(json.dumps(selected,indent=2)+"\n")
    print(json.dumps({"status":report["status"],"cusp":{"totalFeatures":report["cusp"]["totalFeatures"],"isleRoyaleSurveyFeatures":report["cusp"]["isleRoyaleSurveyFeatures"],"surveySources":report["cusp"]["surveySources"]},"enc":{"catalogLakeSuperiorCells":len(report["enc"]["catalogLakeSuperiorCells"]),"bulkCellMembers":report["enc"]["bulkCellMembers"]},"imagery":report["imagery"]},indent=2))
    if report["cusp"]["status"]!="candidate-vector-coverage-found" or report["enc"]["status"]!="candidate-catalog-coverage-found": raise SystemExit(1)
if __name__=="__main__": main()
