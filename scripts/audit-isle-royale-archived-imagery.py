#!/usr/bin/env python3
"""Sample archived NOAA RGB/alpha imagery; report actual gaps, not navigation acceptance."""
import concurrent.futures as cf
import hashlib
import json
import math
import pathlib
import sys
import tempfile
import zipfile

import numpy as np
import pyogrio
import rasterio
from rasterio.enums import Resampling
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely.ops import unary_union

root=pathlib.Path(sys.argv[1])
out=pathlib.Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
records=json.loads((root/"imagery-review/imagery-inspection.json").read_text())["tiles"]
pages=json.loads(pathlib.Path("coastal-release-assets.json").read_text())
assets={a["name"]:a for page in pages for a in page}
assert len(records)==132 and len({r["filename"] for r in records})==132
assert {n for n in assets if n.endswith(".tif")}=={r["filename"] for r in records}
for r in records:
    a=assets[r["filename"]]
    assert a["state"]=="uploaded" and a["size"]==r["sizeBytes"] and a["digest"]=="sha256:"+r["sha256"],r["filename"]
# These are archived assets, not a fresh NOAA source substituted for the original bytes.
def inspect(r):
    name=r["filename"]
    url=assets[name]["browser_download_url"]
    assert url.startswith("https://github.com/izworskic/isle-royale-outdoors/releases/download/isle-royale-coastal-evidence-00581b664b05/")
    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",GDAL_HTTP_TIMEOUT="25",GDAL_HTTP_MAX_RETRY="1",GDAL_HTTP_RETRY_DELAY="1",CPL_VSIL_CURL_USE_HEAD="NO"):
            with rasterio.open("/vsicurl/"+url) as ds:
                assert ds.count==5 and ds.crs.to_epsg()==6345
                assert ds.colorinterp[4].name=="alpha",str(ds.colorinterp)
                assert ds.width==r["width"] and ds.height==r["height"]
                bounds=ds.bounds
                assert all(abs(getattr(bounds,k)-r["bounds"][k])<0.001 for k in ("left","right","top","bottom"))
                h=w=320
                a=ds.read([1,2,3,5],out_shape=(4,h,w),resampling=Resampling.nearest)
                black=np.all(a[:3]<8,axis=0)
                alpha=a[3]
                row={"filename":name,"sampleShape":[h,w],"colorInterpretation":[x.name for x in ds.colorinterp],"alphaZero":int((alpha==0).sum()),"alphaPartial":int(((alpha>0)&(alpha<255)).sum()),"alphaOpaque":int((alpha==255).sum()),"nearBlackTransparent":int((black&(alpha==0)).sum()),"nearBlackNontransparent":int((black&(alpha>0)).sum()),"status":"sampled"}
                return row,alpha,r["bounds"]
    except Exception as e:
        return {"filename":name,"status":"unavailable","error":str(e)[:500]},None,None

with tempfile.TemporaryDirectory() as tmp:
    with zipfile.ZipFile(root/"noaa-cusp-great-lakes.zip") as z:
        for n in z.namelist():
            if pathlib.Path(n).suffix.lower() in {".shp",".shx",".dbf",".prj"}:
                (pathlib.Path(tmp)/pathlib.Path(n).name).write_bytes(z.read(n))
    shp=next(pathlib.Path(tmp).glob("*.shp"))
    df=pyogrio.read_dataframe(shp,where="SOURCE_ID = 'GC10840'").to_crs(6345)
    assert len(df)==495
    coast=unary_union(list(df.geometry)).buffer(500)
step=25
left=math.floor(coast.bounds[0]/step)*step
top=math.ceil(coast.bounds[3]/step)*step
width=math.ceil((coast.bounds[2]-left)/step)
height=math.ceil((top-coast.bounds[1])/step)
grid=rasterize([(coast,1)],out_shape=(height,width),transform=from_origin(left,top,step,step),fill=0,dtype="uint8").astype(bool)
seen=np.zeros(grid.shape,dtype=bool)
opaque=np.zeros(grid.shape,dtype=bool)
results=[]
with cf.ThreadPoolExecutor(max_workers=8) as pool:
    for row,alpha,b in pool.map(inspect,records):
        results.append(row)
        print(row["filename"],row["status"],flush=True)
        if alpha is None:continue
        c0=max(0,math.ceil((b["left"]-left)/step-.5))
        c1=min(width,math.ceil((b["right"]-left)/step-.5))
        r0=max(0,math.ceil((top-b["top"])/step-.5))
        r1=min(height,math.ceil((top-b["bottom"])/step-.5))
        if c1<=c0 or r1<=r0:continue
        xs=left+(np.arange(c0,c1)+.5)*step
        ys=top-(np.arange(r0,r1)+.5)*step
        cols=np.clip(((xs-b["left"])/(b["right"]-b["left"])*alpha.shape[1]).astype(int),0,alpha.shape[1]-1)
        rows=np.clip(((b["top"]-ys)/(b["top"]-b["bottom"])*alpha.shape[0]).astype(int),0,alpha.shape[0]-1)
        sample=alpha[np.ix_(rows,cols)]
        seen[r0:r1,c0:c1]|=True
        opaque[r0:r1,c0:c1]|=sample==255
n=int(grid.sum())
report={"status":"sampled-quality-screen-not-landing-acceptance","releaseAssetMetadataMatched":len(records),"sampledTiles":sum(r["status"]=="sampled" for r in results),"failedTiles":[r for r in results if r["status"]!="sampled"],"historicCusp500mGrid":{"spacingMeters":step,"samples":n,"sampledFootprint":int((grid&seen).sum()),"opaqueInAtLeastOneSampledTile":int((grid&opaque).sum()),"notConfirmedOpaque":int((grid&~opaque).sum()),"note":"Approximate nearest-neighbor screen of 320x320 raster samples, not full-resolution coverage or clearance. Overlapping footprints counted once. Unreadable assets cannot establish imagery coverage."},"tiles":results,"limitations":["Historical 2009 CUSP buffer is not a current shoreline or an accepted route.","RGB thumbnails use independent contrast stretches; dark RGB is not a nodata classification.","Even opaque 2022 imagery does not prove current landing identity or access."]}
(out/"imagery-alpha-screen.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps({k:v for k,v in report.items() if k!="tiles"},indent=2))
