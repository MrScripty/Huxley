import json,math,hashlib,pathlib,sys
import numpy as np
from osgeo import ogr
import pyproj
R=pathlib.Path(sys.argv[1])
A=np.load(R/'raster.npy')
W,N=690147.,1077623.5
DX,DY=1102.5/276,1111.5/278
T=pyproj.Transformer.from_crs(4326,32650,always_xy=True)
def project(rings):return [[T.transform(*p) for p in ring] for ring in rings]
def poly(rings):
 g=ogr.Geometry(ogr.wkbPolygon)
 for ring in rings:
  r=ogr.Geometry(ogr.wkbLinearRing)
  for x,y in ring:r.AddPoint_2D(x,y)
  g.AddGeometry(r)
 return g
def tilecoord(x,y):return (x+180)/360*16384,(1-math.asinh(math.tan(math.radians(y)))/math.pi)/2*16384
count=dict(total=0,inside=0,edge=0,invalid=0,duplicate=0,overlap=0,insufficient=0,qualified=0)
candidates=[]
for f in json.load(open(R/'footprints.json')):
 p=f['props'];h=p['render_height'];base=p['render_min_height']
 if base!=0 or p.get('hide_3d') or h<=0:continue
 for rings in ([f['geometry']['coordinates']] if f['geometry']['type']=='Polygon' else f['geometry']['coordinates']):
  count['total']+=1
  pts=[q for ring in rings for q in ring]
  if not all(118.7334<x<118.7434 and 9.7342<y<9.7442 for x,y in pts):continue
  count['inside']+=1
  tx,ty=f['tile']
  if not all(tx+.001<x<tx+.999 and ty+.001<y<ty+.999 for x,y in map(lambda p:tilecoord(*p),pts)):
   count['edge']+=1;continue
  g=poly(project(rings))
  if not g.IsValid() or g.GetArea()<=0:count['invalid']+=1;continue
  xmin,xmax,ymin,ymax=g.GetEnvelope()
  vals=[]
  total=0
  for j in range(max(0,int((N-ymax)/DY)),min(278,int((N-ymin)/DY)+1)):
   for i in range(max(0,int((xmin-W)/DX)),min(276,int((xmax-W)/DX)+1)):
    point=ogr.Geometry(ogr.wkbPoint);point.AddPoint_2D(W+(i+.5)*DX,N-(j+.5)*DY)
    if not g.Contains(point):continue
    total+=1
    v=float(A[1,j,i]);c=float(A[2,j,i])
    if 1<=v<=100 and c>=.65:vals.append(v)
  if total<3 or len(vals)<3 or len(vals)/total<.6:count['insufficient']+=1;continue
  est=round(float(np.median(vals)),1)
  feature={'type':'Feature','geometry':{'type':'Polygon','coordinates':rings},'properties':{'providerHeight':h,'providerBase':base,'estimate':est,'validCells':len(vals),'totalCells':total}}
  candidates.append((g,feature))
out=[]
for i,(g,f) in enumerate(candidates):
 if any(i!=j and g.Intersects(other) and g.Intersection(other).GetArea()>.1 for j,(other,_) in enumerate(candidates)):
  count['overlap']+=1;continue
 out.append(f)
count['qualified']=len(out)
print(count)
print('est',np.percentile([f['properties']['estimate'] for f in out],[0,25,50,75,100]),'provider',np.percentile([f['properties']['providerHeight'] for f in out],[0,25,50,75,100]),'delta',np.percentile([f['properties']['estimate']-f['properties']['providerHeight'] for f in out],[0,25,50,75,100]))
print('changed ≥1m',sum(abs(f['properties']['estimate']-f['properties']['providerHeight'])>=1 for f in out))
meta={'schemaVersion':1,'bounds':[118.7334,9.7342,118.7434,9.7442],'estimatedDate':'2023-06-30','source':'Google Open Buildings 2.5D Temporal v1','license':'ODbL 1.0','sourceUrl':'https://sites.research.google/gr/open-buildings/temporal/','footprintSource':'OpenFreeMap/OpenStreetMap snapshot 20261220_080001_pt','footprintSourceUrl':'https://openfreemap.org/','counts':count,'minimumConfidence':.65,'minimumValidFraction':.6,'minimumCells':3,'effectiveResolutionM':4,'rasterWindow':[16326,21849,2205,2223],'rasterGrid':[276,278],'rasterObject':'gs://open-buildings-temporal-data/v1/geotiffs/33b54_2023_06_30/tile_NxppR967yKk.tif','rasterGeneration':'1730367807830767','rasterWindowSha256':hashlib.sha256(A.tobytes()).hexdigest(),'tileSha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in R.glob('*.pbf')}}
data={'type':'FeatureCollection','metadata':meta,'features':out}
(R/'ppc-building-height-alternatives.geojson').write_text(json.dumps(data,separators=(',',':'))+'\n')
