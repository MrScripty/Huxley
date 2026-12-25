# Resource production and social indicators

`public/data/resources-social.json` is a static, attributed official PSA data snapshot. Sources are listed individually with reference dates and locators. Use the separate `scopes` records as display labels, rather than treating the whole mixed geography as an island total.

- Agricultural crops (palay, corn, coconut, banana) and livestock/poultry, 2022–2025: Palawan QuickStat, August 2026. The table does not separate the city for production values, so no province/HUC geographic allocation is supplied. 2025 palay and corn totals and harvested areas independently confirmed against final May 2026 releases.
- Fisheries: March 2026 fisheries report explicitly includes Puerto Princesa, annual 2024/2025 total and subsector figures and 2025 seaweed production. These are internally consistent within their original release. Later QuickStat values for some subsectors differ; do not splice the series. 
- Family income, expenditure and poverty: November 2026 regional QuickStat distinguishes Palawan excluding PPC and PPC separately. 2025 figures are estimates and potentially revised; preliminary income is marked in source. Annual family income means cannot be used to identify household income, individual wages, market size or spending forecasts. The combined Palawan-plus-PPC preliminary infographic reports different poverty rates from province-only; not used in the series.

## What the data does and does not enable
Display series with years and units in a public resource overview, with scope/source links and missing values represented as unavailable. Map joins are appropriate only where exact admin scopes match; no coloring individual plots by estimated farm, mineral, income or business data. Harvested hectares measure activity, not distinct farm parcels. Production is not inventory, meat yield, revenue, profit, or proof of investment opportunities.

Local business information still requires verified OSM/official establishment sources and date/coverage caveats. Do not fill a missing local indicator with province-level data.
