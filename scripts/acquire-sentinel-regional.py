#!/usr/bin/env python3
"""Build compact true-color 2021 ESA WorldCover RGBNIR mainland preview tiles.
Requires GDAL/NumPy/Pillow, uses explicit COG overview windows via public HTTP
range reads. It never downloads a native 12000px raster in full.
"""
from osgeo import gdal, ogr, osr
import numpy as np
from PIL import Image
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import io, base64, hashlib, json, math, os, sys

ROOT=Path(__file__).resolve().parents[1]
BOUNDARY=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/"public/data/administrative-boundaries.geojson"
IDS={'aborlan','bataraza','brooke-s-point','el-nido','narra','puerto-princesa','quezon','roxas','san-vicente','taytay','rizal','sofronio-espanola'}
BUCKET="https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/"
# Pixel size of exact source overview level 3, geographically registered. Pads
# mainland extent by 0.012° (~1.3 km) inside each intersecting COG's bounds.
N=1500
PAD=.012
def mainland_polygons():
    source=json.loads(BOUNDARY.read_text())
    polys=[]
    seen=set()
    for f in source['features']:
        name=f['properties']['id']
        if name not in IDS: continue
        seen.add(name)
        geom=ogr.CreateGeometryFromJson(json.dumps(f['geometry']))
        if geom.GetGeometryName()=='MULTIPOLYGON':
            geom=max((geom.GetGeometryRef(i).Clone() for i in range(geom.GetGeometryCount())),key=lambda p:p.Area())
        polys.append(geom)
    assert seen==IDS
    return polys

def windows():
    polys=mainland_polygons()
    result=[]
    for y in range(8,12):
        for x in range(117,120):
            cell=ogr.CreateGeometryFromWkt(f'POLYGON(({x} {y},{x+1} {y},{x+1} {y+1},{x} {y+1},{x} {y}))')
            parts=[g.Intersection(cell) for g in polys if g.Intersects(cell)]
            parts=[g for g in parts if g.Area()>0]
            if not parts:continue
            rows=[g.GetEnvelope() for g in parts]
            minx,maxx=min(r[0] for r in rows),max(r[1] for r in rows)
            miny,maxy=min(r[2] for r in rows),max(r[3] for r in rows)
            left=max(0,math.floor((minx-PAD-x)*N));right=min(N,math.ceil((maxx+PAD-x)*N))
            top=max(0,math.floor((y+1-maxy-PAD)*N));bottom=min(N,math.ceil((y+1-miny+PAD)*N))
            result.append((x,y,left,top,right-left,bottom-top))
    assert len(result)==8, result
    return result

def generate(spec):
    x,y,left,top,w,h=spec
    ident=f'N{y:02d}E{x:03d}'
    url=BUCKET+f'N{y:02d}/ESA_WorldCover_10m_2021_v200_{ident}_S2RGBNIR.tif'
    src=gdal.Open('/vsicurl/'+url)
    assert src.RasterXSize==12000 and src.RasterYSize==12000 and src.RasterCount==4
    assert src.GetGeoTransform()[0]==x and src.GetGeoTransform()[3]==y+1
    assert 'B04 (Red), Band 2: B03 (Green), Band 3: B02 (Blue)' in src.GetMetadataItem('bands')
    assert 'CC-BY 4.0' in src.GetMetadataItem('license')
    arrays=[]
    for i in (1,2,3):
        band=src.GetRasterBand(i)
        assert band.GetNoDataValue()==0
        overview=next((band.GetOverview(k) for k in range(band.GetOverviewCount()) if band.GetOverview(k).XSize==N and band.GetOverview(k).YSize==N),None)
        assert overview is not None
        arrays.append(overview.ReadAsArray(left,top,w,h))
    a=np.stack(arrays).astype('float32')
    valid=(a>0).all(axis=0)
    rgb=np.rint(255*np.clip(a/3000.,0,1)**(1/2.2)).astype('uint8').transpose(1,2,0)
    rgba=np.dstack((rgb,valid.astype('uint8')*255))
    rgba[~valid]=0
    out=io.BytesIO()
    Image.fromarray(rgba).save(out,format='WEBP',quality=78,method=6)
    b=out.getvalue()
    assert len(b)<600_000, (ident,len(b))
    bounds=[x+left/N,y+1-(top+h)/N,x+(left+w)/N,y+1-top/N]
    meta={'id':ident,'sourceTile':url,'bounds':bounds,'window':[left,top,w,h],
      'width':w,'height':h,'validPixels':int(valid.sum()),'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
    return meta,b

def coverage(results):
    ref=osr.SpatialReference();ref.ImportFromEPSG(4326)
    ref.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    store=ogr.GetDriverByName('Memory').CreateDataSource('mainland')
    layer=store.CreateLayer('mainland',ref,geom_type=ogr.wkbPolygon)
    for geom in mainland_polygons():
        feat=ogr.Feature(layer.GetLayerDefn());feat.SetGeometry(geom);layer.CreateFeature(feat)
    valid=total=0
    for t,b in results:
        w,s,e,n=t['bounds']
        raster=gdal.GetDriverByName('MEM').Create('',t['width'],t['height'],1,gdal.GDT_Byte)
        raster.SetGeoTransform([w,1/N,0,n,0,-1/N]);raster.SetProjection(ref.ExportToWkt())
        layer.ResetReading();gdal.RasterizeLayer(raster,[1],layer,burn_values=[1])
        land=raster.ReadAsArray()>0
        mask=np.asarray(Image.open(io.BytesIO(b)).convert('RGBA'))[:,:,3]>0
        total+=int(land.sum());valid+=int((land&mask).sum())
    return {'validMainlandCells':valid,'mainlandCells':total}

def main():
    gdal.UseExceptions()
    gdal.SetConfigOption('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR')
    gdal.SetConfigOption('CPL_VSIL_CURL_ALLOWED_EXTENSIONS','.tif')
    gdal.SetConfigOption('GDAL_HTTP_TIMEOUT','30')
    gdal.SetConfigOption('GDAL_HTTP_MAX_RETRY','1')
    # Bounded concurrent COG retrieval; each read targets one low-resolution overview.
    with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(generate,windows()))
    total=sum(m['bytes'] for m,b in results)
    assert total<2_500_000,total
    assetdir=ROOT/'src/sentinel-regional-assets'
    assetdir.mkdir(exist_ok=True)
    lines=['// Generated by scripts/acquire-sentinel-regional.py; ESA WorldCover CC BY 4.0.',
           'export interface RegionalTile {id:string;sourceTile:string;bounds:[number,number,number,number];window:[number,number,number,number];width:number;height:number;validPixels:number;bytes:number;sha256:string;image:()=>Promise<string>}',
           'export const sentinelRegionalTiles:RegionalTile[]=[']
    for meta,b in results:
        print(meta)
        ident=meta['id']
        assetdir.joinpath(ident+'.ts').write_text('// Generated CC BY 4.0 ESA WorldCover.\nexport default "data:image/webp;base64,'+base64.b64encode(b).decode('ascii')+'";\n')
        lines.append(json.dumps(meta,separators=(',',':'))[:-1]+',"image":()=>import("./sentinel-regional-assets/'+ident+'.ts").then(m=>m.default)},')
    lines.append('];')
    lines.append('export const sentinelRegionalCoverage='+json.dumps(coverage(results),separators=(',',':'))+' as const;')
    (ROOT/'src/sentinel-regional-images.ts').write_text('\n'.join(lines)+'\n')
    print('Total WebP bytes:',total)
if __name__=='__main__':main()
