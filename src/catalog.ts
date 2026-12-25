export type Source = {name:string,status:'mapped'|'on request'|'dated dataset'|'reference'|'unavailable',detail:string,url?:string};
export const sources:Source[]=[
{name:'Roads, settlements, waterways, land cover & building footprints',status:'mapped',detail:'OpenFreeMap vector tiles based on OpenStreetMap; volunteer mapping may omit features. Buildings use mapped render heights or provider defaults; trees are land-cover classes, not surveyed individuals.',url:'https://openfreemap.org/'},
{name:'Terrain elevation',status:'mapped',detail:'AWS Terrain Tiles, Terrarium DEM; variable source dates and resolution. Real terrain with no vertical exaggeration. Surface estimates are not cadastral measurements.',url:'https://registry.opendata.aws/terrain-tiles/'},
{name:'Weather and marine model',status:'on request',detail:'On-request Open-Meteo model estimates, not a local station or buoy feed. Hosted free API is limited to non-commercial use; model data is CC BY 4.0. Observe returned interval time.',url:'https://open-meteo.com/en/terms'},
{name:'Flood susceptibility',status:'reference',detail:'HazardHunterPH authoritative hazard-screening portal. Atlas point-level elevation screen is not hydraulic simulation or a flood prediction.',url:'https://hazardhunter.georisk.gov.ph/'},
{name:'Geological surface units',status:'on request',detail:'Regional USGS 1999 map queried by point and polygon. Not subsurface or site accuracy.',url:'https://pubs.usgs.gov/publication/ofr97470F'},
{name:'Population, GDP, economic indicators',status:'dated dataset',detail:'Imported PSA 2024 census and 2025 province/HUC GDP; reconcile administrative scopes. Do not infer local GDP from province totals.',url:'https://psa.gov.ph/'},
{name:'Land and environmental zoning',status:'dated dataset',detail:'Historical official ECAN area snapshots with locality and date; current legal parcel geometry not integrated.',url:'https://pcsd.gov.ph/'},
{name:'Mapped conservation areas',status:'mapped',detail:'Generalized OpenStreetMap conservation polygons where exposed by the provider; not legal boundaries or wildlife observation records.',url:'https://www.openstreetmap.org/copyright'},
{name:'Regional wildlife evidence',status:'dated dataset',detail:'Dated official regional biodiversity counts; no precise sensitive-species positions are shown.',url:'https://bmb.gov.ph/'},
{name:'Household internet and utility statistics',status:'dated dataset',detail:'2020 household service indicators. Not live fiber or cell coverage.'},
{name:'Power connection statistics',status:'dated dataset',detail:'NEA 2024 annual electrification totals for local cooperatives. Connections are not reliability, uptime or a wiring map.',url:'https://nea.gov.ph/wp-content/uploads/2025/09/NEA-2024-Annual-Report_compressed-2.pdf#page=57'},
{name:'Utility infrastructure & reliability',status:'unavailable',detail:'No verified current grid, water, cell/fiber coverage or reliability feed.'},
{name:'Historical tax zonal values',status:'dated dataset',detail:'Selected BIR 2017 values, not current market price or appraisal.'},
{name:'Market property values',status:'unavailable',detail:'No verified comprehensive sale or appraisal dataset.'},
{name:'Satellite land cover',status:'dated dataset',detail:'ESA WorldCover 2021 bounded regional preview, generalized to 500m; not current or full-island coverage.',url:'https://zenodo.org/records/7254221'},
{name:'Port activity',status:'dated dataset',detail:'PPA January–June 2025 cargo, passenger movements and ship call office totals for selected ports; not live positions.',url:'https://ppa.com.ph/'},
{name:'Historical air passenger movements',status:'dated dataset',detail:'CAAP annual commercial passenger movements at three airports, 2024–2025; not passenger identities or flight tracks.',url:'https://caap.gov.ph/'},
{name:'Live vessel tracking',status:'unavailable',detail:'No integrated reusable live AIS provider; do not mistake port locations for current ship tracks.'},
{name:'Public weather and scenic imagery',status:'reference',detail:'Official PAGASA satellite/radar and provider-hosted tourism webcam are linked only, not embedded or verified continuous streams.',url:'https://www.pagasa.dost.gov.ph/products-and-services/satellite'},
{name:'Integrated authorized live imagery',status:'unavailable',detail:'No licensed continuous camera feed integrated; private surveillance excluded.'},
{name:'Water and airspace zoning',status:'unavailable',detail:'Obtain verified legal geodata and validity dates; no inferred zoning.'}
];
