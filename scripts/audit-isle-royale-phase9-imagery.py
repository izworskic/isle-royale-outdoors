#!/usr/bin/env python3
"""Native alpha screen for the actual four-region cycle; diagnostic, not geographic acceptance."""
import concurrent.futures as cf
import json, math, pathlib, sys, hashlib
from contextlib import ExitStack
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.windows import Window
from rasterio.transform import from_origin
from shapely.geometry import LineString, box
from shapely.ops import transform, unary_union
from shapely.prepared import prep
from pyproj import Transformer

root=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2])
read=lambda p:json.loads(p.read_text())
def write(p,x):p.write_text(json.dumps(x,indent=2)+"\n")
fw=Transformer.from_crs(4326,32616,always_xy=True).transform
image_transform=Transformer.from_crs(32616,6345,always_xy=True).transform
traces=[];hashes={}
for width in (360,390,768,1440):
    p=out/f"four-region-trace-{width}.json"
    data=read(p)
    assert data["width"]==width and data["legs"] and all(l["mode"]=="paddle" for l in data["legs"])
    hashes[str(width)]=hashlib.sha256(p.read_bytes()).hexdigest()
    traces.extend(transform(fw,LineString([list(reversed(pt)) for pt in l["geometry"]])) for l in data["legs"])
# All four viewports' actual tracks, buffered by 50 m. Union prevents
# double-counting overlapping pixels. Do not clip away unobserved water.
target=unary_union(traces).buffer(50)
assert target.is_valid and target.area>0
targets={"four-region-cycle-union":target}
write(out/"phase9-imagery-target.json",{"scope":"full union of 50 m buffers around all four actual browser returned traces; no exclusion for absent image footprint","traceSHA256":hashes,"bufferMeters":50,"targetAreaSqM":target.area,"sourceAcquisition":"2022-09-07 NOAA shoreline-targeted RGBN; native band 5 alpha at 0.25 m","assessment":"opacity is coverage, not landing or navigation verification"})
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
    prepared=prep(g)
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
            if not prepared.intersects(box(left,top-h*res,left+w*res,top)):continue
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
imagery=dict(native_target(k,v) for k,v in targets.items())
write(out/"native-imagery-phase9.json",imagery)
assert all(not v["errors"] and v["targetPixels"]>0 for v in imagery.values()),"Native alpha measurement incomplete; inspect retained errors"

