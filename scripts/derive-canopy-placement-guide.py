#!/usr/bin/env python3
"""Derive pinned CHMv2 native canopy crown-disk proxy positions; no network required.
Input NPZ must hold the original pinned height and validity mask arrays; generate with 
scripts/acquire-el-nido-canopy-guide.py --native-npz <path>."""
import argparse, base64, gzip, hashlib, json, math, pathlib
import numpy as np
from scipy.ndimage import distance_transform_edt
p=argparse.ArgumentParser();p.add_argument('native_npz');args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
raw=np.load(args.native_npz);a=raw['height'];m=raw['mask'];o=(13289989.063744033,1253818.0728759514);s=1.19432856695596;w=h=1024
sha=lambda v:hashlib.sha256(v).hexdigest()
rawsha=sha(a.tobytes());masksha=sha(m.tobytes());assert a.shape==m.shape==(1024,1024) and a.dtype==m.dtype==np.uint8
assert rawsha=='026baf808a1695b4b46490f6ccc44e985c85a8f29a4d8311519e6863c5f4fd49' and masksha=='f5fb04aa5b882706b9309e885f19477261336ef76a150c3b4d3489dfac3953ec'
native=(a>=3)&(a<=50)&(m>0);d=distance_transform_edt(np.pad(native,1,constant_values=False))[1:-1,1:-1]
g=a.reshape(128,8,128,8).transpose(0,2,1,3).reshape(128,128,64);vm=(m.reshape(128,8,128,8).transpose(0,2,1,3).reshape(128,128,64)>0)
ordered=np.sort(np.where(vm,g,255),axis=2);n=vm.sum(2);rank=np.maximum(0,(3*n+3)//4-1).astype(int);q=np.take_along_axis(ordered,rank[:,:,None],axis=2)[:,:,0]
qualified=(n>=56)&(((g>=3)&(g<=50)&vm).sum(2)>=32)&(q>=3)&(q<=50)
startx=math.floor(o[0]/9);endx=math.ceil((o[0]+w*s)/9);starty=math.floor((o[1]-h*s)/9);endy=math.ceil(o[1]/9);W=endx-startx;H=endy-starty
out=np.zeros((H,W,3),dtype='uint8')
for gy in range(starty,endy):
 for gx in range(startx,endx):
  bx=gx*9;by=gy*9;cx=bx+4.5;cy=by+4.5;col0=round((cx-o[0])/s-.5);row0=round((o[1]-cy)/s-.5);best=None
  for row in range(row0-2,row0+3):
   for col in range(col0-2,col0+3):
    if not(0<=row<h and 0<=col<w and native[row,col] and qualified[row//8,col//8]):continue
    px=o[0]+(col+.5)*s;py=o[1]-(row+.5)*s;qx=round((px-bx)*20);qy=round((py-by)*20);px=bx+qx/20;py=by+qy/20
    if not(0<qx<180 and 0<qy<180):continue
    rad=math.floor((min(px-bx,bx+9-px,py-by,by+9-py,(d[row,col]-.8)*s,4.4)-.05)*20)
    if rad<30:continue
    score=rad/20-.03*math.hypot(px-cx,py-cy)
    if best is None or score>best[0]:best=(score,qx,qy,rad)
  if best:out[gy-starty,gx-startx]=best[1:]
bytes_=out.tobytes();maskbytes=np.packbits(native,axis=None,bitorder='little').tobytes();maskgz=gzip.compress(maskbytes,mtime=0)
record=dict(sourceRelease='Meta/WRI CHMv2 (2026)',acquisition='2016-12-12',license='CC BY 4.0',startX=startx,startY=starty,width=W,height=H,cellSpacingM=9,unitsPerM=20,sourceRawSHA256=rawsha,sourceMaskSHA256=masksha,guideSHA256=sha(bytes_),supportedCells=int(np.count_nonzero(out[:,:,2])),dataBase64=base64.b64encode(bytes_).decode())
assert record['guideSHA256']=='0c6468ba84d65126e6f93d9852b0b6b1eedbb1777d874fc5936dd2136482032f','guide changed; review before replacing'
(root/'src/el-nido-canopy-placement-data.ts').write_text('// Generated from pinned native CHMv2 values and source mask by scripts/derive-canopy-placement-guide.py. CC BY 4.0.\nexport const canopyPlacementGuide='+json.dumps(record,separators=(',',':'))+' as const;\n')
fixture=dict(nativeMaskSHA256=sha(maskbytes),nativeCount=int(np.count_nonzero(native)),gzipBase64=base64.b64encode(maskgz).decode());(root/'tests/fixtures/el-nido-native-canopy-mask.json').write_text(json.dumps(fixture,separators=(',',':'))+'\n')
print({k:v for k,v in record.items() if k!='dataBase64'})
