"""Inspect candidate NOAA shoreline and ENC archives; never promote geometry."""
import argparse, io, json, pathlib, re, zipfile, xml.etree.ElementTree as ET
import shapefile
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
def main():
    p=argparse.ArgumentParser();p.add_argument("--archive",required=True);p.add_argument("--out",required=True);a=p.parse_args()
    root=pathlib.Path(a.archive);out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True)
    report={"status":"candidate-inspection-only","cusp":audit_cusp(root/"noaa-cusp-great-lakes.zip"),"enc":audit_enc(root/"noaa-enc-mi-catalog.xml",root/"noaa-enc-mi.zip")}
    (out/"coastal-geometry-source-audit.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps({"status":report["status"],"cusp":{"totalFeatures":report["cusp"]["totalFeatures"],"isleRoyaleSurveyFeatures":report["cusp"]["isleRoyaleSurveyFeatures"],"surveySources":report["cusp"]["surveySources"]},"enc":{"catalogLakeSuperiorCells":len(report["enc"]["catalogLakeSuperiorCells"]),"bulkCellMembers":report["enc"]["bulkCellMembers"]}},indent=2))
    if report["cusp"]["status"]!="candidate-vector-coverage-found" or report["enc"]["status"]!="candidate-catalog-coverage-found": raise SystemExit(1)
if __name__=="__main__": main()
