import type {Map as GLMap,RasterTileSource} from 'maplibre-gl';
export const SATELLITE_ID='huxley-nasa-satellite';
export const defaultSatelliteDate='2024-12-17'; // exact date verified on GIBS over Palawan
export const satelliteDetails={
 title:'NASA Terra MODIS true-color satellite image',
 attribution:'Imagery provided by NASA Global Imagery Browse Services (GIBS), part of NASA ESDIS.',
 url:'https://nasa-gibs.github.io/gibs-api-docs/map-library-usage/',
 terms:'https://www.nasa.gov/nasa-brand-center/images-and-media/',
 notice:'Historical daily satellite observation at approximately regional-scale resolution (max source zoom 9, about 300 m/pixel). Clouds and missing image tiles are possible. It is not a current street-level photographic basemap, and zooming cannot reveal finer details. NASA does not endorse Huxley.'
} as const;
export function satelliteTiles(date:string):string[]{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Expected an ISO calendar date');
 const utc=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(utc.valueOf())||utc.toISOString().slice(0,10)!==date||date<'2000-02-24'||utc.valueOf()>Date.now())throw Error('Unsupported satellite observation date');
 return ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/'+date+'/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg'];
}
/** Lazily load visible NASA tiles only, preserving existing road, label and map layers. */
export function installSatellite(map:GLMap): (enabled:boolean,date?:string)=>void {
 let currentDate=defaultSatelliteDate;
 return (enabled,date=currentDate)=>{
  if(!enabled){if(map.getLayer(SATELLITE_ID))map.setLayoutProperty(SATELLITE_ID,'visibility','none');return;}
  const tiles=satelliteTiles(date);
  if(!map.getSource(SATELLITE_ID)){
    map.addSource(SATELLITE_ID,{type:'raster',tiles,tileSize:256,minzoom:0,maxzoom:9,
     bounds:[115,7,122,13],attribution:satelliteDetails.attribution});
    const before=map.getStyle().layers?.find(l=>'source-layer' in l&&l['source-layer']==='transportation')?.id
      ?? map.getStyle().layers?.find(l=>l.type==='symbol')?.id;
    map.addLayer({id:SATELLITE_ID,source:SATELLITE_ID,type:'raster',paint:{'raster-opacity':.95,'raster-fade-duration':200}},before);
  } else if(date!==currentDate) (map.getSource(SATELLITE_ID) as RasterTileSource).setTiles(tiles);
  currentDate=date;
  if(map.getLayer(SATELLITE_ID))map.setLayoutProperty(SATELLITE_ID,'visibility','visible');
 };
}
