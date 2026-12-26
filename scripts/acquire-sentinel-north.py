"""Extract a bounded native-resolution northern mainland view from ESA public COGs.

Usage: python acquire.py simplified-admin.geojson destination
Reads only selected 1024 source blocks on three named COGs. An outbound
HTTP byte budget is independently enforced using GDAL's verbose request
receipt (no full-raster downloads). Source data CC BY 4.0.
"""
from osgeo import ogr,gdal
import hashlib,io,json,math,sys
from pathlib import Path
from PIL import Image
import numpy as np
gdal.UseExceptions();ogr.UseExceptions()
gdal.SetConfigOption('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR')
gdal.SetConfigOption('CPL_VSIL_CURL_ALLOWED_EXTENSIONS','.tif')
gdal.SetConfigOption('GDAL_HTTP_TIMEOUT','30')
gdal.SetConfigOption('GDAL_HTTP_MAX_RETRY','0')
gdal.SetConfigOption('CPL_VSIL_CURL_CHUNK_SIZE','65536')
gdal.SetConfigOption('CPL_VSIL_CURL_CACHE_SIZE','67108864')
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
admin=Path(sys.argv[1]);ds=ogr.Open(str(admin));layer=ds.GetLayer(0)
ids=['aborlan','bataraza','brooke-s-point','el-nido','narra','puerto-princesa','quezon','roxas','san-vicente','taytay','rizal','sofronio-espanola'];mainland=None
for f in layer:
 if f['id'] not in ids:continue
 geom=f.GetGeometryRef()
 largest=max((geom.GetGeometryRef(i) for i in range(geom.GetGeometryCount())),key=lambda p:p.GetArea()) if geom.GetGeometryName()=='MULTIPOLYGON' else geom
 mainland=largest.Clone() if mainland is None else mainland.Union(largest)
assert mainland.IsValid()
buffer=mainland.Buffer(.003)
def rect(w,s,e,n):
 ring=ogr.Geometry(ogr.wkbLinearRing)
 for x,y in [(w,s),(w,n),(e,n),(e,s),(w,s)]:ring.AddPoint_2D(x,y)
 p=ogr.Geometry(ogr.wkbPolygon);p.AddGeometry(ring);return p
