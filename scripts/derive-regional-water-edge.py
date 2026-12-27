"""Regenerate display-only alpha masks and lossless encoded WebP alpha chunks from existing pinned regional WebPs, existing 100m
WorldCover classification GeoTIFF and published masked GEBCO preview. No network.
Usage: /usr/bin/python3 scripts/derive-regional-water-edge.py map100.tif output-dir
Requires GDAL, Pillow 11.1.0 with system WebP encoder, numpy, scipy. Reproduction checks pinned hashes. Original assets are never modified.
"""
import re,json,base64,io,gzip,hashlib,sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from osgeo import gdal
root=Path(__file__).resolve().parents[1];out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()=='a1dd22abb241dc72b76dc8c5773d0e8fc85013a9afaf6131302d57348cad733f'
rows=[json.loads(l.split(',"image":')[0]+'}') for l in (root/'src/sentinel-regional-images.ts').read_text().splitlines() if l.startswith('{"id"')]
union=np.zeros((6000,4500),bool);imgs={}
for t in rows:
 payload=base64.b64decode(re.search(r'base64,([A-Za-z0-9+/=]+)',(root/'src/sentinel-regional-assets'/(t['id']+'.ts')).read_text())[1])
 assert hashlib.sha256(payload).hexdigest()==t['sha256']
 a=np.asarray(Image.open(io.BytesIO(payload)).convert('RGBA'));w,s,e,n=t['bounds'];x,y=round((w-117)*1500),round((12-n)*1500);h,wi=a.shape[:2]
 union[y:y+h,x:x+wi]=a[:,:,3]>0;imgs[t['id']]=(x,y,a)
assert int(union.sum())==3623424
edge=distance_transform_edt(union).astype('float32');del union
gdal.UseExceptions();d=gdal.Open(sys.argv[1]);g=d.GetGeoTransform();water=distance_transform_edt(d.ReadAsArray()==80)
raw=gzip.decompress((root/'public/data/gebco-2026-offshore.bin.gz').read_bytes());dep=np.frombuffer(raw,dtype='<i2',count=480*540).reshape(540,480);deep=distance_transform_edt((dep<=-20)&(dep>-32767))
for t in rows:
 x,y,a=imgs[t['id']];h,wi=a.shape[:2];lon=117+(x+np.arange(wi)+.5)/1500;lat=12-(y+np.arange(h)+.5)/1500
 mx=6378137*np.deg2rad(lon);my=6378137*np.log(np.tan(np.pi/4+np.deg2rad(lat)/2));ix=((mx-g[0])/100).astype(int);iy=((g[3]-my)/100).astype(int)
 v=(ix[None,:]>=0)&(ix[None,:]<water.shape[1])&(iy[:,None]>=0)&(iy[:,None]<water.shape[0]);dw=np.where(v,water[np.clip(iy,0,water.shape[0]-1)[:,None],np.clip(ix,0,water.shape[1]-1)[None,:]],0)
 jx=((lon-116.5)*120).astype(int);jy=((12.5-lat)*120).astype(int);dv=deep[np.clip(jy,0,539)[:,None],np.clip(jx,0,479)[None,:]]
 strength=np.clip((20-edge[y:y+h,x:x+wi])/19,0,1)*np.clip((dw-12)/10,0,1)*np.clip((dv-1)/2,0,1)
 fall=np.rint(255*(1-strength)).astype(np.uint8);selected=(a[:,:,3]==255)&(fall<255)
 mask=np.where(selected,fall,255).astype(np.uint8);comp=gzip.compress(mask.tobytes(),mtime=0)
 expected=next(r for r in json.loads((root/'docs/regional-water-edge-receipt.json').read_text())['rows'] if r['id']==t['id'])
 assert hashlib.sha256(mask.tobytes()).hexdigest()==expected['maskSHA256']
 assert int(selected.sum())==expected['changed']
 if not selected.any():continue
 (out/(t['id']+'.bin.gz')).write_bytes(comp)
 import struct
 def chunks(r):
  o=12
  while o<len(r):
   n=struct.unpack_from('<I',r,o+4)[0];yield r[o:o+4],r[o+8:o+8+n];o+=8+n+(n%2)
 def assemble(parts):
  body=b'WEBP'+b''.join(k+struct.pack('<I',len(v))+v+(b'\0' if len(v)%2 else b'') for k,v in parts)
  return b'RIFF'+struct.pack('<I',len(body))+body
 payload=base64.b64decode(re.search(r'base64,([A-Za-z0-9+/=]+)',(root/'src/sentinel-regional-assets'/(t['id']+'.ts')).read_text())[1])
 adjusted=np.array(a,copy=True);adjusted[:,:,3]=np.rint(a[:,:,3].astype(np.float32)*mask/255).astype(np.uint8)
 im=np.empty_like(adjusted);im[:,:,:3]=0;im[:,:,3]=adjusted[:,:,3]
 f=io.BytesIO();Image.fromarray(im).save(f,format='WEBP',quality=75,alpha_quality=100,method=6,exact=True)
 alpha=next(v for k,v in chunks(f.getvalue()) if k==b'ALPH')
 parts=list(chunks(payload));existing=any(k==b'ALPH' for k,v in parts)
 if not existing:
  ext=b'\x10\x00\x00\x00'+(wi-1).to_bytes(3,'little')+(h-1).to_bytes(3,'little')
  parts=[(b'VP8X',ext),(b'ALPH',alpha)]+parts
 rebuilt=assemble([(k,alpha if k==b'ALPH' else v) for k,v in parts])
 b=np.asarray(Image.open(io.BytesIO(rebuilt)).convert('RGBA'))
 assert np.array_equal(a[:,:,:3],b[:,:,:3]),t['id']
 assert np.array_equal(adjusted,b),t['id']
 assert hashlib.sha256(alpha).hexdigest()==expected['alphaSHA256']
 assert hashlib.sha256(rebuilt).hexdigest()==expected['displaySHA256']
 (out/(t['id']+'.alpha')).write_bytes(alpha)
 print(t['id'],int(selected.sum()),len(comp),len(alpha),len(rebuilt))
