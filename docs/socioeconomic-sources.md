# Official population and economic data
`public/data/socioeconomic.json` is a static snapshot, independently reviewed against Philippine Statistics Authority (PSA) releases on December 25, 2026. It is not a live feed. Data are attributed under PSA's published CC BY 4.0 terms unless otherwise stated. See the source URLs and locators in the JSON.

## Coverage
- 2024 census population as of July 1: all 23 municipalities of Palawan, their province subtotal (968,795), and separate Puerto Princesa HUC (316,384). All municipality entries add to their published province total. Province and island are distinct geographic entities.
- 2025 GDP at constant 2018 Philippine pesos, province and HUC only; GDP growth and per-capita estimates; the major sector shares and detailed industry shares are from regional tables 10 and 12. Industry detail excludes agriculture as a separate major sector. Percentages are independently rounded. Per-capita GDP uses PSA's projection denominator rather than the 2024 census figures.
- Display absolute counts, rounded GDP values and percentages with units, reference date/year, region type, and explicit links to sources. Show unavailable for municipal GDP and unsupported metrics. Do not downscale provincial statistics, infer local spending from GDP, or imply complete business inventory from OSM.
- App identifiers are not Philippine Standard Geographic Codes. Authoritative administrative polygon crosswalk not yet acquired; no claim of verified map-level joins. Do not allocate census values to individual locations or treat city and province as overlapping totals.

## Outstanding source acquisition (priority)
1. Official geographical names/codes and boundary geometry: obtain current PSGC and NAMRIA approved GIS layer; reconcile the 23 municipality records and PPC separately, document boundary vintage and coverage. Join only by validated identifiers.
2. Commercial opportunities: acquire PSA establishment-based survey statistics and permitted municipal economic aggregates. Use [PSA OpenStat](https://openstat.psa.gov.ph/) and [PSA MIMAROPA](https://rssomimaropa.psa.gov.ph/) for business, fisheries, agriculture, labor and tourism releases. Do not equate point-of-interest counts with establishment censuses; treat dates, sampling and suppressed values explicitly.
3. Land value: [BIR zonal schedules](https://www.bir.gov.ph/zonal-values) are tax reference; acquire the correct effective date and locality/class definitions. Actual market values need properly licensed observed transaction data and municipality context.
4. Utilities: use published regional/municipal coverage and reliability aggregates from [Department of Energy](https://doe.gov.ph/data-and-prices/energy-statistics/electric-power-industry/2025-power-statistics) and authorized providers. No detailed distribution vulnerabilities, telemetry surveillance, or inferred service uptime.
5. Environment: [PCSD](https://pcsd.gov.ph/about-pcsds/) current approved ECAN land/marine zoning and [Geoportal](https://geoportal.gov.ph/) agency layers require license and scope verification; [HazardHunterPH](https://hazardhunter.georisk.gov.ph/) contextual hazard screening, not deterministic parcel assessment. 
6. Keep forecast and historical feeds separately labelled; no private camera footage or precise endangered-species locations.

A consumer should load the JSON from its own static deployment path, expose source references and graceful missing data, and verify display in-browser. Static records alone do not constitute a verified UI.
