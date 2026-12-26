from osgeo import gdal
from PIL import Image
import numpy as np,hashlib,json,io,sys
from pathlib import Path
gdal.UseExceptions()
gdal.SetConfigOption('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR')
gdal.SetConfigOption('CPL_VSIL_CURL_ALLOWED_EXTENSIONS','.tif')
gdal.SetConfigOption('GDAL_HTTP_TIMEOUT','30')
gdal.SetConfigOption('GDAL_HTTP_MAX_RETRY','0')
gdal.SetConfigOption('CPL_VSIL_CURL_CHUNK_SIZE','65536')
gdal.SetConfigOption('CPL_VSIL_CURL_CACHE_SIZE','16777216')
sites=[
 ('villa-libertad','Villa Libertad, El Nido',119.4241,11.1981),
 ('roxas','Roxas',119.343,10.3196),
 ('aborlan','Aborlan',118.5484,9.4371),
 ('brookes-point',"Brooke's Point",117.8361,8.7737),
]
out=Path(sys.argv[1]).resolve()
out.mkdir(parents=True,exist_ok=True)
for ident,name,lng,lat in sites:
 w,n=int(lng),int(lat)+1
 tilename=f'N{n-1:02}E{w:03}'
 url=f'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N{n-1:02}/ESA_WorldCover_10m_2021_v200_{tilename}_S2RGBNIR.tif'
 size=1080
 x,y=round((lng-w)*12000)-size//2,round((n-lat)*12000)-size//2
 print(ident,url,x,y,size,flush=True)
 src=gdal.Open('/vsicurl/'+url)
 assert (src.RasterXSize,src.RasterYSize,src.RasterCount)==(12000,12000,4)
 assert 'B04 (Red), Band 2: B03 (Green), Band 3: B02 (Blue)' in src.GetMetadataItem('bands')
 gt=src.GetGeoTransform();assert abs(gt[1]-1/12000)<1e-12 and abs(gt[5]+1/12000)<1e-12 and gt[0]==w and gt[3]==n
 a=src.ReadAsArray(x,y,size,size,band_list=[1,2,3]);assert a.shape==(3,size,size)
 valid=(a>0).all(axis=0);rgb=np.rint(255*np.clip(a.astype('float32')/3000.,0,1)**(1/2.2)).astype('uint8').transpose(1,2,0)
 rgba=np.dstack((rgb,valid.astype('uint8')*255));rgba[~valid]=0
 img=Image.fromarray(rgba); buf=io.BytesIO();img.save(buf,format='WEBP',quality=78,method=6);b=buf.getvalue()
 alpha=np.asarray(Image.open(io.BytesIO(b)).convert('RGBA'))[:,:,3];assert np.array_equal(alpha,rgba[:,:,3])
 assert len(b)<450000 and valid.mean()>.6
 (out/(ident+'.webp')).write_bytes(b)
 info=dict(id=ident,name=name,center=dict(lng=lng,lat=lat),tile=tilename,url=url,window=[x,y,size,size],bounds=[w+x/12000,n-(y+size)/12000,w+(x+size)/12000,n-y/12000],width=size,height=size,validPixels=int(valid.sum()),sourceWindowSHA256=hashlib.sha256(a.astype('<u2').tobytes()).hexdigest(),imageSHA256=hashlib.sha256(b).hexdigest(),bytes=len(b),alphaSHA256=hashlib.sha256(alpha.tobytes()).hexdigest())
 (out/(ident+'.json')).write_text(json.dumps(info,indent=2)+'\n');print(info,flush=True)
