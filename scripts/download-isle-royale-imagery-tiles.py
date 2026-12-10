#!/usr/bin/env python3
"""Download, hash, inspect, thumbnail and publish NOAA 2022 raster tiles.

Original TIFF bytes are uploaded unchanged. Thumbnails and contact sheets are
derived review aids only; this is not a navigation-data exporter.
"""
from __future__ import annotations
import argparse, concurrent.futures, hashlib, json, os, pathlib, re, subprocess, tempfile, time, zipfile
from datetime import datetime, timezone
from urllib.parse import urlparse
from urllib.request import Request, urlopen

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import transform_bounds
from PIL import Image, ImageDraw

EXPECTED_HOST="coastalimagery.blob.core.windows.net"
MAX_TILE_BYTES=1_900_000_000
CHUNK=1024*1024

def inspect_raster(path,thumb_path):
    with rasterio.open(path) as ds:
        if ds.crs is None:raise ValueError("TIFF has no CRS")
        if ds.count<3:raise ValueError(f"Expected at least 3 bands, got {ds.count}")
        h=min(320,ds.height);w=min(320,ds.width)
        sample=ds.read([1,2,3],out_shape=(3,h,w),resampling=Resampling.average,masked=True)
        masks=np.ma.getmaskarray(sample);valid=~masks.any(axis=0);rgb=[];stats=[]
        for i in range(3):
            band=np.ma.asarray(sample[i],dtype=np.float32).filled(np.nan)
            vals=band[np.isfinite(band)]
            if vals.size:
                lo=float(np.percentile(vals,2));hi=float(np.percentile(vals,98))
                if hi<=lo:hi=lo+1
                scaled=np.clip((band-lo)*255/(hi-lo),0,255)
                scaled=np.nan_to_num(scaled,nan=0).astype(np.uint8)
            else:lo=hi=None;scaled=np.zeros((h,w),dtype=np.uint8)
            rgb.append(scaled)
            stats.append({"band":i+1,"p02":lo,"p98":hi,"min":float(np.nanmin(band)) if vals.size else None,"max":float(np.nanmax(band)) if vals.size else None,"mean":float(np.nanmean(band)) if vals.size else None})
        arr=np.stack(rgb,axis=-1);arr[~valid]=0
        Image.fromarray(arr).save(thumb_path,format="JPEG",quality=88,optimize=True)
        b=ds.bounds
        return {"width":ds.width,"height":ds.height,"bandCount":ds.count,"dtypes":list(ds.dtypes),"crs":ds.crs.to_string(),"crsEpsg":ds.crs.to_epsg(),"bounds":{"left":b.left,"bottom":b.bottom,"right":b.right,"top":b.top},"boundsWgs84":dict(zip(["left","bottom","right","top"],transform_bounds(ds.crs,"EPSG:4326",b.left,b.bottom,b.right,b.top,densify_pts=21))),"transform":list(ds.transform)[:6],"nodata":ds.nodata,"overviewsBand1":ds.overviews(1),"validSamplePercent":round(float(valid.mean())*100,4),"rgbBandStats":stats,"tags":ds.tags()}

def upload(tag,path):
    p=subprocess.run(["gh","release","upload",tag,str(path),"--clobber"],capture_output=True,text=True)
    if p.returncode:raise RuntimeError(f"gh release upload failed for {path.name}: {p.stderr[-2000:]}")

def download_one(item,tmpdir,thumbdir,tag,no_upload=False):
    attrs=item.get("attributes") or {};url=item.get("url") or item.get("URL") or attrs.get("url")
    if not url:raise ValueError("Selected imagery record has no URL")
    parsed=urlparse(url)
    if parsed.scheme!="https" or parsed.hostname!=EXPECTED_HOST:raise ValueError(f"Unexpected imagery host: {parsed.hostname}")
    filename=pathlib.Path(parsed.path).name
    if not re.fullmatch(r"[A-Za-z0-9_-]+\.tif",filename,re.IGNORECASE):raise ValueError(f"Unsafe or unexpected tile filename: {filename}")
    partial=tmpdir/(filename+".partial");final=tmpdir/filename;last_error=None
    for attempt in range(3):
        try:
            req=Request(url,headers={"User-Agent":"isle-royale-coastal-evidence-archive/1.0"})
            with urlopen(req,timeout=180) as response:
                if response.status!=200:raise RuntimeError(f"HTTP {response.status}")
                expected=int(response.headers.get("Content-Length") or 0)
                if expected>MAX_TILE_BYTES:raise RuntimeError(f"Tile exceeds per-asset size limit: {expected} bytes")
                h=hashlib.sha256();size=0
                with open(partial,"wb") as f:
                    while True:
                        chunk=response.read(CHUNK)
                        if not chunk:break
                        size+=len(chunk)
                        if size>MAX_TILE_BYTES:raise RuntimeError("Tile exceeded per-asset size limit while streaming")
                        f.write(chunk);h.update(chunk)
                if expected and size!=expected:raise RuntimeError(f"Content-Length mismatch: expected {expected}, received {size}")
            os.replace(partial,final);digest=h.hexdigest();break
        except Exception as exc:
            last_error=exc;partial.unlink(missing_ok=True)
            if attempt<2:time.sleep(2**attempt)
    else:raise RuntimeError(f"Download failed after retries: {last_error}")
    thumb=thumbdir/(pathlib.Path(filename).stem+".jpg")
    index_bounds=item.get("bounds")
    if not isinstance(index_bounds,list) or len(index_bounds)!=4 or not all(isinstance(x,(int,float)) for x in index_bounds):
        raise ValueError("Tile index bounds must be four numeric WGS84 values")
    west,south,east,north=map(float,index_bounds)
    if east<=west or north<=south:raise ValueError("Tile index bounds are invalid")
    raster=inspect_raster(final,thumb)
    rb=raster["boundsWgs84"]
    overlap=[max(west,rb["left"]),max(south,rb["bottom"]),min(east,rb["right"]),min(north,rb["top"])]
    if overlap[2]<=overlap[0] or overlap[3]<=overlap[1]:
        raise ValueError("Original TIFF footprint does not overlap its selected NOAA tile-index bounds")
    if not no_upload:upload(tag,final)
    record={"location":attrs.get("location"),"missionId":attrs.get("missionid"),"url":url,"filename":filename,"sha256":digest,"sizeBytes":final.stat().st_size,"thumbnail":thumb.name,"tileIndexBoundsWgs84":[west,south,east,north],"tileIndexOverlapBoundsWgs84":overlap,**raster}
    final.unlink(missing_ok=True)
    return record

