#!/usr/bin/env bash
set -euo pipefail
# GDAL 3.10.3; reproduce a small raster preview, not a 10 m scientific dataset.
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
for id in N06E117 N09E117; do
 curl -fsSL --max-time 120 "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_${id}_Map.tif" -o "$id.tif"
done
sha256sum -c <<'SUM'
d697fad61a4d03c146401ab4e0fbf25fa87ffd2c96a5ee306317cefe9600be27  N06E117.tif
010093a608ee7ca21a9f6f4b16bef00fba5eff8fc7fb219640b690ac7bab34cc  N09E117.tif
SUM
gdalbuildvrt source.vrt N06E117.tif N09E117.tif
gdalwarp -q -overwrite -t_srs EPSG:3857 -te_srs EPSG:4326 -te 117 8 120 11.5 -tr 500 500 -r mode -ot Byte -dstnodata 0 -of GTiff source.vrt map.tif
mkdir -p "$root/public/data"
gdal_translate -q -of PNG map.tif "$root/public/data/worldcover-2021-mainland-preview.png"

# Rebuild the bundled data URI used by the app.
{ printf '%s\n' '// Generated ESA WorldCover 2021 raster preview; see docs/worldcover.md for attribution and provenance.'; printf "export const WORLDCOVER_IMAGE='data:image/png;base64,"; base64 -w0 "$root/public/data/worldcover-2021-mainland-preview.png"; printf "';\n"; } > "$root/src/worldcover-image.ts"
