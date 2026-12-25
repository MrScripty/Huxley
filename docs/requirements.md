# Huxley requirement status
**Acceptance levels:** I = implemented code; V = verification evidence (not necessarily observed in live browser); P = pending.
| User requirement | Status | Evidence or gap |
|---|---|---|
| Detailed whole-island terrain & elevation | I | Actual SRTM-derived AWS tiles, source date/resolution variable; separate decoded tile sample rejects missing data. Live browser traversal pending. |
| Roads, settlements, buildings, rivers | I | OSM-derived tiles, mapped footprint extrusions and qualified heights, incomplete coverage. |
| Trees and vegetation | I | Mapped cover classes + opt-in deterministic illustrative canopies; individual tree locations/heights not measured. ESA WorldCover not yet ingested. |
| Game-like real-time god view, walk, drive, fly | I | Overview and nominal DEM-relative movement, nearby road constrained driving; no car collision/vehicle simulation. Real traversal and performance unverified. |
| Realistic lighting and exposure | I | Geographic sun angle, approximate building light, slope and terrain-based direct-beam geometry; no full shadows/cloud or calibrated irradiation. |
| Flood analysis | I | Explicit water-seeded local tile connectivity, disconnected low cells and missing cells. No hydrodynamics, tide, rainfall, drainage or actual flood forecast. |
| Population, GDP, sectors | I/V | Dated official PSA 2024 population and 2025 province/HUC economy; exact source references and tests, no municipality GDP allocation. |
| Economic/business opportunities | I/P | OSM POI context and aggregate economic structure; no comprehensive licensed business revenue, market analysis or recommendation model. |
| Live weather and marine model | I | On-request Open-Meteo mode with valid time and grid coordinates, noncommercial service. Browser live validation pending. |
| Port activity | I/V | PPA H1 2025 port-office cargo, passenger movements, ship calls; not individual real-time AIS. |
| Geological info | P | Source identified; licensed layer and date not acquired. |
| Wildlife | P | Source references; generalized authorized data pending. Sensitive sites excluded. |
| Utility service and reliability | P | Aggregate household historical utility PR #7 separately pending. No live uptime or vulnerable infrastructure topology. |
| Zoning (land, water, air) | P | Source references, legally current boundaries not acquired. |
| Property values | P | No verified licensed dataset; zonal tax rates not equivalent to transaction price. |
| Authorized public cameras | P | No authorized feed located; private/security surveillance excluded. |
| Live ship tracking | P | No integrated public licensed authorized source; historical aggregate displayed instead. |
| Browser Pages | I | Relative path production bundle + deployment workflow. Deployment and live provider acceptance must be separately verified. |

Local TypeScript and 22 unit tests pass. Source provider shell HTTP was checked, actual WebGL/CDP runtime unavailable locally. A browser workflow deliberately verifies UI with mocked failure and a separate manually triggered live-provider job. The first is not live-source qualification. No blanket geographic, scientific or physical accuracy claim.