def contact_sheet(thumbdir,records,out):
    cols=12;cell_w=320;cell_h=350;rows=max(1,(len(records)+cols-1)//cols)
    sheet=Image.new("RGB",(cols*cell_w,rows*cell_h),(245,245,245));draw=ImageDraw.Draw(sheet)
    for i,r in enumerate(records):
        x=(i%cols)*cell_w;y=(i//cols)*cell_h;im=Image.open(thumbdir/r["thumbnail"]).convert("RGB");im.thumbnail((cell_w-8,cell_h-34))
        sheet.paste(im,(x+4,y+4));draw.text((x+4,y+cell_h-26),r["filename"],fill=(0,0,0))
    if not records:draw.text((20,20),"No raster tiles downloaded",fill=(0,0,0))
    sheet.save(out,format="JPEG",quality=88,optimize=True)

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--archive",required=True);ap.add_argument("--out",required=True);ap.add_argument("--release-tag");ap.add_argument("--max-workers",type=int,default=3);ap.add_argument("--expected-count",type=int,default=132);ap.add_argument("--no-upload",action="store_true");a=ap.parse_args()
    archive=pathlib.Path(a.archive);out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True);thumbdir=out/"thumbnails";thumbdir.mkdir(exist_ok=True)
    selected=json.loads((archive/"selected-imagery-tiles.json").read_text())
    if len(selected)!=a.expected_count:raise SystemExit(f"Expected {a.expected_count} selected tiles, found {len(selected)}")
    names=[]
    for item in selected:
        url=item.get("url") or item.get("URL") or (item.get("attributes") or {}).get("url")
        names.append(pathlib.Path(urlparse(url).path).name if url else "")
    if len(set(names))!=len(names):raise SystemExit("Duplicate tile asset names in selected index")
    if not a.no_upload and (not a.release_tag or not (os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN"))):raise SystemExit("A release tag and GH_TOKEN/GITHUB_TOKEN are required")
    records=[];failures=[]
    with tempfile.TemporaryDirectory(prefix="isro-noaa-tiles-") as td:
        tmpdir=pathlib.Path(td)
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(a.max_workers,4))) as pool:
            futures={pool.submit(download_one,item,tmpdir,thumbdir,a.release_tag,a.no_upload):item for item in selected}
            for future in concurrent.futures.as_completed(futures):
                item=futures[future]
                try:
                    record=future.result();records.append(record);print(f"INSPECTED {record['filename']} {record['sizeBytes']} bytes sha256={record['sha256']}",flush=True)
                except Exception as exc:
                    failures.append({"url":item.get("url"),"location":(item.get("attributes") or {}).get("location"),"error":str(exc)})
                    print(f"FAILED {item.get('url')}: {exc}",flush=True)
    records.sort(key=lambda x:x["filename"])
    report={"schemaVersion":1,"status":"complete" if not failures and len(records)==len(selected) else "partial","source":"NOAA 2022 IsleRoyaleMI_RGBN imagery","selectedTileCount":len(selected),"downloadedTileCount":len(records),"failedTileCount":len(failures),"failedTiles":failures,"generatedAt":datetime.now(timezone.utc).isoformat(),"tiles":records}
    inspection=out/"imagery-inspection.json";inspection.write_text(json.dumps(report,indent=2)+"\n")
    sheet=out/"contact-sheet.jpg";contact_sheet(thumbdir,records,sheet)
    thumbs_zip=out/"tile-thumbnails.zip"
    with zipfile.ZipFile(thumbs_zip,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for p in sorted(thumbdir.glob("*.jpg")):z.write(p,p.name)
    if not a.no_upload:
        upload(a.release_tag,inspection);upload(a.release_tag,sheet);upload(a.release_tag,thumbs_zip)
    print(json.dumps({"status":report["status"],"selected":len(selected),"downloaded":len(records),"failed":len(failures),"contactSheet":str(sheet),"inspection":str(inspection)},indent=2))
    if failures or len(records)!=a.expected_count:raise SystemExit(1)

if __name__=="__main__":main()
