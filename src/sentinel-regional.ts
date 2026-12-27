import type {Map as GLMap} from 'maplibre-gl';
import {overlayBefore,repairOverlays,regionalOverlayPrefix} from './overlay-order.ts';
import {featherRegionalWaterEdge} from './regional-water-edge.ts';
import {sceneTextureBrightness} from './scene-texture.ts';
import {sentinelRegionalTiles,sentinelRegionalCoverage,type RegionalTile} from './sentinel-regional-images.ts';

export const regionalSentinelInfo={
 title:'Sentinel-2 true colour · mainland regional preview',
 attribution:'© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium (CC BY 4.0)',
 source:'https://registry.opendata.aws/esa-worldcover-vito-composites/',
 license:'https://creativecommons.org/licenses/by/4.0/',
 date:'2021 annual median',
 sourcePixelDegrees:1/1500,
 approximateLandCoverage:sentinelRegionalCoverage,
 notice:'2021 annual median true-colour preview, about 73–74 m overview pixels (10 m underlying source). Eight cropped source tiles cover the approximate mainland bounds, not all offshore islands. The simplified mainland boundary contains 99.9% valid overview cell centres; not authoritative shoreline coverage. Transparent gaps are unobserved source NoData; water and near-shore coverage vary. Display-only fading softens qualifying offshore image-coverage cutoffs using existing WorldCover water classes and regional GEBCO masks; not a change to terrain, bathymetry, native imagery or source coverage. Historical color-stretched WebP, not live, street-level, survey data or calibrated color. Native geographic source grid is approximately positioned using tile corners. This texture is draped on terrain when 3D is enabled; outside the source coverage or in transparent gaps the regular map remains visible. Uncheck this and the Puerto Princesa detail texture to return to the cartographic view.'
} as const;
type Rect=[number,number,number,number];
export function tileIntersects(tile:RegionalTile,b:Rect):boolean{
 const [west,south,east,north]=tile.bounds;
 return west<=b[2]&&east>=b[0]&&south<=b[3]&&north>=b[1];
}
export function tileCoordinates(bounds:Rect):[[number,number],[number,number],[number,number],[number,number]]{
 const [west,south,east,north]=bounds;
 return [[west,north],[east,north],[east,south],[west,south]];
}
/** Each visible tile loads lazily once. Turning off invalidates pending display and
 * removes its GPU layer/source; leaving viewport releases tile textures. */
export function installRegionalSentinel(map:GLMap,writeStatus:(text:string)=>void=()=>{},tiles=sentinelRegionalTiles,prepareDisplay=featherRegionalWaterEdge):(enabled:boolean)=>void{
 let enabled=false,epoch=0;
 const inflight=new Map<string,number>();
 let displayQueue:Promise<void>=Promise.resolve();
 const failed=new Set<string>();
 const displayUrls=new Map<string,string>();
 const releaseDisplay=(id:string)=>{const url=displayUrls.get(id);if(url){URL.revokeObjectURL(url);displayUrls.delete(id);}};
 const sourceId=(t:RegionalTile)=>regionalOverlayPrefix+t.id;
 const detach=(t:RegionalTile)=>{
  const id=sourceId(t);
  if(map.getLayer(id))map.removeLayer(id);
  if(map.getSource(id))map.removeSource(id);
  releaseDisplay(id);
 };
 const view=():Rect=>{const b=map.getBounds();return[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()]};
 async function add(t:RegionalTile,token:number){
  const id=sourceId(t);
  if(map.getSource(id)||inflight.get(t.id)===token||failed.has(t.id))return;
  inflight.set(t.id,token);
  try{
   const original=await t.image();
   if(!enabled||epoch!==token||!tileIntersects(t,view())||map.getSource(id))return;
   // Serialize expensive display decode/encode. Recheck visibility and epoch
   // before starting so queued old views never allocate obsolete canvases.
   const prepare=()=>enabled&&epoch===token&&tileIntersects(t,view())?prepareDisplay(t.id,original):Promise.resolve(original);
   let image=original;
   if(tiles===sentinelRegionalTiles){const next=displayQueue.then(prepare);displayQueue=next.then(()=>{},()=>{});image=await next;}
   if(!enabled||epoch!==token||!tileIntersects(t,view())||map.getSource(id)){if(image.startsWith('blob:'))URL.revokeObjectURL(image);return;}
   if(image.startsWith('blob:'))displayUrls.set(id,image);
   map.addSource(id,{type:'image',url:image,coordinates:tileCoordinates(t.bounds)});
   const before=overlayBefore(map.getStyle().layers??[],id as `${typeof regionalOverlayPrefix}${string}`);
   map.addLayer({id,type:'raster',source:id,paint:{
    'raster-opacity':['interpolate',['linear'],['zoom'],5,.92,12,.88,16,.74,22,.66],
    'raster-brightness-max':sceneTextureBrightness(map),
    'raster-brightness-max-transition':{duration:0,delay:0},
    'raster-fade-duration':100
   }},before);
   repairOverlays(map);
  }catch(error){
   if(enabled&&epoch===token){failed.add(t.id);detach(t);writeStatus(`One regional image could not load: ${t.id}. Disable and re-enable to retry. ${regionalSentinelInfo.notice}`);}
  }finally{
   if(inflight.get(t.id)===token)inflight.delete(t.id);
  }
 }
 function refresh(){
  if(!enabled)return;
  const b=view();
  for(const t of tiles){
   if(tileIntersects(t,b))void add(t,epoch);else detach(t);
  }
 }
 // A visible source holds only one temporary encoded image. Keep its URL for
 // possible renderer reload until source detaches; do not retain it offscreen.
 map.on('moveend',refresh);
 map.on('error',e=>{
  if(enabled&&'sourceId' in e&&typeof e.sourceId==='string'&&e.sourceId.startsWith(regionalOverlayPrefix)){
   const t=tiles.find(t=>sourceId(t)===e.sourceId);
   if(t){failed.add(t.id);writeStatus(`A regional image could not be displayed: ${t.id}. Disable and re-enable to retry. ${regionalSentinelInfo.notice}`);}
  }
 });
 return next=>{
  if(enabled===next)return;
  enabled=next;epoch++;failed.clear();
  if(!next){for(const t of tiles)detach(t);writeStatus('Regional Sentinel-2 imagery off.');return;}
  writeStatus(regionalSentinelInfo.notice);refresh();
 };
}
