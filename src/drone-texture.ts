import type {Map as GLMap} from 'maplibre-gl';
import {droneOverlayPrefix,overlayBefore,repairOverlays} from './overlay-order.ts';
import {sceneTextureBrightness} from './scene-texture.ts';
import {tileCoordinates} from './sentinel-regional.ts';

type Bounds=[number,number,number,number];
export interface DroneTexture {
 id:string;name:string;bounds:Bounds;center:{lng:number;lat:number};catalogueDate:string;sourceNote:string;producer:string;itemId:string;nativeMetres:number;previewMercatorMetres:number;width:number;height:number;validPixels:number;sha256:string;bytes:number;
}
/** Source windows derived from real masked OAM COGs; the WGS84 geographic
 * corners describe a rectilinear Web Mercator texture, the alpha mask limits
 * actual photo coverage. No terrain elevations or new geometry inferred. */
export const droneTextures:DroneTexture[]=[
 {id:'ppc',name:'Puerto Princesa drone sample',bounds:[118.73288857355985,9.784015298896872,118.73731906454111,9.791700947003159],center:{lng:118.73510381905048,lat:9.78785812294998},catalogueDate:'16 Nov 2026',sourceNote:'Catalogue date 16 Nov 2026; embedded TIFF date 14 Nov 2026 is not independently verified flight time.',producer:'Mikko Tamura',itemId:'2cb40d6b-cc76-411e-9496-9cabf1402bea',nativeMetres:.05,previewMercatorMetres:.6,width:822,height:1447,validPixels:1006562,sha256:'2984eb0090c427513d8630553fb2ec4f1fcb92b931a7b464796dbf42fb72dd6a',bytes:341262},
 {id:'corong-corong',name:'Corong Corong, El Nido drone sample',bounds:[119.39117431640622,11.15533225629463,119.3999275005347,11.175538980197567],center:{lng:119.3963,lat:11.169},catalogueDate:'28 Jun 2020',sourceNote:'Catalogue date 28 Jun 2020; embedded TIFF date 29 Jun 2020 differs. Flight survey metadata not independently verified.',producer:'Engr. Kurt (OAM catalogue)',itemId:'5efbe2618fec2a0005992d21',nativeMetres:.05,previewMercatorMetres:.8,width:1218,height:2866,validPixels:1039624,sha256:'114c249e0fc3ffd16a7ad3d69a69efb3b0d569b5087e1b9855108f02b4158aaf',bytes:255264}
];
export const droneTextureNotice='Historic, true-colour local drone photography from OpenAerialMap (CC BY 4.0). Original catalogue pixel spacing 5 cm; Huxley displays downsampled approximately 0.6–0.8 m previews. The source mask leaves unphotographed areas transparent; Sentinel imagery or map is retained below. Drape on existing terrain only: no measured height, live conditions, survey alignment, date guarantee, or physical material properties. Buildings/roads/vegetation remain independent mapped or illustrative geometry.';
export const droneItemUrl=(tile:DroneTexture)=>`https://api.imagery.hotosm.org/stac/collections/openaerialmap/items/${tile.itemId}`;
export function droneTileIntersects(tile:DroneTexture,view:Bounds,zoom:number):boolean{
 const [w,s,e,n]=tile.bounds;return Number.isFinite(zoom)&&zoom>=14&&w<=view[2]&&e>=view[0]&&s<=view[3]&&n>=view[1];
}
export function groundPreviewMetres(tile:DroneTexture):number{return tile.previewMercatorMetres*Math.cos(tile.center.lat*Math.PI/180);}
export function droneTextureCredit(tile:DroneTexture):string{return `© ${tile.producer} / contributors of Open Imagery Network, OpenAerialMap, CC BY 4.0. ${tile.sourceNote} Display preview ~${groundPreviewMetres(tile).toFixed(2)} m ground pixel spacing.`;}
export function installDroneTexture(map:GLMap,writeStatus:(text:string)=>void=()=>{},tiles=droneTextures): (enabled:boolean)=>void{
 let enabled=false;const failed=new Set<string>();
 const sourceId=(tile:DroneTexture)=>droneOverlayPrefix+tile.id;
 const detach=(tile:DroneTexture)=>{const id=sourceId(tile);if(map.getLayer(id))map.removeLayer(id);if(map.getSource(id))map.removeSource(id);};
 function status(){
  if(!enabled){writeStatus('Drone textures disabled; original map and enabled Sentinel layers remain.');return;}
  const active=tiles.filter(t=>map.getSource(sourceId(t)));
  if(active.length){
   const ready=active.filter(t=>map.isSourceLoaded(sourceId(t)));writeStatus((ready.length?'Photo texture available in view: ':'Loading bounded drone imagery: ')+(ready.length?ready:active).map(t=>t.name+' ('+t.catalogueDate+')').join(', ')+'. Coverage is limited to the original photo mask.');return;
  }
  writeStatus(failed.size?'One or more local images could not load; base imagery retained. Toggle off/on to retry.':'No local drone texture displayed in this view. Visit a sample or zoom to 14+ within its bounds.');
 }
 function refresh(){if(!enabled)return;const b=map.getBounds(),view:Bounds=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()],zoom=map.getZoom();
  for(const tile of tiles){const id=sourceId(tile);if(!droneTileIntersects(tile,view,zoom)){detach(tile);continue;}
   if(map.getSource(id)||failed.has(tile.id))continue;
   try{
    map.addSource(id,{type:'image',url:new URL('data/aerial/'+tile.id+'.webp',document.baseURI).href,coordinates:tileCoordinates(tile.bounds)});
    map.addLayer({id,source:id,type:'raster',minzoom:14,paint:{'raster-opacity':['interpolate',['linear'],['zoom'],14,0,15,.90,17,1,22,1],'raster-brightness-max':sceneTextureBrightness(map),'raster-brightness-max-transition':{duration:0,delay:0},'raster-fade-duration':120}},overlayBefore(map.getStyle().layers??[],id as `${typeof droneOverlayPrefix}${string}`));
    repairOverlays(map);
   }catch{failed.add(tile.id);detach(tile);}
  }
  status();
 }
 map.on('moveend',refresh);
 map.on('sourcedata',e=>{if(enabled&&e.sourceId?.startsWith(droneOverlayPrefix)&&map.getSource(e.sourceId)&&e.isSourceLoaded)status();});
 map.on('error',e=>{if(!enabled||!('sourceId' in e)||typeof e.sourceId!=='string'||!e.sourceId.startsWith(droneOverlayPrefix))return;const tile=tiles.find(t=>sourceId(t)===e.sourceId);if(!tile||!map.getSource(sourceId(tile)))return;failed.add(tile.id);detach(tile);status();});
 return next=>{if(enabled===next)return;enabled=next;failed.clear();if(next)refresh();else{tiles.forEach(detach);status();}};
}
