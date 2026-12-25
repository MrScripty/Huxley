// @ts-ignore Node strip-types tests require the explicit source extension; Vite resolves it.
import {overlayBefore,repairOverlays} from './overlay-order.ts';
import type {Map as GLMap} from 'maplibre-gl';
export const WORLDCOVER_ID='huxley-worldcover-2021';
export const worldCoverInfo={
  title:'ESA WorldCover 2021 · regional preview',
  detail:'Satellite-derived 2021 land-cover classification, generalized to 500 m Web Mercator cells. Covers 117°E–120.000373°E, 7.999052°N–11.5°N; not all outlying islands. Transparent areas are unclassified. Not current conditions, parcel boundaries or individual trees.',
  date:'2021',
  license:'CC BY 4.0',
  licenseUrl:'https://creativecommons.org/licenses/by/4.0/',
  source:'https://doi.org/10.5281/zenodo.7254221',
  attribution:'© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium',
  coordinates:[[117,11.5],[120.000373,11.5],[120.000373,7.999052],[117,7.999052]] as [[number,number],[number,number],[number,number],[number,number]],
  legend:[['#006400','Tree cover'],['#FFBB22','Shrubland'],['#FFFF4C','Grassland'],['#F096FF','Cropland'],['#FA0000','Built-up'],['#B4B4B4','Bare / sparse'],['#F0F0F0','Snow / ice'],['#0064C8','Permanent water'],['#0096A0','Herbaceous wetlands'],['#00CF75','Mangroves'],['#FAE6A0','Moss / lichen']]
} as const;
/** Keep visible map credit and actionable license with the existing legend.
 * Image sources do not expose a portable attribution field in the style spec. */
export function appendWorldCoverCredit(legend:HTMLElement){
 const p=document.createElement('p');p.className='muted';p.textContent=worldCoverInfo.detail+' '+worldCoverInfo.attribution+' · ';legend.append(p);
 for(const [label,url] of [['Dataset DOI',worldCoverInfo.source],[worldCoverInfo.license,worldCoverInfo.licenseUrl]]){if(p.lastChild?.nodeName==='A')p.append(document.createTextNode(' · '));const link=document.createElement('a');link.textContent=label;link.href=url;link.target='_blank';link.rel='noopener noreferrer';p.append(link);}
}
/** Lazy, locally hosted asset; no WMS requests or API credentials. */
export function installWorldCover(map:GLMap, assetUrl:string,enabled=false): (enabled:boolean)=>void {
 function setVisible(visible:boolean){
  if(visible&&!map.getSource(WORLDCOVER_ID)){
   map.addSource(WORLDCOVER_ID,{type:'image',url:assetUrl,coordinates:worldCoverInfo.coordinates});
   const before=overlayBefore(map.getStyle().layers??[],WORLDCOVER_ID);
   map.addLayer({id:WORLDCOVER_ID,source:WORLDCOVER_ID,type:'raster',paint:{'raster-opacity':['interpolate',['linear'],['zoom'],8,.72,12,.55,16,.20],'raster-resampling':'nearest','raster-fade-duration':0}},before);
   repairOverlays(map);
  }
  if(map.getLayer(WORLDCOVER_ID))map.setLayoutProperty(WORLDCOVER_ID,'visibility',visible?'visible':'none');
 }
 setVisible(enabled);
 return setVisible;
}
