# Huxley

Huxley is a browser-native TypeScript geospatial digital-twin foundation for Palawan. The map streams OpenStreetMap-derived vector tiles with real DEM terrain; it does not yet replace a physical survey, engineering analysis or commercial research dataset.

## Run
Node 22.12+ or 24. Install pinned dependencies with `npm ci`.
```sh
npm run check
npm test
npm run build
npm run dev -- --host 127.0.0.1
```
Vite produces `dist/`, a relative-path static site. GitHub Pages: create a public repository, push main, select GitHub Actions under Settings → Pages. The included workflow checks TypeScript and unit tests, builds and deploys. It needs no backend or API secret, but live data requires Internet connectivity.

### Update the dated PAGASA observation
The browser reads a bundled Puerto Princesa station snapshot, not a live station feed. To update from the public WMO-core source, manually run the GitHub Actions **Refresh dated PAGASA station snapshot** workflow. It performs one bounded official UTC-day query (optionally choose the preceding UTC date near midnight; the six-hour freshness requirement still applies); on failure (including a stale report), no candidate is uploaded and the published snapshot remains untouched. After success, download the single `pagasa-station-refresh-candidate` artifact, compare its station identity, observation and retrieval UTC timestamps, source URL and response SHA-256 against the existing `public/data/pagasa-station-observation.json`, then review and commit the replacement through an ordinary PR. The Pages deployment follows an accepted main commit. No schedule, credential or automated repository write is needed. Alternatively run `python3 scripts/refresh-pagasa-station.py` locally, review the diff and commit it. Browser age labels refer to the **observation** timestamp; data older than the six-hour policy threshold is marked stale.
 
## Explore
Choose a destination or pan continuously; wheel to zoom and rotate by right dragging. Overview, walk, drive and fly choose camera presets with different W/A/S/D movement speeds; Q/E turn. Touch controls are available. Walk and fly target nominal DEM-relative heights; drive snaps movement onto nearby currently loaded OSM motor-road geometry. Missing data pauses movement. Driving now follows shared vertices of loaded mapped road geometry and walking refuses through loaded water/building footprints. These approximate cameras are not first-person avatars, legal routing, physical collision or vehicle dynamics. Click places or map points for coordinates, terrain elevation, nearby rendered OSM feature labels and solar geometry in Philippine time. Toggle mapped data layers. Fetch timestamped model weather and marine conditions. Inspect dated official PSA population and economic statistics without downscaling. Load a bounded DEM tile for seeded connectivity screening, slope/aspect and terrain horizon sunlight factors. Toggle clearly illustrative canopy geometry and separate satellite WorldCover 2021 bounded 500 m preview; individual trees are not surveyed. Official regional geology, historical utilities, fisheries, biodiversity and tax-value sample panels retain dates, geographic scope and limitations.

## Provenance and limitations
- OpenFreeMap/OSM: real mapped road, waterway, land cover and building footprints, not comprehensive cadastral or vegetation surveys; variable coverage and height accuracy. OSM data ODbL; preserve attribution.
- AWS Terrain Tiles: source-dependent DEM resolution and date; no bathymetry. Terrain exaggeration 1.0. Attribution: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
- Open-Meteo: public model output, no claim of station readings; free API noncommercial terms and usage limits.
- NOAA approximate solar geometry: geographic azimuth/elevation and approximate building light, not full shadows, irradiation or annual exposure.
- Point threshold and local connected screening are neither a flood forecast nor coastal hydraulic connectivity model. Engineering and official planning decisions need separate validated data.
- Data layers listed as references or unavailable are not integrated. Palawan province includes outlying islands and excludes Puerto Princesa in some provincial statistical products; do not confuse the statistical boundaries with the main island.
- No private cameras, private personal records, protected wildlife coordinates, detailed utility topology or live individual vessel monitoring. Aggregate civilian service and environmental statistics can be added when licensed. Do not infer absence of an unmapped feature.
- Streaming tiles removes explicit scene transitions but network availability and device WebGL capability govern actual detail; missing data must not be interpreted as zero. No production uptime commitment from third-party providers.

See [data roadmap](docs/data-roadmap.md) for acquisition and scientific qualification steps.

## Verification
TypeScript compile, 150 unit tests and static production build passed in the development environment. Browser qualification has two distinct jobs: WebGL/UI smoke with intentionally unavailable remote data, and optional manually dispatched real provider smoke. The former is not evidence of live provider availability. Live map-provider and DEM HTTP requests were separately checked; full browser/WebGL acceptance still required. No geographic surveying, native device performance or scientific validity is claimed.

App code: Apache-2.0; map and data providers retain their own licenses.
