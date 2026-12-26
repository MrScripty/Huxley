import type {Map as GLMap} from 'maplibre-gl';
import {sentinelTownDetailPrefix,overlayBefore,repairOverlays} from './overlay-order.ts';
import {sceneTextureBrightness} from './scene-texture.ts';
import {tileCoordinates} from './sentinel-regional.ts';
import {townDetailTiles} from './sentinel-town-detail-data.ts';
type TownTile=typeof townDetailTiles[number];
type Bounds=readonly [number,number,number,number];
export function townDetailVisible(tile:TownTile,b:Bounds,zoom:number){
 const [w,s,e,n]=tile.bounds;return Number.isFinite(zoom)&&zoom>=10&&w<=b[2]&&e>=b[0]&&s<=b[3]&&n>=b[1];
}
export function installTownDetail(map:GLMap,status:(message:string)=>void){
 let enabled=false;const failed=new Set<string>();
 const ident=(t:TownTile)=>sentinelTownDetailPrefix+t.id;
 const detach=(t:TownTile)=>{const id=ident(t);if(map.getLayer(id))map.removeLayer(id);if(map.getSource(id))map.removeSource(id);};
 function report(){
  const tiles=townDetailTiles.filter(t=>map.getSource(ident(t))),ready=tiles.filter(t=>map.isSourceLoaded(ident(t)));
  status(!enabled?'Local native-resolution textures off.':ready.length?'2021 native-resolution texture in view: '+ready.map(t=>t.name+' ('+(100*t.validPixels/t.width/t.height).toFixed(1)+'% valid source pixels)').join(', '):tiles.length?'Loading local Sentinel-2 source imagery…':failed.size?'Local source image unavailable; regional/map fallback retained. Toggle off/on to retry.':'No additional native-resolution window in this view; use a sample below.');
 }
 function refresh(){
  if(!enabled)return;
  const b=map.getBounds(),view:Bounds=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()];
  for(const t of townDetailTiles){
   const id=ident(t);
   if(!townDetailVisible(t,view,map.getZoom())){detach(t);continue;}
   if(map.getSource(id)||failed.has(t.id))continue;
   try{
    map.addSource(id,{type:'image',url:new URL('data/sentinel-detail/'+t.id+'.webp',document.baseURI).href,coordinates:tileCoordinates([...t.bounds])});
    map.addLayer({id,source:id,type:'raster',minzoom:10,paint:{'raster-opacity':['interpolate',['linear'],['zoom'],10,0,11,.78,14,.93,18,.88,22,.83],'raster-brightness-max':sceneTextureBrightness(map),'raster-brightness-max-transition':{duration:0,delay:0},'raster-fade-duration':150}},overlayBefore(map.getStyle().layers??[],id as `${typeof sentinelTownDetailPrefix}${string}`));
    repairOverlays(map);
   }catch{failed.add(t.id);detach(t);}
  }
  report();
 }
 map.on('moveend',refresh);
 map.on('sourcedata',e=>{if(enabled&&e.sourceId?.startsWith(sentinelTownDetailPrefix)&&map.getSource(e.sourceId)&&e.isSourceLoaded)report();});
 map.on('error',e=>{if(!enabled||!('sourceId' in e)||typeof e.sourceId!=='string'||!e.sourceId.startsWith(sentinelTownDetailPrefix))return;const tile=townDetailTiles.find(t=>ident(t)===e.sourceId);if(tile){failed.add(tile.id);detach(tile);report();}});
 return (next:boolean)=>{if(enabled===next)return;enabled=next;failed.clear();if(next)refresh();else{townDetailTiles.forEach(detach);report();}};
}
