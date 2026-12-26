#!/usr/bin/env python3
"""Offline converter from an authorized georeferenced bare-earth DTM to a local preview pack.
Requires GDAL Python bindings and NumPy installed; never contacts external services.
Vertical reference is preserved numerically, not transformed or independently validated.
"""
import argparse,datetime,json,math,re,struct,zlib
from pathlib import Path
import numpy as np
from osgeo import gdal,osr

R=6378137.0
WORLD=math.pi*R

def png_rgb(array):
    def chunk(name,payload):return struct.pack('>I',len(payload))+name+payload+struct.pack('>I',zlib.crc32(name+payload)&0xffffffff)
    raw=b''.join(b'\0'+row.tobytes() for row in array)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input',type=Path,help='Local bare-earth DTM (GeoTIFF recommended)')
    parser.add_argument('output',type=Path,help='New directory for session-only viewer pack')
    parser.add_argument('--bbox',type=float,nargs=4,required=True,metavar=('WEST','SOUTH','EAST','NORTH'),help='Complete geographic extent to cover, slopes and tile margin must fit inside supplied DTM')
    parser.add_argument('--zoom',type=int,required=True)
    parser.add_argument('--source',required=True)
    parser.add_argument('--license',required=True)
    parser.add_argument('--date',required=True,help='Source survey date')
    parser.add_argument('--vertical-datum',required=True,help='Existing source orthometric vertical datum; converter does not alter it')
    parser.add_argument('--native-spacing-m',type=float,required=True,help='Source-declared native spacing in metres')
    args=parser.parse_args();west,south,east,north=args.bbox
    if not (115<=west<east<=122 and 6<=south<north<=13 and 12<=args.zoom<=19 and 0<args.native_spacing_m<=1000):parser.error('Invalid Palawan bounds, zoom or native spacing')
    if not args.input.is_file() or args.input.suffix.lower() not in ('.tif','.tiff'):parser.error('Supply a local GeoTIFF, not a GDAL virtual file or URL')
    if args.output.exists():parser.error('Choose a new output folder')
    if not re.fullmatch(r'\d{4}(?:-\d{2}(?:-\d{2})?)?', args.date):parser.error('Use a year, year-month or complete date')
    try: datetime.date.fromisoformat(args.date+('-01-01' if len(args.date)==4 else '-01' if len(args.date)==7 else ''))
    except ValueError:parser.error('Invalid survey date')
    for value in (args.source,args.license,args.vertical_datum):
        if not value.strip() or len(value)>160:parser.error('Invalid source, license or vertical datum (1–160 characters)')
    n=2**args.zoom
    x=lambda lon:(lon+180)/360*n
    y=lambda lat:(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
    x0,x1,y0,y1=math.floor(x(west)),math.ceil(x(east))-1,math.floor(y(north)),math.ceil(y(south))-1
    if not (115<=(x0/n*360-180)<((x1+1)/n*360-180)<=122 and 6<=math.degrees(math.atan(math.sinh(math.pi*(1-2*(y1+1)/n))))<math.degrees(math.atan(math.sinh(math.pi*(1-2*y0/n))))<=13):parser.error('Rounded complete-tile extent exceeds the supported Palawan region')
    if x1-x0<2 or y1-y0<2 or (x1-x0+1)*(y1-y0+1)>256:parser.error('Rounded extent needs at least 3×3 and no more than 256 tiles; choose a different area or zoom')
    span=2*WORLD/n;bounds=(-WORLD+x0*span, WORLD-(y1+1)*span,-WORLD+(x1+1)*span,WORLD-y0*span)
    gdal.UseExceptions();dataset=gdal.Open(str(args.input));srs=dataset.GetSpatialRef()
    if not srs or dataset.RasterCount!=1:parser.error('Need a known horizontal CRS and exactly one elevation band in metres')
    # Prevent silently transforming heights in compound/vertical CRS. Use its
    # horizontal component explicitly; numeric values and vertical datum stay as-is.
    horizontal=srs.Clone();horizontal.DemoteTo2D();horizontal.StripVertical();horizontal.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    target=osr.SpatialReference();target.ImportFromEPSG(3857)
    source_band=dataset.GetRasterBand(1);units=source_band.GetUnitType().strip().lower()
    if units and units not in ('m','metre','meter','metres','meters'):parser.error('Elevation band is not declared in metres')
    if source_band.GetScale() not in (None,1) or source_band.GetOffset() not in (None,0):parser.error('Apply source band scale/offset in GIS before conversion')
    w=(x1-x0+1)*256;h=(y1-y0+1)*256
    raster=gdal.Warp('',dataset,format='MEM',srcSRS=horizontal.ExportToWkt(),dstSRS=target.ExportToWkt(),outputBounds=bounds,width=w,height=h,outputType=gdal.GDT_Float64,dstNodata=float('nan'),resampleAlg='bilinear',overviewLevel='NONE')
    values=raster.ReadAsArray()
    if not np.isfinite(values).all() or np.min(values)<-32768 or np.max(values)>32767+255/256:parser.error('Rounded tile rectangle contains NoData/out-of-range elevations. Choose a wholly covered interior rectangle.')
    encoded=np.rint((values+32768)*256).astype(np.uint32)
    if np.max(encoded)>16777215:parser.error('Height rounds outside Terrarium range')
    rgb=np.stack([(encoded>>16)&255,(encoded>>8)&255,encoded&255],axis=-1).astype(np.uint8)
    pending={};total=0
    for xx in range(x0,x1+1):
        for yy in range(y0,y1+1):
            tile=png_rgb(rgb[(yy-y0)*256:(yy-y0+1)*256,(xx-x0)*256:(xx-x0+1)*256]);total+=len(tile)
            if len(tile)>512*1024 or total>64*1024*1024:parser.error('Encoded pack exceeds viewer limits; reduce area')
            pending[args.output/str(args.zoom)/str(xx)/f'{yy}.png']=tile
    manifest={'schemaVersion':1,'source':args.source,'license':args.license,'surveyDate':args.date,'verticalDatum':args.vertical_datum,'nativeSpacingM':args.native_spacing_m,'zoom':args.zoom,'minX':x0,'maxX':x1,'minY':y0,'maxY':y1}
    args.output.mkdir();(args.output/'survey.json').write_text(json.dumps(manifest,indent=2)+'\n')
    for path,data in pending.items():path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
    print(f'Created {len(pending)} local tiles ({total} bytes); vertical datum not transformed; source native spacing {args.native_spacing_m} m; quantization step 1/256 m is not survey accuracy.')

if __name__=='__main__':main()
