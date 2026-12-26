"""Create Huxley's bounded display from researchdata.gla.ac.uk/1396/2/...zip.
Requires GDAL/GEOS. Original archive stays local; source GIS is CC BY 4.0.
"""
import hashlib
import json
from pathlib import Path
import sys
from osgeo import ogr, osr
ogr.UseExceptions()
repo = Path(__file__).resolve().parents[1]
path = Path(sys.argv[1]).resolve()
source_sha = hashlib.sha256(path.read_bytes()).hexdigest()
assert source_sha == 'af854c4551df89f1da7fe80275960be417cafc212aff545050d2ea6c38af0ae6'
layerfile = '/Philippines_GIS_catchments_n128/Philippines_GIS_catchments_n128.shp'
d = ogr.Open('/vsizip/'+str(path)+layerfile)
layer = d.GetLayer(0)
assert layer.GetFeatureCount() == 128
source = layer.GetSpatialRef().Clone()
assert source.GetAuthorityCode(None) == '3857'
source.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
target = osr.SpatialReference()
target.ImportFromEPSG(4326)
target.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
transform = osr.CoordinateTransformation(source, target)
features = []
records = []
simplified = []
names = {116:'Rizal',117:'Ilian',118:'Roxas'}
for f in layer:
    geometry = f.GetGeometryRef()
    geo = geometry.Clone()
    geo.Transform(transform)
    w,e,s,n = geo.GetEnvelope()
    if not (116.5<w<120.5 and 116.5<e<120.5 and 8<s<12.5 and 8<n<12.5):
        continue
    fid = f.GetFID()
    assert fid in names and f['New_Name'] == names[fid] and geometry.IsValid()
    simple = geometry.SimplifyPreserveTopology(50)
    assert simple.IsValid() and abs(simple.GetArea()/geometry.GetArea()-1) < .001
    simplified.append((fid,simple.Clone()))
    difference = simple.SymDifference(geometry).GetArea()/geometry.GetArea()
    center = simple.PointOnSurface()
    center.Transform(transform)
    simple.Transform(transform)
    assert simple.IsValid()
    properties = {name:f[name] for name in (
        'New_Name','Catch_area','Catch_elev','Catch_slp','Catch_hyp','Catch_comp',
        'Max_s_ord','Tot_s_len','Mean_s_len','Trnk_s_len','Mean_s_slp','Drainage_D','Catch_rel')}
    properties['sourceFid'] = fid
    properties['example'] = [round(center.GetX(),6),round(center.GetY(),6)]
    features.append({'type':'Feature','id':fid,'geometry':json.loads(simple.ExportToJson(options=['COORDINATE_PRECISION=6'])),'properties':properties})
    records.append({'name':f['New_Name'],'sourceFid':fid,'sourceAreaKm2':f['Catch_area'],'sourceBoundsWESN':[w,e,s,n],
                    'displayPlanarAreaRelativeDifference':difference,'example':properties['example']})
assert {f['id'] for f in features} == set(names)
overlaps = {}
for i,(fid,a) in enumerate(simplified):
    for other,b in simplified[:i]:
        overlaps[f'{other}-{fid}'] = a.Intersection(b).GetArea()
out = json.dumps({'type':'FeatureCollection','features':features},separators=(',',':'),ensure_ascii=False)+'\n'
outpath = repo/'public/data/philippines-2023-palawan-catchments.geojson'
outpath.write_text(out)
receipt = {
 'citation':'Boothroyd, R., Williams, R., Hoey, T., MacDonell, C., Tolentino, P. L. and Quick, L. (2023). National-scale geodatabase of catchment characteristics in the Philippines for river management applications.',
 'doi':'https://doi.org/10.5525/gla.researchdata.1396',
 'paper':'https://doi.org/10.1371/journal.pone.0281933',
 'archive':'https://researchdata.gla.ac.uk/1396/2/Philippines_GIS_catchments_n128.zip',
 'license':'https://creativecommons.org/licenses/by/4.0/',
 'sourceArchiveSHA256':source_sha,
 'version':'February 2023',
 'inputDEM':'2013 airborne IfSAR, 5 m source resampled bilinearly to 10 m; D8; 1 km² modeled channel threshold',
 'verticalDatum':'Not specified by the source shapefile/readme; elevation values retained verbatim as published',
 'selection':'Complete features whose geographic bounding box lies within 116.5–120.5 E / 8–12.5 N; mainland source covers selected catchments >250 km² only.',
 'sourceCRS':'EPSG:3857','outputCRS':'EPSG:4326','simplification':'GEOS topology-preserving 50 projected m per polygon, WGS84 coordinates rounded to 6 decimals; not survey accuracy or seamless inter-polygon topology.',
 'sourceFeatures':128,'selectedFeatures':records,
 'displayOverlapsProjectedM2':overlaps,
 'outputSHA256':hashlib.sha256(out.encode()).hexdigest(),'outputBytes':len(out.encode()),
}
(repo/'docs/palawan-catchments-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps(receipt,indent=2))
