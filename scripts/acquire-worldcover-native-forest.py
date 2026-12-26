#!/usr/bin/env python3
"""Offline generate a compact native ESA WorldCover 2021 forest support source; inputs already pinned."""
from osgeo import gdal
import numpy as np, argparse, gzip, hashlib, pathlib, json, math
p=argparse.ArgumentParser();p.add_argument('source_dir',type=pathlib.Path);p.add_argument('--coarse-map',type=pathlib.Path,help='Existing audited 100m modal raster; omit to regenerate it from pinned native TIFFs');args=p.parse_args()
gdal.UseExceptions();root=pathlib.Path(__file__).resolve().parents[1];out=root/'public/data/forest-native';out.mkdir(parents=True,exist_ok=True)
pinned={'N06E117':'d697fad61a4d03c146401ab4e0fbf25fa87ffd2c96a5ee306317cefe9600be27','N09E117':'010093a608ee7ca21a9f6f4b16bef00fba5eff8fc7fb219640b690ac7bab34cc'}
sha=lambda b:hashlib.sha256(b).hexdigest(); sources={}
for k,h in pinned.items():
 f=args.source_dir/(k+'.tif');assert sha(f.read_bytes())==h,k;s=gdal.Open(str(f));assert s.RasterXSize==s.RasterYSize==36000 and s.GetGeoTransform()==(117.,1/12000,0.,9. if k.startswith('N06') else 12.,0.,-1/12000) and s.GetRasterBand(1).GetNoDataValue()==0;sources[k]=s
if args.coarse_map: coarse=gdal.Open(str(args.coarse_map))
else:
 vrt=gdal.BuildVRT('',[str(args.source_dir/(k+'.tif')) for k in pinned]);coarse=gdal.Warp('',vrt,format='MEM',dstSRS='EPSG:3857',outputBoundsSRS='EPSG:4326',outputBounds=(117,8,120,11.5),xRes=100,yRes=100,resampleAlg='mode',overviewLevel='NONE',outputType=gdal.GDT_Byte,dstNodata=0)
cd=coarse.ReadAsArray();gt=coarse.GetGeoTransform();assert cd.shape==(3954,3340) and gt==(13024380.422813008,100.,0.,1288857.1804959085,0.,-100.)
N=1200;R=6378137;tiles=[];groups={};totals=dict(tree=0,mangrove=0,nonForest=0,unknown=0,coarseTP=0,coarseFP=0,coarseFN=0,coarseTN=0,coarseTypeMismatch=0);local={}
for y in range(5,37):
 source=sources['N09E117' if y<30 else 'N06E117'];lat=12-(np.arange(N)+.5+y*N)/12000;cy=np.floor((gt[3]-R*np.arcsinh(np.tan(np.radians(lat))))/100).astype(int)
 for x in range(1,27):
  a=source.ReadAsArray(x*N,(y%30)*N,N,N);assert set(np.unique(a))<={0,10,20,30,40,50,60,70,80,90,95,100}
  e=np.zeros_like(a);e[a==10]=1;e[a==95]=2;e[a==0]=3;n=np.bincount(e.ravel(),minlength=4);counts=[int(v) for v in n];ident=f'{x}-{y}'
  for v,k in enumerate(['nonForest','tree','mangrove','unknown']):totals[k]+=counts[v]
  lon=117+(np.arange(N)+.5+x*N)/12000;cx=np.floor((R*np.radians(lon)-gt[0])/100).astype(int);ap=cd[np.ix_(cy,cx)];ac=(ap==10)|(ap==95);forest=(e==1)|(e==2);valid=e!=3
  local[ident]=[int(np.sum(ac&forest&valid)),int(np.sum(ac&~forest&valid)),int(np.sum(~ac&forest&valid)),int(np.sum(~ac&~forest&valid)),int(np.sum(((ap==10)&(e==2))|((ap==95)&(e==1))))]
  for k,v in zip(['coarseTP','coarseFP','coarseFN','coarseTN','coarseTypeMismatch'],local[ident]):totals[k]+=v
  if np.count_nonzero(n)==1:tiles.append([x,y,int(np.argmax(n))]);continue
  packed=np.bitwise_or.reduce(e.reshape(-1,4)<<np.array([0,2,4,6],dtype='uint8'),axis=1).tobytes();z=gzip.compress(packed,compresslevel=6,mtime=0)
  group=f'{(x-1)//4}-{(y-5)//2}';g=groups.setdefault(group,bytearray());offset=len(g);g.extend(z)
  tiles.append([x,y,group,offset,len(z),sha(packed),counts])
records={}
for name,value in groups.items():
 assert len(value)<=250000,(name,len(value));path=out/(name+'.bin');path.write_bytes(value);records[name]=[len(value),sha(value)]
manifest={'version':1,'bounds':[117.1,8.3,119.7,11.5],'tileSide':N,'cellsPerDegree':12000,'anchor':[117,12],'tileRange':[1,5,27,37],'source':pinned,'groups':records,'tiles':tiles,'totals':totals}
(root/'src/native-forest-data.ts').write_text('// Offline generated from the two SHA-pinned ESA WorldCover 2021 native tiles; CC BY 4.0.\nexport const nativeForestManifest='+json.dumps(manifest,separators=(',',':'))+' as const;\n')
# Record independently auditable native vs old coarse confusion values for close pilot windows.
(root/'docs/native-forest-receipt.json').write_text(json.dumps({'source':'ESA WorldCover 2021 native geographic grid 0.000083333333333°','license':'CC BY 4.0','inputSHA256':pinned,'bounds':manifest['bounds'],'counts':totals,'groupBytes':sum(len(x) for x in groups.values()),'mixedTiles':sum(len(x)>3 for x in tiles),'uniformTiles':sum(len(x)==3 for x in tiles),'groupCount':len(groups),'maxGroupBytes':max(map(len,groups.values())),'selectedTileComparisons':{k:local[k] for k in ['23-8','18-19','7-28','13-24','23-9','22-8']}},indent=2)+'\n')
print('groups',len(groups),'bytes',sum(len(x) for x in groups.values()),'max',max(map(len,groups.values())),json.dumps(totals))
