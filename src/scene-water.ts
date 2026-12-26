import {overlayBefore,repairOverlays,waterTexturePrefix} from './overlay-order.ts';
import type {Map as GLMap,FillLayerSpecification,LayerSpecification} from 'maplibre-gl';
export type RGB=[number,number,number];
const size=128;
const tau=2*Math.PI;
export const WATER_PATTERN='huxley-illustrative-water-surface';
export const CALM_WATER_PATTERN='huxley-illustrative-calm-water';
export const WATER_TEXTURE_PREFIX=waterTexturePrefix;
const clamp=(x:number)=>Math.round(Math.max(0,Math.min(255,x)));
// Sum integer spatial frequencies on a torus. Their gradients are periodic too,
// so both sides of each tile wrap without a step in height, normal or color.
const waves=[[2,3,.62,.2],[-3,5,.35,1.9],[5,8,.28,3.2],[8,-7,.16,5.1],[-11,16,.095,2.3],[17,11,.08,4.2],[23,-17,.042,1.2]] as const;
export function waterNormal(u:number,v:number):[number,number,number]{
 let du=0,dv=0;
 for(const [kx,ky,amp,phase] of waves){const gradient=amp*Math.cos(tau*(kx*u+ky*v)+phase);du+=kx*gradient;dv+=ky*gradient;}
 const x=-du*.035,y=dv*.035,z=1,length=Math.hypot(x,y,z);
 return [x/length,y/length,z/length];
}
/** A bounded, deterministic decorative material, not waves or measured surface.
 * Local image axes are east/right, north/up. Normal illumination uses the same
 * clockwise-from-north geometric azimuth as the MapLibre directional light.
 */
export function waterTexture(color:RGB,elevation:number,azimuth:number,contrast=1):{width:number;height:number;data:Uint8Array}{
 if(!color.every(c=>Number.isFinite(c)&&c>=0&&c<=255)||!Number.isFinite(elevation)||!Number.isFinite(azimuth)||!Number.isFinite(contrast)||contrast<0||contrast>1)throw Error('Invalid water visual settings');
 const el=Math.max(0,Math.min(90,elevation))*Math.PI/180,az=azimuth*Math.PI/180,day=Math.min(1,Math.max(0,elevation)/18);
 const light=[Math.sin(az)*Math.cos(el),Math.cos(az)*Math.cos(el),Math.sin(el)];
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const n=waterNormal(x/size,y/size),incident=Math.max(0,n[0]*light[0]+n[1]*light[1]+n[2]*light[2]);
  // Contrast remains broad and restrained; no view-dependent specular claim.
  const luminance=(incident-Math.sin(el))*(.17+.8*day)+(n[2]-1)*.13;
  const index=(y*size+x)*4;
  for(let c=0;c<3;c++)data[index+c]=clamp(color[c]+112*luminance*contrast);
  data[index+3]=255;
 }
 return {width:size,height:size,data};
}
export function isSourceWater(layer:LayerSpecification):layer is FillLayerSpecification{
 return layer.type==='fill'&&layer['source-layer']==='water'&&layer.source==='openmaptiles'&&!layer.id.startsWith(WATER_TEXTURE_PREFIX);
}
export function waterTextureLayer(layer:FillLayerSpecification):FillLayerSpecification{
 // Keep the original water mask; the decoration is attached to precisely its
 // existing geometry, source filter, visibility and zoom envelope.
 return {id:WATER_TEXTURE_PREFIX+layer.id,type:'fill',source:layer.source,'source-layer':layer['source-layer'],filter:layer.filter,
  minzoom:Math.max(12,layer.minzoom??0),maxzoom:layer.maxzoom,layout:{visibility:layer.layout?.visibility??'visible'},paint:{'fill-pattern':['match',['get','class'],['lake','river','reservoir'],CALM_WATER_PATTERN,WATER_PATTERN],'fill-pattern-transition':{duration:0,delay:0},'fill-opacity':['interpolate',['linear'],['zoom'],12,0,14,.30,17,.38],'fill-antialias':false}};
}
export function installWaterMaterial(map:GLMap){
 const layers=map.getStyle().layers??[];
 const water=layers.filter(isSourceWater);
 const streams=layers.filter(l=>l.type==='line'&&l['source-layer']==='waterway'&&l.source==='openmaptiles');
 let initialized=false;
 // Keep two small images (128KiB total). No per-frame texture or external assets.
 return (rgb:RGB,elevation:number,azimuth:number)=>{
  if(!water.length&&!streams.length)return;
  const color=`rgb(${rgb.join(',')})`;
  if(water.length){
   for(const [id,contrast] of [[WATER_PATTERN,1],[CALM_WATER_PATTERN,.55]] as const){
    const texture=waterTexture(rgb,elevation,azimuth,contrast);
    if(map.hasImage(id))map.updateImage(id,texture);else map.addImage(id,texture,{pixelRatio:1});
   }
   for(const w of water){
    if(!map.getLayer(w.id))continue;
    // Retain provider colors if it supplies a pattern not owned by us.
    if(w.paint?.['fill-pattern'])continue;
    map.setPaintProperty(w.id,'fill-color-transition',{duration:0,delay:0});
    map.setPaintProperty(w.id,'fill-color',color);
    const overlay=waterTextureLayer(w);
    if(!initialized&&!map.getLayer(overlay.id)){
     const before=overlayBefore(map.getStyle().layers??[],overlay.id as `${typeof waterTexturePrefix}${string}`);
     map.addLayer(overlay,before);repairOverlays(map);
    }
   }
  }
  for(const stream of streams)if(map.getLayer(stream.id)&&stream.type==='line'&&!stream.paint?.['line-pattern']){map.setPaintProperty(stream.id,'line-color-transition',{duration:0,delay:0});map.setPaintProperty(stream.id,'line-color',color);}
  initialized=true;
 };
}
