import type {Map as GLMap,LayerSpecification} from 'maplibre-gl';
// Low-to-high world overlays: photo, class preview, local shading, then readable semantics.
export const overlayOrder=['huxley-nasa-satellite','huxley-sentinel-detail-2021','huxley-worldcover-2021','huxley-dem-hillshade'] as const;
type OrderedLayer=typeof overlayOrder[number];
const rank=(id:string)=>overlayOrder.indexOf(id as OrderedLayer);
export function overlayBefore(layers:readonly LayerSpecification[],id:OrderedLayer):string|undefined{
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
