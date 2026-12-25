export type Source = {name:string,status:'mapped'|'on request'|'dated dataset'|'reference'|'unavailable',detail:string,url?:string};
export const sources:Source[]=[
{name:'Roads, settlements, waterways, land cover & building footprints',status:'mapped',detail:'OpenFreeMap vector tiles based on OpenStreetMap; volunteer mapping may omit features. Buildings use mapped render heights or provider defaults; trees are land-cover classes, not surveyed individuals.',url:'https://openfreemap.org/'},
{name:'Terrain elevation',status:'mapped',detail:'AWS Terrain Tiles, Terrarium DEM; variable source dates and resolution. Real terrain with no vertical exaggeration. Surface estimates are not cadastral measurements.',url:'https://registry.opendata.aws/terrain-tiles/'},
{name:'Weather',status:'on request',detail:'On-request Open-Meteo model estimates, not a local station feed. Free API is limited to non-commercial use. Observe returned timestamp.',url:'https://open-meteo.com/'},
{name:'Flood susceptibility',status:'reference',detail:'HazardHunterPH authoritative hazard-screening portal. Atlas point-level elevation screen is not hydraulic simulation or a flood prediction.',url:'https://hazardhunter.georisk.gov.ph/'},
{name:'Geology, soil & mineral resources',status:'reference',detail:'Consult Mines and Geosciences Bureau geological and hazard products; not yet ingested.',url:'https://mgb.gov.ph/'},
{name:'Population, GDP, economic indicators',status:'dated dataset',detail:'Imported PSA 2024 census and 2025 province/HUC GDP; reconcile administrative scopes. Do not infer local GDP from province totals.',url:'https://psa.gov.ph/'},
{name:'Land and environmental zoning',status:'reference',detail:'Palawan Council for Sustainable Development. Verify legal status with governing agency; zoning not yet mapped.',url:'https://pcsd.gov.ph/'},
{name:'Wildlife & protected areas',status:'reference',detail:'Biodiversity Management Bureau; no precise sensitive-species positions are shown.',url:'https://bmb.gov.ph/'},
{name:'Cell and fiber coverage',status:'unavailable',detail:'No verified reusable comprehensive local coverage or uptime feed.'},
{name:'Power, water infrastructure & reliability',status:'unavailable',detail:'No verified public aggregate reliability and service coverage feed.'},
{name:'Land and property values',status:'unavailable',detail:'No licensed comprehensive sale or appraisal dataset; altitude and mapped land use are not property valuations.'},
{name:'Port activity',status:'dated dataset',detail:'PPA January–June 2025 cargo, passenger movements and ship call office totals for selected ports; not live positions.',url:'https://ppa.com.ph/'},
{name:'Live vessel tracking',status:'unavailable',detail:'No integrated reusable live AIS provider; do not mistake port locations for current ship tracks.'},
{name:'Live publicly authorized imagery',status:'unavailable',detail:'No integrated authorized public camera feeds; private cameras are excluded.'},
{name:'Water and airspace zoning',status:'unavailable',detail:'Obtain verified legal geodata and validity dates; no inferred zoning.'}
];
