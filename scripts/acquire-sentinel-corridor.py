"""Acquire a fixed contiguous PPC–Aborlan–Narra corridor from native COG blocks.
Requires GDAL, NumPy and Pillow. Run with an output directory; no full COG download.
"""
from osgeo import gdal
from PIL import Image
import numpy as np, hashlib,json,io,sys
from pathlib import Path
gdal.UseExceptions()
gdal.SetConfigOption('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR')
gdal.SetConfigOption('CPL_VSIL_CURL_ALLOWED_EXTENSIONS','.tif')
gdal.SetConfigOption('GDAL_HTTP_TIMEOUT','30')
gdal.SetConfigOption('GDAL_HTTP_MAX_RETRY','0')
gdal.SetConfigOption('CPL_VSIL_CURL_CHUNK_SIZE','65536')
gdal.SetConfigOption('CPL_VSIL_CURL_CACHE_SIZE','33554432')
url='https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N09/ESA_WorldCover_10m_2021_v200_N09E118_S2RGBNIR.tif'
out=Path(sys.argv[1]).resolve();out.mkdir(parents=True,exist_ok=True)
# Each row shares full tile edges with the next. Fixed bounds cover the
# three reference settlement centres on the mainland; not a routing corridor.
blocks={2:[7,8,9],3:[6,7,8],4:[6,7,8],5:[5,6,7],6:[5,6,7],7:[4,5,6],8:[3,4,5]}
size=1024;src=gdal.Open('/vsicurl/'+url)
assert (src.RasterXSize,src.RasterYSize,src.RasterCount)==(12000,12000,4)
assert src.GetRasterBand(1).GetBlockSize()==[1024,1024] 
assert 'B04 (Red), Band 2: B03 (Green), Band 3: B02 (Blue)' in src.GetMetadataItem('bands')
gt=src.GetGeoTransform();assert abs(gt[1]-1/12000)<1e-12 and abs(gt[5]+1/12000)<1e-12 and gt[0]==118 and gt[3]==10
records=[]
for row,cols in blocks.items():
 for col in cols:
  ident=f'r{row}c{col}';x,y=col*size,row*size
  a=src.ReadAsArray(x,y,size,size,band_list=[1,2,3]);assert a.shape==(3,size,size)
  valid=(a>0).all(axis=0);rgb=np.rint(255*np.clip(a.astype('float32')/3000.,0,1)**(1/2.2)).astype('uint8').transpose(1,2,0)
  rgba=np.dstack((rgb,valid.astype('uint8')*255));rgba[~valid]=0
  buf=io.BytesIO();Image.fromarray(rgba).save(buf,format='WEBP',quality=78,method=6);b=buf.getvalue()
  alpha=np.asarray(Image.open(io.BytesIO(b)).convert('RGBA'))[:,:,3];assert np.array_equal(alpha,rgba[:,:,3])
  assert len(b)<350000
  (out/(ident+'.webp')).write_bytes(b)
  record=dict(id=ident,row=row,col=col,window=[x,y,size,size],bounds=[118+x/12000,10-(y+size)/12000,118+(x+size)/12000,10-y/12000],width=size,height=size,validPixels=int(valid.sum()),sourceWindowSHA256=hashlib.sha256(a.astype('<u2').tobytes()).hexdigest(),imageSHA256=hashlib.sha256(b).hexdigest(),bytes=len(b),alphaSHA256=hashlib.sha256(alpha.tobytes()).hexdigest())
  records.append(record);print(ident,record['validPixels'],record['bytes'],flush=True)
receipt={'source':'ESA WorldCover 2021 v200 annual median Sentinel-2 L2A RGBNIR, CC BY 4.0','attribution':'© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021), processed by the ESA WorldCover consortium','sourcePage':'https://registry.opendata.aws/esa-worldcover-vito-composites/','license':'https://creativecommons.org/licenses/by/4.0/','sourceTile':url,'sourceETagPreviouslyVerified':'66349762d212a205c58a25db20167ea0-35','retrieved':'2026-12-26','sourceGrid':'EPSG:4326 native 1/12000 degree; 1024² source-aligned blocks; no resampling','method':'HTTP range bounded native source windows; uint16 LE band-major RGB source SHA. All RGB source DN>0, otherwise zero alpha. Gamma2.2 display stretch DN/3000, lossy WebP quality78. Decoded row-major alpha compared byte-for-byte. No inferred topography or missing data fill.','tiles':records}
(out/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
print('total',sum(r['validPixels'] for r in records),sum(r['bytes'] for r in records),flush=True)
