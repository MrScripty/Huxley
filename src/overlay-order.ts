import type {Map as GLMap,LayerSpecification} from 'maplibre-gl';
// Low-to-high: DEM shading, provider mapped water, optional photos, classes, roads/labels.
// Leave provider water layer in its native position and only move our owned overlays.
export const overlayOrder=['huxley-dem-hillshade','huxley-nasa-satellite','huxley-sentinel-detail-2021','huxley-worldcover-2021'] as const;
export const BATHYMETRY_LAYER_ID='huxley-offshore-bathymetry' as const;
export const WATER_SURFACE_ID='huxley-water-surface-local' as const;
export const regionalOverlayPrefix='huxley-sentinel-regional-';
export const sentinelCorridorPrefix='huxley-sentinel-corridor-' as const;
export const sentinelTownDetailPrefix='huxley-sentinel-town-detail-' as const;
export const droneOverlayPrefix='huxley-drone-photo-';
export const worldCoverOverlayPrefix='huxley-worldcover-2021-';
type OrderedLayer=`${typeof sentinelCorridorPrefix}${string}`|`${typeof sentinelTownDetailPrefix}${string}`|typeof BATHYMETRY_LAYER_ID|typeof WATER_SURFACE_ID|typeof overlayOrder[number]|`${typeof worldCoverOverlayPrefix}${string}`|`${typeof regionalOverlayPrefix}${string}`|`${typeof droneOverlayPrefix}${string}`;
const rank=(id:string)=>id===BATHYMETRY_LAYER_ID?2.65:id===WATER_SURFACE_ID?2.75:id.startsWith(regionalOverlayPrefix)?1.5:id.startsWith(sentinelCorridorPrefix)?1.75:id.startsWith(sentinelTownDetailPrefix)?2.25:id.startsWith(droneOverlayPrefix)?2.5:id.startsWith(worldCoverOverlayPrefix)?3:overlayOrder.indexOf(id as typeof overlayOrder[number]);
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
 // Keep surface imagery underneath both roads and structure geometry. A
 // sparse/provider-specific style may not expose a transportation layer.
 const aboveSurface=(l:LayerSpecification)=>l.type==='symbol'||('source-layer' in l&&['transportation','building'].includes(l['source-layer']??''))||l.id==='huxley-vegetation'||l.id==='huxley-building-ground-shadow'||l.id==='huxley-historical-building-height'||l.id==='huxley-geology'||['huxley-flood-','huxley-rain-depth-','huxley-administrative-','huxley-conservation-','huxley-modeled-catchments-'].some(prefix=>l.id.startsWith(prefix));
 return layers.find(aboveSurface)?.id;
}
/** Insert or repair optional overlay order irrespective of toggle order. */
export function repairOverlays(map:GLMap){
 const owned=(map.getStyle().layers??[]).map(l=>l.id).filter(id=>rank(id)>=0).sort((a,b)=>rank(b)-rank(a));
 for(const id of owned){
  if(!map.getLayer(id))continue;
  const before=overlayBefore(map.getStyle().layers??[],id as OrderedLayer);
  if(before&&before!==id)map.moveLayer(id,before);
  // No semantic anchor? Move the highest-ranked owned overlay to the end
  // so later-added low-ranked imagery cannot paint over it. Descending
  // rank then positions all lower owned overlays without moving provider layers.
  else if(!before&&(map.getStyle().layers??[]).at(-1)?.id!==id)map.moveLayer(id);
 }
}
