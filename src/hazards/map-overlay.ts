import type {Map as GLMap} from 'maplibre-gl';
import type {DemTile} from './dem';
import type {Cell} from './terrain';
import {floodRaster,floodTileCorners,seedPixelCenter} from './raster';
export interface FloodOverlaySink{
 show(tile:DemTile,status:Uint8Array,seed:Cell,levelM:number):void;
 clear():void;
}
const SOURCE='huxley-flood-screen',LAYER='huxley-flood-screen-raster',SEED='huxley-flood-seed',SEED_LAYER='huxley-flood-seed-dot';
/** Local-only map raster matching the exact DEM tile edges. No new geographic provider or scenario inference. */
export function createFloodMapOverlay(getMap:()=>GLMap|undefined):FloodOverlaySink{
 function clear(){
  const map=getMap();if(!map)return;
  for(const layer of [SEED_LAYER,LAYER])if(map.getLayer(layer))map.removeLayer(layer);
  for(const id of [SOURCE,SEED])if(map.getSource(id))map.removeSource(id);
 }
 return {clear,show(tile,status,seed,levelM){
  clear();const map=getMap();if(!map||!map.isStyleLoaded())throw Error('Map style not available; rerun screening after map loads');
  const grid=tile.grid;if(grid.width!==256||grid.height!==256||!Number.isFinite(levelM))throw Error('Unsupported flood tile');
  const canvas=document.createElement('canvas');canvas.width=grid.width;canvas.height=grid.height;const context=canvas.getContext('2d');if(!context)throw Error('Canvas unavailable');
  const image=context.createImageData(grid.width,grid.height);image.data.set(floodRaster(status,grid.width,grid.height));context.putImageData(image,0,0);
  const at=seedPixelCenter(tile.x,tile.y,tile.z,seed),corners=floodTileCorners(tile.x,tile.y,tile.z);
  try{
   const before=map.getStyle().layers?.find(l=>l.type==='symbol')?.id;
   map.addSource(SOURCE,{type:'image',url:canvas.toDataURL('image/png'),coordinates:corners});
   map.addLayer({id:LAYER,type:'raster',source:SOURCE,paint:{'raster-resampling':'nearest','raster-opacity':.85}},before);
   map.addSource(SEED,{type:'geojson',data:{type:'FeatureCollection',features:[{type:'Feature',geometry:{type:'Point',coordinates:at},properties:{label:'User-assumed scenario water seed',waterLevelM:levelM}}]}});
   map.addLayer({id:SEED_LAYER,type:'circle',source:SEED,paint:{'circle-color':'#ff4966','circle-radius':6,'circle-stroke-color':'#fff','circle-stroke-width':2}});
  }catch(error){clear();throw error;}
 }};
}
