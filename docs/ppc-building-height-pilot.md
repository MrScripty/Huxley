# Puerto Princesa optional 2023 height pilot

This 127,671-byte derivative database is licensed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © OpenStreetMap contributors ([copyright](https://www.openstreetmap.org/copyright)); footprints from [OpenFreeMap](https://openfreemap.org/) snapshot 20261220_080001_pt, z14. Height predictions © Google [Open Buildings 2.5D Temporal v1](https://sites.research.google/gr/open-buildings/temporal/) (ODbL option; Sentinel-2 imagery). The machine-readable derivative itself is available in full at public/data/ppc-building-height-alternatives.geojson. No personal data, surveyed heights, roof shapes or accuracy claims are included. Original default provider geometry and height must remain unmodified; source height attributes may already be mapped or inferred, and raw height/levels tags are unavailable in these tiles. The optional comparison is historical, not a current measured building inventory.

## Results

Of 1380 source polygon records entirely inside 118.7334–118.7434 E, 9.7342–9.7442 N, excluded 133 near tile boundaries, 890 with inadequate in-polygon coverage and 15 overlapping candidate polygons; 342 qualified (24.8%). No invalid polygon survived bounds and boundary screening. Counts are polygon records, not uniquely identified OSM buildings. Model estimate range 3.8–18.5 m, median 6.1 m; original provider median 5.0 m. 189 differ by at least 1 m in this comparison, not necessarily improvements in accuracy. Prediction source is June 30, 2023; footprint snapshot is December 20, 2026. The confidence threshold 0.65 is uncalibrated and relative, not a probability. Effective resolution ~4 m, not 0.5 m file spacing; spatial error and small-building misses expected, and Google did not validate height accuracy quantitatively in this region. At least three sample centers and 60% valid coverage were required. Heights 1–100 m were eligible. No extrapolation outside source coverage.

## Rebuild locally

Use existing node dependencies and Python GDAL, NumPy, pyproj. Download only the two source tiles listed in JSON metadata, at https://tiles.openfreemap.org/planet/20261220_080001_pt/14/{x}/{y}.pbf (names x-y.pbf); source snapshot availability can expire. Verify SHA256 against metadata. Google source can be read anonymously with GDAL's byte range reader; do not fetch the entire 420MB file. In Python:

```python
from osgeo import gdal
import numpy as np
import os
os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'
gdal.UseExceptions()
d = gdal.Open('/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/33b54_2023_06_30/tile_NxppR967yKk.tif')
a = d.ReadAsArray(16326,21849,2205,2223,buf_xsize=276,buf_ysize=278)
np.save('/tmp/ppc-pilot/raster.npy',a)
```

Verify the raw raster array bytes SHA256 against metadata before derivation, then run:

```sh
node scripts/decode-ppc-pilot.mjs /tmp/ppc-pilot
python scripts/derive-ppc-pilot.py /tmp/ppc-pilot
```

Coordinates are original decoded feature geometry; separate polygon components of a provider-grouped MultiPolygon are screened independently. Tile boundary features are rejected (0.001 tile-width inward buffer), not clipped or assigned group feature IDs. Candidate overlap greater than 0.1 m² rejects all participating candidates. Sampling is nearest source raster value in a regular ~4 m UTM 50N grid, not interpolation or surveyed validation. No new source download occurs in the visitor browser.