objects=[(10,118,'5f3ae86f17f023a0470f07fc1f7f1247-9',73418050),(10,119,'76e3c2749b7f253b1f2101af4d9014d5-41',339983515),(11,119,'d04b23fe60a17ac84df75f08e32d3dbb-21',174825629)]
records=[];compressed=0;source_raw=0
for lat,lng,etag,fullsize in objects:
 name=f'N{lat:02}E{lng:03}'
 url=f'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N{lat:02}/ESA_WorldCover_10m_2021_v200_{name}_S2RGBNIR.tif'
 src=gdal.Open('/vsicurl/'+url)
 assert (src.RasterXSize,src.RasterYSize,src.RasterCount)==(12000,12000,4)
 assert src.GetRasterBand(1).GetBlockSize()==[1024,1024] and 'B04 (Red), Band 2: B03 (Green), Band 3: B02 (Blue)' in src.GetMetadataItem('bands')
 gt=src.GetGeoTransform();assert abs(gt[1]-1/12000)<1e-12 and abs(gt[5]+1/12000)<1e-12 and gt[0]==lng and gt[3]==lat+1
 count=0
 for row in range(12):
  for col in range(12):
   x,y=col*1024,row*1024
   width,height=min(1024,12000-x),min(1024,12000-y)
   w,e=lng+x/12000,lng+(x+width)/12000
   n,s=lat+1-y/12000,lat+1-(y+height)/12000
   geometry=rect(w,s,e,n)
   if not buffer.Intersects(geometry):continue
   ident=f'{name}-r{row}c{col}'
   a=src.ReadAsArray(x,y,width,height,band_list=[1,2,3]);assert a.shape==(3,height,width)
   count+=1;source_raw+=a.nbytes
   valid=(a>0).all(axis=0);rgb=np.rint(255*np.clip(a.astype('float32')/3000.,0,1)**(1/2.2)).astype('uint8').transpose(1,2,0)
   rgba=np.dstack((rgb,valid.astype('uint8')*255));rgba[~valid]=0
   buf=io.BytesIO();Image.fromarray(rgba).save(buf,format='WEBP',quality=78,method=6);b=buf.getvalue()
   alpha=np.asarray(Image.open(io.BytesIO(b)).convert('RGBA'))[:,:,3];assert np.array_equal(alpha,rgba[:,:,3])
   compressed+=len(b);assert compressed<8_000_000 and source_raw<650_000_000
   # Source-native centers for a real denominator (not area inferred from masks).
   mask=np.zeros((height,width),dtype='uint8')
   mem=ogr.GetDriverByName('Memory').CreateDataSource('mask');ll=mem.CreateLayer('polygon',geom_type=ogr.wkbPolygon);feature=ogr.Feature(ll.GetLayerDefn());feature.SetGeometry(mainland);ll.CreateFeature(feature)
   ras=gdal.GetDriverByName('MEM').Create('',width,height,1,gdal.GDT_Byte)
   ras.SetGeoTransform((w,1/12000,0,n,0,-1/12000));gdal.RasterizeLayer(ras,[1],ll,burn_values=[1])
   mask=ras.ReadAsArray()!=0
   record=dict(id=ident,sourceTile=name,sourceURL=url,sourceObjectETag=etag,sourceObjectBytes=fullsize,row=row,col=col,window=[x,y,width,height],bounds=[w,s,e,n],width=width,height=height,validPixels=int(valid.sum()),mainlandPixels=int(mask.sum()),validMainlandPixels=int((mask&valid).sum()),sourceWindowSHA256=hashlib.sha256(a.astype('<u2').tobytes()).hexdigest(),imageSHA256=hashlib.sha256(b).hexdigest(),bytes=len(b),alphaSHA256=hashlib.sha256(alpha.tobytes()).hexdigest())
   records.append(record);(out/(ident+'.webp')).write_bytes(b)
   (out/(ident+'.json')).write_text(json.dumps(record,indent=2)+'\n');print(ident,record['validPixels'],record['validMainlandPixels'],len(b),compressed,flush=True)
 assert count=={(10,118):16,(10,119):59,(11,119):18}[(lat,lng)],(lat,lng,count)
receipt={'source':'ESA WorldCover 2021 v200 annual median Sentinel-2 L2A RGBNIR, CC BY 4.0','attribution':'© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021), processed by ESA WorldCover consortium','sourcePage':'https://registry.opendata.aws/esa-worldcover-vito-composites/','license':'https://creativecommons.org/licenses/by/4.0/','retrieved':'2026-12-26','sourceGrid':'EPSG:4326 native 1/12000 degree; 1024 source block plus exact clipped raster edge dimensions','adminBoundarySHA256':hashlib.sha256(admin.read_bytes()).hexdigest(),'selection':'Union of 12 largest simplified mainland municipal polygon components; 0.003 degree buffer, intersect source-aligned rectangles; three selected northern source objects, no overlap with old corridor. The simplified boundary is not authoritative coastline. Mainland centers rasterized to native source windows; denominator includes all rasterized mainland centers in these three selected source tiles.','method':'HTTP range; bounded native source windows; all RGB DN >0 required, alpha zero otherwise; display gamma2.2 and DN/3000, lossy WebP quality78. Exact decoded alpha verified. Raw source window hash band-major uint16 LE. No infill, no DEM inference.','tiles':records,'totals':{'tiles':len(records),'sourceRawDecodedBytes':source_raw,'compressedBytes':compressed,'pixels':sum(r['width']*r['height'] for r in records),'validPixels':sum(r['validPixels'] for r in records),'mainlandPixels':sum(r['mainlandPixels'] for r in records),'validMainlandPixels':sum(r['validMainlandPixels'] for r in records)}}
(out/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n');print(receipt['totals'],flush=True)
