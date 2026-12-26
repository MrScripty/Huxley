import type {Map as GLMap} from 'maplibre-gl';
import {corridorTiles} from './sentinel-corridor-data.ts';
import {sentinelCorridorPrefix,overlayBefore,repairOverlays} from './overlay-order.ts';
import {sceneTextureBrightness} from './scene-texture.ts';
import {tileCoordinates} from './sentinel-regional.ts';
type Tile=typeof corridorTiles[number];
type Rect=readonly [number,number,number,number];
export const corridorMinZoom=12;
/** Load only intersecting blocks at a scale which can actually use native imagery.
 * The older overview remains continuous beneath the source masks. */
export function visibleCorridorTiles(view:Rect,zoom:number):Tile[]{
 if(!Number.isFinite(zoom)||zoom<corridorMinZoom)return [];
 return corridorTiles.filter(t=>{const [w,s,e,n]=t.bounds;return w<=view[2]&&e>=view[0]&&s<=view[3]&&n>=view[1];});
}
export function installSentinelCorridor(map:GLMap,writeStatus:(text:string)=>void){
 let enabled=false;const failed=new Set<string>();let visible:Tile[]=[];
 const id=(tile:Tile)=>sentinelCorridorPrefix+tile.id;
 const detach=(tile:Tile)=>{const key=id(tile);if(map.getLayer(key))map.removeLayer(key);if(map.getSource(key))map.removeSource(key);};
 const report=()=>{
  const ready=visible.filter(t=>map.getSource(id(t))&&map.isSourceLoaded(id(t))).length;
  const unavailable=visible.filter(t=>failed.has(t.id)).length;
  writeStatus(!enabled?'Native-resolution corridor off.':!visible.length?'No corridor blocks at this view; zoom 12+ within coverage.':`2021 native corridor: ${ready}/${visible.length} visible source blocks ready${unavailable?'; '+unavailable+' unavailable, fallback retained':''}.`);
 };
 const refresh=()=>{
  if(!enabled)return;
  const b=map.getBounds();visible=visibleCorridorTiles([b.getWest(),b.getSouth(),b.getEast(),b.getNorth()],map.getZoom());
  const show=new Set(visible.map(t=>t.id));
  for(const tile of corridorTiles){
   const key=id(tile);
   if(!show.has(tile.id)){detach(tile);continue;}
   if(map.getSource(key)||failed.has(tile.id))continue;
   try{
    map.addSource(key,{type:'image',url:new URL('data/sentinel-corridor/'+tile.id+'.webp',document.baseURI).href,coordinates:tileCoordinates([...tile.bounds])});
    map.addLayer({id:key,source:key,type:'raster',minzoom:corridorMinZoom,paint:{'raster-opacity':['interpolate',['linear'],['zoom'],12,.88,14,.93,18,.88,22,.83],'raster-brightness-max':sceneTextureBrightness(map),'raster-brightness-max-transition':{duration:0,delay:0},'raster-fade-duration':0}},overlayBefore(map.getStyle().layers??[],key as `${typeof sentinelCorridorPrefix}${string}`));
   }catch{failed.add(tile.id);detach(tile);}
  }
  repairOverlays(map);report();
 };
 map.on('moveend',refresh);
 map.on('sourcedata',e=>{if(enabled&&e.sourceId?.startsWith(sentinelCorridorPrefix)&&map.getSource(e.sourceId)&&e.isSourceLoaded)report();});
 map.on('error',e=>{if(!enabled||!('sourceId' in e)||typeof e.sourceId!=='string'||!e.sourceId.startsWith(sentinelCorridorPrefix))return;const tile=corridorTiles.find(t=>id(t)===e.sourceId);if(tile){failed.add(tile.id);detach(tile);report();}});
 return (next:boolean)=>{if(enabled===next)return;enabled=next;failed.clear();if(next)refresh();else{for(const tile of corridorTiles)detach(tile);visible=[];report();}};
}
