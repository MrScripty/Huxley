import type {Map as GLMap,LayerSpecification} from 'maplibre-gl';
// Low-to-high: DEM shading, provider mapped water, optional photos, decorative mapped water texture, classes, roads/labels.
// Leave provider water layer in its native position and only move our owned overlays.
export const overlayOrder=['huxley-dem-hillshade','huxley-nasa-satellite','huxley-sentinel-detail-2021','huxley-worldcover-2021'] as const;
export const regionalOverlayPrefix='huxley-sentinel-regional-';
export const worldCoverOverlayPrefix='huxley-worldcover-2021-';
export const waterTexturePrefix='huxley-water-texture-';
type OrderedLayer=typeof overlayOrder[number]|`${typeof worldCoverOverlayPrefix}${string}`|`${typeof regionalOverlayPrefix}${string}`|`${typeof waterTexturePrefix}${string}`;
const rank=(id:string)=>id.startsWith(regionalOverlayPrefix)?1.5:id.startsWith(waterTexturePrefix)?2.5:id.startsWith(worldCoverOverlayPrefix)?3:overlayOrder.indexOf(id as typeof overlayOrder[number]);
export function isMappedWaterFill(layer:LayerSpecification): boolean{
 return layer.type==='fill'&&'source-layer' in layer&&layer['source-layer']==='water'&&!layer.id.startsWith(waterTexturePrefix);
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
 const owned=(map.getStyle().layers??[]).map(l=>l.id).filter(id=>rank(id)>=0).sort((a,b)=>rank(b)-rank(a));
 for(const id of owned){
  if(!map.getLayer(id))continue;
  const before=overlayBefore(map.getStyle().layers??[],id as OrderedLayer);
  if(before&&before!==id)map.moveLayer(id,before);
 }
}
