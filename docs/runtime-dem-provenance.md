# Runtime DEM provenance

Mapzen's documented [tile source headers](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md#source-headers) describe source files that contributed to the composite tile, not which exact dataset provided an individual pixel. The actual AWS response in the compact Palawan receipt (#44) exposes `x-amz-meta-x-imagery-sources` to browser CORS and lists SRTM and GMTED2010 filenames.

Each decoded tile can now carry those source names and whether the contributor header was exposed. Legacy `x-imagery-sources` is also interpreted when present. Missing or blank headers are unknown, never filled from presumed regional source; no exact per-pixel datum or local tide/elevation datum is claimed. Preserve map/provider attribution including USGS credit for SRTM/GMTED2010 and link [dataset attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). `demProvenanceLabel(tile.provenance)` is safe for textContent outputs and `DEM_CREDIT` is the credit string. Do not use source file names as precise resolution or accuracy promises.

Tests include the actual captured tile header and synthetic missing/unexposed cases. This qualifies header handling, not USGS physical terrain accuracy, source blending correctness, or survey datum.
