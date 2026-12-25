# Huxley requirement status
**Acceptance levels:** I = implemented code; V = verification evidence (not necessarily observed in live browser); P = pending.
| User requirement | Status | Evidence or gap |
|---|---|---|
| Detailed whole-island terrain & elevation | I | Actual SRTM-derived AWS tiles, source date/resolution variable; separate decoded tile sample rejects missing data. Live browser traversal pending. |
| Roads, settlements, buildings, rivers | I | OSM-derived tiles, mapped footprint extrusions and qualified heights, incomplete coverage. |
| Trees and vegetation | I | Mapped cover classes + opt-in deterministic illustrative canopies; individual tree locations/heights not measured. ESA 2021 actual bounded regional 500 m preview added; not full-island 10 m. |
| Game-like real-time god view, walk, drive, fly | I | Overview and nominal DEM-relative movement, connected mapped road geometries, mapped building/water crossing refusal for walking, and virtual altitude corridor; no physical collision/vehicle dynamics. Real traversal and performance unverified. |
| Realistic lighting and exposure | I | Geographic sun angle, approximate building light, slope and terrain-based direct-beam geometry; no full shadows/cloud or calibrated irradiation. |
| Flood analysis | I | Explicit hypothetical water-source seed, local georeferenced flood-class screen, nine-tile drainage and static coastal connectivity, unknown barriers and rainfall/runoff volume sensitivity. No hydrodynamics, tide or event forecast. |
| Population, GDP, sectors | I/V | Dated official PSA 2024 population and 2025 province/HUC economy; exact source references and tests, no municipality GDP allocation. |
| Economic/business opportunities | I/P | OSM POI context, official aggregate GDP/sector structure and fisheries production; no comprehensive licensed business revenue or recommendation model. |
| Live weather and marine model | I | On-request Open-Meteo mode with valid time and grid coordinates, noncommercial service. Browser live validation pending. |
| Port activity | I/V | PPA H1 2025 port-office cargo, passenger movements, ship calls; not individual real-time AIS. |
| Geological info | I | Regional USGS 1999 point and polygon queries, no subsurface/local engineering claim. |
| Wildlife | I/P | Dated regional biodiversity aggregate figures and habitat guide; individual observations and sensitive localities excluded. |
| Utility service and reliability | I/P | Dated 2020 PSA household services, no live uptime, fiber network or distribution topology. |
| Zoning (land, water, air) | I/P | Historical official ECAN area snapshots and mapped conservation overlays. Current legal land/water/airspace boundaries not acquired. |
| Property values | I/P | Selected BIR 2017 tax zonal samples, not market transaction prices, legal boundaries or assessment. |
| Authorized public cameras | P | Authorized public tourism imagery and official weather imagery links are external references only, no licensed embedded feed. Private/security surveillance excluded. |
| Live ship tracking | P | No integrated public licensed authorized source; historical aggregate displayed instead. |
| Browser Pages | I | Relative path production bundle + deployment workflow. Deployment and live provider acceptance must be separately verified. |

Local TypeScript, 157 unit tests and two Python ingestion regressions pass on the seventh-wave candidate. The sixth wave additionally passed its hosted browser and build workflows. The merged fourth wave has passed hosted WebGL fixture tests for desktop, mobile, weather timeline and real bundled administrative data; fifth main actual geography passed (56 vector and 55 DEM successful responses, nonuniform town canvas and changed navigation canvas), and marine request succeeded; weather timed out. Source provider shell HTTP was checked, actual WebGL/CDP runtime unavailable locally. A browser workflow deliberately verifies UI with mocked failure and a separate manually triggered live-provider job. The first is not live-source qualification. No blanket geographic, scientific or physical accuracy claim.

Additional contextual layers: 23 simplified OCHA administrative polygons (Kalayaan absent), official resource and social series, 2023 historical establishments/tourism, 2024 NEA aggregate electricity connections, 1991–2020 PAGASA climate normals, community mapped conservation areas, NASA regional historical satellite and illustrative sky/hillshade. No exact legal cadastral boundaries, measured building atmosphere, or live infrastructure inference.

Additional exploration: connected local mapped-road segments, walking refusal across loaded building/water footprints (not safety/access guarantee), bounded multi-tile drainage catchment and runoff sensitivity, viewport POI categories and public source context comparisons, dated commercial air passenger aggregates and authorized public imagery links.

Quality additions: daily direct-beam geometric exposure analysis over date, approximate elevation profiles with unknown gaps, source-backed historical planning-zone snapshots, searchable dataset provenance index, footprint selection and source-height caveats, nominal DEM sample-spacing labels.

Refinements: flood class raster projected to DEM tile edges; stale selected satellite date cleared; one normalized movement intent per frame and held-key clearing on background; official establishment size/employment distributions.

Latest quality refinements: virtual variable altitude with sparse terrain corridor, multi-tile coastal threshold screen with explicit seed consent, actual camera map flood class overlay, dated land value proposals distinguished from effective schedule, municipality comparison with exact denominators, and weather/marine model grid offset distinct from query point.

Sixth quality wave: mainland framing from bundled source polygons, exact official area→economy and workforce selection, no fallback for unmatched geography, runtime DEM contributor metadata, explicit startup/recovery and separate optional layer warnings. Browser fixture tests verify published data interfaces separately from live sources.

Seventh wave: actual bounded historical Sentinel-2 true-colour imagery, fixed date-stamped PAGASA station snapshot (manual refresh, not live), and 12 representative calendar days of direct geometric exposure (not monthly averages or annual energy).
