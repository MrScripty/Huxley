# Optional local survey-terrain preview

Huxley's default published terrain remains AWS Terrarium DEM. To inspect legitimately obtained high-resolution terrain privately, use **Local survey terrain (optional)** in the sidebar. Select the folder, enable the pack, then select **Find surveyed area**. No network request, cloud upload, local storage, analytics or publication is made for the pack; closing or reloading the page removes the session-only data. The file selector requires a browser supporting directory upload. Existing public map tile/other data requests continue as normal.

The feature is **visual overview only**. The point elevation label, flood and sunlight analysis, profiles, and walk/drive/fly terrain-relative cameras use the original AWS source because independently acquired survey data may use a different height datum. The survey-source preview hides the AWS-derived hillshade while active; it does not align, blend or infer measured cross-datum elevation. The existing mapped building and vegetation geometry remains illustrative where not surveyed.

## Preparing a pack

Obtain a DTM with redistribution/usage rights for your intended purpose (for example, a privately licensed NAMRIA IfSAR or UP LiPAD DTM). Do not assume that access permits publication. Keep source copies off Git. Use your usual GIS software to reproject a **bare-earth** orthometric height raster to Web Mercator (EPSG:3857), preserving the vertical-datum metadata; encode complete XYZ tiles in lossless Terrarium bytes, not normal grayscale DEM or Mapbox RGB. Terrarium represents `height_m = R*256 + G + B/256 − 32768`; use 256×256 8-bit RGB or fully opaque RGBA PNG, with no color profile/gamma/animation, no nodata or transparent samples and no JPEG conversion. Choose an appropriate grid spacing and use a continuous rectangle at one zoom; do not call interpolated pixels independent survey measurements.

A local-only Python helper `scripts/build-local-survey.py` is provided for GeoTIFFs. It uses installed GDAL Python bindings and NumPy; it emits a new folder rather than modifying the original DTM. Example approximate city rectangle (adjust to your actual survey coverage and avoid NoData):

```sh
python scripts/build-local-survey.py /path/to/authorized-dtm.tif ./private-survey --bbox 118.73 9.73 118.75 9.75 --zoom 16 --source "Provider and dataset ID" --license "Your usage permission" --date 2025-01-01 --vertical-datum "Exact source datum" --native-spacing-m 1
```

The converter rounds bounds up to complete XYZ tile edges and rejects incomplete coverage rather than filling missing elevations. It only reprojects the horizontal CRS (not the vertical reference), uses bilinear resampling, and never downloads data. An explicit native spacing is retained even if display grid spacing is finer.

Folder structure (example synthetic manifest and paths only):

```
my-survey/
  survey.json
  17/
    108766/
      61971.png
      61972.png
      61973.png
    108767/
      61971.png
      61972.png
      61973.png
    108768/
      61971.png
      61972.png
      61973.png
```

```json
{
  "schemaVersion": 1,
  "source": "Provider, product identifier and dataset revision",
  "license": "User-declared usage permission or license identifier",
  "surveyDate": "2025-01-01",
  "verticalDatum": "Source-declared orthometric vertical datum",
  "nativeSpacingM": 1,
  "zoom": 17,
  "minX": 108766,
  "maxX": 108768,
  "minY": 61971,
  "maxY": 61973
}
```

Only complete rectangles covering at least 3×3 and no more than 256 tiles are accepted (single zoom 12–19, 64 MiB maximum pack, 512 KiB maximum per PNG, Palawan-area coordinates only). The manifest and image dimensions/format/opacity are checked; numeric elevations, image provenance, projection correctness, geographic alignment, survey accuracy and rights are the user's responsibility. The renderer switches only when the overview is zoomed at least one level beyond pack zoom, the viewport fits entirely inside the pack with a one-tile buffer, and Terrain in 3D is enabled. Outside that area, during other modes or after a renderer error, Huxley returns to the AWS source (or no terrain when disabled); there is no partial composite masquerading as measured ground. Unload returns to the default. Files are selected separately and not uploaded to any service. The main published app ships no restricted survey data.
