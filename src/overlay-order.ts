import type {Map as GLMap,LayerSpecification} from 'maplibre-gl';
// Low-to-high: DEM shading, provider mapped water, optional photos/classes, roads/labels.
// Leave provider water layer in its native position and only move our owned overlays.
export const overlayOrder=['huxley-dem-hillshade','huxley-nasa-satellite','huxley-sentinel-detail-2021','huxley-worldcover-2021'] as const;
type OrderedLayer=typeof overlayOrder[number];
const rank=(id:string)=>overlayOrder.indexOf(id as OrderedLayer);
export function isMappedWaterFill(layer:LayerSpecification): boolean{
 return layer.type==='fill'&&'source-layer' in layer&&layer['source-layer']==='water';
}
export function overlayBefore(layers:readonly LayerSpecification[],id:OrderedLayer):string|undefined{
 // Display-only masking: the original provider water polygon covers underlying
 // bathymetric hillshade. No guessed coastline or change to elevation samples.
 if(id===overlayOrder[0]){
  const water=layers.find(isMappedWaterFill);
  if(water)return water.id;
 }
 const current=rank(id);
 const higher=layers.filter(l=>rank(l.id)>current).sort((a,b)=>rank(a.id)-rank(b.id))[0];
 if(higher)return higher.id;
 return layers.find(l=>'source-layer' in l&&l['source-layer']==='transportation')?.id
     ??layers.find(l=>l.type==='symbol')?.id;
}
/** Insert or repair optional overlay order irrespective of toggle order. */
export function repairOverlays(map:GLMap){
 for(let i=overlayOrder.length-1;i>=0;i--){
  const id=overlayOrder[i];if(!map.getLayer(id))continue;
  const before=overlayBefore(map.getStyle().layers??[],id);
  if(before&&before!==id)map.moveLayer(id,before);
 }
}
