import type {Map as GLMap} from 'maplibre-gl';
import {southTiles} from './sentinel-south-data.ts';
import {northTiles} from './sentinel-north-data.ts';
import {corridorTiles} from './sentinel-corridor-data.ts';
import {sentinelCorridorPrefix,overlayBefore,repairOverlays} from './overlay-order.ts';
import {sceneTextureBrightness} from './scene-texture.ts';
import {tileCoordinates} from './sentinel-regional.ts';
type Tile=typeof corridorTiles[number]|typeof northTiles[number]|typeof southTiles[number];
const allNativeTiles:readonly Tile[]=[...corridorTiles,...northTiles,...southTiles];
type Rect=readonly [number,number,number,number];
// Degree-cell buckets avoid checking every native tile for every local viewport.
const tilesByDegree=new Map<string,Tile[]>();
for(const tile of allNativeTiles){const [w,s,e,n]=tile.bounds;for(let lng=Math.floor(w);lng<=Math.floor(e);lng++)for(let lat=Math.floor(s);lat<=Math.floor(n);lat++){const key=lng+','+lat;const list=tilesByDegree.get(key)??[];list.push(tile);tilesByDegree.set(key,list);}}
export const corridorMinZoom=12;
/** Load only intersecting blocks at a scale which can actually use native imagery.
 * The older overview remains continuous beneath the source masks. */
export function visibleCorridorTiles(view:Rect,zoom:number):Tile[]{
 if(!Number.isFinite(zoom)||zoom<corridorMinZoom)return [];
 if(!view.every(Number.isFinite)||view[0]>view[2]||view[1]>view[3])return [];
 const candidates=new Set<Tile>();
 for(let lng=Math.max(117,Math.floor(view[0]));lng<=Math.min(120,Math.floor(view[2]));lng++)for(let lat=Math.max(8,Math.floor(view[1]));lat<=Math.min(12,Math.floor(view[3]));lat++)for(const tile of tilesByDegree.get(lng+','+lat)??[])candidates.add(tile);
 return [...candidates].filter(t=>{const [w,s,e,n]=t.bounds;return w<=view[2]&&e>=view[0]&&s<=view[3]&&n>=view[1];});
}
export function installSentinelCorridor(map:GLMap,writeStatus:(text:string)=>void){
 let enabled=false;const failed=new Set<string>(),active=new Map<string,Tile>();let visible:Tile[]=[];
 const id=(tile:Tile)=>sentinelCorridorPrefix+tile.id;
 const detach=(tile:Tile)=>{const key=id(tile);if(map.getLayer(key))map.removeLayer(key);if(map.getSource(key))map.removeSource(key);active.delete(tile.id);};
 const report=()=>{
  const ready=visible.filter(t=>map.getSource(id(t))&&map.isSourceLoaded(id(t))).length;
  const unavailable=visible.filter(t=>failed.has(t.id)).length;
  writeStatus(!enabled?'Native-resolution corridor off.':!visible.length?'No corridor blocks at this view; zoom 12+ within coverage.':`2021 native corridor: ${ready}/${visible.length} visible source blocks ready${unavailable?'; '+unavailable+' unavailable, fallback retained':''}.`);
 };
 const refresh=()=>{
  if(!enabled)return;
  const b=map.getBounds();visible=visibleCorridorTiles([b.getWest(),b.getSouth(),b.getEast(),b.getNorth()],map.getZoom());
  const show=new Set(visible.map(t=>t.id));
  let changed=false;for(const tile of active.values())if(!show.has(tile.id)){detach(tile);changed=true;}
  for(const tile of visible){
   const key=id(tile);
   if(map.getSource(key)||failed.has(tile.id))continue;
   try{
    map.addSource(key,{type:'image',url:new URL(('sourceTile' in tile?(tile.sourceTile.startsWith('N10')||tile.sourceTile.startsWith('N11')?'data/sentinel-north/':'data/sentinel-south/'):'data/sentinel-corridor/')+tile.id+'.webp',document.baseURI).href,coordinates:tileCoordinates([...tile.bounds])});
    map.addLayer({id:key,source:key,type:'raster',minzoom:corridorMinZoom,paint:{'raster-opacity':['interpolate',['linear'],['zoom'],12,.88,14,.93,18,.88,22,.83],'raster-brightness-max':sceneTextureBrightness(map),'raster-brightness-max-transition':{duration:0,delay:0},'raster-fade-duration':0}},overlayBefore(map.getStyle().layers??[],key as `${typeof sentinelCorridorPrefix}${string}`));
    active.set(tile.id,tile);changed=true;
   }catch{failed.add(tile.id);detach(tile);}
  }
  if(changed)repairOverlays(map);report();
 };
 map.on('moveend',refresh);
 map.on('sourcedata',e=>{if(enabled&&e.sourceId?.startsWith(sentinelCorridorPrefix)&&map.getSource(e.sourceId)&&e.isSourceLoaded)report();});
 map.on('error',e=>{if(!enabled||!('sourceId' in e)||typeof e.sourceId!=='string'||!e.sourceId.startsWith(sentinelCorridorPrefix))return;const tile=allNativeTiles.find(t=>id(t)===e.sourceId);if(tile){failed.add(tile.id);detach(tile);report();}});
 return (next:boolean)=>{if(enabled===next)return;enabled=next;failed.clear();if(next)refresh();else{for(const tile of active.values())detach(tile);visible=[];report();}};
}
