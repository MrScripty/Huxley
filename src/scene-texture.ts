import type {Map as GLMap} from 'maplibre-gl';
import {regionalOverlayPrefix,droneOverlayPrefix,sentinelTownDetailPrefix,sentinelCorridorPrefix} from './overlay-order.ts';
/** A visual daylight multiplier for historical source imagery, not measured radiance. */
export function imageryBrightness(elevation:number):number {
 if(!Number.isFinite(elevation))return 0.96;
 const knots=[[-18,.36],[-6,.48],[0,.65],[15,.86],[60,.96]];
 if(elevation<=knots[0][0])return knots[0][1];
 for(let i=1;i<knots.length;i++)if(elevation<=knots[i][0]){
  const [a,x]=knots[i-1],[b,y]=knots[i];return x+(y-x)*(elevation-a)/(b-a);
 }
 return knots[knots.length-1][1];
}
const brightness=new WeakMap<GLMap,number>();
export const detailTextureId='huxley-sentinel-detail-2021';
export function sceneTextureBrightness(map:GLMap):number{return brightness.get(map)??.96;}
export function isSceneTexture(id:string):boolean{return id===detailTextureId||id.startsWith(regionalOverlayPrefix)||id.startsWith(droneOverlayPrefix)||id.startsWith(sentinelTownDetailPrefix)||id.startsWith(sentinelCorridorPrefix);}
/** Apply light to both already loaded and future lazily loaded source textures,
 * without modifying analytical class / hazard layers or their source data. */
export function updateSceneTextureBrightness(map:GLMap,elevation:number):void{
 const next=imageryBrightness(elevation);
 if(brightness.get(map)===next)return;
 brightness.set(map,next);
 for(const layer of map.getStyle()?.layers??[])if(layer.type==='raster'&&isSceneTexture(layer.id)){
  map.setPaintProperty(layer.id,'raster-brightness-max',next);
 }
}
