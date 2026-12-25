// @ts-ignore Node strip-types tests require the explicit source extension; Vite resolves it.
import {overlayBefore,repairOverlays} from './overlay-order.ts';
import type {Map as GLMap} from 'maplibre-gl';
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
export const satelliteRequestNote=(date:string)=>'Requested observation '+date+' (UTC). Visible tile retrieval is not guaranteed; clouds and incomplete coverage are possible.';
export function installSatellite(map:GLMap,writeStatus:(text:string)=>void=()=>{}): (enabled:boolean,date?:string)=>void {
 let currentDate=defaultSatelliteDate,active=false;
 const hide=()=>{active=false;if(map.getLayer(SATELLITE_ID))map.setLayoutProperty(SATELLITE_ID,'visibility','none');};
 map.on('error',e=>{
   // A tile/provider failure is possible even after earlier tiles loaded. Do not claim complete imagery.
   if(active&&'sourceId' in e&&e.sourceId===SATELLITE_ID)writeStatus('Satellite tile request failed. Requested observation '+currentDate+'; coverage may be incomplete. Turn the layer off or try again.');
 });
 return (enabled,date=currentDate)=>{
  if(!enabled){hide();writeStatus('Satellite layer off.');return;}
  let tiles:string[];
  try{tiles=satelliteTiles(date);}catch(error){hide();writeStatus('Satellite not displayed: invalid or unsupported observation date.');throw error;}
  active=true;
  try {
  if(date!==currentDate){if(map.getLayer(SATELLITE_ID))map.removeLayer(SATELLITE_ID);if(map.getSource(SATELLITE_ID))map.removeSource(SATELLITE_ID);}
  if(!map.getSource(SATELLITE_ID)){
    map.addSource(SATELLITE_ID,{type:'raster',tiles,tileSize:256,minzoom:0,maxzoom:9,
     bounds:[115,7,122,13],attribution:satelliteDetails.attribution});
  }
  if(!map.getLayer(SATELLITE_ID)){
    const before=overlayBefore(map.getStyle().layers??[],SATELLITE_ID);
    map.addLayer({id:SATELLITE_ID,source:SATELLITE_ID,type:'raster',paint:{'raster-opacity':['interpolate',['linear'],['zoom'],8,.95,11,.75,15,.18],'raster-fade-duration':200}},before);
    repairOverlays(map);
  }
  currentDate=date;
  if(map.getLayer(SATELLITE_ID))map.setLayoutProperty(SATELLITE_ID,'visibility','visible');
  writeStatus(satelliteRequestNote(date));
  }catch(error){hide();writeStatus('Satellite unavailable for requested observation '+date+'.');throw error;}
 };
}
