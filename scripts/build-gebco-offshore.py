"""Build Huxley's conservative offshore thematic preview from the official subset.
Usage: /usr/bin/python3 scripts/build-gebco-offshore.py /path/to/unzipped-subset
Requires GDAL and NumPy; source GeoTIFFs are not included in this repository.
"""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from osgeo import gdal

root = Path(sys.argv[1])
repo = Path(__file__).resolve().parents[1]
gdal.UseExceptions()
files = [
    ('gebco_2026_n12.5_s8.0_w116.5_e120.5_geotiff.tif', 'c6bec3f5862584309a15c93de795391517ddf3b99645b58584fec111644fd6db'),
    ('gebco_2026_tid_n12.5_s8.0_w116.5_e120.5_geotiff.tif', '2b4309aa20f7596885487ef2b86384a8d06c311e4212bc2876554eff11bfd708'),
]
arrays = []
for name, sha in files:
    path = root / name
    assert hashlib.sha256(path.read_bytes()).hexdigest() == sha
    raster = gdal.Open(str(path))
    assert np.allclose(raster.GetGeoTransform(), [116.5, 1/240, 0, 12.5, 0, -1/240], rtol=0, atol=1e-12)
    assert (raster.RasterXSize, raster.RasterYSize) == (960, 1080)
    assert raster.GetSpatialRef().GetAuthorityCode(None) == '4326'
    arrays.append(raster.ReadAsArray())
e, t = arrays
water = (e < 0) & (e != -32767) & (t > 0) & (t != 127)
p = np.pad(water, 2)
valid = np.ones(water.shape, dtype=bool)
for dy in range(5):
    for dx in range(5):
        valid &= p[dy:dy+1080, dx:dx+960]
valid &= e <= -20
qualified = valid[::2, ::2] & valid[1::2, ::2] & valid[::2, 1::2] & valid[1::2, 1::2]
values = np.where(qualified, e[1::2, 1::2], -32767).astype('<i2')
types = np.where(qualified, t[1::2, 1::2], 127).astype('u1')
raw = values.tobytes() + types.tobytes()
compressed = gzip.compress(raw, 9, mtime=0)
dest = repo / 'public/data/gebco-2026-offshore.bin.gz'
dest.write_bytes(compressed)
receipt = {
    'citation': 'GEBCO Bathymetric Compilation Group 2026 (2026). The GEBCO_2026 Grid - a continuous terrain model for oceans and land at 15 arc-second intervals.',
    'doi': 'https://doi.org/10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa',
    'download': 'https://download.gebco.net/',
    'terms': 'https://www.gebco.net/data-products-gridded-bathymetry-data/gebco2026-grid',
    'sourceArchiveSHA256': '73d52a31b460480a852d0330b8035f62aba334919d6fdd471aefc318538f227f',
    'sourceGeoTIFFs': dict(files),
    'boundsWsen': [116.5, 8, 120.5, 12.5],
    'sourceGrid': [960, 1080],
    'sourceArcseconds': 15,
    'previewGrid': [480, 540],
    'previewArcseconds': 30,
    'selection': 'Both rasters EPSG:4326. A 2x2 cell qualifies only if every native cell is <= -20 m and has a 5x5 neighborhood of negative non-nodata source elevations and valid nonzero TID. Outside source grid is unknown. Store exact bottom-right native signed elevation and TID, not an average.',
    'format': 'gzip; row-major Int16-LE signed elevations, then same-size row-major uint8 TID; missing -32767 and 127 respectively.',
    'qualifiedCells': int(qualified.sum()),
    'missingCells': int((~qualified).sum()),
    'qualifiedTIDCounts': {str(int(code)): int((types == code).sum()) for code in np.unique(types[qualified])},
    'rawSHA256': hashlib.sha256(raw).hexdigest(),
    'compressedSHA256': hashlib.sha256(compressed).hexdigest(),
    'compressedBytes': len(compressed),
}
(repo / 'docs/gebco-offshore-receipt.json').write_text(json.dumps(receipt, indent=2)+'\n')
print(receipt)
