import type {Map as GLMap} from 'maplibre-gl';
import {droneOverlayPrefix,overlayBefore,repairOverlays} from './overlay-order.ts';
import {sceneTextureBrightness} from './scene-texture.ts';
import {tileCoordinates} from './sentinel-regional.ts';

type Bounds=[number,number,number,number];
export interface DroneTexture {
 id:string;name:string;bounds:Bounds;center:{lng:number;lat:number};visitZoom?:number;catalogueDate:string;sourceNote:string;producer:string;itemId:string;nativeMetres:number;previewMercatorMetres:number;width:number;height:number;validPixels:number;sha256:string;bytes:number;
}
/** Source windows derived from real masked OAM COGs; the WGS84 geographic
 * corners describe a rectilinear Web Mercator texture, the alpha mask limits
 * actual photo coverage. No terrain elevations or new geometry inferred. */
export const droneTextures:DroneTexture[]=[
 {id:'ppc',name:'Puerto Princesa drone sample',bounds:[118.73288857355985,9.784015298896872,118.73731906454111,9.791700947003159],center:{lng:118.73510381905048,lat:9.78785812294998},catalogueDate:'16 Nov 2026',sourceNote:'Catalogue date 16 Nov 2026; embedded TIFF date 14 Nov 2026 is not independently verified flight time.',producer:'Mikko Tamura',itemId:'2cb40d6b-cc76-411e-9496-9cabf1402bea',nativeMetres:.05,previewMercatorMetres:.6,width:822,height:1447,validPixels:1006562,sha256:'2984eb0090c427513d8630553fb2ec4f1fcb92b931a7b464796dbf42fb72dd6a',bytes:341262},
 {id:'corong-corong',name:'Corong Corong, El Nido drone sample',bounds:[119.39117431640622,11.15533225629463,119.3999275005347,11.175538980197567],center:{lng:119.3963,lat:11.169},catalogueDate:'28 Jun 2020',sourceNote:'Catalogue date 28 Jun 2020; embedded TIFF date 29 Jun 2020 differs. Flight survey metadata not independently verified.',producer:'Engr. Kurt (OAM catalogue)',itemId:'5efbe2618fec2a0005992d21',nativeMetres:.05,previewMercatorMetres:.8,width:1218,height:2866,validPixels:1039624,sha256:'114c249e0fc3ffd16a7ad3d69a69efb3b0d569b5087e1b9855108f02b4158aaf',bytes:255264},
 {"id":"sabang","name":"Sabang wharf, Puerto Princesa drone sample","bounds":[118.89000561456001,10.192802589216896,118.89602612359417,10.199794275275],"center":{"lng":118.89308593766926,"lat":10.196067693875523},"visitZoom":18,"catalogueDate":"3 Feb 2026","sourceNote":"Catalogue date 3 Feb 2026; no embedded TIFF flight timestamp, acquisition date not independently verified.","producer":"unknown photographer; OAM uploader ecaliguid31","itemId":"50cf916a-52ae-41b8-a8c3-b6545c9aed39","nativeMetres":0.09697763097140524,"previewMercatorMetres":0.6,"width":1117,"height":1318,"validPixels":247297,"sha256":"86a9f3cbbd9f883f27209d4220f3fa9a8638ec1e62ad12d0a7b9772b57ce64d6","bytes":66024},
 {"id":"barotuan","name":"Barotuan, El Nido drone sample","bounds":[119.44584846496582,11.293061669884292,119.46275835187409,11.303667780023032],"center":{"lng":119.4517665660576,"lat":11.300457799380204},"visitZoom":17,"catalogueDate":"5 Jul 2020","sourceNote":"Catalogue date 5 Jul 2020; embedded TIFF date 4 Jul 2020 differs. Flight survey metadata not independently verified.","producer":"Engr. Kurt Acosta","itemId":"5f0476d80570c50007a7fb60","nativeMetres":0.05,"previewMercatorMetres":0.8,"width":2353,"height":1505,"validPixels":1193682,"sha256":"b513a2b69b0382acc8a321fbcbfb7cc6b7c2c4053d8af5ac85d166276a8bb653","bytes":262226},
 {"id":"skatepark","name":"Puerto Princesa skatepark drone sample","bounds":[118.73377815159799,9.781554833874804,118.73753490611615,9.783881278904],"center":{"lng":118.73555951080638,"lat":9.782816321499924},"visitZoom":18,"catalogueDate":"18 Nov 2026","sourceNote":"Catalogue date 18 Nov 2026; no embedded TIFF flight timestamp, acquisition date not independently verified.","producer":"unknown photographer; OAM uploader ecaliguid31","itemId":"4ade4b32-02f5-49a1-a22b-e470a95d1721","nativeMetres":0.059049535435254916,"previewMercatorMetres":0.6,"width":697,"height":438,"validPixels":185141,"sha256":"0f516ccc0ac62ca92c441be28ccb31d153d45fab331999bbae8c7f0ac7f2fe4c","bytes":63370},
 {"id":"san-miguel","name":"San Miguel, Linapacan drone sample","bounds":[119.86849163495108,11.490839486880093,119.86989839668603,11.49240819486688],"center":{"lng":119.86930146617972,"lat":11.491614598735918},"visitZoom":19,"catalogueDate":"26–27 Aug 2024","sourceNote":"Catalogue acquisition interval 26–27 Aug 2024 UTC; no embedded TIFF flight timestamp, acquisition date not independently verified.","producer":"DAX MADLANGSAKAY","itemId":"66cd646481440f0001d5df54","nativeMetres":0.01999893674923694,"previewMercatorMetres":0.3,"width":522,"height":594,"validPixels":253009,"sha256":"01ce2a8c72cd9251e5d83eb129ea05dc10ffa9b4a2bf8b82f193b05c50a14cc3","bytes":83884}
];
export const droneTextureNotice='Historic, true-colour local drone photography from OpenAerialMap (CC BY 4.0). Original catalogue pixel spacing approximately 2–10 cm; Huxley displays downsampled approximately 0.3–0.8 m previews. The source mask leaves unphotographed areas transparent; Sentinel imagery or map is retained below. Drape on existing terrain only: no measured height, live conditions, survey alignment, date guarantee, or physical material properties. Buildings/roads/vegetation remain independent mapped or illustrative geometry.';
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
