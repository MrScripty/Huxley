# Huxley requirement status
**Acceptance levels:** I = implemented code; V = verification evidence (not necessarily observed in live browser); P = pending.
| User requirement | Status | Evidence or gap |
|---|---|---|
| Detailed whole-island terrain & elevation | I | Actual SRTM-derived AWS tiles, source date/resolution variable; separate decoded tile sample rejects missing data. Live browser traversal pending. |
| Roads, settlements, buildings, rivers | I | OSM-derived tiles, mapped footprint extrusions and qualified heights, incomplete coverage. |
| Trees and vegetation | I | Mapped cover classes + opt-in deterministic illustrative canopies; individual tree locations/heights not measured. ESA 2021 actual bounded regional 500 m preview added; not full-island 10 m. |
| Game-like real-time god view, walk, drive, fly | I | Overview and nominal DEM-relative movement, nearby road constrained driving; no car collision/vehicle simulation. Real traversal and performance unverified. |
| Realistic lighting and exposure | I | Geographic sun angle, approximate building light, slope and terrain-based direct-beam geometry; no full shadows/cloud or calibrated irradiation. |
| Flood analysis | I | Explicit water-seeded local tile connectivity, disconnected low cells and missing cells. No hydrodynamics, tide, rainfall, drainage or actual flood forecast. |
| Population, GDP, sectors | I/V | Dated official PSA 2024 population and 2025 province/HUC economy; exact source references and tests, no municipality GDP allocation. |
| Economic/business opportunities | I/P | OSM POI context, official aggregate GDP/sector structure and fisheries production; no comprehensive licensed business revenue or recommendation model. |
| Live weather and marine model | I | On-request Open-Meteo mode with valid time and grid coordinates, noncommercial service. Browser live validation pending. |
| Port activity | I/V | PPA H1 2025 port-office cargo, passenger movements, ship calls; not individual real-time AIS. |
| Geological info | I | Regional USGS 1999 point and polygon queries, no subsurface/local engineering claim. |
| Wildlife | I/P | Dated regional biodiversity aggregate figures and habitat guide; individual observations and sensitive localities excluded. |
| Utility service and reliability | I/P | Dated 2020 PSA household services, no live uptime, fiber network or distribution topology. |
| Zoning (land, water, air) | P | Source references, legally current boundaries not acquired. |
| Property values | I/P | Selected BIR 2017 tax zonal samples, not market transaction prices, legal boundaries or assessment. |
| Authorized public cameras | P | No authorized feed located; private/security surveillance excluded. |
| Live ship tracking | P | No integrated public licensed authorized source; historical aggregate displayed instead. |
| Browser Pages | I | Relative path production bundle + deployment workflow. Deployment and live provider acceptance must be separately verified. |

Local TypeScript and 74 unit tests pass. Source provider shell HTTP was checked, actual WebGL/CDP runtime unavailable locally. A browser workflow deliberately verifies UI with mocked failure and a separate manually triggered live-provider job. The first is not live-source qualification. No blanket geographic, scientific or physical accuracy claim.

Additional contextual layers: 23 simplified OCHA administrative polygons (Kalayaan absent), official resource and social series, 2023 historical establishments/tourism, 2024 NEA aggregate electricity connections, 1991–2020 PAGASA climate normals, community mapped conservation areas, NASA regional historical satellite and illustrative sky/hillshade. No exact legal cadastral boundaries, measured building atmosphere, or live infrastructure inference.

Additional exploration: connected local mapped-road segments, walking refusal across loaded building/water footprints (not safety/access guarantee), bounded multi-tile drainage catchment and runoff sensitivity, viewport POI categories and public source context comparisons, dated commercial air passenger aggregates and authorized public imagery links.

Quality additions: daily direct-beam geometric exposure analysis over date, approximate elevation profiles with unknown gaps, source-backed historical planning-zone snapshots, searchable dataset provenance index, footprint selection and source-height caveats, nominal DEM sample-spacing labels.

Refinements: flood class raster projected to DEM tile edges; stale selected satellite date cleared; one normalized movement intent per frame and held-key clearing on background; official establishment size/employment distributions.

Latest quality refinements: virtual variable altitude with sparse terrain corridor, multi-tile coastal threshold screen with explicit seed consent, actual camera map flood class overlay, dated land value proposals distinguished from effective schedule, municipality comparison with exact denominators, and weather/marine model grid offset distinct from query point.
