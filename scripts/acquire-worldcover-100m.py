#!/usr/bin/env python3
"""Offline rebuild; pass directory containing the two pinned native TIFFs.
No network requests. Produces bounded data modules and unambiguous receipt.
"""
from osgeo import gdal,osr
import argparse,base64,hashlib,json,pathlib,tempfile
import numpy as np
p=argparse.ArgumentParser();p.add_argument('source_dir',type=pathlib.Path);args=p.parse_args()
pinned={'N06E117':'d697fad61a4d03c146401ab4e0fbf25fa87ffd2c96a5ee306317cefe9600be27','N09E117':'010093a608ee7ca21a9f6f4b16bef00fba5eff8fc7fb219640b690ac7bab34cc'}
paths=[]
for key,digest in pinned.items():
 path=args.source_dir/(key+'.tif');assert hashlib.sha256(path.read_bytes()).hexdigest()==digest,key
 src=gdal.Open(str(path));assert(src.RasterXSize,src.RasterYSize)==(36000,36000);assert src.GetRasterBand(1).GetNoDataValue()==0
 paths.append(str(path))
root=pathlib.Path(__file__).resolve().parents[1]/'src'
gdal.UseExceptions()
with tempfile.TemporaryDirectory() as td:
 tmp=pathlib.Path(td);vrt=gdal.BuildVRT(str(tmp/'source.vrt'),paths);vrt=None
 s=gdal.Warp(str(tmp/'map.tif'),str(tmp/'source.vrt'),dstSRS='EPSG:3857',outputBoundsSRS='EPSG:4326',outputBounds=(117,8,120,11.5),xRes=100,yRes=100,resampleAlg='mode',overviewLevel='NONE',outputType=gdal.GDT_Byte,dstNodata=0)
 assert(s.RasterXSize,s.RasterYSize)==(3340,3954)
 transform=s.GetGeoTransform();a=osr.SpatialReference();a.ImportFromEPSG(3857);a.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);b=osr.SpatialReference();b.ImportFromEPSG(4326);b.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);project=osr.CoordinateTransformation(a,b)
 lines=['// Generated offline by scripts/acquire-worldcover-100m.py.','export const worldCoverTiles=['];total=0
 for row in range(2):
  for col in range(2):
   x=col*1670;y=row*1977;w=1670;h=1977;ident=f'{row}-{col}'
   output=tmp/'tile.png';o=gdal.Translate(str(output),s,format='PNG',srcWin=[x,y,w,h]);o=None
   png=output.read_bytes();total+=len(png);data=s.ReadAsArray(x,y,w,h)
   coords=[list(project.TransformPoint(*gdal.ApplyGeoTransform(transform,xx,yy))[:2]) for xx,yy in [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]]
   meta={'id':ident,'coordinates':coords,'width':w,'height':h,'pngSha256':hashlib.sha256(png).hexdigest(),'bytes':len(png),'classCounts':dict(zip(*[z.tolist() for z in np.unique(data,return_counts=True)]))}
   stem='worldcover-100m-'+ident+'.ts';(root/stem).write_text('export default '+json.dumps('data:image/png;base64,'+base64.b64encode(png).decode())+';\n')
   lines.append(json.dumps(meta,separators=(',',':'))[:-1]+',"image":()=>import("./'+stem+'").then(m=>m.default)},')
 lines.append('] as const;');(root/'worldcover-100m-data.ts').write_text('\n'.join(lines)+'\n')
 assert total<200000,total
 print('four indexed PNG tiles',total,'bytes')
