"""Rebuild six pinned local display previews using range-accessible public OAM COGs.
RGB imagery only, not elevations. Alpha preserves the source's warped data mask.
Run using GDAL, NumPy and Pillow; review the generated receipt and asset hashes.
"""
import hashlib,json,pathlib,math,sys
import numpy as np
from osgeo import gdal,osr
from PIL import Image
root=pathlib.Path(sys.argv[1]);root.mkdir(parents=True,exist_ok=True);gdal.UseExceptions()
gdal.SetConfigOption('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR');gdal.SetConfigOption('GDAL_HTTP_TIMEOUT','30')
sources=[('ppc', 'https://oin-hotosm-prod.s3.us-east-1.amazonaws.com/u-c4f5eb9bce41350d/2cb40d6b-cc76-411e-9496-9cabf1402bea/cog-Task-of-2026-11-16T111211197Z-orthophoto.tif', 0.6), ('corong-corong', 'https://oin-hotosm-prod.s3.amazonaws.com/5efbe1798fec2a0005992d1f/0/5efbe1798fec2a0005992d20.tif', 0.8), ('sabang', 'https://oin-hotosm-prod.s3.us-east-1.amazonaws.com/u-3b1d9939eced4189/50cf916a-52ae-41b8-a8c3-b6545c9aed39/cog-sabang-wharf.tif', 0.6), ('barotuan', 'https://oin-hotosm-prod.s3.amazonaws.com/5f0475be0570c50007a7fb5e/0/5f0475be0570c50007a7fb5f.tif', 0.8), ('skatepark', 'https://oin-hotosm-prod.s3.us-east-1.amazonaws.com/u-3b1d9939eced4189/4ade4b32-02f5-49a1-a22b-e470a95d1721/cog-skatepark.tif', 0.6), ('san-miguel', 'https://oin-hotosm-prod.s3.us-east-1.amazonaws.com/66cd628281440f0001d5df51/0/66cd628281440f0001d5df53.tif', 0.3)]
for name,url,res in sources:
 d=gdal.Open('/vsicurl/'+url); print(name,'source',d.RasterXSize,d.RasterYSize,d.RasterCount,'geometry',d.GetGeoTransform(),'meta',d.GetMetadata(),'mask',d.GetRasterBand(1).GetMaskFlags(),flush=True)
 assert d.RasterCount==3 and all(d.GetRasterBand(b).DataType==gdal.GDT_Byte for b in (1,2,3))
 # Output is explicitly a WebMercator planar display texture and preserves source coverage with alpha.
 out=gdal.Warp('',d,format='MEM',dstSRS='EPSG:3857',xRes=res,yRes=res,dstAlpha=True,resampleAlg='bilinear',overviewLevel='AUTO',multithread=False)
 raw=out.ReadAsArray();assert raw.shape[0]==4
 x,dx,rx,y,ry,dy=out.GetGeoTransform();assert rx==ry==0
 w,h=out.RasterXSize,out.RasterYSize
 inverse=lambda a,b:[a/6378137*180/math.pi,math.degrees(math.atan(math.sinh(b/6378137)))]
 bounds=[*inverse(x,y+h*dy),*inverse(x+w*dx,y)]
 valid=raw[3]>0; opaque=raw[3]==255
 if valid.sum()==0: raise ValueError('empty source mask')
 rgb=raw[:3,valid]; print(name,'bounds',bounds,'size',w,h,'valid',int(valid.sum()),'opaque',int(opaque.sum()),'range',rgb.min(axis=1),rgb.max(axis=1),flush=True)
 pixels=np.moveaxis(raw,0,2);pixels[~valid,:3]=0
 image=Image.fromarray(pixels,'RGBA'); target=root/(name+'.webp');image.save(target,format='WEBP',quality=86,method=6,exact=True)
 encoded=target.read_bytes();check=np.array(Image.open(target).convert('RGBA'));assert np.array_equal(check[:,:,3],raw[3]); metadata=dict(name=name,url=url,sourceGeoTransform=d.GetGeoTransform(),sourceShape=[d.RasterXSize,d.RasterYSize],sourceMetadata=d.GetMetadata(),bounds=bounds,width=w,height=h,previewMercatorPixelMetres=res,validPixels=int(valid.sum()),alphaSha256=hashlib.sha256(check[:,:,3].tobytes()).hexdigest(),sha256=hashlib.sha256(encoded).hexdigest(),bytes=len(encoded));(root/(name+'.json')).write_text(json.dumps(metadata,indent=2)+'\n');print(metadata,flush=True)
