import type {Map as GLMap} from 'maplibre-gl';
import type {Coordinate} from '../hazards/raster.ts';
import {floodTileCorners} from '../hazards/raster.ts';
import {tileCellLngLat} from '../hazards/dem.ts';

export type HydraulicMapGrid={x:number;y:number;z:number;x0:number;y0:number;width:number;height:number;depthM:Float64Array;maxDepthM:number;complete:boolean;elapsedS:number;durationS:number};
const SOURCE='huxley-rain-depth',LAYER='huxley-rain-depth-raster';
/** DEM pixel edge positions in native Web Mercator. No interpolation, extension, or resampling of solver cells. */
export function hydraulicCropCorners(g:Pick<HydraulicMapGrid,'x'|'y'|'z'|'x0'|'y0'|'width'|'height'>):[Coordinate,Coordinate,Coordinate,Coordinate]{
 floodTileCorners(g.x,g.y,g.z);
 if(![g.x0,g.y0,g.width,g.height].every(Number.isSafeInteger)||g.x0<0||g.y0<0||g.width<1||g.height<1||g.x0+g.width>256||g.y0+g.height>256)throw Error('Invalid hydraulic DEM crop');
 const corner=(x:number,y:number):Coordinate=>{const p=tileCellLngLat(g.x,g.y,g.z,x-.5,y-.5);return [p.lng,p.lat];};
 return [corner(g.x0,g.y0),corner(g.x0+g.width,g.y0),corner(g.x0+g.width,g.y0+g.height),corner(g.x0,g.y0+g.height)];
}
/** The panel and map share exactly the same relative depth color for every native solver cell. */
export function hydraulicDepthPixels(depthM:Float64Array,width:number,height:number,maxDepthM:number):Uint8ClampedArray{
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||depthM.length!==width*height||!Number.isFinite(maxDepthM)||maxDepthM<0)throw Error('Invalid hydraulic depth raster');
 const pixels=new Uint8ClampedArray(depthM.length*4);
 for(let i=0;i<depthM.length;i++){const d=depthM[i],f=maxDepthM>0?Math.min(1,d/maxDepthM):0;pixels.set(!Number.isFinite(d)||d<0?[90,90,90,255]:d===0?[102,93,69,255]:[Math.round(155-120*f),Math.round(220-110*f),Math.round(250-35*f),255],i*4);}
 return pixels;
}
export interface HydraulicOverlaySink {show(grid:HydraulicMapGrid):void;clear():void;}
export function createHydraulicMapOverlay(getMap:()=>GLMap|undefined):HydraulicOverlaySink{
 function clear(){const map=getMap();if(!map)return;if(map.getLayer(LAYER))map.removeLayer(LAYER);if(map.getSource(SOURCE))map.removeSource(SOURCE);}
 return {clear,show(g){
  clear();const map=getMap();if(!map||!map.isStyleLoaded())throw Error('Map style unavailable; toggle map overlay after map loads');
  const corners=hydraulicCropCorners(g),pixels=hydraulicDepthPixels(g.depthM,g.width,g.height,g.maxDepthM);
  const canvas=document.createElement('canvas');canvas.width=g.width;canvas.height=g.height;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  const image=ctx.createImageData(g.width,g.height);image.data.set(pixels);ctx.putImageData(image,0,0);
  try{
   const before=map.getStyle().layers?.find(l=>l.type==='symbol')?.id;
   map.addSource(SOURCE,{type:'image',url:canvas.toDataURL('image/png'),coordinates:corners});
   map.addLayer({id:LAYER,type:'raster',source:SOURCE,paint:{'raster-resampling':'nearest','raster-opacity':.85}},before);
  }catch(e){clear();throw e;}
 }};
}
