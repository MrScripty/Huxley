import type {Map as GLMap,FillLayerSpecification,LayerSpecification} from 'maplibre-gl';
export type RGB=[number,number,number];
export function isSourceWater(layer:LayerSpecification):layer is FillLayerSpecification{
 return layer.type==='fill'&&layer['source-layer']==='water'&&layer.source==='openmaptiles';
}
/** Recolor existing mapped water only. No new geometry, water depth, waves,
 * texture or physical material is inferred. Historical imagery remains above. */
export function installWaterMaterial(map:GLMap){
 const layers=map.getStyle().layers??[];
 const water=layers.filter(isSourceWater);
 const streams=layers.filter(l=>l.type==='line'&&l['source-layer']==='waterway'&&l.source==='openmaptiles');
 return (rgb:RGB)=>{
  const color=`rgb(${rgb.join(',')})`;
  for(const w of water){
   if(!map.getLayer(w.id)||w.paint?.['fill-pattern'])continue;
   map.setPaintProperty(w.id,'fill-color-transition',{duration:0,delay:0});
   map.setPaintProperty(w.id,'fill-color',color);
  }
  for(const stream of streams)if(map.getLayer(stream.id)&&stream.type==='line'&&!stream.paint?.['line-pattern']){
   map.setPaintProperty(stream.id,'line-color-transition',{duration:0,delay:0});
   map.setPaintProperty(stream.id,'line-color',color);
  }
 };
}
