import type {Map as GLMap} from 'maplibre-gl';
import {overlayBefore,repairOverlays} from './overlay-order.ts';
import {sentinelDetailImage} from './sentinel-detail-image.ts';
import {sceneTextureBrightness,detailTextureId} from './scene-texture.ts';

export const SENTINEL_DETAIL_ID=detailTextureId;
export const sentinelDetailInfo={
 title:'Sentinel-2 true-colour · Puerto Princesa sample',
 attribution:'© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium (CC BY 4.0)',
 source:'https://registry.opendata.aws/esa-worldcover-vito-composites/',
 license:'https://creativecommons.org/licenses/by/4.0/',
 sourceTile:'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N09/ESA_WorldCover_10m_2021_v200_N09E118_S2RGBNIR.tif',
 sourceETag:'66349762d212a205c58a25db20167ea0-35', // multipart object identity, NOT SHA
 imageSHA256:'d20661a47d4c64183ba9e1691b7aee98db802639f769dfa6041c0079bbe650f3',
 date:'2021 annual median',
 width:720,height:720,validPixels:518400,sourcePixelDegrees:1/12000,
 coordinates:[[118.706,9.771],[118.766,9.771],[118.766,9.711],[118.706,9.711]] as [[number,number],[number,number],[number,number],[number,number]],
 notice:'Historical 2021 annual median true-colour sample, about 9 m source pixels (nominal 10 m). Only the 6.6 km Puerto Princesa city/coast square displays imagery; outside has no sample. Colours use a display stretch and lossy WebP. Not current conditions, street-level detail, real-time imagery, or measured colours. NoData is transparent. The higher-detail texture fades in as you zoom closer and is draped on 3D terrain when enabled. Regional imagery or the original map remains below it.'
} as const;

/** Higher-detail source overlays only its supported viewport at locality scale.
 * No source is retained below z10 or outside the sample; the coarse source can
 * remain visible continuously underneath while the finer layer is added. */
export function installSentinelDetail(map:GLMap,writeStatus:(text:string)=>void=()=>{}): (enabled:boolean)=>void {
 let enabled=false;
 function detach(){if(map.getLayer(SENTINEL_DETAIL_ID))map.removeLayer(SENTINEL_DETAIL_ID);if(map.getSource(SENTINEL_DETAIL_ID))map.removeSource(SENTINEL_DETAIL_ID);}
 function refresh(){
  const b=map.getBounds(),[nw,ne,se]=sentinelDetailInfo.coordinates;
  const visible=enabled&&map.getZoom()>=10&&nw[0]<=b.getEast()&&ne[0]>=b.getWest()&&se[1]<=b.getNorth()&&nw[1]>=b.getSouth();
  if(!visible){detach();return;}
  if(map.getSource(SENTINEL_DETAIL_ID))return;
  try{
   map.addSource(SENTINEL_DETAIL_ID,{type:'image',url:sentinelDetailImage,coordinates:sentinelDetailInfo.coordinates});
   const before=overlayBefore(map.getStyle().layers??[],SENTINEL_DETAIL_ID);
   map.addLayer({id:SENTINEL_DETAIL_ID,source:SENTINEL_DETAIL_ID,type:'raster',paint:{
    'raster-opacity':['interpolate',['linear'],['zoom'],10,0,11,.78,14,.93,18,.88,22,.83],
    'raster-brightness-max':sceneTextureBrightness(map),
    'raster-brightness-max-transition':{duration:0,delay:0},
    'raster-fade-duration':150
   }},before);
   repairOverlays(map);
  }catch{detach();writeStatus('Higher-detail texture could not load; the original map or regional texture remains. '+sentinelDetailInfo.notice);}
 }
 map.on('moveend',refresh);
 return next=>{
  if(enabled===next)return;enabled=next;
  writeStatus(enabled?sentinelDetailInfo.notice:'Sentinel-2 detail sample off.');
  if(enabled)refresh();else detach();
 };
}
