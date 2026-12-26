# Huxley

Huxley is a browser-native TypeScript public-data digital twin of Palawan. [Open the public map](https://mrscripty.github.io/Huxley/). It combines streamed OpenStreetMap-derived features, DEM terrain, historical imagery, virtual traversal and source-backed regional research. It is not yet a physically accurate whole-island survey or a calibrated engineering model.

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
The browser reads a bundled PAGASA Puerto Princesa station snapshot, separate from the on-request airport observation. To update from the public WMO-core source, manually run the GitHub Actions **Refresh dated PAGASA station snapshot** workflow. It performs one bounded official UTC-day query (optionally choose the preceding UTC date near midnight; the six-hour freshness requirement still applies); on failure (including a stale report), no candidate is uploaded and the published snapshot remains untouched. After success, download the single `pagasa-station-refresh-candidate` artifact, compare its station identity, observation and retrieval UTC timestamps, source URL and response SHA-256 against the existing `public/data/pagasa-station-observation.json`, then review and commit the replacement through an ordinary PR. The Pages deployment follows an accepted main commit. No schedule, credential or automated repository write is needed. Alternatively run `python3 scripts/refresh-pagasa-station.py` locally, review the diff and commit it. Browser age labels refer to the **observation** timestamp; data older than the six-hour policy threshold is marked stale.
 
## Explore
- Navigate a continuous streamed overview or walk, drive and fly in first-/third-person camera modes. W/A/S/D move, Q/E turn, R/F adjust flight height; touch controls are available. Loaded mapped road geometry and building/water obstacles guide movement, not legal routes or physical collisions. Missing data pauses movement.
- Inspect real DEM terrain without vertical exaggeration, 2021 mainland Sentinel-2 imagery (~73–74 m display samples), a 10 m Puerto Princesa image, and six bounded drone-image previews (~0.29–0.78 m ground spacing). Orthophotos improve surface appearance, not elevation geometry. Optional private [survey terrain packs](docs/local-survey-terrain.md) are visual-only and never uploaded; independent datum validation is still required.
- Explore mapped buildings with procedural wall/roof finishes and approximate sunlight shadows. The optional [Puerto Princesa historical height pilot](docs/ppc-building-height-pilot.md) displays 342 qualified alternative modeled heights (2023 source over 2026 mapped footprints); unmatched buildings are hidden in this mode, not absent. Default provider geometry/heights remain unchanged. Vegetation includes ESA WorldCover 2021 classified land cover and procedural 3D canopy, with a bounded historical El Nido model guiding heights and placement. Trees are not surveyed. Daylight-responsive mapped water ripples are illustrative, not moving fluid simulation.
- Inspect source-backed terrain profiles, modeled offshore depth and catchments; run local static flood/connectivity and drainage screening or the bounded hypothetical rainfall solver. Geographic sun angles, terrain horizons and NASA POWER solar resource climatology are distinct from roof irradiance or PV yield.
- Inspect dated official population, GDP, economic sectors, agriculture/fisheries, prices, geology, historical zoning, utilities, wildlife observation coverage and port/airport activity. Fetch timestamped Open-Meteo model weather/marine conditions or manually activate the observed Puerto Princesa airport (RPVP) METAR feed from Iowa Environmental Mesonet. The latter reads actual station reports and refreshes every 15 minutes while activated and visible, subject to provider availability; reports older than two hours are labeled stale. A separate PAGASA station observation remains a dated manual snapshot. There is no integrated live AIS or continuous authorized camera stream.

## Provenance and limitations
- OpenFreeMap/OSM: real mapped road, waterway, land cover and building footprints, not comprehensive cadastral or vegetation surveys; variable coverage and height accuracy. OSM data ODbL; preserve attribution.
- AWS Terrain Tiles: source-dependent land DEM resolution and date; no assumed per-pixel datum. Terrain exaggeration 1.0. Attribution: https://github.com/tilezen/joerd/blob/master/docs/attribution.md. Separate GEBCO 2026 offshore source (30 arc-second sample) excludes uncertain coastal cells; not harbor depth or navigation.
- Open-Meteo: public model output, no claim of station readings; free API noncommercial terms and usage limits.
- NOAA approximate solar geometry: geographic azimuth/elevation, approximate flat-ground building shadows; measured irradiance and full physical illumination are not established. NASA POWER 2001–2025 1° grid climatology is regional horizontal mean energy, not roof exposure or PV output.
- Point threshold, local connected screening, D8 drainage and a closed-domain rainfall sandbox are not a calibrated inland/coastal flood forecast. Engineering and official planning decisions need separate validated data.
- Data layers listed as references or unavailable are not integrated. Palawan province includes outlying islands and excludes Puerto Princesa in some provincial statistical products; do not confuse the statistical boundaries with the main island.
- No private cameras, private personal records, protected wildlife coordinates, detailed utility topology or live vessel tracking. Current legal zoning, property market transactions, cell/fiber coverage and utility uptime remain unresolved. Aggregate public service and environmental statistics are labeled by date, scope and source. Do not infer absence of an unmapped feature.
- Streaming tiles remove explicit scene transitions but network availability and device WebGL capability govern actual detail; missing data must not be interpreted as zero. No production uptime commitment from third-party providers.

See [requirement status](docs/requirements.md) for current evidence and outstanding original objectives, and [data roadmap](docs/data-roadmap.md) for acquisition and scientific qualification steps.

## Verification
The 26 December 2026 airport-weather release candidate passed 263 unit tests, strict TypeScript and the production build; dedicated direct-provider browser qualification and controlled stale/failure tests passed. Focused browser receipts use actual source data where indicated, often with a controlled basemap or DEM. Earlier actual provider and camera qualification does not establish sustained full-island traversal or representative-device frame rates. See the [qualification record](docs/requirements.md#qualification-record) for exact runs and limitations. No whole-island physical accuracy, surveyed geometry or calibrated hazard forecast is claimed.

App code: Apache-2.0; map and data providers retain their own licenses.
